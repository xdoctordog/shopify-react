
import type { Route } from "./+types/api.test-admin";
import { getAdminClient } from "../lib/admin-api.server";

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");

  if (!shop) {
    console.error(`🔴 [Test Admin] Failed: Missing ?shop= attribute.`);
    return Response.json({ error: "Missing ?shop=..." }, { status: 400 });
  }

  console.log(`🔍 [Test Admin] Testing for shop: ${shop}`);

  try {
    const admin = await getAdminClient(shop);
    const response = await admin.graphql(`{ shop { name myshopifyDomain } }`);
    const data = await response.json();

    console.log(`🟢 [Test Admin] Response:`, JSON.stringify(data));

    return Response.json({ ok: true, data });
  } catch (err) {
    console.error(`🔴 [Test Admin] Failed:`, err);
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
