"use client";
import Link from "next/link";
import { useApp } from "@/lib/store";
import { HeroSection } from "./HeroSection";
import { FracturedMeridian } from "./FracturedMeridian";
import { WorldTriptych } from "./WorldTriptych";
import { SignalScene } from "./SignalScene";
import { ExplorationPreview } from "./ExplorationPreview";
import { Invitation } from "./Invitation";
import s from "./landing.module.css";

/**
 * The homepage, as six beats: Arrival, the fractured Meridian, the world triptych, a signal at 03:17,
 * how exploration works, and the invitation. The chosen reality lives in the shared store so the hero, the sound and the
 * Atlas all agree about which world you are looking through.
 */
export function Landing() {
  const reality = useApp((st) => st.reality);
  const setReality = useApp((st) => st.setReality);
  return (
    <div className={s.landing}>
      <HeroSection reality={reality} onReality={setReality} />
      <FracturedMeridian />
      <WorldTriptych reality={reality} />
      <SignalScene />
      <ExplorationPreview />
      <Invitation reality={reality} />
      <footer className={s.footer}>ELSEWHERE · Meridian does not appear on any map. <Link href="/collective" className={s.underline}>The Collective</Link></footer>
    </div>
  );
}
