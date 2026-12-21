import { useEffect, useState } from "react";
import { api } from "./lib";

export type Mode = "light" | "dark" | "system";
const mq = window.matchMedia("(prefers-color-scheme: dark)");
export const getMode = (): Mode => (localStorage.getItem("theme") as Mode) || "system";

export function applyTheme(mode: Mode = getMode()) {
  localStorage.setItem("theme", mode);
  document.documentElement.classList.toggle("dark", mode === "dark" || (mode === "system" && mq.matches));
  window.dispatchEvent(new Event("themechange"));
}
mq.addEventListener("change", () => getMode() === "system" && applyTheme("system")); // follows the device live

export function setTheme(mode: Mode) {
  applyTheme(mode);
  api("/api/settings", { method: "PUT", body: JSON.stringify({ theme: mode }) }).catch(() => {}); // saved to the database
}
export function useMode() {
  const [m, setM] = useState(getMode());
  useEffect(() => { const f = () => setM(getMode()); window.addEventListener("themechange", f); return () => window.removeEventListener("themechange", f); }, []);
  return m;
}
