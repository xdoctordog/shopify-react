import { createRoot, type Root } from 'react-dom/client';
import RestockNotification from './RestockNotification';
import { subscribe } from './subscribe';
import type { ProductData, Variant } from './readProductData';

import './restock-notification.css';

const CART_FORM_SELECTOR = 'form[action*="/cart/add"]';
const VARIANT_INPUT_SELECTOR = 'input[name="id"]';
const POLL_INTERVAL_MS = 200;

export function mountRestock(product: ProductData): void {
  const form = document.querySelector<HTMLFormElement>(CART_FORM_SELECTOR);
  if (!form) {
    console.warn('🟡 [Restock] Cart form not found — cannot mount');
    return;
  }

  const variantInput = form.querySelector<HTMLInputElement>(VARIANT_INPUT_SELECTOR);
  if (!variantInput) {
    console.warn('🟡 [Restock] Variant input not found');
    return;
  }

  const mount = document.createElement('div');
  mount.className = 'restock-mount';

  form.insertAdjacentElement('afterend', mount);


  const root = createRoot(mount);

  // Fallback: poll the hidden input (covers older/custom themes)
  let lastId: string | null = null;

  // Always read the CURRENT input value from the form — never cache the
  // element reference, because a theme may replace the <input> when variants
  // are re-rendered. A stale reference would read from a detached node.
  const readCurrentVariantId = (): string | null =>
    form.querySelector<HTMLInputElement>(VARIANT_INPUT_SELECTOR)?.value ?? null;

  const renderForVariant = (variantId: string): void => {
    if (!variantId || variantId === lastId) {
        return;
    }

    lastId = variantId;

    const variant = product.variants.find(
      (v) => String(v.id) === String(variantId),
    );
    const shouldShow = !!variant && variant.available === false;


    console.log("⚙️ <RestockNotification> product: ", product);
    console.log("⚙️ <RestockNotification> variantId: ", variantId);

    // Render null (rather than unmount) when hidden — keeps the root alive
    // and preserves form state if the user re-selects an unavailable variant.
    // `key={variantId}` resets state on actual variant change.
    root.render(
      shouldShow ? (
        <RestockNotification
          key={variantId}
          productId={String(product.id)}
          productTitle={product.title}
          variantId={variantId}
          onSubscribe={(input) =>
            subscribe(input, {
              productId: String(product.id),
              productTitle: product.title,
            })
          }
        />
      ) : null,
    );
  };

  // Initial state
  const initialId = readCurrentVariantId();
  if (initialId) {
    renderForVariant(initialId);
  }

  // ─── Layer 1: Dawn 2.0+ custom event (instant) ──────────────────────────
  const onVariantChange = (e: Event): void => {
    const detail = (e as CustomEvent<{ variant?: Variant }>).detail;
    const next = detail?.variant?.id
      ? String(detail.variant.id)
      : readCurrentVariantId();
    if (next) {
        renderForVariant(next);
    }
  };
  document.addEventListener('variant:change', onVariantChange);

  // ─── Layer 2: MutationObserver ──────────────────────────────────────────
  // Catches:
  //   • childList/subtree — theme replaced <input name="id"> or re-rendered form
  //   • attributes + attributeFilter: ['value'] — theme called setAttribute('value', ...)
  // Does NOT catch: `input.value = "..."` (property mutation) — that's Layer 3.
  const observer = new MutationObserver(() => {
    const current = readCurrentVariantId();
    if (current) {
        renderForVariant(current);
    }
  });
  observer.observe(form, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['value'],
  });

  // ─── Layer 3: polling fallback ──────────────────────────────────────────
  // Detects property-only mutations (`input.value = x`) that
  // MutationObserver can't observe. 5Hz — negligible CPU cost.
  const intervalId = window.setInterval(() => {
    const current = readCurrentVariantId();
    if (current) {
        renderForVariant(current);
    }
  }, POLL_INTERVAL_MS);

  // ─── Cleanup ────────────────────────────────────────────────────────────
  window.addEventListener('beforeunload', () => {
    window.clearInterval(intervalId);
    observer.disconnect();
    document.removeEventListener('variant:change', onVariantChange);
    root.unmount();
  });
}
