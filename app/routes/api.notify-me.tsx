
import type { Route } from "./+types/api.notify-me";
import { getAdminClient } from "../lib/admin-api.server";
import {
  ensureBackInStockDefinition,
  EnsureDefinitionResult,
  BACK_IN_STOCK_METAOBJECT_TYPE,
} from "../lib/ensure-metaobject-definition.server";

// Simple email validation (sufficient for learning; for production use
// a stricter regex or a validation service)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface NotifyMePayload {
  email: string;
  productId: string;
  variantId: string;
  displayTitle?: string;
}

// Convert a raw numeric ID to a Shopify GID.
// If it's already a GID — leave as is.
function toProductGid(id: string): string {
  return id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`;
}

function toVariantGid(id: string): string {
  return id.startsWith("gid://") ? id : `gid://shopify/ProductVariant/${id}`;
}

// Deterministic 32-bit FNV-1a hash — no imports, no crypto, works both
// on server and client. Collision-safe enough for thousands of subscriptions.
function makeHandle(email: string, variantGid: string): string {
  // Extract numeric variant id from "gid://shopify/ProductVariant/123456789"
  const variantId = variantGid.split("/").pop() ?? variantGid;

  // Same email+variant always produces the same handle
  const raw = `${email.toLowerCase()}|${variantId}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");

  return `sub-${variantId}-${hex}`;
}

export async function action({ request }: Route.ActionArgs) {
  console.log("🟢 [NotifyMe] Request received.");

  if (request.method !== "POST") {
      console.log("🔴 [NotifyMe] Method not allowed.");
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  // Read shop from App Proxy query params
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  if (!shop) {
    console.error("🟢 [NotifyMe] Missing shop param");
    return Response.json({ error: "Missing shop" }, { status: 400 });
  }

  let body: Partial<NotifyMePayload>;
  try {
    body = await request.json();
  } catch {
    console.error("🔴 [NotifyMe] Invalid JSON body");
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = (body?.email ?? "").trim().toLowerCase();
  const productId = (body?.productId ?? "").trim();
  const variantId = (body?.variantId ?? "").trim();
  const displayTitle = (body.displayTitle ?? "").trim();

  if (!email || !productId || !variantId) {
    console.error("🔴 [NotifyMe] Error: Fields: email, productId and variantId are required");
    return Response.json(
      { error: "Fields: email, productId and variantId are required" },
      { status: 400 }
    );
  }

  console.log(`🟢 [NotifyMe] Subscription attempt: ${email} -> variant ${variantId}`);

  try {
    // 1. Ensure the metaobject definition exists (idempotent, cached)
    const ensureDefinitionResult: EnsureDefinitionResult = await ensureBackInStockDefinition(shop);

    const admin = await getAdminClient(shop);
    const productGid = toProductGid(productId);
    const variantGid = toVariantGid(variantId);

    const handle = makeHandle(email, variantGid);
    console.log(`⚙️ [NotifyMe] Creating submission with handle: ${handle}`);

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
            { key: "display_title", value: displayTitle || email },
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
      const errorMessage = createData.errors.map((e) => e.message).join("; ");
      console.error(`🔴 ` + errorMessage);
      throw new Error(errorMessage);
    }

    const userErrors = createData.data?.metaobjectCreate?.userErrors ?? [];
    if (userErrors.length > 0) {
      const message = userErrors.map((e) => e.message).join("; ");
      console.error(`🔴 [NotifyMe] Create user errors: ${message}`);
      throw new Error(message);
    }

    const created = createData.data?.metaobjectCreate?.metaobject;
    console.log(`🟢 [NotifyMe] Subscription created: ${created?.id}`);

    return Response.json({
      success: true,
      message: "We will notify you when this item is back in stock.",
      id: created?.id,
    });
  } catch (err) {
    console.error("🔴 [NotifyMe] Error:", err);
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
