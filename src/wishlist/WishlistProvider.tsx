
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
        case 'INIT':
            return {
                ...state,
                items: action.payload.items,
                isAuthenticated: action.payload.isAuthenticated,
                isLoading: false,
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

    const stateRef = useRef(state);
    const externalItemsRaw = useSyncExternalStore(subscribe, getSnapshot);

    useLayoutEffect(() => {
        const localItems = externalItemsRaw ? JSON.parse(externalItemsRaw) : [];

        fetch(APPS_WISHLIST_URL)
            .then((response) => response.json())
            .then((data) => {
                if (data.isAuthenticated) {
                    dispatch({ type: 'INIT', payload: { items: data.items, isAuthenticated: data.isAuthenticated }});
                } else {
                    dispatch({ type: 'INIT', payload: { items: localItems, isAuthenticated: false }});
                }
            })
            .catch(() => {
                dispatch({ type: 'INIT', payload: { items: localItems, isAuthenticated: false }});
            })
    }, []);

    useEffect(() => {
        stateRef.current = state;
    }, [state]);

    useEffect(() => {
        if (!state.isAuthenticated && !state.isLoading && externalItemsRaw) {
            const items = JSON.parse(externalItemsRaw);
            dispatch({ type: 'INIT', payload: { items, isAuthenticated: false } });
        }
    }, [externalItemsRaw, state.isAuthenticated, state.isLoading]);

    const toggleWishlist = useCallback(async (productId: string) => {
        dispatch({ type: 'TOGGLE_OPTIMISTIC', payload: productId});

        const currentItems = stateRef.current.items;
        const newItems = currentItems.includes(productId)
            ? currentItems.filter((id) => id !== productId )
            : [ ...currentItems, productId ]
        ;

        localStorage.setItem(WISHLIST_ITEMS_KEY, JSON.stringify(newItems));

        if (stateRef.current.isAuthenticated) {
            try {
                const response = await fetch(APPS_WISHLIST_URL, {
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
    }, []);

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
