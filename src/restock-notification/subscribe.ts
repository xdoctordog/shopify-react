export interface SubscribeInput {
  email: string;
  variantId: string;
}

export interface SubscribeContext {
  productId: string;
  productTitle: string;
}

const ENDPOINT = '/apps/doctordogg/restock-notification/notify-me';

/**
 * POST a restock subscription through App Proxy.
 * Throws on non-2xx responses; the caller (RestockNotification) catches
 * the error and shows it in the form.
 */
export async function subscribe(
  input: SubscribeInput,
  context: SubscribeContext,
): Promise<void> {

  console.log('⚙️ [Restock] subscribe is called: context: ', context);

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email,
      productId: context.productId,
      variantId: input.variantId,
      displayTitle: `${input.email} — ${context.productTitle}`,
    }),
  });

  console.log('⚙️ [Restock] subscribe is finished.');

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error ?? 'Request failed');
  }
}
