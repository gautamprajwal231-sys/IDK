import { useEffect, useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { Home as HomeIcon, ListPlus, LogOut, Settings as Gear, ShoppingBag } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api, Profile, Settings as S, supabase } from "./lib";
import { applyTheme, getMode } from "./theme";
import ThemeToggle from "./components/ThemeToggle";
import Onboarding from "./pages/Onboarding";
import SettingsPage from "./pages/Settings";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Promises from "./pages/Promises";
import Shop from "./pages/Shop";

const link = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 rounded-full px-4 py-2 font-medium ${isActive ? "bg-ink text-page" : "text-ink hover:bg-card"}`;

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/api/profile"), enabled: !!session });
  const settings = useQuery({ queryKey: ["settings"], queryFn: () => api<S>("/api/settings"), enabled: !!session });
  useEffect(() => { if (settings.data && settings.data.theme !== getMode()) applyTheme(settings.data.theme); }, [settings.data]);
  if (session === undefined) return null;
  if (!session) return <Login />;
  if (profile.isLoading) return <p className="p-6">Loading...</p>;
  if (profile.error) return <p className="p-6">Could not reach the server. Check that the backend is running. <button className="underline" onClick={() => supabase.auth.signOut()}>Log out</button></p>;
  if (profile.data && !profile.data.onboarded) return <Onboarding />;
  return (
    <div className="mx-auto max-w-3xl p-4 pb-10">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#6bbf7a]">FUNIFY</h1>
        <nav className="flex gap-1">
          <NavLink to="/" end className={link}><HomeIcon size={18} />Today</NavLink>
          <NavLink to="/promises" className={link}><ListPlus size={18} />Promises</NavLink>
          <NavLink to="/shop" className={link}><ShoppingBag size={18} />Shop</NavLink>
          <NavLink to="/settings" className={link}><Gear size={18} /></NavLink>
          <ThemeToggle />
          <button onClick={() => supabase.auth.signOut()} className="rounded-full p-2 hover:bg-card" aria-label="Log out"><LogOut size={18} /></button>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/promises" element={<Promises />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </div>
  );
}
