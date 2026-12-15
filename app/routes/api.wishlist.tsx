
import type { Route } from "./+types/api.wishlist";
import { getAdminClient } from "../lib/admin-api.server";
//import { authenticate, unauthenticated, sessionStorage } from "../shopify.server";

import prisma from "../db.server";

import type {
    WishlistActionPayload,
    WishlistErrorResponse,
    WishlistGetResponse,
    WishlistMutationResponse,
} from "../types/wishlist"

const WISHLIST_METAFIELD_NAMESPACE = 'custom';
const WISHLIST_METAFIELD_KEY = 'wishlist_items';

type AdminGraphqlClient = {
    graphql: (
        query: string,
        options?: { variables?: Record<string, unknown>}
    ) => Promise<Response>;
}

async function getWishlistContext(request: Request) {

    try {
        await prisma.$queryRaw`SELECT 1`;
        const sessionsCount = await prisma.session.count();
        console.log("PRISMA_OK, sessionsCount:", sessionsCount);
    } catch (prismaError) {
        console.error("PRISMA_FAIL:", prismaError);
    }

    const sessions = await prisma.session.findMany({
        select: {
            id: true,
            shop: true,
            isOnline: true,
            scope: true,
            expires: true,
        },
    });
    console.log("DEBUG_SESSIONS:", JSON.stringify(sessions));

    try {
        // const session = await sessionStorage?.findSessionsByShop("doctordogg.myshopify.com");
        // console.error('46:', session);// +
    } catch(error) {
        console.error('48:', error);
        console.error("49: getWishlistContext error:", error instanceof Error ? error.stack : error);
    }

    let errorMessage: string | null = null;
    try {
        console.error('🟢 [Wishlist API]: 53: request: ', request);// +

        // https://shopify-react-m70s.onrender.com/auth?shop=doctordogg.myshopify.com
        // const { session } = await authenticate.public.appProxy(request);

        console.error('56:', request.url);
        const url = new URL(request.url);
        console.error('58:', url);// +

        // session.shop
        // const shop = session?.shop ?? url.searchParams.get("shop");
        const shop = url.searchParams.get("shop");

        console.error('🟢 [Wishlist API]: 61: shop: ', shop);// +

        const customerId = url.searchParams.get("logged_in_customer_id");
        console.error('63:', customerId);// +

        return { shop, customerId };
    } catch(error) {
        console.error("67: getWishlistContext error:", error );
        errorMessage = 'Error Status: ' + error?.status + ' | Error Status Text: ' + error?.statusText;

        if (error instanceof Response) {
            const bodyText = await error.clone().text().catch(() => "");
            console.error("71: getWishlistContext Response error:", error.status, error.statusText, bodyText);
        } else {
            console.error("73: getWishlistContext error:", error);
        }
    }

    return {
        shop: null,
        customerId: null,
        errorMessage: errorMessage + '',
    };
}

function toCustomerGrid(customerId: string): string {
    const cleanedCustomerId = customerId.trim();

    if (cleanedCustomerId.startsWith("gid://shopify/Customer")) {

        return cleanedCustomerId;
    }

    return `gid://shopify/Customer/${cleanedCustomerId}`;
}

function parseWishlistItems(rawValue: string | null | undefined): string[] {
    if(!rawValue) {
        return [];
    }

    try {
        const parsed: unknown = JSON.parse(rawValue);
        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed
            .map((item) => String(item).trim())
            .filter((item) => item.length > 0);
    } catch {
        return [];
    }
}

/*
async function getAdminClientOld(shop: string): Promise<AdminGraphqlClient> {
    const { admin } = await unauthenticated.admin(shop);
    return admin;
}
*/

async function fetchCustomerWishlist(
    admin: AdminGraphqlClient,
    customerGrid: string,
): Promise<string[]> {
    const query = `#graphql
        query GetCustomerWishlist($id: ID!, $namespace: String!, $key: String!) {
            customer(id: $id) {
                id
                metafield(namespace: $namespace, key: $key) {
                    value
                }
            }
        }
    `;

    let response;
    try {
        response = await admin.graphql(query, {
            variables: {
                id: customerGrid,
                namespace: WISHLIST_METAFIELD_NAMESPACE,
                key: WISHLIST_METAFIELD_KEY,
            }
        });
    } catch (error: any) {
        console.error("144: GRAPHQL_ERRORS_DETAIL:", JSON.stringify(error?.graphQLErrors ?? error, null, 2));
        throw error;
    }

    const data = (await response.json()) as {
        data?: {
            customer?: {
                metafield?: {
                    value?: string | null,
                } | null,
            } | null,
        };
        errors?: Array<{ message: string }>;
    };

    if(data?.errors?.length) {
        const error = data.errors.map((e) => e.message).join("; ");
        console.error("161:", error);
        throw new Error(error);
    }

    return parseWishlistItems(data.data?.customer?.metafield?.value);
}

async function saveCustomerWishlist(
    admin: AdminGraphqlClient,
    customerGrid: string,
    items: string[],
): Promise<string[]>
{
    const mutation = `#graphql
        mutation SetCustomerWishlist($metafields: [MetafieldsSetInput!]!) {
            metafieldsSet(metafields: $metafields) {
                metafields {
                    id
                    value
                }
                userErrors {
                    field
                    message
                }
            }
        }
    `;

    const response = await admin.graphql(mutation, {
        variables: {
            metafields: [
                {
                    ownerId: customerGrid,
                    namespace: WISHLIST_METAFIELD_NAMESPACE,
                    key: WISHLIST_METAFIELD_KEY,
                    type: "json",
                    value: JSON.stringify(items),
                }
            ]
        }
    });

    const data = (await response.json()) as {
        data?: {
            metafieldsSet?: {
                userErrors?: Array<{ field?: string[] | null; message: string}>,
            } | null,
        };
        errors?: Array<{ message: string }>;
    };

    if(data?.errors?.length) {
        const error = data.errors.map((e) => e.message).join("; ");
        console.error("214:", error);
        throw new Error(error);
    }

    const userErrors = data?.data?.metafieldsSet?.userErrors ?? [];

    if (userErrors.length > 0) {
        throw new Error(userErrors.map((e) => e.message).join("; "));
    }

    return items;
}

export async function loader({ request }: Route.LoaderArgs) {
    const { shop, customerId, errorMessage } = await getWishlistContext(request);

    if (!shop || !customerId) {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: errorMessage + '',
        }

        return Response.json(errorPayload);
    }

    try {
        const admin = await getAdminClient(shop);
        const items = await fetchCustomerWishlist(admin, toCustomerGrid(customerId));

        const payload: WishlistGetResponse = {
            hasErrors: false,
            items,
            isAuthenticated: true,
        }

        return Response.json(payload);
    } catch(error) {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: error instanceof Error ? error.message : "Failed to load wishlist",
        };

        console.error("257 loader error:", error);

        return Response.json(errorPayload, { status: 500 });
    }
}

export async function action({ request }: Route.ActionArgs) {
    if (request.method !== 'POST') {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: 'Method not allowed'
        };

        return Response.json(errorPayload, { status: 405 });
    }

    const { shop, customerId } = await getWishlistContext(request);

    if (!shop || !customerId) {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: 'Customer must be logged in to save Wishlist metafield',
        }

        return Response.json(errorPayload, { status: 401 });
    }

    let body: Partial<WishlistActionPayload>;

    try {
        body = await request.json();
    } catch(error) {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: error instanceof Error ? error.message : 'Invalid JSON body',
        }

        return Response.json(errorPayload, { status: 400 });
    }

    const productId = body.productId?.toString().trim();

    if (!productId) {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: 'ProductId is required',
        }

        return Response.json(errorPayload, { status: 400 });
    }

    try {
        const admin = await getAdminClient(shop);
        const customerGrid = toCustomerGrid(customerId);
        const currentItems = new Set(await fetchCustomerWishlist(admin, customerGrid));
        const mode = body?.action ?? 'toggle';

        let liked: boolean;

        switch(mode) {
            case 'add':
                currentItems.add(productId);
                liked = true;
                break;
            case 'remove':
                currentItems.delete(productId);
                liked = false;
                break;
            case 'toggle':
            default:
                if (currentItems.has(productId)) {
                    currentItems.delete(productId);
                    liked = false;
                } else {
                    currentItems.add(productId);
                    liked = true;
                }
                break;
        }

        const updatedItems = await saveCustomerWishlist(
            admin,
            customerGrid,
            Array.from(currentItems)
        );

        const successPayload: WishlistMutationResponse = {
            hasErrors: false,
            productId,
            liked,
            allItems: updatedItems,
        };

        return Response.json(successPayload);
    } catch(error) {
        const errorPayload: WishlistErrorResponse = {
            hasErrors: true,
            errorMessage: error instanceof Error ? error.message : "Failed to update wishlist",
        };

        return Response.json(errorPayload, { status: 500 });
    }
}
