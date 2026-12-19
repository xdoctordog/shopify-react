
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {

  try {

    console.log("🔔 [Webhook] secret process:", process);

    console.log("🔔 [Webhook] secret process.env.SHOPIFY_API_SECRET:", process.env.SHOPIFY_API_SECRET, "length:", process.env.SHOPIFY_API_SECRET?.length);

    const { topic, shop, payload } = await authenticate.webhook(request);

    console.log(`🔔 [Webhook] ${topic} for ${shop}`);
    console.log("📦 [Webhook] payload:", JSON.stringify(payload));

    if (topic !== "INVENTORY_LEVELS_UPDATE") {
      return new Response("Ignored", { status: 200 });
    }

    const { inventory_item_id, location_id, available } = payload as {
      inventory_item_id: number;
      location_id: number;
      available: number;
    };

    console.log(
      `📊 [Webhook] inventory_item_id=${inventory_item_id}, location=${location_id}, available=${available}`
    );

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
