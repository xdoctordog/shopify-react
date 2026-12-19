
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import crypto from "node:crypto";
import { getAdminClient } from "../lib/admin-api.server";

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

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch (err) {
      console.error("🔴 [Webhook] invalid JSON:", err);
      return new Response("Invalid JSON", { status: 400 });
    }
    console.log(`📦 payload:`, JSON.stringify(payload));

    if (topic === "inventory_levels/update") {
      const { inventory_item_id, location_id, available } = payload as {
        inventory_item_id: number;
        location_id: number;
        available: number;
      };
      console.log(`📊 inventory_item_id=${inventory_item_id} location=${location_id} available=${available}`);
    }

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
