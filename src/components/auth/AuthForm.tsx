"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { api, ClientApiError } from "@/lib/client-api";
import { useApp } from "@/lib/store";
import { MagneticButton } from "@/components/fx/MagneticButton";

type Mode = "login" | "register";

function Field({ name, label, type = "text", autoComplete, hint, error, value, onChange }: { name: string; label: string; type?: string; autoComplete?: string; hint?: string; error?: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}><span className="lbl">{label}</span></label>
      <input id={id} name={name} type={type} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined} />
      {error ? <p id={`${id}-e`} className="field-error" role="alert">{error}</p> : hint ? <p id={`${id}-h`} className="dim mt-1 text-[0.8rem]">{hint}</p> : null}
    </div>
  );
}

export function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const router = useRouter();
  const toast = useApp((s) => s.toast);
  const [v, setV] = useState({ email: "", username: "", displayName: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErrors({}); setFormError(null); setBusy(true);
    try {
      await api(mode === "login" ? "/api/auth/login" : "/api/auth/register", { body: mode === "login" ? { email: v.email, password: v.password } : v });
      toast({ kind: "success", title: mode === "login" ? "Welcome back, explorer" : "Your journal is open" });
      router.push(next); router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError) { if (err.details) setErrors(err.details); else setFormError(err.message); if (err.details && !Object.keys(err.details).length) setFormError(err.message); }
      else setFormError("Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-md space-y-6" aria-describedby={formError ? "form-err" : undefined}>
      <div>
        <h1 className="display text-[clamp(3rem,6vw,4.6rem)]">{mode === "login" ? "Return." : "Begin."}</h1>
        <p className="dim mt-2 max-w-sm">{mode === "login" ? "Sign in and your discoveries, notes and worlds are exactly where you left them." : "An account keeps every artifact, clue and world you make. Guests can wander, but nothing is saved."}</p>
      </div>
      {formError && <p id="form-err" role="alert" className="field-error border-l-2 border-[#ff6b81] bg-[#ff6b81]/10 px-3 py-2">{formError}</p>}
      {mode === "register" && (
        <>
          <Field name="displayName" label="Display name" autoComplete="name" value={v.displayName} onChange={set("displayName")} error={errors.displayName} />
          <Field name="username" label="Username" autoComplete="username" value={v.username} onChange={set("username")} error={errors.username} hint="3–24 letters, numbers or underscores. This is your public address." />
        </>
      )}
      <Field name="email" label="Email" type="email" autoComplete="email" value={v.email} onChange={set("email")} error={errors.email} />
      <Field name="password" label="Password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={v.password} onChange={set("password")} error={errors.password} hint={mode === "register" ? "At least 8 characters." : undefined} />
      <div className="flex flex-wrap items-center gap-4 pt-2">
        <MagneticButton type="submit" onClick={() => {}} disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}</MagneticButton>
        <Link href="/atlas" className="mono dim underline-offset-4 hover:underline">Explore as a guest</Link>
      </div>
      <p className="dim text-sm">
        {mode === "login" ? <>New here? <Link className="text-cyan underline-offset-4 hover:underline" href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></> : <>Already exploring? <Link className="text-cyan underline-offset-4 hover:underline" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></>}
      </p>
    </form>
  );
}
