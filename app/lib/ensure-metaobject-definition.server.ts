
import { getAdminClient } from "./admin-api.server";

// The metaobject type identifier — must match /^[a-z][a-z0-9_]*$/
export const BACK_IN_STOCK_METAOBJECT_TYPE = "$app:back_in_stock_request";

// The fields we want in the definition
const BACK_IN_STOCK_FIELDS = [
  {
    key: "email",
    name: "Email",
    type: "single_line_text_field",
    required: true,
  },
  {
    key: "product",
    name: "Product",
    type: "product_reference",
    required: true,
  },
  {
    key: "variant",
    name: "Variant",
    type: "variant_reference",
    required: true,
  },
  {
    key: "notified",
    name: "Notified",
    type: "boolean",
    required: false,
  },
  {
    key: "created_at",
    name: "Created At",
    type: "date_time",
    required: false,
  },
  {
    key: "notified_at",
    name: "Notified At",
    type: "date_time",
    required: false,
  },
  {
    key: "display_title",
    name: "Display Title",
    type: "single_line_text_field",
    required: true,
  },
];

export interface EnsureDefinitionResult {
  created: boolean;
  alreadyExists: boolean;
  definitionId: string | null;
}

/*
    In-memory cache: shops for which we've already verified the definition
    during this server process lifetime. On Render free tier the process
    restarts periodically — the cache resets, and the next call will just
    hit Shopify once (query only, no create) and continue.
*/
const ensuredShops = new Set<string>();

export async function ensureBackInStockDefinition(
  shop: string,
  options: { force?: boolean } = {}
): Promise<EnsureDefinitionResult> {
  if (!options?.force && ensuredShops.has(shop)) {
    console.log(`[Metaobject] Definition for ${shop} already ensured in this process.`);
    return {
        created: false,
        definitionId: null,
        alreadyExists: true
    };
  }

  const admin = await getAdminClient(shop);

  // ---------------------------------------------------------------------------
  // Step 1: Check whether the definition already exists
  // ---------------------------------------------------------------------------
  const checkQuery = `#graphql
    query GetMetaobjectDefinition($type: String!) {
      metaobjectDefinitionByType(type: $type) {
        id
        type
        name
      }
    }
  `;

  console.log(`🟢 [Metaobject] Checking definition "${BACK_IN_STOCK_METAOBJECT_TYPE}" for ${shop}...`);

  const checkResponse = await admin.graphql(checkQuery, {
    variables: { type: BACK_IN_STOCK_METAOBJECT_TYPE },
  });

  const checkData = (await checkResponse.json()) as {
    data?: {
      metaobjectDefinitionByType?: { id: string; type: string; name: string } | null;
    };
    errors?: Array<{ message: string }>;
  };

  if (checkData.errors?.length) {
    const message = checkData.errors.map((e) => e.message).join("; ");
    console.error(`🔴 [Metaobject] Failed to check definition: ${message}`);
    throw new Error(`Failed to check metaobject definition: ${message}`);
  }

  const existing = checkData.data?.metaobjectDefinitionByType;

  if (existing?.id) {
    console.log(`🔴 [Metaobject] Definition already exists: ${existing.id}`);
    ensuredShops.add(shop);
    return {
        created: false,
        definitionId: existing.id,
        alreadyExists: false
    };
  }

  // ---------------------------------------------------------------------------
  // Step 2: Create the definition
  // ---------------------------------------------------------------------------
  console.log(`🟢 [Metaobject] Definition not found. Creating it...`);

  const createMutation = `#graphql
    mutation CreateMetaobjectDefinition($definition: MetaobjectDefinitionCreateInput!) {
      metaobjectDefinitionCreate(definition: $definition) {
        metaobjectDefinition {
          id
          type
          name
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
      definition: {
        name: "Back in Stock Request",
        type: BACK_IN_STOCK_METAOBJECT_TYPE,
        description:
          "Customer requests to be notified when a product variant is back in stock",
        // Used in the admin list view as a human-readable label
        displayNameKey: "email",
        access: {
          // Merchants (staff) can read/write entries in the admin
          admin: "MERCHANT_READ_WRITE",
          // Customers on the storefront should NOT see all requests
          storefront: "NONE",
        },
        fieldDefinitions: BACK_IN_STOCK_FIELDS,
      },
    },
  });

  const createData = (await createResponse.json()) as {
    data?: {
      metaobjectDefinitionCreate?: {
        metaobjectDefinition?: { id: string; type: string; name: string } | null;
        userErrors?: Array<{ field?: string[] | null; message: string; code?: string }>;
      };
    };
    errors?: Array<{ message: string }>;
  };

  if (createData.errors?.length) {
    const message = createData.errors.map((e) => e.message).join("; ");
    console.error(`🔴 [Metaobject] Top-level create errors: ${message}`);
    throw new Error(`Failed to create metaobject definition: ${message}`);
  }

  const userErrors = createData.data?.metaobjectDefinitionCreate?.userErrors ?? [];

  if (userErrors.length > 0) {
    // Idempotency fallback: if another process just created it concurrently,
    // Shopify may return TAKEN. Treat that as success.
    const taken = userErrors.some((e) => e.code === "TAKEN");
    if (taken) {
      console.warn(`🔴 [Metaobject] Definition appeared concurrently (TAKEN). Continuing.`);
      ensuredShops.add(shop);
      return {
        created: false,
        definitionId: null,
        alreadyExists: false
      };
    }

    const message = userErrors.map((e) => e.message).join("; ");
    console.error(`🔴 [Metaobject] User errors on create: ${message}`);
    throw new Error(`Metaobject definition create errors: ${message}`);
  }

  const definition = createData.data?.metaobjectDefinitionCreate?.metaobjectDefinition;
  console.log(`🟢 [Metaobject] Definition created successfully: ${definition?.id}`);
  console.log(`🟢 [Metaobject] Definition`, definition);

  ensuredShops.add(shop);
  return {
    created: true,
    definitionId: definition?.id ?? null,
    alreadyExists: false
  };
}
