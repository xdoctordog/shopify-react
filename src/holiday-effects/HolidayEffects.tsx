
import { useEffect, useMemo, useState } from "react";
import Snowflakes from "./Snowflakes";
import ChristmasTree from "./ChristmasTree";
import Snowman from "./Snowman";

const DISMISS_KEY_CUSTOMER = "holiday_banner_customer_dismissed";
const DISMISS_KEY_GUEST    = "holiday_banner_guest_dismissed";

type Props = {
  discount: string;
  customerName: string;
  isAuthenticated: boolean;
};

export default function HolidayEffects({ discount, customerName, isAuthenticated }: Props) {
  const [bannerVisible, setBannerVisible] = useState(false);

  const dismissKey = isAuthenticated ? DISMISS_KEY_CUSTOMER : DISMISS_KEY_GUEST;

  // Avoid flash on first paint: check localStorage only on mount
  useEffect(() => {
    const dismissed = localStorage.getItem(dismissKey) === "1";
    setBannerVisible(!dismissed);
  }, []);

  const dismissBanner = () => {
    localStorage.setItem(dismissKey, "1");
    setBannerVisible(false);
  };

  const greeting = useMemo(() => {
    return customerName ? `${customerName}, ` : "Guest, ";
  }, [customerName]);

  const displayDiscount = useMemo(() => {
    return String(Number(discount));
  }, [discount]);

  return (
    <>
      <Snowflakes />
      <ChristmasTree />
      <Snowman />

      {bannerVisible && (
        isAuthenticated ? (
        <div className="holiday-banner" role="status">
          <span className="holiday-banner__text">
            🎄{greeting} your New Year gift — <strong>{displayDiscount}% off</strong>{" "}
            all items. Applied automatically at checkout.🎄
          </span>
          <button
            className="holiday-banner__close"
            onClick={dismissBanner}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>) : (
        <div className="holiday-banner holiday-banner--guest" role="status">
          <span className="holiday-banner__text">
            🎄{greeting} your New Year discounts — <strong>{displayDiscount}% off</strong> everything.{" "}🎄
            <a href="/account/login" className="holiday-banner__link">
              Sign in
            </a>{" "}
            to shop with your discount.
          </span>
          <button
            className="holiday-banner__close"
            onClick={dismissBanner}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
        )
      )}
    </>
  );
}
