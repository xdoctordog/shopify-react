
import { useContext, useEffect, useState, useMemo } from 'react';
import { WishlistContext } from './WishlistProvider';
import type { WishlistProduct } from './wishlist.types';

export function WishlistPage() {
    const context = useContext(WishlistContext);
    const [products, setProducts] = useState<WishlistProduct[]>([]);
    const [isFetching, setIsFetching] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const idsString = useMemo(() => {
        return context?.items.join(',') || '';
    }, [context?.items]);

    useEffect(() => {
        if (!idsString) {
            setProducts([]);
            return;
        }

        let isCancelled = false;
        setIsFetching(true);

        fetch('/apps/doctordogg/wishlist/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: idsString.split(',') }),
        })
        .then((res) => res.json())
        .then((data) => {
            if (isCancelled) {
                return;
            }
            if (data.hasErrors) {
                throw new Error(data.error);
            }
            setProducts(data.products || []);
        })
        .catch((err) => {
            if (!isCancelled) {
                setError(err.message);
            }
        })
        .finally(() => {
            if (!isCancelled) {
                setIsFetching(false);
            }
        });

        return () => {
            isCancelled = true;
        };
    }, [idsString]);

    if (!context?.isLoading && context?.items.length === 0) {
        return (
            <div className="wishlist-page__empty">
                <h1>Your Wishlist is Empty</h1>
                <p>You haven't added any items yet.</p>
                <a href="/collections/all" className="wishlist-page__btn">Start Shopping</a>
            </div>
        );
    }

    if (error) {
        return <div className="wishlist-page__error">Error loading products: {error}</div>;
    }

    return (
        <div className="wishlist-page">
            {(isFetching || context?.isLoading) ? (
                <div className="wishlist-page__loading">Loading your favorites...</div>
            ) : (
                <div className="wishlist-page__grid">
                    {products.map((product) => (
                        <div key={product.id} className="wishlist-card">
                            <a href={`/products/${product.handle}`} className="wishlist-card__link">
                                <div className="wishlist-card__image-wrap">
                                    {product.imageUrl ? (
                                        <img src={product.imageUrl} alt={product.imageAlt || product.title} />
                                    ) : (
                                        <div className="wishlist-card__no-image" />
                                    )}
                                </div>
                                <div className="wishlist-card__info">
                                    <h2 className="wishlist-card__title">{product.title}</h2>
                                    <p className="wishlist-card__price">
                                        {product.price} {product.currencyCode}
                                    </p>
                                </div>
                            </a>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
