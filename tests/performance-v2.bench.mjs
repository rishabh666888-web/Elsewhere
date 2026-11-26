// Production-build benchmark for the Atlas (Person C). Not part of `npm test`.
//   node tests/performance-v2.bench.mjs <baseUrl> <label> [outFile]
// Requires a running `next start` and a Chromium (CHROMIUM_PATH or playwright default).
// Numbers are from headless Chromium with SOFTWARE rendering (no GPU) — compare runs on the SAME machine only.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const [base = "http://localhost:3200", label = "run", out] = process.argv.slice(2);
const exe = process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const SECONDS = Number(process.env.BENCH_SECONDS ?? 30);

const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };
const r1 = (n) => Math.round(n * 10) / 10;

const INIT = () => {
  window.__b = { lcp: 0, cls: 0, long: [], ev: [], frames: [], rec: false };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__b.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__b.cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__b.long.push(e.duration); }).observe({ type: "longtask", buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__b.ev.push(e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true }); } catch {}
  let last = 0;
  const loop = (t) => { if (window.__b.rec && last) window.__b.frames.push(t - last); last = t; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
};

async function metrics(cdp) { const { metrics } = await cdp.send("Performance.getMetrics"); return Object.fromEntries(metrics.map((m) => [m.name, m.value])); }

async function profile(browser, name, ctxOpts, cpuRate) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.addInitScript(INIT);
  if (process.env.BENCH_QUALITY) await page.addInitScript((q) => { try { localStorage.setItem("elsewhere:quality-v2", q); } catch {} }, process.env.BENCH_QUALITY);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable"); await cdp.send("Network.enable");
  if (cpuRate > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
  let bytes = 0, reqs = 0; const js = { b: 0 };
  cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; reqs++; });
  const res = { profile: name, viewport: ctxOpts.viewport, cpuThrottle: cpuRate };

  await page.goto(`${base}/atlas`, { waitUntil: "load" });
  await page.waitForTimeout(3500);
  const first = await page.evaluate(() => ({ lcp: window.__b.lcp, cls: window.__b.cls }));
  res.load = { lcpMs: r1(first.lcp), cls: Math.round(first.cls * 1000) / 1000, transferredKB: Math.round(bytes / 1024), requests: reqs };

  // idle cost: 6 s with no input
  const m0 = await metrics(cdp); await page.waitForTimeout(6000); const m1 = await metrics(cdp);
  res.idle = { cpuBusyPct: r1(((m1.TaskDuration - m0.TaskDuration) / 6) * 100), scriptMsPerSec: r1(((m1.ScriptDuration - m0.ScriptDuration) / 6) * 1000), layoutRecalcMsPerSec: r1((((m1.LayoutDuration + m1.RecalcStyleDuration) - (m0.LayoutDuration + m0.RecalcStyleDuration)) / 6) * 1000) };

  // interaction: reality switching + marker select + pan + wheel zoom, SECONDS long
  await page.evaluate(() => { window.__b.frames = []; window.__b.long = []; window.__b.ev = []; window.__b.rec = true; });
  const mA = await metrics(cdp);
  const t0 = Date.now(); let shifts = 0, step = 0;
  const vp = ctxOpts.viewport, cx = vp.width / 2, cy = vp.height / 2;
  const touch = !!ctxOpts.hasTouch;
  while ((Date.now() - t0) / 1000 < SECONDS) {
    const radios = page.getByRole("radio");
    await radios.nth(step % 3 === 0 ? 1 : step % 3 === 1 ? 2 : 0).click({ timeout: 4000 }).catch(() => {}); shifts++;
    await page.waitForTimeout(1900);
    const marker = page.locator("[data-marker]").nth(step % 3);
    await marker.click({ timeout: 3000, force: true }).catch(() => {});
    await page.waitForTimeout(1100);
    if (!touch) {
      await page.mouse.move(cx, cy); await page.mouse.down();
      for (let i = 0; i < 30; i++) { await page.mouse.move(cx - i * 8, cy - i * 3); await page.waitForTimeout(16); }
      await page.mouse.up();
      for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(40); }
      for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(40); }
    }
    await page.keyboard.press("Escape").catch(() => {});
    step++;
  }
  const mB = await metrics(cdp);
  const run = await page.evaluate(() => { window.__b.rec = false; return { f: window.__b.frames, l: window.__b.long, e: window.__b.ev }; });
  const secs = (Date.now() - t0) / 1000;
  res.interaction = {
    seconds: r1(secs), realityShifts: shifts, frames: run.f.length, avgFps: r1(run.f.length / secs),
    frameMs: { p50: r1(pct(run.f, 50)), p95: r1(pct(run.f, 95)), p99: r1(pct(run.f, 99)), max: r1(Math.max(0, ...run.f)) },
    framesOver33msPct: r1((run.f.filter((x) => x > 33.4).length / Math.max(1, run.f.length)) * 100),
    longTasks: { count: run.l.length, totalMs: Math.round(run.l.reduce((a, b) => a + b, 0)), maxMs: Math.round(Math.max(0, ...run.l)) },
    eventDurationMs: { count: run.e.length, p98: r1(pct(run.e, 98)), max: r1(Math.max(0, ...run.e)) },
    cpuBusyPct: r1(((mB.TaskDuration - mA.TaskDuration) / secs) * 100), scriptMs: Math.round((mB.ScriptDuration - mA.ScriptDuration) * 1000), layoutRecalcMs: Math.round(((mB.LayoutDuration + mB.RecalcStyleDuration) - (mA.LayoutDuration + mA.RecalcStyleDuration)) * 1000),
  };

  // memory: 10 client-side round trips Atlas <-> Artifacts
  const heap = async () => { await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage"); const m = await metrics(cdp); const c = await cdp.send("Memory.getDOMCounters"); return { heapMB: r1(m.JSHeapUsedSize / 1048576), nodes: c.nodes, listeners: c.jsEventListeners }; };
  await page.waitForTimeout(800);
  const h0 = await heap();
  for (let i = 0; i < 10; i++) {
    await page.locator('a[href="/artifacts"]').first().click({ timeout: 8000 }).catch(async () => { await page.evaluate(() => window.next?.router?.push("/artifacts")); });
    await page.waitForURL(/\/artifacts$/, { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(900);
    await page.locator('a[href="/atlas"]').first().click({ timeout: 8000 }).catch(async () => { await page.evaluate(() => window.next?.router?.push("/atlas")); });
    await page.waitForURL(/\/atlas/, { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(900);
  }
  const h1 = await heap();
  res.memory = { before: h0, after10Navigations: h1, heapDeltaMB: r1(h1.heapMB - h0.heapMB), nodeDelta: h1.nodes - h0.nodes, listenerDelta: h1.listeners - h0.listeners };

  await ctx.close();
  return res;
}

const browser = await chromium.launch({ executablePath: exe, args: ["--js-flags=--expose-gc", "--enable-precise-memory-info", "--no-sandbox"] });
const result = { label, quality: process.env.BENCH_QUALITY ?? "(default: auto)", base, date: new Date().toISOString(), browser: browser.version(), cpus: (await import("node:os")).cpus().length, gpu: "none (headless software rendering)", profiles: [] };
result.profiles.push(await profile(browser, "desktop-1440x900", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 1));
result.profiles.push(await profile(browser, "mobile-390x844-4xCPU", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148" }, 4));
await browser.close();
const json = JSON.stringify(result, null, 2);
if (out) writeFileSync(out, json);
console.log(json);
