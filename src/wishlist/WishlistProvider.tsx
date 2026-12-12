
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
const APPS_WISHLIST_URL = '/apps/wishlist';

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

/*
async function handleToggleWishlistLogic(
    productId: string,
    dispatch: React.Dispatch<WishlistAction>,
    isAuthenticated: boolean
) {

}
*/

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
        if (!state.isLoading && !state.isAuthenticated) {
            window.localStorage.setItem(WISHLIST_ITEMS_KEY, JSON.stringify(state.items));
        }
    }, [state.items, state.isLoading, state.isAuthenticated]);

    useEffect(() => {
        /*
            Listen for changes in localStorage from OTHER browser tabs.
            We only dispatch an update if ALL of the following conditions are met:
        */
        if (
            /*
                1. The user is a guest (!state.isAuthenticated). For logged-in users,
                the server (Shopify Metafields) is the single source of truth.
                Syncing with localStorage here would overwrite cross-device data.
            */
            !state.isAuthenticated &&
            /*
                2. The initial server fetch is complete (!state.isLoading).
                This prevents a race condition where a background tab sync
                overwrites the state right before the primary fetch finishes.
            */
            !state.isLoading &&
            /*
                3. There is actually data in localStorage (externalItemsRaw).
                We need this check to avoid running JSON.parse(null) and crashing.
            */
            externalItemsRaw
        ) {
            const items = JSON.parse(externalItemsRaw);
            dispatch({ type: 'SYNCED_WITH_LOCALSTORAGE', payload: { items } });
        }
    }, [externalItemsRaw, state.isAuthenticated, state.isLoading]);

    const toggleWishlist = useCallback(async (productId: string) => {
        dispatch({ type: 'TOGGLE_OPTIMISTIC', payload: productId});

        if (state.isAuthenticated) {
            try {
                const response = await window.fetch(APPS_WISHLIST_URL, {
                    method: 'POST',
                    headers: { "Content-Type": "application/json"},
                    body: JSON.stringify({ productId, action: "toggle"}),
                });

                if(!response.ok) {
                    throw new Error("Failed to sync");
                }
            } catch(error) {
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
