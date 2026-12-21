import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Coins } from "lucide-react";
import { api, Challenge, Profile } from "../lib";

type Result = { xp_earned: number; coins_earned: number; level_bonus_coins: number; leveled_up: boolean; level: number };

export default function Home() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/api/profile") });
  const today = useQuery({ queryKey: ["today"], queryFn: () => api<Challenge[]>("/api/challenges/today") });
  const done = useMutation({
    mutationFn: (id: string) => api<Result>(`/api/challenges/${id}/complete`, { method: "POST" }),
    onSuccess: (r) => {
      setMsg(r.leveled_up ? `Level up! You are now level ${r.level}. +${r.level_bonus_coins} bonus coins` : `Great job! +${r.xp_earned} XP, +${r.coins_earned} coins`);
      qc.invalidateQueries();
    },
    onError: (e: Error) => setMsg(e.message),
  });
  const p = profile.data;
  const pct = p ? (p.next_xp ? Math.round(((p.total_xp - p.cur_xp) / (p.next_xp - p.cur_xp)) * 100) : 100) : 0;
  const list = today.data ?? [];
  const finished = list.filter((c) => c.status === "completed").length;
  return (
    <div className="space-y-5">
      {p && (
        <section className="rounded-3xl bg-card p-5 shadow">
          <div className="flex items-center justify-between">
            <div><p className="text-sm">Hi {p.username}</p><h2 className="text-xl font-bold">Level {p.level}: {p.level_name}</h2></div>
            <div className="flex items-center gap-1 rounded-full bg-[#f28c38]/15 px-3 py-1 font-bold text-[#f28c38]"><Coins size={18} />{p.coin_balance}</div>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-ink/10">
            <motion.div className="h-full rounded-full bg-[#6bbf7a]" animate={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-sm">{p.total_xp} XP {p.next_xp ? `· ${p.next_xp - p.total_xp} XP to next level` : "· Top level!"}</p>
        </section>
      )}
      <AnimatePresence>{msg && (
        <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-[#6bbf7a]/20 p-3 font-semibold">{msg}</motion.p>
      )}</AnimatePresence>
      <h2 className="text-lg font-bold">Today: {finished} of {list.length} done</h2>
      {today.isLoading && <p>Loading...</p>}
      {!today.isLoading && list.length === 0 && <p className="rounded-2xl bg-card p-5">No challenges today. Go to Promises and make some for tomorrow.</p>}
      {list.map((c) => (
        <motion.div layout key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4 shadow-sm">
          <div className={c.status === "completed" ? "opacity-50" : ""}>
            <p className="font-semibold">{c.title}</p>
            <p className="text-sm">{c.xp_reward} XP · {c.coin_reward} coins · {c.priority}</p>
          </div>
          {c.status === "completed" ? <Check className="text-[#6bbf7a]" /> : (
            <button disabled={done.isPending} onClick={() => done.mutate(c.id)} className="rounded-full bg-[#6bbf7a] px-4 py-2 font-semibold text-white disabled:opacity-50">Complete</button>
          )}
        </motion.div>
      ))}
    </div>
  );
}
