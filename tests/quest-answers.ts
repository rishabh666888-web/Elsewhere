/** Test-side spec of every puzzle answer; the walker proves each quest is completable from first interaction. */
export const ANSWERS: Record<string, Record<string, unknown>> = {
  "last-train-station": { "set-breakers": { answer: ["reserve", "signals", "platform", "lock"] }, "call-train": { values: { hour: 3, minute: 17, platform: 9 } } },
  "glass-greenhouse": { "route-water": { answer: { j1: "east", j2: "down", j3: "west" } }, "tune-mirrors": { values: { m1: 45, m2: 135, m3: 317 } } },
  "deep-signal-chamber": { "restart-relay": { answer: ["bleed", "coil", "buffer", "bus"] }, "decode-signal": { answer: ["dash", "tick", "tick", "drop", "dash", "tick"] } },
  "observatory-09": { "work-it": { values: { az: 317, alt: 17 } } },
  "silent-market": { "work-it": { answer: ["rain", "fog", "silence", "dawn"] } },
  "underground-archive": { "work-it": { answer: ["council", "bureau", "quiet", "dawn"] } },
  "solar-gardens": { "work-it": { answer: { a: "third", b: "second", c: "first" } } },
  "root-cathedral": { "work-it": { answer: { near: "amber", mid: "green", far: "violet" } } },
  "forgotten-library": { "work-it": { values: { bearing: 317 } } },
  "submerged-transit-hub": { "work-it": { answer: { g1: "t0258", g2: "t0309", g3: "t0317" } } },
  "flooded-observatory": { "work-it": { answer: ["c", "a", "d", "b"] } },
  "lighthouse-below": { "work-it": { values: { sweep: 180, tilt: 17 } } },
};
