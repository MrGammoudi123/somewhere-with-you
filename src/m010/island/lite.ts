/** "Light effects" preference, kept on this device. Follows reduced motion until chosen. */
export const LITE_KEY = "m010:lite";
export const readLite = () =>
  typeof window !== "undefined" &&
  (localStorage.getItem(LITE_KEY) === "1" || (localStorage.getItem(LITE_KEY) === null && window.matchMedia("(prefers-reduced-motion: reduce)").matches));
