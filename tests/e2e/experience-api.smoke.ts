/**
 * HTTP-level end-to-end check against a RUNNING server (npm run build && npm start).
 *   BASE_URL=http://localhost:3100 npx tsx tests/e2e/experience-api.smoke.ts
 * Exercises the real routes, cookies and database: registration, visit, full play-through of all three flagships,
 * reload, logout/login persistence, invalid/out-of-order actions, user isolation, guest tokens.
 */
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
let failures = 0;
const check = (name: string, ok: boolean, extra = "") => { if (!ok) failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Client {
  cookie = "";
  async call(method: string, path: string, body?: unknown) {
    const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(this.cookie ? { cookie: this.cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = res.headers.getSetCookie?.() ?? [];
    for (const c of sc) { const kv = c.split(";")[0]; if (kv.endsWith("=")) this.cookie = ""; else this.cookie = kv; }
    const json = await res.json().catch(() => null);
    return { status: res.status, json, data: json?.data, err: json?.error };
  }
  act(w: string, l: string, actionId: string, payload?: unknown, guestToken?: string) { return this.call("POST", `/api/experiences/${w}/${l}/actions`, { actionId, payload, guestToken }); }
  state(w: string, l: string) { return this.call("GET", `/api/experiences/${w}/${l}`); }
  visit(w: string, l: string) { return this.call("POST", `/api/worlds/${w}/locations/${l}/visit`, {}); }
}

async function register(name: string) {
  const c = new Client(); const u = `${name}_${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`;
  const r = await c.call("POST", "/api/auth/register", { email: `${u}@example.com`, username: u, displayName: name, password: "correct horse battery" });
  if (r.status >= 300) throw new Error("register failed " + JSON.stringify(r.json));
  return { c, u };
}
async function steps(c: Client, w: string, l: string, list: [string, unknown?][]) {
  let last;
  for (const [id, p] of list) {
    last = await c.act(w, l, id, p);
    if (last.status !== 200) throw new Error(`${l}:${id} -> ${last.status} ${last.err?.message}`);
    if (p !== undefined) await sleep(1600); // respect the server-side cooldown
  }
  return last!.data;
}

(async () => {
  const { c: A, u } = await register("alice");
  const { c: B } = await register("bob");

  // ─ access rules
  check("action before visiting is forbidden (403)", (await A.act("nocturne", "last-train-station", "inspect-panel")).status === 403);
  await A.visit("nocturne", "last-train-station");
  check("hidden location has no experience (404)", (await A.state("nocturne", "sub-level-zero")).status === 404);
  check("demo world has no experience (404)", (await A.state("saltglass-reach", "mirror-ford")).status === 404);
  check("malformed action id rejected (422)", (await A.act("nocturne", "last-train-station", "../etc")).status === 422);
  check("unknown action rejected (400)", (await A.act("nocturne", "last-train-station", "win")).status === 400);
  const oversized = await A.act("nocturne", "last-train-station", "set-breakers", { answer: "x".repeat(5000) });
  check("oversized payload rejected (422)", oversized.status === 422);

  // ─ exploit attempts
  for (const id of ["take-ticket", "call-train", "set-breakers", "board-train", "view-ticket"]) check(`cannot skip ahead: ${id} (409)`, (await A.act("nocturne", "last-train-station", id, { answer: ["reserve", "signals", "platform", "lock"] })).status === 409);
  check("smuggled stage/flags are rejected (422 strict body)", (await A.call("POST", "/api/experiences/nocturne/last-train-station/actions", { actionId: "inspect-panel", stage: "complete", flags: ["power-restored"] })).status === 422);

  // ─ NOCTURNE: first interaction → train arrives → reward
  let d = await steps(A, "nocturne", "last-train-station", [["inspect-panel"], ["inspect-cabinet"], ["take-fuse"], ["inspect-noticeboard"], ["take-diagram"], ["use-fuse"]]);
  check("nocturne: schematic in inventory, detail released only after taking", d.state.inventory.some((i: { id: string; detail: string }) => i.id === "diagram" && /heart/i.test(i.detail)));
  const wrong = await A.act("nocturne", "last-train-station", "set-breakers", { answer: ["lock", "platform", "signals", "reserve"] });
  check("nocturne: wrong breaker order gives feedback and does not advance", wrong.data?.puzzle?.ok === false && wrong.data.state.stage === "circuit", wrong.data?.puzzle?.feedback);
  const rapid = await A.act("nocturne", "last-train-station", "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] });
  check("nocturne: rapid retry is throttled (429)", rapid.status === 429);
  await sleep(1200);
  d = (await A.act("nocturne", "last-train-station", "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] })).data;
  check("nocturne: correct order restores power + cinematic event", d.state.stage === "powered" && d.eventDetail?.cinematic === "power-restored" && d.state.flags.includes("door-open"));
  const reload = (await A.state("nocturne", "last-train-station")).data;
  check("nocturne: reload restores powered state", reload.state.stage === "powered" && reload.persistence === "account");
  await A.call("POST", "/api/auth/logout", {});
  const login = await A.call("POST", "/api/auth/login", { identifier: u, email: `${u}@example.com`, username: u, password: "correct horse battery" });
  check("re-login ok", login.status === 200, String(login.status));
  check("nocturne: progress survives logout/login", (await A.state("nocturne", "last-train-station")).data.state.stage === "powered");
  d = await steps(A, "nocturne", "last-train-station", [["enter-control-room"], ["read-logbook"], ["call-train", { values: { hour: 3, minute: 17, platform: 9 } }], ["board-train"], ["inspect-seat"], ["take-ticket"]]);
  check("nocturne: first completion also grants the world-changer achievement", (d.rewards?.achievements ?? []).some((a: { key: string }) => a.key === "world-changer"));
  check("nocturne: complete, artifact granted once, links to the existing mystery", d.state.done && d.rewards?.artifacts?.[0]?.slug === "ticket-to-2391" && d.state.links.mystery === "the-last-sunrise");
  const art = await A.call("GET", "/api/artifacts/ticket-to-2391");
  check("existing artifact endpoint now serves the ticket", art.status === 200 && art.data?.name === "Ticket to 2391");
  const clue = await A.call("POST", "/api/clues/clue-departure-0317/discover", {});
  check("existing clue endpoint accepts it (mystery progress)", clue.status === 200 && clue.data?.isNew === true);
  const again = await A.act("nocturne", "last-train-station", "replay");
  check("replay is allowed after completion and resets the scene", again.status === 200 && again.data.state.stage === "dark" && again.data.state.done === true);

  // ─ isolation
  await B.visit("nocturne", "last-train-station");
  check("other explorer's state is untouched", (await B.state("nocturne", "last-train-station")).data.state.stage === "dark");
  check("other explorer did not receive the artifact", (await B.call("GET", "/api/artifacts/ticket-to-2391")).data?.name !== "Ticket to 2391");

  // ─ VERDANT
  await A.visit("verdant", "glass-greenhouse");
  d = await steps(A, "verdant", "glass-greenhouse", [["inspect-pump"], ["inspect-bench"], ["take-handle"], ["inspect-chart"], ["take-chart"], ["fit-handle"], ["route-water", { answer: { j1: "east", j2: "down", j3: "west" } }]]);
  check("verdant: valves restore water", d.state.flags.includes("water-restored") && d.eventDetail?.cinematic === "water-flows");
  d = await steps(A, "verdant", "glass-greenhouse", [["read-plate"], ["tune-mirrors", { values: { m1: 45, m2: 135, m3: 317 } }]]);
  check("verdant: mirrors make the greenhouse bloom", d.state.flags.includes("bloomed") && d.eventDetail?.cinematic === "bloom");
  check("verdant: bloom persists on re-entry", (await A.state("verdant", "glass-greenhouse")).data.state.flags.includes("passage-open"));
  d = await steps(A, "verdant", "glass-greenhouse", [["enter-passage"], ["inspect-pod"], ["take-specimen"]]);
  check("verdant: specimen reward", d.state.done && d.rewards?.artifacts?.[0]?.slug === "luminous-specimen");

  // ─ ABYSS
  await A.visit("abyss", "deep-signal-chamber");
  d = await steps(A, "abyss", "deep-signal-chamber", [["inspect-relay"], ["read-maintenance-plate"], ["restart-relay", { answer: ["bleed", "coil", "buffer", "bus"] }], ["listen-passes"]]);
  check("abyss: passes are released only after the relay is restored", d.state.notes.some((n: { id: string }) => n.id === "passes"));
  const badDecode = await A.act("abyss", "deep-signal-chamber", "decode-signal", { answer: ["dash", "pair", "tick", "drop", "dash", "tick"] });
  check("abyss: wrong decode gives positional, non-spoiler feedback", badDecode.data?.puzzle?.ok === false && /5 of 6/.test(badDecode.data.puzzle.feedback), badDecode.data?.puzzle?.feedback);
  await sleep(1500);
  d = await steps(A, "abyss", "deep-signal-chamber", [["decode-signal", { answer: ["dash", "tick", "tick", "drop", "dash", "tick"] }], ["activate-transmitter"], ["inspect-structure"], ["take-cylinder"]]);
  check("abyss: transmitter reveals the structure; reward granted", d.state.done && d.rewards?.artifacts?.[0]?.slug === "transmission-cylinder");
  check("achievement is granted once, not again on later quests", !(d.rewards?.achievements ?? []).some((a: { key: string }) => a.key === "world-changer"));

  // ─ GUEST
  const G = new Client();
  const g0 = (await G.state("nocturne", "last-train-station")).data;
  check("guest gets a signed token and account-less state", g0.persistence === "guest" && typeof g0.guestToken === "string");
  let tok = g0.guestToken as string;
  for (const id of ["inspect-panel", "inspect-cabinet", "take-fuse"]) tok = (await G.act("nocturne", "last-train-station", id, undefined, tok)).data.guestToken;
  const forged = tok.split(".")[0] + ".AAAA";
  check("guest forged token rejected (400)", (await G.act("nocturne", "last-train-station", "inspect-noticeboard", undefined, forged)).status === 400);
  const gs = await G.act("nocturne", "last-train-station", "inspect-noticeboard", undefined, tok);
  check("guest progress works statelessly and writes no rewards", gs.status === 200 && gs.data.state.inventory.length === 1 && gs.data.rewards === undefined);
  check("guest progress did not touch any account", (await B.state("nocturne", "last-train-station")).data.state.stage === "dark");

  // ─ page renders
  const html = await (await fetch(`${BASE}/worlds/nocturne/locations/last-train-station`)).text();
  check("location page renders and does not embed any puzzle answers", html.includes("The Last Train Station") && !/signals.{0,20}platform.{0,20}lock/i.test(html) && !html.includes("heart first"));

  console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
