
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { WishlistProvider } from './WishlistProvider';
import { WishListButton } from './WishListButton';
import { WishlistCounter } from './WishlistCounter';
import { WishlistPage } from './WishlistPage';

import './wishlist.css';

const WISHLIST_COUNTER_WRAPPER = 'wishlist-counter-wrapper';
const WISHLIST_PAGE_ROOT = 'MainContent';
const WISHLIST_PAGE_URL = '/pages/wishlist';

const appDiv = document.createElement('div');
appDiv.id = 'wishlist-app-root';
document.body.appendChild(appDiv);

const headerColumnRight = document.querySelector<HTMLElement>('.header__column--right');
let headerContainer: HTMLElement | null = null;
if (headerColumnRight && !document.querySelector('.' + WISHLIST_COUNTER_WRAPPER)) {
  headerContainer = document.createElement('div');
  headerContainer.className = WISHLIST_COUNTER_WRAPPER;
  headerColumnRight.prepend(headerContainer);
}

if (headerColumnRight && !document.querySelector('.auth-debug-link')) {
    const authLink = document.createElement('a');
    authLink.href = 'https://shopify-react-m70s.onrender.com/auth?shop=doctordogg.myshopify.com';
    authLink.className = 'auth-debug-link';
    authLink.textContent = '🔄 Authentication 🔄';
    authLink.style.marginLeft = '10px';
    authLink.style.fontSize = '12px';
    authLink.style.color = '#888';
    authLink.style.textDecoration = 'none';

    headerColumnRight.prepend(authLink);
}

const productCards = document.querySelectorAll<HTMLElement>('product-card[data-product-id]');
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

const isWishlistPage = window.location.pathname === WISHLIST_PAGE_URL;
let pageContainer: HTMLElement | null = null;
if (isWishlistPage) {
    pageContainer = document.getElementById(WISHLIST_PAGE_ROOT);
    if (!pageContainer) {
        pageContainer = document.createElement('div');
        pageContainer.id = WISHLIST_PAGE_ROOT;
        const mainContent = document.querySelector('main')
          || document.getElementById('MainContent')
          || document.body;
        mainContent.prepend(pageContainer);
    }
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

    {pageContainer && createPortal(<WishlistPage />, pageContainer)}
  </WishlistProvider>
);

//appRoot.unmount();
