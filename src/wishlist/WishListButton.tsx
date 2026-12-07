
import { useContext, useId } from "react";
import { WishlistContext } from "./WishlistProvider";

interface WishlistButtonProps {
    productId: string;
};

export function WishListButton({ productId }: WishlistButtonProps) {
    const context = useContext(WishlistContext);
    const uniqueId = useId();

    if (!context) {
        return null;
    }

    const { isLiked, toggleWishlist } = context;
    const liked = isLiked(productId);

    return (
        <button
            className={`wishlist-button ${liked ? "active" : "" }`}
            onClick={() => toggleWishlist(productId)}
            aria-pressed={liked}
            aria-describedby={`wishlist-desc-${ uniqueId }`}
            title={ liked ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-label={liked ? "Remove from WishList" : "Add To WishList"}
            >
                <span id={`wishlist-desc-${ uniqueId }`} className="sr-only">
                    { liked ? 'Remove from wishlist' : 'Add to wishlist'}
                </span>
            <svg
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
            >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
        </button>
    );
}
