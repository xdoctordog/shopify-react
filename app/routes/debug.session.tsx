
/*
Debug endpoint.

Security:
  - Requires header `X-Debug-Token: <DEBUG_SESSION_SECRET>`
  - Returns 404 (not 401) on mismatch — does not reveal that the endpoint exists
  - Logs every access attempt with the header value (truncated) to Render logs
  - No caching (Cache-Control: no-store) — token must not end up in CDN

Why it's still not "secure":
  - The secret travels in a header (visible in browser DevTools if you access via browser)
  - Anyone with the secret can read ALL tokens
  - No rate limiting
  → Treat as temporary. Delete immediately after use.
*/
import { prisma } from "../db.server";
import type { Route } from "./+types/debug.session";

function notFound(): Response {
  // Same response as "route does not exist" — does not reveal endpoint presence
  return new Response(JSON.stringify({ error: "Not found" }), {
    status: 404,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  const secret = process.env.DEBUG_SESSION_SECRET;
  const provided = request.headers.get("X-Debug-Token");

  // Log every attempt — even failed ones — so you can spot unauthorized probing
  console.log(
    `🔍 [Debug Session] attempt, provided=${provided ? provided.slice(0, 6) + "…" : "(none)"}`
  );

  // If env var is not set, endpoint behaves as if it doesn't exist
  if (!secret) {
    console.warn("🟡 [Debug Session] DEBUG_SESSION_SECRET is not set — endpoint disabled");
    return notFound();
  }

  // Strict equality: value must match exactly
  if (provided !== secret) {
    console.warn("❌ [Debug Session] DEBUG_SESSION_SECRET is not the same as provided — endpoint disabled");
    return notFound();
  }

  // Authorized — dump sessions
  const sessions = await prisma.session.findMany();

  console.log(`🟢 [Debug Session] authorized access, returning ${sessions.length} sessions`);

  return Response.json(
    {
      count: sessions.length,
      sessions: sessions.map((s) => ({
        id: s.id,
        shop: s.shop,
        accessToken: s.accessToken,
        scope: s.scope,
        isOnline: s.isOnline,
        expires: s.expires,
        onlineAccessInfo: s.onlineAccessInfo,
      })),
    },
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    }
  );
}
