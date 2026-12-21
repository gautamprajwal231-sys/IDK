import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib";

const goals = ["Education", "Fitness", "Personal Growth", "Creativity", "Health", "Productivity"];
const groups = [["kid", "Kid (under 13)"], ["teen", "Teen (13-17)"], ["adult", "Adult (18+)"]];

export default function Onboarding() {
  const qc = useQueryClient();
  const [f, setF] = useState({ username: "", age_group: "", role: "adult", goals: [] as string[], difficulty: "medium", reminder_time: "20:00", guardian_confirmed: false });
  const save = useMutation({
    mutationFn: async () => {
      await api("/api/onboarding", { method: "PUT", body: JSON.stringify(f) });
      await api("/api/profile", { method: "PUT", body: JSON.stringify({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
  });
  const chip = (on: boolean) => `rounded-full border px-4 py-2 ${on ? "border-transparent bg-[#6bbf7a] text-white" : "border-ink/20"}`;
  const input = "w-full rounded-xl border border-ink/20 bg-card p-3";
  const ok = f.username.trim().length >= 2 && f.age_group && (f.age_group !== "kid" || f.guardian_confirmed);
  return (
    <div className="mx-auto mt-8 max-w-lg space-y-5 rounded-3xl bg-card p-6 shadow-lg">
      <h1 className="text-2xl font-extrabold text-[#6bbf7a]">Welcome! Let us set up your game</h1>
      <input className={input} placeholder="Your name or nickname" maxLength={30} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} />
      <div><p className="mb-2 font-semibold">How old are you?</p><div className="flex flex-wrap gap-2">
        {groups.map(([v, l]) => <button key={v} className={chip(f.age_group === v)} onClick={() => setF({ ...f, age_group: v })}>{l}</button>)}</div></div>
      {f.age_group === "kid" && <label className="flex gap-2 rounded-xl bg-[#f28c38]/15 p-3 text-sm"><input type="checkbox" checked={f.guardian_confirmed} onChange={(e) => setF({ ...f, guardian_confirmed: e.target.checked })} />A parent or guardian knows I am using this app and agrees.</label>}
      <div><p className="mb-2 font-semibold">I am a...</p><div className="flex gap-2">
        {["student", "adult", "parent"].map((r) => <button key={r} className={chip(f.role === r)} onClick={() => setF({ ...f, role: r })}>{r}</button>)}</div></div>
      <div><p className="mb-2 font-semibold">What do you want to work on?</p><div className="flex flex-wrap gap-2">
        {goals.map((g) => <button key={g} className={chip(f.goals.includes(g))} onClick={() => setF({ ...f, goals: f.goals.includes(g) ? f.goals.filter((x) => x !== g) : [...f.goals, g].slice(0, 6) })}>{g}</button>)}</div></div>
      <div className="grid grid-cols-2 gap-3">
        <label>Challenge level<select className={input} value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })}><option value="low">Easy</option><option value="medium">Medium</option><option value="high">Hard</option></select></label>
        <label>Reminder time<input className={input} type="time" value={f.reminder_time} onChange={(e) => setF({ ...f, reminder_time: e.target.value })} /></label>
      </div>
      {save.error && <p className="text-sm text-[#f28c38]">{(save.error as Error).message}</p>}
      <button disabled={!ok || save.isPending} onClick={() => save.mutate()} className="w-full rounded-xl bg-ink p-3 font-semibold text-page disabled:opacity-40">Start playing</button>
    </div>
  );
}
