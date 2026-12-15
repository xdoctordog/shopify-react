// app/routes/api.notify-me.tsx

import type { Route } from "./+types/api.notify-me";
import { getAdminClient } from "../lib/admin-api.server";
import {
  ensureBackInStockDefinition,
  BACK_IN_STOCK_METAOBJECT_TYPE,
} from "../lib/ensure-metaobject-definition.server";

// Simple email validation (sufficient for learning; for production use
// a stricter regex or a validation service)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface NotifyMePayload {
  email: string;
  productId: string;
  variantId: string;
}

function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

// Convert a raw numeric ID to a Shopify GID.
// If it's already a GID — leave as is.
function toProductGid(id: string): string {
  return id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`;
}

function toVariantGid(id: string): string {
  return id.startsWith("gid://") ? id : `gid://shopify/ProductVariant/${id}`;
}

export async function action({ request }: Route.ActionArgs) {
  console.log("[NotifyMe] Request received.");

  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  // Read shop from App Proxy query params
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  if (!shop) {
    console.error("[NotifyMe] Missing shop param");
    return Response.json({ error: "Missing shop" }, { status: 400 });
  }

  // Parse body
  let body: Partial<NotifyMePayload>;
  try {
    body = await request.json();
  } catch {
    console.error("[NotifyMe] Invalid JSON body");
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const productId = (body.productId ?? "").trim();
  const variantId = (body.variantId ?? "").trim();

  if (!email || !productId || !variantId) {
    return Response.json(
      { error: "email, productId and variantId are required" },
      { status: 400 }
    );
  }

  if (!isValidEmail(email)) {
    return Response.json({ error: "Invalid email address" }, { status: 400 });
  }

  console.log(`[NotifyMe] Subscription attempt: ${email} -> variant ${variantId}`);

  try {
    // 1. Ensure the metaobject definition exists (idempotent, cached)
    await ensureBackInStockDefinition(shop);

    const admin = await getAdminClient(shop);
    const productGid = toProductGid(productId);
    const variantGid = toVariantGid(variantId);

    // -------------------------------------------------------------------------
    // 2. Dedup check: did this email already subscribe to this variant?
    // -------------------------------------------------------------------------
    // Query first page of submissions and filter client-side.
    // This is fine for a learning project. For production, use Shopify's
    // `query:` search parameter or a dedicated index.
    const listQuery = `#graphql
      query ListSubmissions($type: String!) {
        metaobjects(type: $type, first: 250) {
          nodes {
            id
            fields {
              key
              value
            }
          }
        }
      }
    `;

    const listResponse = await admin.graphql(listQuery, {
      variables: { type: BACK_IN_STOCK_METAOBJECT_TYPE },
    });

    const listData = (await listResponse.json()) as {
      data?: {
        metaobjects?: {
          nodes?: Array<{ id: string; fields: Array<{ key: string; value: string }> }>;
        };
      };
      errors?: Array<{ message: string }>;
    };

    if (listData.errors?.length) {
      throw new Error(listData.errors.map((e) => e.message).join("; "));
    }

    const nodes = listData.data?.metaobjects?.nodes ?? [];
    const duplicate = nodes.find((node) => {
      const byKey = Object.fromEntries(node.fields.map((f) => [f.key, f.value]));
      return byKey.email === email && byKey.variant === variantGid;
    });

    if (duplicate) {
      console.log(`[NotifyMe] Duplicate subscription found (${duplicate.id}).`);
      // Return 200 with a flag — the form will show "You are already subscribed".
      return Response.json({
        success: false,
        reason: "already_subscribed",
        message: "You are already subscribed to this item.",
      });
    }

    // -------------------------------------------------------------------------
    // 3. Create the metaobject entry
    // -------------------------------------------------------------------------
    const createMutation = `#graphql
      mutation CreateSubmission($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) {
          metaobject {
            id
            handle
            type
          }
          userErrors {
            field
            message
            code
          }
        }
      }
    `;

    const createResponse = await admin.graphql(createMutation, {
      variables: {
        metaobject: {
          type: BACK_IN_STOCK_METAOBJECT_TYPE,
          fields: [
            { key: "email", value: email },
            { key: "product", value: productGid },
            { key: "variant", value: variantGid },
            { key: "notified", value: "false" },
            { key: "created_at", value: new Date().toISOString() },
          ],
        },
      },
    });

    const createData = (await createResponse.json()) as {
      data?: {
        metaobjectCreate?: {
          metaobject?: { id: string; handle: string } | null;
          userErrors?: Array<{ field?: string[] | null; message: string; code?: string }>;
        };
      };
      errors?: Array<{ message: string }>;
    };

    if (createData.errors?.length) {
      throw new Error(createData.errors.map((e) => e.message).join("; "));
    }

    const userErrors = createData.data?.metaobjectCreate?.userErrors ?? [];
    if (userErrors.length > 0) {
      const message = userErrors.map((e) => e.message).join("; ");
      console.error(`[NotifyMe] Create user errors: ${message}`);
      throw new Error(message);
    }

    const created = createData.data?.metaobjectCreate?.metaobject;
    console.log(`[NotifyMe] Subscription created: ${created?.id}`);

    return Response.json({
      success: true,
      message: "We will notify you when this item is back in stock.",
      id: created?.id,
    });
  } catch (err) {
    console.error("[NotifyMe] Error:", err);
    return Response.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Something went wrong",
      },
      { status: 500 }
    );
  }
}

// Block GET (only POST is used)
export async function loader() {
  return Response.json({ error: "Method not allowed. Use POST." }, { status: 405 });
}
