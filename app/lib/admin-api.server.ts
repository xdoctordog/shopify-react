/*
Shared Admin API client for Shopify.
Uses a STATIC token from environment variables instead of Prisma/SQLite.

Why static:
  On Render's free tier, the SQLite database is wiped whenever the service
  restarts (which happens after ~15 minutes of inactivity). Any session-
  based auth (authenticate.public.appProxy / unauthenticated.admin) would
  then fail with "no session found" and return 500.

  For a single-store test app, a static Admin API token from env is simpler
  and works regardless of DB state.

*/

const API_VERSION = "2025-01";

// In-memory token cache (resets when the Render process restarts — that's fine)
let cachedToken: { token: string; expiresAt: number, scope?: string, expires_in?: number } | null = null;

async function getAccessToken(shop: string): Promise<string> {
  const clientId = process.env.SHOPIFY_API_KEY;
  const clientSecret = process.env.SHOPIFY_API_SECRET;

  if (!clientId || !clientSecret) {
    console.error("🔴 [Admin API] SHOPIFY_API_KEY / SHOPIFY_API_SECRET are not set.");
    throw new Error("SHOPIFY_API_KEY / SHOPIFY_API_SECRET are not set");
  }

  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    console.error("🔴 [Admin API] Token is expired: Proceeding...");
    //return cachedToken.token;
  }

  const shopifyAdminUrl = `https://${shop}/admin/oauth/access_token`;

  console.log(`🌐 [Admin API] Requesting new token from: ${shopifyAdminUrl}`);
  // Request a new token via Client Credentials Grant
  const response = await fetch(
    shopifyAdminUrl,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "client_credentials",
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text();
    const errorMessage = `Client credentials grant failed: ${response.status} ${text}`;
    console.error("🔴 " + errorMessage);
    throw new Error(errorMessage);
  }

  console.log(`🟢 [Admin API] Requesting new token finished successfully`);

  const data = (await response.json()) as {
    access_token: string;
    scope?: string;
    expires_in?: number;
  };

  console.log(`🟢 [Admin API] New token: `, data);

  cachedToken = {
    token: data.access_token,
    scope: data?.scope,
    expires_in: data?.expires_in,
    expiresAt: Date.now() + (data?.expires_in ?? 0) * 1000,
  };

  console.log(`🟢 [Admin API] New access token obtained for ${shop}`);

  return cachedToken.token;
}

export interface AdminGraphqlClient {
  graphql: (
    query: string,
    options?: {
        variables?: Record<string, unknown>
    },
  ) => Promise<Response>;
}

/**
 * Returns a lightweight Admin API client for the given shop domain.
 *
 * @param shop - Shopify shop domain, e.g. "doctordogg.myshopify.com"
 * @returns an object with a `.graphql(query, { variables })` method
 *
 * The returned `graphql` method always resolves to a Fetch `Response`.
 * Callers are responsible for calling `.json()` on it and checking
 * `data.errors` and `userErrors` on the parsed payload.
 */
export async function getAdminClient(shop: string): Promise<AdminGraphqlClient> {
  const token = process.env.SHOPIFY_ADMIN_API_TOKEN;

  const newToken = await getAccessToken(shop);

  if (!token) {
    console.error(
      "🔴 [Admin API] SHOPIFY_ADMIN_API_TOKEN is not set. " +
      "Set it in Render -> Environment."
    );
    throw new Error("SHOPIFY_ADMIN_API_TOKEN is not set");
  }

  // Pin the API version in one place. Change it here if you want to upgrade.
  // Must be a Shopify-supported stable version (YYYY-MM).
  const API_VERSION = "2025-01";

  return {
    graphql: async (
      query: string,
      options?: {
        variables?: Record<string, unknown>
      },
    ) => {
      const url = `https://${shop}/admin/api/${API_VERSION}/graphql.json`;

      console.log(`🌐 [Admin API] → ${shop} (query length: ${query.length})`);

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": newToken,
        },
        body: JSON.stringify({
          query,
          variables: options?.variables,
        }),
      });

      console.log(`🌐 [Admin API] ← ${shop} (status: ${response.status})`);

      return response;
    },
  };
}
