"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ClientApiError } from "@/lib/client-api";
import { useApp } from "@/lib/store";

export function SettingsForms({ displayName, bio, email }: { displayName: string; bio: string; email: string }) {
  const router = useRouter();
  const { toast } = useApp();
  const [p, setP] = useState({ displayName, bio });
  const [pe, setPe] = useState<Record<string, string>>({});
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [we, setWe] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy("p"); setPe({});
    try { await api("/api/me", { method: "PATCH", body: p }); toast({ kind: "success", title: "Profile saved" }); router.refresh(); }
    catch (x) { if (x instanceof ClientApiError) setPe({ ...(x.details ?? {}), _: x.message }); }
    finally { setBusy(""); }
  };
  const savePw = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy("w"); setWe({});
    try { await api("/api/me/password", { body: pw }); toast({ kind: "success", title: "Password changed" }); setPw({ currentPassword: "", newPassword: "" }); }
    catch (x) { if (x instanceof ClientApiError) setWe({ ...(x.details ?? {}), _: x.message }); }
    finally { setBusy(""); }
  };
  return (
    <div className="mt-8 space-y-8">
      <form onSubmit={saveProfile} className="plate space-y-4 p-6" aria-labelledby="prof-h">
        <h2 id="prof-h" className="display text-[1.8rem]">Profile</h2>
        <div className="mono dim">Email · {email}</div>
        <label className="field"><span className="lbl">Display name</span><input className="input" value={p.displayName} onChange={(e) => setP({ ...p, displayName: e.target.value })} maxLength={40} required aria-invalid={!!pe.displayName} />{pe.displayName && <p className="field-error">{pe.displayName}</p>}</label>
        <label className="field"><span className="lbl">Bio</span><textarea className="input" rows={3} value={p.bio} onChange={(e) => setP({ ...p, bio: e.target.value })} maxLength={280} aria-invalid={!!pe.bio} />{pe.bio && <p className="field-error">{pe.bio}</p>}</label>
        {pe._ && !pe.displayName && !pe.bio && <p role="alert" className="field-error">{pe._}</p>}
        <button className="btn btn-sm" disabled={busy === "p"}>{busy === "p" ? "Saving…" : "Save profile"}</button>
      </form>
      <form onSubmit={savePw} className="plate space-y-4 p-6" aria-labelledby="pw-h">
        <h2 id="pw-h" className="display text-[1.8rem]">Password</h2>
        <label className="field"><span className="lbl">Current password</span><input className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></label>
        <label className="field"><span className="lbl">New password (8+ characters)</span><input className="input" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} minLength={8} required aria-invalid={!!we.newPassword} />{we.newPassword && <p className="field-error">{we.newPassword}</p>}</label>
        {we._ && <p role="alert" className="field-error">{we._}</p>}
        <button className="btn btn-sm" disabled={busy === "w"}>{busy === "w" ? "Changing…" : "Change password"}</button>
      </form>
    </div>
  );
}
