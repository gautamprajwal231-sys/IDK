import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api, Promise_ } from "../lib";

const cats = ["study", "health", "fitness", "personal_development", "productivity", "family", "work", "other"];
const tomorrow = () => new Date(Date.now() + 864e5).toLocaleDateString("en-CA");

export default function Promises() {
  const qc = useQueryClient();
  const [f, setF] = useState({ title: "", description: "", category: "other", priority: "medium", target_date: tomorrow() });
  const [err, setErr] = useState("");
  const list = useQuery({ queryKey: ["promises"], queryFn: () => api<Promise_[]>("/api/promises") });
  const refresh = () => qc.invalidateQueries({ queryKey: ["promises"] });
  const add = useMutation({
    mutationFn: () => api("/api/promises", { method: "POST", body: JSON.stringify(f) }),
    onSuccess: () => { setF({ ...f, title: "", description: "" }); setErr(""); refresh(); },
    onError: (e: Error) => setErr(e.message),
  });
  const del = useMutation({ mutationFn: (id: string) => api(`/api/promises/${id}`, { method: "DELETE" }), onSuccess: refresh, onError: (e: Error) => setErr(e.message) });
  const input = "w-full rounded-xl border border-ink/20 bg-card p-3";
  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-3xl bg-card p-5 shadow">
        <h2 className="text-lg font-bold">What will you do?</h2>
        <input className={input} placeholder="I promise to..." value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <input className={input} placeholder="More details (optional)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="grid grid-cols-3 gap-2">
          <select className={input} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
          <select className={input} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option>low</option><option>medium</option><option>high</option></select>
          <input className={input} type="date" value={f.target_date} onChange={(e) => setF({ ...f, target_date: e.target.value })} />
        </div>
        {err && <p className="text-sm text-[#f28c38]">{err}</p>}
        <button disabled={!f.title.trim() || add.isPending} onClick={() => add.mutate()} className="w-full rounded-xl bg-ink p-3 font-semibold text-page disabled:opacity-40">Save promise</button>
      </section>
      {list.data?.length === 0 && <p>No promises yet.</p>}
      {list.data?.map((p) => (
        <div key={p.id} className="flex items-center justify-between rounded-2xl bg-card p-4 shadow-sm">
          <div><p className="font-semibold">{p.title}</p><p className="text-sm">{p.target_date} · {p.category} · {p.priority}{p.locked ? " · started" : ""}</p></div>
          {!p.locked && <button aria-label="Delete" onClick={() => del.mutate(p.id)}><Trash2 size={18} /></button>}
        </div>
      ))}
    </div>
  );
}
