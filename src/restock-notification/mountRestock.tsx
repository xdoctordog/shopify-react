
import { createRoot, type Root } from 'react-dom/client';
import RestockNotification from './RestockNotification';
import { subscribe } from './subscribe';
import type { ProductData, Variant } from './readProductData';

import './restock-notification.css';

const CART_FORM_SELECTOR = '.group-block-content form[action*="/cart/add"]';
const VARIANT_INPUT_SELECTOR = 'input[name="id"]';
const POLL_INTERVAL_MS = 200;

const noop = (): void => {};

const findCartForm = (
  scope: ParentNode = document,
): HTMLFormElement | null =>
  scope.querySelector<HTMLFormElement>(CART_FORM_SELECTOR);

export function mountRestock(product: ProductData): () => void {
  const initialForm = findCartForm();

  if (!initialForm) {
    console.warn('🟡 [Restock] Cart form not found — cannot mount');
    return noop;
  }

  const variantInput = initialForm.querySelector<HTMLInputElement>(VARIANT_INPUT_SELECTOR);
  if (!variantInput) {
    console.warn('🟡 [Restock] Variant input not found');
    return noop;
  }

  const mount = document.createElement('div');
  mount.className = 'restock-mount';
  initialForm.insertAdjacentElement('afterend', mount);

  const root = createRoot(mount);

  // Fallback: poll the hidden input (covers older/custom themes)
  let lastId: string | null = null;
  let observedForm: HTMLFormElement | null = null;
  let cleanedUp = false;

  const getActiveForm = (): HTMLFormElement | null => {
    if (observedForm?.isConnected) {
      return observedForm;
    }
    return findCartForm(document);
  };

  const readCurrentVariantId = (): string | null =>
    getActiveForm()?.querySelector<HTMLInputElement>(VARIANT_INPUT_SELECTOR)?.value ?? null;

  const renderForVariant = (variantId: string): void => {
    if (!variantId || variantId === lastId) {
        return;
    }

    lastId = variantId;

    const variant = product.variants.find(
      (v) => String(v.id) === String(variantId),
    );
    const shouldShow = Boolean(variant && variant.available === false);

    // Rendering `null` unmounts <RestockNotification> (and resets its state),
    // while keeping `root` alive for future variant switches.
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

  // ─── Layer 2: MutationObserver on the current cart form ─────────────────
  const formObserver = new MutationObserver(() => {
    const currentVariantId = readCurrentVariantId();
    if (currentVariantId) {
      renderForVariant(currentVariantId);
    }
  });

  const bindFormObserver = (form: HTMLFormElement | null): void => {
    if (form === observedForm) {
      return;
    }

    formObserver.disconnect();
    observedForm = form;

    if (form) {
      formObserver.observe(form, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['value'],
      });
    }
  };

  bindFormObserver(initialForm);

  // Initial state
  const initialId = readCurrentVariantId();
  if (initialId) {
    renderForVariant(initialId);
  }

  // ─── Layer 1: Dawn 2.0+ custom event (instant) ──────────────────────────
  const onVariantChange = (e: Event): void => {

    bindFormObserver(getActiveForm());

    const detail = (e as CustomEvent<{ variant?: Variant }>).detail;
    console.log('onVariantChange detail: ', detail);
    console.log('detail?.variant?.id: ', detail?.variant?.id);
    console.log('readCurrentVariantId(): ', readCurrentVariantId());

    const next = detail?.variant?.id
      ? String(detail.variant.id)
      : readCurrentVariantId();
    if (next) {
        renderForVariant(next);
    }
  };
  document.addEventListener('variant:change', onVariantChange);

  // ─── Layer 3: polling fallback + re-attaching after form replacement ────
  const intervalId = window.setInterval(() => {
    bindFormObserver(getActiveForm());

    const currentVariantId = readCurrentVariantId();
    if (currentVariantId) {
      renderForVariant(currentVariantId);
    }
  }, POLL_INTERVAL_MS);

  // ─── Cleanup ────────────────────────────────────────────────────────────
  let unmountObserver: MutationObserver | null = null;

  const cleanup = (): void => {
    if (cleanedUp) {
      return;
    }
    cleanedUp = true;

    console.log('⚙️ [Restock] Mount removed from DOM — cleaning up');

    window.clearInterval(intervalId);
    formObserver.disconnect();
    unmountObserver?.disconnect();
    document.removeEventListener('variant:change', onVariantChange);
    window.removeEventListener('beforeunload', cleanup);

    root.unmount();
  };

  window.addEventListener('beforeunload', cleanup);

  const observeTarget = mount.parentElement ?? document.body;
  unmountObserver = new MutationObserver(() => {
    if (!mount.isConnected) {
      cleanup();
    }
  });
  unmountObserver.observe(observeTarget, {
    childList: true,
    subtree: observeTarget === document.body,
  });

  return cleanup;
}
