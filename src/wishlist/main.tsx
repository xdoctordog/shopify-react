
import { createRoot } from 'react-dom/client';
import { WishListButton } from './WishListButton';
import { WishlistCounter } from './WishlistCounter';
import { WishlistProvider } from './WishlistProvider';

import './wishlist.css';

const productCards = document.querySelectorAll<HTMLElement>('product-card[data-product-id]');

productCards.forEach((productCard) => {
    const productId = productCard?.dataset?.productId;
    if (!productId || productCard.classList.contains('wishlist-mount')) {
        return;
    }

    const divContainer = document.createElement('div');
    divContainer.className = 'wishlist-button-wrapper';

    productCard.appendChild(divContainer);
    // productCard.style.position = 'relative';
    productCard.classList.add('wishlist-mount');

    const root = createRoot(divContainer);
    root.render(
        <WishlistProvider>
            <WishListButton productId={productId} />
        </WishlistProvider>
    );

    // root.unmount();
});

const headerColumnRight = document.querySelectorAll<HTMLElement>('.header__column--right');

const WISHLIST_COUNTER_WRAPPER = 'wishlist-counter-wrapper';

if (headerColumnRight.length > 0) {
    const existingCounter = document.querySelectorAll<HTMLElement>('.' + WISHLIST_COUNTER_WRAPPER);
    if (existingCounter.length === 0) {
        const headerContainer: HTMLElement = document.createElement('div');
        headerContainer.className = WISHLIST_COUNTER_WRAPPER;
        headerColumnRight[0].prepend(headerContainer);

        const headerRoot = createRoot(headerContainer);
        headerRoot.render(
            <WishlistCounter />
        );
    } else {
        console.log('existingCounter is added already');
    }
} else {
    console.log('headerColumnRight is missed');
}
