import { Monitor, Moon, Sun } from "lucide-react";
import { setTheme, useMode, Mode } from "../theme";

const next: Record<Mode, Mode> = { light: "dark", dark: "system", system: "light" };
const icon = { light: Sun, dark: Moon, system: Monitor };

export default function ThemeToggle() {
  const m = useMode();
  const Icon = icon[m];
  return <button onClick={() => setTheme(next[m])} aria-label={`Theme: ${m}. Press to change`} className="rounded-full p-2 hover:bg-card"><Icon size={18} /></button>;
}
