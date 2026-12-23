
import { useEffect, useMemo, useState } from "react";
import Snowflakes from "./Snowflakes";
import ChristmasTree from "./ChristmasTree";
import Snowman from "./Snowman";

const BANNER_DISMISS_KEY = "holiday_banner_dismissed";

type Props = {
  discount: string;
  customerName: string;
};

export default function HolidayEffects({ discount, customerName }: Props) {
  const [bannerVisible, setBannerVisible] = useState(false);

  // Avoid flash on first paint: check localStorage only on mount
  useEffect(() => {
    const dismissed = localStorage.getItem(BANNER_DISMISS_KEY) === "1";
    setBannerVisible(!dismissed);
  }, []);

  const dismissBanner = () => {
    localStorage.setItem(BANNER_DISMISS_KEY, "1");
    setBannerVisible(false);
  };

  const greeting = useMemo(() => {
    return customerName ? `${customerName}, ` : "";
  }, [customerName]);

  return (
    <>
      <Snowflakes />
      <ChristmasTree />
      <Snowman />

      {bannerVisible && (
        <div className="holiday-banner" role="status">
          <span className="holiday-banner__text">
            🎄 {greeting}your New Year gift — <strong>{discount}% off</strong>{" "}
            all items. Applied automatically at checkout.
          </span>
          <button
            className="holiday-banner__close"
            onClick={dismissBanner}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
