
export interface WishlistState {
    items: string[];
    isLoading: boolean;
    isAuthenticated: boolean;
}

export type WishlistAction =
    | { type: "INIT"; payload: { items: string[], isAuthenticated: boolean }}
    | { type: "TOGGLE_OPTIMISTIC"; payload: string }
    | { type: "SET_LOADING"; payload: boolean }
    | { type: "REVERT"; payload: boolean };

export interface WishlistContextValue {
    items: string[];
    isLoading: boolean;
    toggleWishlist: (productId: string) => Promise<void>;
    isLiked: (productId: string) => boolean;
}
