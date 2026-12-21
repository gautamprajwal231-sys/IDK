import { useState } from "react";
import { supabase } from "../lib";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const go = async (mode: "in" | "up") => {
    const { error } = mode === "in" ? await supabase.auth.signInWithPassword({ email, password }) : await supabase.auth.signUp({ email, password });
    setMsg(error ? error.message : mode === "up" ? "Check your email to confirm, then log in." : "");
  };
  const social = (provider: "google" | "azure") => supabase.auth.signInWithOAuth({ provider, options: { scopes: provider === "azure" ? "email" : undefined, redirectTo: window.location.origin } });
  const reset = async () => { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }); setMsg(error ? error.message : "If that email has an account, a reset link is on its way."); };
  const input = "w-full rounded-xl border border-ink/20 bg-card p-3";
  return (
    <div className="mx-auto mt-24 max-w-sm rounded-3xl bg-card p-8 shadow-lg">
      <h1 className="text-3xl font-extrabold text-[#6bbf7a]">FUNIFY</h1>
      <p className="mb-6 mt-1">Make promises today. Win tomorrow.</p>
      <div className="space-y-3">
        <input className={input} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" placeholder="Password (6+ letters)" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button onClick={() => go("in")} className="w-full rounded-xl bg-ink p-3 font-semibold text-page">Log in</button>
        <button onClick={() => go("up")} className="w-full rounded-xl border border-ink p-3 font-semibold">Create account</button>
        <button onClick={() => social("google")} className="w-full rounded-xl border border-ink p-3 font-semibold">Continue with Google</button>
        <button onClick={() => social("azure")} className="w-full rounded-xl border border-ink p-3 font-semibold">Continue with Microsoft</button>
        <button onClick={reset} disabled={!email} className="text-sm underline disabled:opacity-40">Forgot password?</button>
        {msg && <p className="text-sm text-[#f28c38]">{msg}</p>}
      </div>
    </div>
  );
}
