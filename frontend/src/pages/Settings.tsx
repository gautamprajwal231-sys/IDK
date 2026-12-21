import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Monitor, Moon, Sun } from "lucide-react";
import { api, Profile, Settings as S, supabase } from "../lib";
import { setTheme, useMode, Mode } from "../theme";

export default function Settings() {
  const qc = useQueryClient();
  const mode = useMode();
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState("");
  const [name, setName] = useState("");
  const s = useQuery({ queryKey: ["settings"], queryFn: () => api<S>("/api/settings") });
  const p = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/api/profile") });
  const save = useMutation({
    mutationFn: (b: Partial<S>) => api("/api/settings", { method: "PUT", body: JSON.stringify(b) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }), onError: (e: Error) => setMsg(e.message),
  });
  const rename = useMutation({
    mutationFn: () => api("/api/profile", { method: "PUT", body: JSON.stringify({ username: name }) }),
    onSuccess: () => { setMsg("Name saved"); qc.invalidateQueries({ queryKey: ["profile"] }); }, onError: (e: Error) => setMsg(e.message),
  });
  const download = async () => {
    const data = await api("/api/account/export");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "my-data.json"; a.click();
  };
  const remove = async () => {
    try { await api("/api/account", { method: "DELETE" }); await supabase.auth.signOut(); } catch (e) { setMsg((e as Error).message); }
  };
  const card = "space-y-3 rounded-3xl bg-card p-5 shadow";
  const modes: [Mode, typeof Sun, string][] = [["light", Sun, "Light"], ["dark", Moon, "Dark"], ["system", Monitor, "Device"]];
  return (
    <div className="space-y-5">
      {msg && <p className="rounded-2xl bg-[#6bbf7a]/20 p-3 font-semibold">{msg}</p>}
      <section className={card}><h2 className="font-bold">Look</h2><div className="flex gap-2">
        {modes.map(([m, I, l]) => <button key={m} onClick={() => setTheme(m)} className={`flex items-center gap-2 rounded-full border px-4 py-2 ${mode === m ? "border-transparent bg-ink text-page" : "border-ink/20"}`}><I size={16} />{l}</button>)}</div></section>
      <section className={card}><h2 className="font-bold">Profile</h2><div className="flex gap-2">
        <input className="w-full rounded-xl border border-ink/20 bg-card p-3" placeholder={p.data?.username} value={name} onChange={(e) => setName(e.target.value)} />
        <button disabled={name.trim().length < 2} onClick={() => rename.mutate()} className="rounded-xl bg-ink px-4 font-semibold text-page disabled:opacity-40">Save</button></div></section>
      {s.data && <section className={card}><h2 className="font-bold">Reminders</h2>
        <label className="flex gap-2"><input type="checkbox" checked={s.data.notify_reminders} onChange={(e) => save.mutate({ notify_reminders: e.target.checked })} />Remind me about my promises</label>
        <label className="flex gap-2"><input type="checkbox" checked={s.data.notify_achievements} onChange={(e) => save.mutate({ notify_achievements: e.target.checked })} />Tell me when I win something</label>
        <label className="flex items-center gap-2">Daily reminder time<input type="time" className="rounded-xl border border-ink/20 bg-card p-2" value={s.data.reminder_time.slice(0, 5)} onChange={(e) => save.mutate({ reminder_time: e.target.value })} /></label>
        <p className="text-sm opacity-70">These choices are saved. Sending the reminders is not built yet.</p></section>}
      <section className={card}><h2 className="font-bold">Your data</h2>
        <button onClick={download} className="rounded-xl border border-ink/30 px-4 py-2 font-semibold">Download my data</button></section>
      <section className={card}><h2 className="font-bold text-[#f28c38]">Delete my account</h2>
        <p className="text-sm">This removes your account and everything in it. It cannot be undone. Type DELETE to continue.</p>
        <div className="flex gap-2"><input className="w-full rounded-xl border border-ink/20 bg-card p-3" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <button disabled={confirm !== "DELETE"} onClick={remove} className="rounded-xl bg-[#f28c38] px-4 font-semibold text-white disabled:opacity-40">Delete</button></div></section>
    </div>
  );
}
