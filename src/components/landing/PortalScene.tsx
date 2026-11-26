"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuality, scaleCount } from "@/components/performance-v2";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mulberry32 } from "@/lib/rng";

function Rings({ reduced, count }: { reduced: boolean; count: number }) {
  const group = useRef<THREE.Group>(null);
  const pts = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const r = mulberry32(317); const n = count; const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const ring = Math.floor(r() * 4), R = 1.2 + ring * 0.55 + (r() - 0.5) * 0.12, t = r() * Math.PI * 2;
      a[i * 3] = Math.cos(t) * R; a[i * 3 + 1] = Math.sin(t) * R; a[i * 3 + 2] = (r() - 0.5) * 0.35;
    }
    return a;
  }, [count]);
  useFrame((s, dt) => {
    if (reduced) return;
    const g = group.current!, p = pts.current!;
    p.rotation.z += dt * 0.08;
    g.rotation.y += ((s.pointer.x * 0.35) - g.rotation.y) * 0.04;
    g.rotation.x += ((-s.pointer.y * 0.25) - g.rotation.x) * 0.04;
  });
  return (
    <group ref={group}>
      <points ref={pts}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <pointsMaterial size={0.018} color="#7fe7eb" transparent opacity={0.85} depthWrite={false} sizeAttenuation />
      </points>
      <mesh><ringGeometry args={[0.55, 0.57, 96]} /><meshBasicMaterial color="#d8b879" transparent opacity={0.8} /></mesh>
      <mesh><circleGeometry args={[0.55, 64]} /><meshBasicMaterial color="#05070d" /></mesh>
    </group>
  );
}

export default function PortalScene({ reduced }: { reduced: boolean }) {
  const { tier, profile } = useQuality();
  // stop rendering while the tab is hidden: a background tab should cost nothing
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    on(); document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return (
    <Canvas dpr={[1, Math.min(1.6, profile.maxDpr)]} camera={{ position: [0, 0, 4.2], fov: 50 }} frameloop={reduced || hidden ? "demand" : "always"} gl={{ antialias: false, powerPreference: "high-performance" }} aria-hidden>
      <Rings count={scaleCount(2600, tier)} reduced={reduced} />
    </Canvas>
  );
}
