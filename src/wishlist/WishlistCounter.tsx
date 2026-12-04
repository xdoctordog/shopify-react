
import { useContext } from "react";
import { WishlistContext } from "./WishlistProvider";

export function WishlistCounter() {
    const context = useContext(WishlistContext);
    const count: number = context?.items.length || 0;

    return (
        <a href='/pages/wishlist' className='wishlist-counter' aria-label='Wishlist'>
            <svg
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
                className="wishlist-counter__icon"
            >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            { count > 0 && (
                <span className="wishlist-counter__badge">
                    {count}
                </span>
            )}
        </a>
    );
}
