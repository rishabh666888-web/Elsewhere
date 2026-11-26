import { expect, test, type Page } from "@playwright/test";

/** Wraps AudioContext so the test can observe the REAL engine: how many contexts exist and in what state. */
async function instrument(page: Page) {
  await page.addInitScript(() => {
    const W = window as unknown as { AudioContext: typeof AudioContext; __ctxs: AudioContext[] };
    W.__ctxs = [];
    const Orig = W.AudioContext;
    W.AudioContext = class extends Orig { constructor(o?: AudioContextOptions) { super(o); W.__ctxs.push(this); } } as typeof AudioContext;
  });
}
const snap = (page: Page) => page.evaluate(() => (window as unknown as { __ctxs: AudioContext[] }).__ctxs.map((c) => c.state));

test.describe("Audio lifecycle (real engine, real browser)", () => {
  test("no audio context exists before consent; 'continue silently' never creates one", async ({ page }) => {
    await instrument(page);
    await page.goto("/");
    await page.waitForTimeout(1200);
    expect(await snap(page)).toEqual([]);
    await page.getByRole("button", { name: "CONTINUE SILENTLY" }).click();
    await page.waitForTimeout(800);
    expect(await snap(page)).toEqual([]);
  });

  test("consent creates exactly one running context; mute suspends it; re-enable reuses it (no duplicates)", async ({ page }) => {
    await instrument(page);
    await page.goto("/");
    await page.getByRole("button", { name: "ENABLE IMMERSIVE AUDIO" }).click();
    await expect.poll(() => snap(page)).toEqual(["running"]);
    await page.getByRole("button", { name: "Mute immersive sound" }).click();
    await expect.poll(() => snap(page), { timeout: 5000 }).toEqual(["suspended"]);
    await page.getByRole("button", { name: /ENABLE IMMERSIVE AUDIO/ }).click();
    await expect.poll(() => snap(page)).toEqual(["running"]);
  });

  test("sound state survives client navigation (still one context) and the nav reflects it", async ({ page }) => {
    await instrument(page);
    await page.goto("/");
    await page.getByRole("button", { name: "ENABLE IMMERSIVE AUDIO" }).click();
    await expect.poll(() => snap(page)).toEqual(["running"]);
    await page.getByRole("link", { name: /explore the atlas/i }).first().click();
    await expect(page).toHaveURL(/\/atlas/);
    await page.waitForTimeout(1500);
    expect(await snap(page)).toEqual(["running"]);
    await expect(page.getByRole("button", { name: "Mute immersive sound" })).toBeVisible();
    // switching realities must retune the SAME engine, never spawn another
    for (const r of ["verdant", "abyss", "nocturne", "verdant"]) { await page.locator(`[data-r="${r}"]`).click(); await page.waitForTimeout(300); }
    await page.waitForTimeout(2500);
    expect((await snap(page)).length).toBe(1);
  });

  test("a hidden tab goes silent and resumes with the tab, no new gesture", async ({ page }) => {
    await instrument(page);
    await page.goto("/");
    await page.getByRole("button", { name: "ENABLE IMMERSIVE AUDIO" }).click();
    await expect.poll(() => snap(page)).toEqual(["running"]);
    const hide = (h: boolean) => page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    }, h);
    await hide(true);
    await expect.poll(() => snap(page), { timeout: 5000 }).toEqual(["suspended"]);
    await hide(false);
    await expect.poll(() => snap(page), { timeout: 5000 }).toEqual(["running"]);
  });

  test("leaving the page cleans up: no console errors from the audio layer", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await instrument(page);
    await page.goto("/");
    await page.getByRole("button", { name: "ENABLE IMMERSIVE AUDIO" }).click();
    await page.goto("/login");
    await page.goto("/");
    expect(errors).toEqual([]);
  });
});
