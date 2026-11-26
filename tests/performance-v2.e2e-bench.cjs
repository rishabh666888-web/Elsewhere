// Usage: node tests/performance-v2.e2e-bench.cjs <baseUrl> <label> [reps]
//   Run against a PRODUCTION build (npm run build && npm start). Writes benchmarks/bench-e2e-<label>.json.
//   Optional: E2E_CHROMIUM_PATH=/path/to/chrome. Add E2E_GPU=1 on a machine with a real GPU (drops the SwiftShader flags).
const { chromium } = require("playwright-core");
const BASE = process.argv[2], LABEL = process.argv[3], REPS = +(process.argv[4] || 1);
if (!BASE || !LABEL) { console.error("usage: node tests/performance-v2.e2e-bench.cjs <baseUrl> <label> [reps]"); process.exit(2); }
const INIT = () => {
  window.__f = []; window.__run = false; window.__lt = []; window.__lcp = 0; window.__cls = 0; window.__fcp = 0;
  const loop = (t) => { if (window.__run) window.__f.push(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__fcp = e.startTime; }).observe({ type: "paint", buffered: true }); } catch {}
};
const stats = (f, ltAll, t0, t1) => {
  if (f.length < 3) return { frames: f.length };
  const d = []; for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]);
  const s = [...d].sort((a, b) => a - b); const q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  const lt = ltAll.filter(([st]) => st >= t0 && st <= t1);
  return { frames: f.length, fps: +(1000 * (f.length - 1) / (f[f.length - 1] - f[0])).toFixed(1), avgMs: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1), p50: +q(.5).toFixed(1), p95: +q(.95).toFixed(1), maxMs: +s[s.length - 1].toFixed(1), longTasks: lt.length, blockingMs: +lt.reduce((a, [, du]) => a + Math.max(0, du - 50), 0).toFixed(0) };
};
async function sample(page, fn) {
  await page.evaluate(() => { window.__f = []; window.__run = true; });
  const t0 = await page.evaluate(() => performance.now());
  await fn();
  const [f, lt, t1] = await page.evaluate(() => { window.__run = false; return [window.__f, window.__lt, performance.now()]; });
  return stats(f, lt, t0, t1);
}
async function bytes(page) { return page.evaluate(() => { const r = performance.getEntriesByType("resource"); const js = r.filter(e => e.name.endsWith(".js")); return { requests: r.length, jsKB: Math.round(js.reduce((a, e) => a + (e.encodedBodySize || 0), 0) / 1024), totalKB: Math.round(r.reduce((a, e) => a + (e.encodedBodySize || 0), 0) / 1024) }; }); }
const heap = (page) => page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);

async function run() {
  const b = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM_PATH || undefined, args: [...(process.env.E2E_GPU ? [] : ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"]), "--ignore-gpu-blocklist", "--enable-precise-memory-info"] });
  const out = { home: {}, atlas: {} };
  // ── homepage
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); await page.addInitScript(INIT);
    await page.goto(BASE + "/", { waitUntil: "load" }); await page.waitForTimeout(6000);
    const nav = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), fcp: Math.round(window.__fcp), lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3) }; });
    out.home.load = { ...nav, ...(await bytes(page)) };
    out.home.idle = await sample(page, () => page.waitForTimeout(3000));
    out.home.scroll = await sample(page, async () => { for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 260); await page.waitForTimeout(110); } });
    out.home.heapMB = await heap(page);
    out.home.pageLongTasksTotal = await page.evaluate(() => window.__lt.length);
    await ctx.close(); }
  // ── atlas per quality
  for (const q of ["auto", "high", "balanced", "low"]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript((q) => { try { localStorage.setItem("elsewhere:quality-v2", q); } catch {} }, q);
    const page = await ctx.newPage(); await page.addInitScript(INIT);
    await page.goto(BASE + "/atlas", { waitUntil: "load" }); await page.waitForTimeout(4000);
    const r = { };
    r.heapStartMB = await heap(page);
    r.idle = await sample(page, () => page.waitForTimeout(3000));
    r.pan = await sample(page, async () => { await page.mouse.move(700, 450); await page.mouse.down(); for (let i = 0; i < 60; i++) { await page.mouse.move(700 + Math.sin(i / 6) * 260, 450 + Math.cos(i / 6) * 140); await page.waitForTimeout(25); } await page.mouse.up(); });
    r.zoom = await sample(page, async () => { for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(80); } for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(80); } });
    r.shift = await sample(page, async () => { for (const w of ["verdant", "abyss", "nocturne"]) { await page.locator(`[data-r="${w}"]`).click(); await page.waitForTimeout(2600); } });
    r.heapEndMB = await heap(page);
    out.atlas[q] = r;
    await ctx.close();
  }
  // ── world exploration (guest scene) + artifact + mobile atlas
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); await page.addInitScript(INIT);
    await page.goto(BASE + "/worlds/verdant/locations/glass-greenhouse", { waitUntil: "load" }); await page.waitForTimeout(4000);
    out.scene = await sample(page, async () => { for (let i = 0; i < 40; i++) { await page.mouse.move(200 + i * 25, 300 + (i % 7) * 40); await page.waitForTimeout(50); } });
    out.scene.heapMB = await heap(page);
    await ctx.close(); }
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const page = await ctx.newPage(); await page.addInitScript(INIT);
    await page.goto(BASE + "/atlas", { waitUntil: "load" }); await page.waitForTimeout(4000);
    out.mobileAtlas = { idle: await sample(page, () => page.waitForTimeout(3000)), shift: await sample(page, async () => { for (const w of ["verdant", "abyss"]) { await page.locator(`[data-r="${w}"]`).click(); await page.waitForTimeout(2600); } }) };
    await ctx.close(); }
  await b.close(); return out;
}
(async () => { const all = []; for (let i = 0; i < REPS; i++) all.push(await run()); require("fs").mkdirSync(__dirname + "/../benchmarks", { recursive: true }); require("fs").writeFileSync(__dirname + `/../benchmarks/bench-e2e-${LABEL}.json`, JSON.stringify({ label: LABEL, base: BASE, reps: all }, null, 1)); console.log("done", LABEL); })();
