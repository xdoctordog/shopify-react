
export type WishlistActionMode = "toggle" | "add" | "remove";

export type WishlistActionPayload {
    productId: string;
    variantId?: string;
    guestId?: string;
    action?: WishlistActionMode;
}

export interface WishlistGetResponse {
    hasErrors: boolean;
    items: string[];
    isAuthenticated: boolean;
}

export interface WishlistMutationResponse {
    hasErrors: boolean;
    productId: string;
    liked: boolean;
    allItems: string[];
}

export interface WishlistErrorResponse {
    hasErrors: boolean;
    errorMessage: string;
}
