
export interface WishlistState {
    items: string[];
    isLoading: boolean;
    isAuthenticated: boolean;
}

export type WishlistAction =
    | { type: "HYDRATE_LOCAL"; payload: { items: string[] } }
    | { type: "SYNCED_WITH_SERVER"; payload: { items: string[]; isAuthenticated: boolean } }
    | { type: "SYNCED_WITH_LOCALSTORAGE"; payload: { items: string[] } }
    | { type: "TOGGLE_OPTIMISTIC"; payload: string }
    | { type: "SET_LOADING"; payload: boolean }
    | { type: "REVERT"; payload: string };

export interface WishlistContextValue {
    items: string[];
    isLoading: boolean;
    toggleWishlist: (productId: string) => Promise<void>;
    isLiked: (productId: string) => boolean;
}

export interface WishlistProduct {
    id: string;
    title: string;
    handle: string;
    imageUrl: string | null;
    imageAlt: string | null;
    price: string;
    currencyCode: string;
}
