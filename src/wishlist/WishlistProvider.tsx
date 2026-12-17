
import React, {
    createContext,
    useReducer,
    useMemo,
    useCallback,
    useRef,
    useEffect,
    useLayoutEffect,
    useSyncExternalStore,
    ReactNode,
} from "react";

import type { WishlistState, WishlistAction, WishlistContextValue } from "./wishlist.types.ts";

const WISHLIST_ITEMS_KEY = 'wishlist_items';
const APPS_WISHLIST_URL = '/apps/doctordogg/wishlist';

const getSnapshot = () => localStorage.getItem(WISHLIST_ITEMS_KEY);

const subscribe = (callback: () => void) => {
    window.addEventListener("storage", callback);
    return () => window.removeEventListener("storage", callback);
};

const initialState: WishlistState = {
    items: [],
    isLoading: true,
    isAuthenticated: false,
};

// Content-based equality check for string arrays.
// JSON.parse always returns a new array reference even if the content is
// identical. Object.is() would therefore report a "change" on every render.
// This helper compares by content, not by reference, so we can skip
// unnecessary state updates and re-renders.
function areItemsEqual(a: string[], b: string[]): boolean {
    if (a.length !== b.length) {
        return false;
    }
    return a.every((id, index) => id === b[index]);
}

function wishlistReducer(state: WishlistState, action: WishlistAction): WishlistState {
    switch(action.type){
        case 'HYDRATE_LOCAL':
            return {
                ...state,
                items: action.payload.items,
                isAuthenticated: false,
                isLoading: true,
            };
        case 'SYNCED_WITH_SERVER':
            return {
                ...state,
                items: action.payload.items,
                isAuthenticated: action.payload.isAuthenticated,
                isLoading: false,
            };
        case 'SYNCED_WITH_LOCALSTORAGE':
            if (areItemsEqual(state.items, action.payload.items)) {
                return state;
            }
            return {
                ...state,
                items: action.payload.items,
            };
        case 'TOGGLE_OPTIMISTIC':
            const isItemInList = state.items.includes(action.payload);
            return {
                ...state,
                items: isItemInList
                    ? state.items.filter((id) => id !== action.payload)
                    : [...state.items, action.payload]
            };
        case 'REVERT':
            return {
                ...state,
                items: state.items.includes(action.payload)
                    ? state.items.filter((id) => id !== action.payload)
                    : [...state.items, action.payload],
            };
        case 'SET_LOADING':
            return { ...state, isLoading: action.payload };
        default:
            return state;
    }
};

export const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
    const [state, dispatch] = useReducer(wishlistReducer, initialState);

    const externalItemsRaw = useSyncExternalStore(subscribe, getSnapshot);

    useLayoutEffect(() => {
        const localItems = externalItemsRaw ? JSON.parse(externalItemsRaw) : [];
        dispatch({ type: 'HYDRATE_LOCAL', payload: { items: localItems } });

        window.fetch(APPS_WISHLIST_URL)
            .then((response) => response.json())
            .then((data) => {
                const isAuthenticated = data.isAuthenticated || false;
                const freshLocalRaw = localStorage.getItem(WISHLIST_ITEMS_KEY);
                const freshLocalItems = freshLocalRaw ? JSON.parse(freshLocalRaw) : [];

                dispatch({
                    type: 'SYNCED_WITH_SERVER',
                    payload: {
                        items: (isAuthenticated) ? (data.items || []) : freshLocalItems,
                        isAuthenticated: isAuthenticated || false
                    }
                });
            })
            .catch((error) => {
                console.error("Failed to fetch server wishlist. Using local data.", error);
                const freshLocalRaw = localStorage.getItem(WISHLIST_ITEMS_KEY);
                const freshLocalItems = freshLocalRaw ? JSON.parse(freshLocalRaw) : [];
                dispatch({
                    type: 'SYNCED_WITH_SERVER',
                    payload: {
                        items: freshLocalItems,
                        isAuthenticated: false
                    }
                });
            })
    }, []);

    useEffect(() => {
        if (state.isLoading) {
            return;
        }

        const nextRaw = JSON.stringify(state.items);
        const currentRaw = window.localStorage.getItem(WISHLIST_ITEMS_KEY);

        if (nextRaw === currentRaw) {
            return;
        }

        console.log('142: window.localStorage.setItem(): ', nextRaw);
        window.localStorage.setItem(WISHLIST_ITEMS_KEY, nextRaw);
    }, [state.items, state.isLoading, state.isAuthenticated]);

    useEffect(() => {
        /*
            1. There is actually data in localStorage (externalItemsRaw).
            We need this check to avoid running JSON.parse(null) and crashing.
        */
        if (state.isLoading) {
            return;
        }
        /*
            Listen for changes in localStorage from OTHER browser tabs.
        */
        const currentRaw = window.localStorage.getItem(WISHLIST_ITEMS_KEY);
        if(!currentRaw) {
            return;
        }
        const currentItems = JSON.parse(currentRaw);
        // Pre-dispatch check — only call dispatch when data differs.
        if (areItemsEqual(currentItems, state.items)) {
            return;
        }
        console.log('179: SYNCED_WITH_LOCALSTORAGE: ', currentItems);
        dispatch({ type: 'SYNCED_WITH_LOCALSTORAGE', payload: { items: currentItems } });
    }, [externalItemsRaw, state.isLoading]);

    const toggleWishlist = useCallback(async (productId: string) => {
        dispatch({ type: 'TOGGLE_OPTIMISTIC', payload: productId});

        if (state.isAuthenticated) {
            try {
                const response = await window.fetch(APPS_WISHLIST_URL, {
                    method: 'POST',
                    headers: { "Content-Type": "application/json"},
                    body: JSON.stringify({ productId, action: "toggle"}),
                });
                console.log('195: fetch(APPS_WISHLIST_URL): productId: ', productId);

                if(!response.ok) {
                    console.log('198: Failed to sync: productId: ', productId);
                    throw new Error("Failed to sync");
                }
            } catch(error) {
                console.log('200: REVERT: ', productId);
                dispatch({ type: "REVERT", payload: productId });
            }
        }
    }, [state.isAuthenticated]);

    const value = useMemo(
        () => ({
            items: state.items,
            isLoading: state.isLoading,
            toggleWishlist,
            isLiked: (id: string) => state.items.includes(id),
        }),
        [state.items, state.isLoading, toggleWishlist]
    );

    return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
