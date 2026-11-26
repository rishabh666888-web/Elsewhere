"use client";
import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useAudio } from "@/components/providers/Audio";
import { type Reality } from "@/lib/realities";
import { WORLD_COPY } from "./worldCopy";
import s from "./landing.module.css";

/**
 * The first-screen sound choice. It is part of the hero's composition, never a modal or a permission popup, and
 * nothing plays until the visitor taps ENABLE (a real gesture). It drives the same engine as the nav control.
 */
export function AudioGate({ reality }: { reality: Reality }) {
  const audio = useAudio();
  const [note, setNote] = useState("");

  if (!audio.supported) return <p className={s.gate} role="status"><span className={s.gateLabel}>Sound is not available in this browser.</span></p>;

  const enable = async () => { setNote(""); const ok = await audio.enable(); if (!ok) setNote("Your browser blocked audio. Tap again to retry."); };

  if (audio.enabled) {
    return (
      <div className={s.gate} data-state="on">
        <span className={s.gateLabel} role="status">Immersive audio on · {WORLD_COPY[reality].sound}</span>
        <div className={s.gateRow}>
          <button type="button" className={s.gateIcon} onClick={audio.disable} aria-label="Mute immersive audio" data-cursor="hover"><Volume2 size={18} aria-hidden /></button>
          <label className={s.gateVol}><span className="sr-only">Sound volume</span>
            <input type="range" min={0.05} max={1} step={0.05} value={audio.volume} onChange={(e) => audio.setVolume(Number(e.target.value))} />
          </label>
        </div>
      </div>
    );
  }

  if (audio.preference === "off") {
    return (
      <div className={s.gate} data-state="off">
        <button type="button" className={s.gateChip} onClick={enable} data-cursor="hover"><VolumeX size={16} aria-hidden />Sound is off. ENABLE IMMERSIVE AUDIO</button>
        {note && <span className={s.gateNote} role="status">{note}</span>}
      </div>
    );
  }

  const returning = audio.preference === "on";
  return (
    <div className={s.gate} data-state="ask" role="group" aria-labelledby="gate-l">
      <span id="gate-l" className={s.gateLabel}>{returning ? "WELCOME BACK. SOUND IS ONE TAP AWAY" : "BEST EXPERIENCED WITH SOUND"}</span>
      <div className={s.gateRow}>
        <button type="button" className="btn btn-sm" onClick={enable} data-cursor="hover"><Volume2 size={16} aria-hidden />{returning ? "RESUME IMMERSIVE AUDIO" : "ENABLE IMMERSIVE AUDIO"}</button>
        <button type="button" className={`btn btn-sm btn-ghost`} onClick={audio.disable} data-cursor="hover">CONTINUE SILENTLY</button>
      </div>
      {note && <span className={s.gateNote} role="status">{note}</span>}
    </div>
  );
}
