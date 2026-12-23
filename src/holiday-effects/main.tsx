
import { createRoot } from "react-dom/client";
import HolidayEffects from "./HolidayEffects";

import "./holiday-effects.css";

const mount = document.querySelector<HTMLElement>(".holiday-mount");
if (mount) {
  const discount = mount.dataset.discount ?? "10";
  const customerName = mount.dataset.customerName ?? "";
  const isAuthenticated = mount.dataset.authenticated === "true";

  console.log("⚙️ [Holiday] Mounting, discount:", discount, "for:", customerName);
  console.log("⚙️ [Holiday] Mounting authenticated:", isAuthenticated);

  createRoot(mount).render(
    <HolidayEffects
      discount={discount}
      customerName={customerName}
      isAuthenticated={isAuthenticated}
    />
  );
}
