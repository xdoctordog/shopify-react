
import { createRoot } from 'react-dom/client';
import { WishListButton } from './WishListButton';
import { WishlistCounter } from './WishlistCounter';
import { WishlistProvider } from './WishlistProvider';
import { createPortal } from 'react-dom';

import './wishlist.css';

const productCards = document.querySelectorAll<HTMLElement>('product-card[data-product-id]');
const headerColumnRight = document.querySelector<HTMLElement>('.header__column--right');

const WISHLIST_COUNTER_WRAPPER = 'wishlist-counter-wrapper';

const appDiv = document.createElement('div');
appDiv.id = 'wishlist-app-root';
document.body.appendChild(appDiv);

const productMounts = Array.from(productCards).map((productCard) => {
  const productId = productCard.dataset.productId;
  if (!productId || productCard.classList.contains('wishlist-mount')) {
    return null;
  }

  //productCard.style.position = 'relative';
  productCard.classList.add('wishlist-mount');

  const divContainer = document.createElement('div');
  divContainer.className = 'wishlist-button-wrapper';
  productCard.appendChild(divContainer);

  return { productId, container: divContainer };
}).filter(Boolean);

let headerContainer: HTMLElement | null = null;
if (headerColumnRight && !document.querySelector('.' + WISHLIST_COUNTER_WRAPPER)) {
  headerContainer = document.createElement('div');
  headerContainer.className = WISHLIST_COUNTER_WRAPPER;
  headerColumnRight.prepend(headerContainer);
}

const appRoot = createRoot(appDiv);
appRoot.render(
  <WishlistProvider>
    {productMounts.map((productMount) =>
      createPortal(
        <WishListButton productId={productMount!.productId} />,
        productMount!.container,
        productMount!.productId
      )
    )}

    {headerContainer && createPortal(<WishlistCounter />, headerContainer)}
  </WishlistProvider>
);

//appRoot.unmount();
