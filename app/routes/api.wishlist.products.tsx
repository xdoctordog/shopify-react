import type { Route } from "./+types/api.wishlist.products";
import { authenticate, unauthenticated } from "../shopify.server";

// Interface for the expected payload from the frontend
interface ProductsActionPayload {
  ids: string[];
}

// Interface for the simplified product card data we return to the frontend
export interface WishlistProduct {
  id: string;
  title: string;
  handle: string;
  imageUrl: string | null;
  imageAlt: string | null;
  price: string;
  currencyCode: string;
}

export async function action({ request }: Route.ActionArgs) {
  console.log("🟢 [Wishlist Products API] Request received.");

  if (request.method !== "POST") {
    console.warn("🟡 [Wishlist Products API] Method not allowed:", request.method);
    return Response.json({ hasErrors: true, error: "Method not allowed" }, { status: 405 });
  }

  // 1. Authenticate via App Proxy
  console.error('🟢 [Wishlist Products API]: request:', request);
  try {
    const { session } = await authenticate.public.appProxy(request);
    console.error('🔵 32: [Wishlist Products API] session: ', session);

    const url = new URL(request.url);
    console.error('🔵 35: [Wishlist Products API] url: ', url);

    const urlShop = url.searchParams.get("shop");
    console.error('🔵 38: [Wishlist Products API] urlShop: ', urlShop);
    console.log(`🔵 session?.shop: [${session?.shop}]`);
    console.log(`🔵 urlShop: [${urlShop}]`);

    const shop = session?.shop ?? url.searchParams.get("shop");
    console.error('🔵 43: [Wishlist Products API] shop: ', shop);

    if (!shop) {
      console.error("🔴 [Wishlist Products API] Missing shop domain.");
      return Response.json({ hasErrors: true, error: "Missing shop domain" }, { status: 400 });
    }

    console.log(`🔵 [Wishlist Products API] Authenticated for shop: ${shop}`);

    // 2. Parse the input payload (array of IDs)
    let body: Partial<ProductsActionPayload>;
    try {
      body = await request.json();
    } catch (err) {
      console.error("🔴 [Wishlist Products API] Invalid JSON body:", err);
      return Response.json({ hasErrors: true, error: "Invalid JSON body" }, { status: 400 });
    }

    const rawIds = body.ids;

    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      console.log("🔵 [Wishlist Products API] Empty or invalid IDs array. Returning empty list.");
      return Response.json({ hasErrors: false, products: [] });
    }

    console.log(`🔵 [Wishlist Products API] Received ${rawIds.length} IDs:`, rawIds);

    // 3. Convert plain IDs to Shopify GID format
    // (e.g., "12345" becomes "gid://shopify/Product/12345")
    const gids = rawIds.map((id) => `gid://shopify/Product/${id}`);
    console.log("🔵 [Wishlist Products API] Converted to GIDs:", gids);

    try {
      // 4. Get the Admin API client
      const { admin } = await unauthenticated.admin(shop);

      // 5. Execute the GraphQL query using nodes(ids:) to fetch data in a single batch
      const query = `#graphql
        query getWishlistProducts($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on Product {
              id
              title
              handle
              featuredImage {
                url
                altText
              }
              priceRangeV2 {
                minVariantPrice {
                  amount
                  currencyCode
                }
              }
            }
          }
        }
      `;

      console.log("🔵 [Wishlist Products API] Sending GraphQL request to Shopify...");

      const response = await admin.graphql(query, {
        variables: { ids: gids },
      });

      const data = (await response.json()) as {
        data?: { nodes?: Array<any | null> };
        errors?: Array<{ message: string }>;
      };

      // 6. Handle GraphQL errors
      if (data.errors?.length) {
        console.error("🔴 [Wishlist Products API] GraphQL Errors:", JSON.stringify(data.errors, null, 2));
        throw new Error(data.errors.map((e) => e.message).join("; "));
      }

      // 7. Handle successful response
      // The nodes array may contain nulls if a product was deleted (but its ID remains in the wishlist)
      const rawNodes = data.data?.nodes ?? [];

      console.log(`🔵 [Wishlist Products API] Received ${rawNodes.length} nodes from Shopify.`);

      const products: WishlistProduct[] = rawNodes
        .filter((productNode): productNode is NonNullable<typeof productNode> => productNode !== null) // Filter out deleted products
        .map((productNode) => ({
          id: productNode.id,
          title: productNode.title,
          handle: productNode.handle,
          imageUrl: productNode.featuredImage?.url ?? null,
          imageAlt: productNode.featuredImage?.altText ?? null,
          price: productNode.priceRangeV2?.minVariantPrice?.amount ?? "0.00",
          currencyCode: productNode.priceRangeV2?.minVariantPrice?.currencyCode ?? "USD",
        }));

      console.log(`🟢 [Wishlist Products API] Successfully mapped ${products.length} active products.`);

      return Response.json({
        hasErrors: false,
        products,
      });

    } catch (err) {
      console.error("🔴 [Wishlist Products API] Catch block error:", err);
      const errorMessage = 'Error Status: ' + err?.status + ' | Error Status Text: ' + err?.statusText;

      return Response.json(
        {
          hasErrors: true,
          error: err instanceof Error ? err.message : "Failed to fetch products from Shopify: " + errorMessage,
        },
        { status: 201 }
      );
    }
  } catch(error) {
      console.error("🔴 152: [Wishlist Products API] Catch block error:", error);
      const errorMessage = 'Error Status: ' + error?.status + ' | Error Status Text: ' + error?.statusText;

      return Response.json(
        {
          hasErrors: true,
          error: error instanceof Error ? error.message : "Failed to fetch products from Shopify: " + errorMessage,
        },
        { status: 200 }
      );
  }
}

// Block GET requests (only POST is allowed for this route)
export async function loader() {
  return Response.json({ error: "Method not allowed. Use POST." }, { status: 405 });
}
