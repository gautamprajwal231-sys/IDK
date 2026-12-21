import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(import.meta.env.VITE_API_URL + path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}`, ...init.headers },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail ?? "Something went wrong");
  return res.status === 204 ? (undefined as T) : res.json();
}

export type Profile = { username: string; level: number; level_name: string; total_xp: number; coin_balance: number; cur_xp: number; onboarded: boolean; age_group: string | null; role: string; next_xp: number | null };
export type Challenge = { id: string; title: string; description: string; category: string; priority: string; xp_reward: number; coin_reward: number; status: string };
export type Promise_ = { id: string; title: string; category: string; priority: string; target_date: string; locked: boolean };
export type Reward = { id: string; name: string; description: string; price: number; owned: boolean };
export type Settings = { theme: "light" | "dark" | "system"; notify_reminders: boolean; notify_achievements: boolean; reminder_time: string };
