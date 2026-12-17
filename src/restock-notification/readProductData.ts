
export type Variant = {
  id: number;
  title: string;
  available: boolean;
};

export type ProductData = {
  id: number;
  title: string;
  variants: Variant[];
};

const DATA_SCRIPT_ID = 'restock-product-data';

/**
 * Reads the product JSON emitted by Liquid
 * (see extensions/ring-builder/blocks/restock-notification.liquid).
 * Returns null if the <script id="restock-product-data"> is absent
 * (not a product page — this is expected, not an error) or malformed.
 */
export function readProductData(): ProductData | null {
  const el = document.getElementById(DATA_SCRIPT_ID);
  if (!el) {
    return null;
  }

  try {
    const parsed = JSON.parse(el.textContent ?? '{}');
    if (!parsed.id || !Array.isArray(parsed.variants)) {
      console.warn('🟡 [Restock] Invalid product data shape');
      return null;
    }
    return parsed as ProductData;
  } catch (err) {
    console.error('🔴 [Restock] Failed to parse product data:', err);
    return null;
  }
}
