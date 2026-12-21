import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, Profile, Reward } from "../lib";

export default function Shop() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api<Reward[]>("/api/rewards") });
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/api/profile") });
  const buy = useMutation({
    mutationFn: (id: string) => api(`/api/rewards/${id}/purchase`, { method: "POST" }),
    onSuccess: () => { setMsg("It is yours!"); qc.invalidateQueries(); },
    onError: (e: Error) => setMsg(e.message.replace("_", " ")),
  });
  const coins = profile.data?.coin_balance ?? 0;
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Reward shop · you have {coins} coins</h2>
      {msg && <p className="rounded-2xl bg-[#6bbf7a]/20 p-3 font-semibold">{msg}</p>}
      {rewards.data?.map((r) => (
        <div key={r.id} className="flex items-center justify-between rounded-2xl bg-card p-4 shadow-sm">
          <div><p className="font-semibold">{r.name}</p><p className="text-sm">{r.description}</p></div>
          <button disabled={r.owned || coins < r.price || buy.isPending} onClick={() => buy.mutate(r.id)} className="rounded-full bg-[#f28c38] px-4 py-2 font-semibold text-white disabled:opacity-40">
            {r.owned ? "Owned" : `${r.price} coins`}
          </button>
        </div>
      ))}
    </div>
  );
}
