import React, { useState, useMemo } from 'react';
import { createRoot } from 'react-dom/client';

/**
 * Picks the first in-stock variant of a ring mount,
 * falling back to the first variant if all are sold out.
 *
 * @param {Object|null} mount
 * @returns {Object|null}
 */
const getDefaultVariant = (mount) => {
  if (!mount?.variants?.length) return null;
  return mount.variants.find((variant) => variant.available) || null;
};

/**
 * Main RingBuilder component that allows customers to configure a custom ring
 * by pairing a ring mount (setting/band) with a compatible loose diamond,
 * optionally adding custom engraving, and adding both items to the Shopify cart.
 *
 * @param {Object} props
 * @param {Object} props.data - Parsed JSON payload injected by the Liquid App Block.
 * @param {Array} props.data.mounts - Available ring mounts with variants and supported shapes.
 * @param {Array} props.data.diamonds - Available loose diamonds with specs and variant IDs.
 * @param {string} [props.data.currency='USD'] - Active Shopify cart currency ISO code.
 * @param {string} props.heading - Block heading passed via HTML data-attribute.
 */
function RingBuilder({ data, heading }) {
  const { mounts = [], diamonds = [], currency = 'USD' } = data;

  // Navigation state: 1 = Step 1 (Choose Mount), 2 = Step 2 (Choose Diamond)
  const [step, setStep] = useState(1);

  // Currently selected ring mount (the ring base/setting without the center stone)
  const [selectedMount, setSelectedMount] = useState(() => mounts[0] || null);

  // Currently selected Shopify variant for the active mount (e.g., 14k White Gold, Size 6)
  const [selectedMountVariant, setSelectedMountVariant] = useState(() =>
    getDefaultVariant(mounts[0])
  );

  // Currently selected loose diamond (null until the user explicitly picks one)
  const [selectedDiamond, setSelectedDiamond] = useState(null);

  // Optional custom engraving text entered by the customer
  const [engraving, setEngraving] = useState('');

  // Status message displayed below the "Add to Cart" button (loading/error feedback)
  const [status, setStatus] = useState('');

  // Submission lock flag to prevent duplicate API requests while adding to cart
  const [submitting, setSubmitting] = useState(false);

  /**
   * Formats a price given in cents (Shopify's standard integer money format)
   * into a localized currency string (e.g., 125000 -> "$1,250.00").
   */
  const formatMoney = (cents) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format((cents || 0) / 100);

  /**
   * Filters diamonds to only those whose shape is supported by `selectedMount`.
   * If `supportedShapes` is empty, all diamonds are compatible.
   */
  const compatibleDiamonds = useMemo(() => {
    const allowedShapes = selectedMount?.supportedShapes || [];
    if (!allowedShapes.length) return diamonds;
    return diamonds.filter((diamond) => allowedShapes.includes(diamond.shape));
  }, [selectedMount, diamonds]);

  /**
   * Updates the selected mount and its active variant.
   * Resets `selectedDiamond` if its shape is no longer compatible with the new mount.
   */
  const handleSelectMount = (mount, chosenVariant = null) => {
    const nextVariant = chosenVariant || getDefaultVariant(mount);
    setSelectedMount(mount);
    setSelectedMountVariant(nextVariant);

    if (
      selectedDiamond &&
      mount.supportedShapes.length &&
      !mount.supportedShapes.includes(selectedDiamond.shape)
    ) {
      setSelectedDiamond(null);
    }
  };

  /**
   * Submits both the mount variant and diamond variant to Shopify's Ajax Cart API
   * (`/cart/add.js`) as two linked line items sharing a common `_bundle_id`.
   */
  const handleAddToCart = async () => {
    if (!selectedMountVariant || !selectedDiamond) return;

    setSubmitting(true);
    setStatus('Adding to cart...');
    const bundleId = `RB-${Date.now()}`;

    const items = [
      {
        id: selectedMountVariant.id,
        quantity: 1,
        properties: {
          _bundle_id: bundleId,
          'Paired Diamond': selectedDiamond.title,
          ...(engraving.trim() ? { Engraving: engraving.trim() } : {}),
        },
      },
      {
        id: selectedDiamond.variantId,
        quantity: 1,
        properties: {
          _bundle_id: bundleId,
          'Paired Setting': `${selectedMount.title} (${selectedMountVariant.title})`,
        },
      },
    ];

    try {
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });

      if (!res.ok) throw new Error('Cart error');
      window.location.href = '/cart';
    } catch {
      setStatus('Failed to add to cart. Please check product inventory.');
      setSubmitting(false);
    }
  };

  const totalCents = (selectedMountVariant?.price || 0) + (selectedDiamond?.price || 0);

  return (
    <div className="rb-wrap">
      <div className="rb-header">
        <h2>{heading}</h2>
        <div className="rb-steps">
          <button
            type="button"
            className={`rb-step-btn ${step === 1 ? 'active' : ''}`}
            onClick={() => setStep(1)}
          >
            1. Choose a Mount
          </button>
          <button
            type="button"
            className={`rb-step-btn ${step === 2 ? 'active' : ''}`}
            onClick={() => setStep(2)}
          >
            2. Choose a Diamond
          </button>
        </div>
      </div>

      <div className="rb-layout">
        <div className="rb-main">
          {step === 1 ? (
            <div className="rb-grid">
              {mounts.map((mount) => {
                const isSelected = selectedMount?.id === mount.id;
                const activeCardVariant = isSelected
                  ? selectedMountVariant
                  : getDefaultVariant(mount);

                return (
                  <div key={mount.id} className={`rb-card ${isSelected ? 'selected' : ''}`}>
                    {mount.image && <img src={mount.image} alt={mount.title} />}
                    <strong>{mount.title}</strong>
                    <div className="rb-meta">
                      Shapes: {mount.supportedShapes.length ? mount.supportedShapes.join(', ') : 'Any'}
                    </div>

                    <select
                      className="rb-select"
                      value={activeCardVariant?.id || ''}
                      onChange={(e) => {
                        const chosenVariant = mount.variants.find(
                          (variant) => variant.id === Number(e.target.value)
                        );
                        handleSelectMount(mount, chosenVariant);
                      }}
                    >
                      {mount.variants.map((variant) => (
                        <option
                          key={variant.id}
                          value={variant.id}
                          disabled={!variant.available}
                        >
                          {variant.title} — {formatMoney(variant.price)}
                          {!variant.available ? ' (Sold out)' : ''}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="rb-btn"
                      onClick={() => {
                        handleSelectMount(mount, activeCardVariant);
                        setStep(2);
                      }}
                    >
                      {isSelected ? 'Selected · Choose Diamond →' : 'Select Mount'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : compatibleDiamonds.length ? (
            <div className="rb-grid">
              {compatibleDiamonds.map((diamond) => {
                const isSelected = selectedDiamond?.id === diamond.id;
                return (
                  <div key={diamond.id} className={`rb-card ${isSelected ? 'selected' : ''}`}>
                    {diamond.image && <img src={diamond.image} alt={diamond.title} />}
                    <strong>{diamond.title}</strong>
                    <div className="rb-meta">
                      {[diamond.shape, diamond.carat && `${diamond.carat} ct`, diamond.clarity]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    <div>
                      <strong>{formatMoney(diamond.price)}</strong>
                    </div>
                    <button
                      type="button"
                      className="rb-btn"
                      disabled={!diamond.available}
                      onClick={() => setSelectedDiamond(diamond)}
                    >
                      {!diamond.available
                        ? 'Sold Out'
                        : isSelected
                          ? 'Selected ✓'
                          : 'Select Diamond'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p>No diamonds match the selected setting.</p>
          )}
        </div>

        <aside className="rb-summary">
          <h3>Your Ring</h3>

          {selectedMount ? (
            <div className="rb-summary-item">
              {selectedMount.image && <img src={selectedMount.image} alt={selectedMount.title} />}
              <div>
                <strong>{selectedMount.title}</strong>
                <br />
                <span className="rb-meta">
                  {selectedMountVariant?.title} · {formatMoney(selectedMountVariant?.price)}
                </span>
              </div>
            </div>
          ) : (
            <p className="rb-meta">1. No mount selected</p>
          )}

          {selectedDiamond ? (
            <div className="rb-summary-item">
              {selectedDiamond.image && (
                <img src={selectedDiamond.image} alt={selectedDiamond.title} />
              )}
              <div>
                <strong>{selectedDiamond.title}</strong>
                <br />
                <span className="rb-meta">
                  {selectedDiamond.shape} · {formatMoney(selectedDiamond.price)}
                </span>
              </div>
            </div>
          ) : (
            <p className="rb-meta">2. No diamond selected</p>
          )}

          <label className="rb-field">
            <span>Engraving (optional)</span>
            <input
              type="text"
              maxLength={25}
              placeholder="e.g. A & M 2026"
              value={engraving}
              onChange={(e) => setEngraving(e.target.value)}
            />
          </label>

          <div className="rb-total">
            <span>Total:</span>
            <strong>{formatMoney(totalCents)}</strong>
          </div>

          <button
            type="button"
            className="rb-add-btn"
            disabled={!selectedMountVariant || !selectedDiamond || submitting}
            onClick={handleAddToCart}
          >
            Add Ring to Cart
          </button>

          {status && <p className="rb-status">{status}</p>}
        </aside>
      </div>
    </div>
  );
}

export default RingBuilder;
