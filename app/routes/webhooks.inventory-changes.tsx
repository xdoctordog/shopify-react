
import crypto from "node:crypto";
import type { ActionFunctionArgs } from "react-router";
import { getAdminClient } from "../lib/admin-api.server";

const BACK_IN_STOCK_TYPE = "$app:back_in_stock_request";
const INVENTORY_LEVELS_TOPIC = "inventory_levels/update";

const DEBUG_FALLBACK_EMAIL = "dmitriy.marozau@gmail.com";

// ============================================================
// HMAC verification
// ============================================================
function verifyHmac(rawBody: string, hmacHeader: string, secret: string): boolean {
  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const a = Buffer.from(digest);
  const b = Buffer.from(hmacHeader);
  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}

// ============================================================
// Email sending
// ============================================================
async function sendRestockEmail(params: {
  to: string;
  productTitle: string;
  variantTitle: string;
  productUrl: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;

  const subject = `${params.productTitle} is back in stock`;
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; color: #1a1a2e;">
      <h2 style="margin: 0 0 16px;">Good news — it's back!</h2>
      <p style="margin: 0 0 12px; color: #4a5568;">The item you were waiting for is available again:</p>
      <div style="background: #f4f5f9; padding: 16px; border-radius: 8px; margin: 0 0 16px;">
        <div style="font-weight: 600;">${escapeHtml(params.productTitle)}</div>
        ${params.variantTitle && params.variantTitle !== "Default Title"
          ? `<div style="font-size: 13px; color: #6b7280; margin-top: 4px;">${escapeHtml(params.variantTitle)}</div>`
          : ""}
      </div>
      <a href="${params.productUrl}"
         style="display: inline-block; background: #16213e; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600;">
        Shop now
      </a>
      <p style="margin: 24px 0 0; font-size: 12px; color: #9ca3af;">
        You're receiving this because you asked to be notified when this item came back in stock.
      </p>
    </div>
  `;

  console.log(`📧 [MOCK EMAIL] To: ${params.to}`);
  console.log(`📧 [MOCK EMAIL] Subject: ${subject}`);
  console.log(`📧 [MOCK EMAIL] Product: ${params.productTitle} / ${params.variantTitle}`);
  console.log(`📧 [MOCK EMAIL] URL: ${params.productUrl}`);

  // Fallback if Resend isn't configured — log to Render logs
  if (!apiKey || !from) {
    return;
  }

  const sendTo = async (recipient: string): Promise<void> => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ from, to: recipient, subject, html }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Resend failed (${response.status}): ${err}`);
    }
  };

  try {
    await sendTo(params.to);
    console.log(`🟢 [Email] Sent to ${params.to}`);
    return;
  } catch (primaryErr) {
    console.warn(`🟡 [Email] Failed to send to ${params.to}:`, primaryErr);

    // If the subscriber IS the debug email — no point retrying the same address
    if (params.to === DEBUG_FALLBACK_EMAIL) {
      throw primaryErr;
    }

    // 2) Fallback attempt — to the developer's email so the rest of the
    // pipeline can be verified during testing.
    // 🚧 DEBUG-ONLY: remove this block once Resend's sending domain is
    // verified and primary delivery works reliably.
    console.warn(`🟡 [Email] Falling back to debug recipient ${DEBUG_FALLBACK_EMAIL}`);
    await sendTo(DEBUG_FALLBACK_EMAIL);
    console.log(`🟢 [Email] Fallback sent to ${DEBUG_FALLBACK_EMAIL}`);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ============================================================
// Shopify helpers
// ============================================================
type Admin = Awaited<ReturnType<typeof getAdminClient>>;

async function findVariantByInventoryItem(
  admin: Admin,
  inventoryItemId: number,
): Promise<{
  variantGid: string;
  variantTitle: string;
  productTitle: string;
  productHandle: string;
} | null> {

  console.log(`🔵 [Restock] findVariantByInventoryItem admin: `, admin);
  console.log(`🔵 [Restock] findVariantByInventoryItem inventoryItemId: `, inventoryItemId);

  const query = `#graphql
    query GetVariantByInventoryItem($id: ID!) {
      inventoryItem(id: $id) {
        variant {
          id
          title
          product { title handle }
        }
      }
    }
  `;

  const response = await admin.graphql(query, {
    variables: { id: `gid://shopify/InventoryItem/${inventoryItemId}` },
  });

  const data = (await response.json()) as {
    data?: {
      inventoryItem?: {
        variant?: {
          id: string;
          title: string;
          product: { title: string; handle: string };
        };
      };
    };
    errors?: Array<{ message: string }>;
  };

  console.log(`🔵 [Restock] findVariantByInventoryItem data: `, data);

  if (data.errors?.length) {
    throw new Error(data.errors.map((e) => e.message).join("; "));
  }

  const variant = data.data?.inventoryItem?.variant;

  console.log(`🔵 [Restock] findVariantByInventoryItem variant: `, variant);

  if (!variant) {
    return null;
  }

  const responseObject = {
    variantGid: variant.id,
    variantTitle: variant.title,
    productTitle: variant.product.title,
    productHandle: variant.product.handle,
  };

  console.log(`🔵 [Restock] findVariantByInventoryItem responseObject: `, responseObject);

  return responseObject;
}

interface RawSubscription {
  id: string;
  email: string;
  fields: Array<{ key: string; value: string }>;
}

async function findUnnotifiedSubscriptions(
  admin: Admin,
  variantGid: string,
): Promise<RawSubscription[]> {
  const matches: RawSubscription[] = [];
  let cursor: string | null = null;
  let hasNextPage = true;

  console.log(`🔵 [Restock] findUnnotifiedSubscriptions variantGid: `, variantGid);

  while (hasNextPage) {
    const query = `#graphql
      query ListSubscriptions($type: String!, $cursor: String) {
        metaobjects(type: $type, first: 250, after: $cursor) {
          nodes { id fields { key value } }
          pageInfo { hasNextPage endCursor }
        }
      }
    `;

    console.log(`🔵 [Restock] findUnnotifiedSubscriptions admin.graphql(query): `);

    const response = await admin.graphql(query, {
      variables: { type: BACK_IN_STOCK_TYPE, cursor },
    });

    const data = (await response.json()) as {
      data?: {
        metaobjects?: {
          nodes?: Array<{ id: string; fields: Array<{ key: string; value: string }> }>;
          pageInfo?: { hasNextPage: boolean; endCursor: string | null };
        };
      };
      errors?: Array<{ message: string }>;
    };

    console.log(`🔵 [Restock] findUnnotifiedSubscriptions data: `, data);
    console.log(`🔵 [Restock] findUnnotifiedSubscriptions data.errors?.length: `, data.errors?.length);

    if (data.errors?.length) {
      throw new Error(data.errors.map((e) => e.message).join("; "));
    }

    const metaobjects = data.data?.metaobjects;
    console.log(`🔵 [Restock] findUnnotifiedSubscriptions metaobjects: `, metaobjects);

    if (!metaobjects) {
      throw new Error("Shopify did not return metaobjects");
    }

    const nodes = metaobjects.nodes ?? [];
    for (const node of nodes) {
      const byKey = Object.fromEntries(node.fields.map((f) => [f.key, f.value]));
      if (byKey.notified !== "true" && byKey.variant === variantGid && byKey.email) {
        matches.push({ id: node.id, email: byKey.email, fields: node.fields });
      }
    }

    console.log(`🔵 [Restock] findUnnotifiedSubscriptions matches: `, matches);

    const pageInfo = metaobjects.pageInfo;
    console.log(`🔵 [Restock] findUnnotifiedSubscriptions pageInfo: `, pageInfo);

    if (!pageInfo) {
      throw new Error("Shopify did not return metaobject pagination information");
    }

    hasNextPage = pageInfo.hasNextPage;
    console.log(`🔵 [Restock] findUnnotifiedSubscriptions hasNextPage: `, hasNextPage);

    if (hasNextPage && !pageInfo.endCursor) {
      throw new Error("Shopify indicated another metaobject page but returned no cursor");
    }

    cursor = pageInfo.endCursor;
    console.log(`🔵 [Restock] findUnnotifiedSubscriptions cursor: `, cursor);
  }

  return matches;
}

async function markNotified(admin: Admin, sub: RawSubscription): Promise<void> {
  // metaobjectUpdate REPLACES all fields — send the full set, modified.
  const now = new Date().toISOString();
  const updatedFields = sub.fields.map((f) => {
    if (f.key === "notified") return { key: "notified", value: "true" };
    if (f.key === "notified_at") return { key: "notified_at", value: now };
    return f;
  });

  // If notified_at wasn't in fields (field missing or definition lacks it),
  // append. If the definition doesn't have this field, metaobjectUpdate will
  // return a userError — visible in logs.
  if (!updatedFields.some((f) => f.key === "notified_at")) {
    updatedFields.push({ key: "notified_at", value: now });
  }

  const mutation = `#graphql
    mutation UpdateMetaobject($id: ID!, $metaobject: MetaobjectUpdateInput!) {
      metaobjectUpdate(id: $id, metaobject: $metaobject) {
        metaobject { id }
        userErrors { field message code }
      }
    }
  `;

  const response = await admin.graphql(mutation, {
    variables: { id: sub.id, metaobject: { fields: updatedFields } },
  });

  const data = (await response.json()) as {
    data?: { metaobjectUpdate?: { userErrors?: Array<{ message: string }> } };
    errors?: Array<{ message: string }>;
  };

  if (data.errors?.length) {
    throw new Error(data.errors.map((e) => e.message).join("; "));
  }

  const userErrors = data.data?.metaobjectUpdate?.userErrors ?? [];
  if (userErrors.length > 0) {
    throw new Error(userErrors.map((e) => e.message).join("; "));
  }
}

// ============================================================
// Background processing (fire-and-forget after 200 response)
// ============================================================
async function processInventoryChange(shop: string, inventoryItemId: number): Promise<void> {
  console.log(`⚙️ [Restock] Processing restock for inventory_item_id=${inventoryItemId}`);

  const admin = await getAdminClient(shop);

  console.log(`⚙️ [Restock] processInventoryChange admin:`, admin);

  const variantInfo = await findVariantByInventoryItem(admin, inventoryItemId);

  console.log(`⚙️ [Restock] processInventoryChange variantInfo:`, variantInfo);

  if (!variantInfo) {
    console.warn(`🟡 [Restock] Variant not found for inventory_item_id=${inventoryItemId}`);
    return;
  }

  console.log(`🔵 [Restock] Variant "${variantInfo.variantTitle}" of "${variantInfo.productTitle}"`);

  const subscriptions = await findUnnotifiedSubscriptions(admin, variantInfo.variantGid);
  console.log(`📋 [Restock] Found ${subscriptions.length} unnotified subscription(s)`);
  console.log(`⚙️ [Restock] processInventoryChange subscriptions:`, subscriptions);

  if (subscriptions.length === 0) {
    console.log(`⏭️ [Restock] Nothing to send`);
    return;
  }

  const variantNumeric = variantInfo.variantGid.split("/").pop();
  const productUrl = `https://${shop}/products/${variantInfo.productHandle}?variant=${variantNumeric}`;
  console.log(`⚙️ [Restock] processInventoryChange productUrl:`, productUrl);

  let sent = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    try {
      await sendRestockEmail({
        to: sub.email,
        productTitle: variantInfo.productTitle,
        variantTitle: variantInfo.variantTitle,
        productUrl,
      });
      await markNotified(admin, sub);
      sent++;
      console.log(`🟢 [Restock] Notified ${sub.email}`);
    } catch (err) {
      failed++;
      console.error(`🔴 [Restock] Failed to notify ${sub.email}:`, err);
    }
  }

  console.log(`🟢 [Restock] Done: sent=${sent}, failed=${failed}`);
}

// ============================================================
// Webhook handler
// ============================================================
export const action = async ({ request }: ActionFunctionArgs) => {

  try {
    const secret = process.env.SHOPIFY_API_SECRET;
    if (!secret) {
      console.error("🔴 [Webhook] SHOPIFY_API_SECRET is not set");
      return new Response("Server misconfigured", { status: 500 });
    }

    // ⚠️ CRITICAL: read raw body BEFORE any JSON parsing.
    // HMAC is computed over the exact bytes Shopify sent.
    const rawBody = await request.text();
    const hmac = request.headers.get("X-Shopify-Hmac-Sha256") ?? "";
    const topic = request.headers.get("X-Shopify-Topic") ?? "";
    const shop = request.headers.get("X-Shopify-Shop-Domain") ?? "";
    const webhookId = request.headers.get("X-Shopify-Webhook-Id") ?? "";

    console.log(`🔍 [Webhook] incoming: hmac=${hmac} rawBody=${rawBody}`);
    console.log(`🔍 [Webhook] incoming: hmac=${hmac}`);
    console.log(`🔍 [Webhook] incoming: topic=${topic} shop=${shop} id=${webhookId} `);

    if (!hmac) {
      console.warn("🟡 [Webhook] missing X-Shopify-Hmac-Sha256");
      return new Response("Missing HMAC", { status: 401 });
    }

    if (!verifyHmac(rawBody, hmac, secret)) {
      console.warn("🟡 [Webhook] HMAC mismatch");
      return new Response("Invalid HMAC", { status: 401 });
    }

    if (topic !== INVENTORY_LEVELS_TOPIC) {
      console.log(`⏭️ [Webhook] Ignoring topic: ${topic}`);
      return new Response("Ignored", { status: 200 });
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch (err) {
      console.error("🔴 [Webhook] invalid JSON:", err);
      return new Response("Invalid JSON", { status: 400 });
    }
    console.log(`📦 payload:`, JSON.stringify(payload));

    const { inventory_item_id, location_id, available } = payload as {
      inventory_item_id: number;
      location_id: number;
      available: number;
    };
    console.log(`📊 inventory_item_id=${inventory_item_id} location=${location_id} available=${available}`);
    // Only act when the item is actually available
    if (typeof available !== "number" || available <= 0) {
      console.log(`⏭️ [Webhook] available=${available} — no action`);
      return new Response("OK", { status: 200 });
    }

    // Fire-and-forget: respond 200 immediately (Shopify requires < 5s),
    // process in the background. If the background fails, we see it in logs;
    // the subscription remains notified=false so a subsequent webhook (or
    // manual retry) can try again.
    processInventoryChange(shop, inventory_item_id).catch((err) => {
      console.error("🔴 [Webhook] Background processing failed:", err);
    });

    return new Response("OK", { status: 200 });
  } catch (err) {
    console.error(`🔴 [Webhook] uncaught error:`, err);
    if (err instanceof Response) {
      console.error(`🔴 [Webhook] Response status: ${err.status}`);
      console.error(`🔴 [Webhook] Response body:`, await err.clone().text());
    }
    throw err;
  }
};
