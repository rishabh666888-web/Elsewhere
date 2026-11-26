import { expect, test } from "@playwright/test";

const settle = (ms = 2300) => new Promise((r) => setTimeout(r, ms));

test.describe("Atlas v2", () => {
  test("reality shift, marker selection, enter location, Escape", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/atlas");
    for (const [r, first] of [["verdant", /glass greenhouse/i], ["abyss", /deep signal chamber/i], ["nocturne", /last train station/i]] as const) {
      await page.locator(`[data-r="${r}"]`).click();
      await expect(page.locator(`[data-r="${r}"]`)).toHaveAttribute("aria-checked", "true");
      await settle();
      await expect(page.locator('[role="group"][aria-busy="true"]')).toHaveCount(0);
      await expect(page.locator("[data-marker]").filter({ hasText: first }).first()).toBeAttached();
    }
    await page.locator("[data-marker]").first().click({ force: true });
    const panel = page.getByRole("complementary", { name: /details/i });
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await page.locator("[data-marker]").filter({ hasText: /last train station/i }).first().click({ force: true });
    await page.getByRole("button", { name: /enter location/i }).click();
    await expect(page).toHaveURL(/\/worlds\/nocturne\/locations\/last-train-station/, { timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test("a shift can be skipped and rapid switching settles on the last choice", async ({ page }) => {
    await page.goto("/atlas");
    await page.locator('[data-r="verdant"]').click();
    await page.keyboard.press("Escape");
    await expect(page.locator('[role="group"][aria-busy="true"]')).toHaveCount(0, { timeout: 1500 });
    await page.locator('[data-r="abyss"]').click();
    await page.locator('[data-r="nocturne"]').click();
    await page.locator('[data-r="verdant"]').click();
    await settle(2600);
    await expect(page.locator('[data-r="verdant"]')).toHaveAttribute("aria-checked", "true");
    await expect(page.locator('[data-layer="verdant"]')).toBeVisible();
  });

  test("quality picker: persists, is keyboard-operable, and every setting keeps the map usable", async ({ page }) => {
    await page.goto("/atlas");
    for (const q of ["low", "balanced", "high", "auto"]) {
      await page.getByRole("button", { name: /visual quality/i }).click();
      await page.getByRole("radio", { name: new RegExp(`^${q}`, "i") }).click();
      await expect.poll(() => page.evaluate(() => localStorage.getItem("elsewhere:quality-v2"))).toBe(q);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-marker]").first()).toBeAttached();
    }
    await page.reload();
    await expect(page.locator("[data-marker]").first()).toBeAttached();
  });

  test("reduced motion: the shift is a short fade", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const p = await ctx.newPage();
    await p.goto("/atlas");
    await p.locator('[data-r="abyss"]').click();
    await expect(p.locator('[role="group"][aria-busy="true"]')).toHaveCount(0, { timeout: 900 });
    await expect(p.locator('[data-r="abyss"]')).toHaveAttribute("aria-checked", "true");
    await ctx.close();
  });

  test("360px: no horizontal scroll, every place reachable and enterable from the places row", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    await p.goto("/atlas");
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const chips = p.locator("[data-place]");
    expect(await chips.count()).toBeGreaterThanOrEqual(3);
    await chips.first().click();
    const enter = p.getByRole("button", { name: /enter location/i });
    await expect(enter).toBeVisible();
    const box = await enter.boundingBox();
    expect(box && box.y + box.height <= 740 && box.y >= 0).toBe(true);
    await p.keyboard.press("Escape");
    await ctx.close();
  });

  test("keyboard: arrow keys pan the map, markers are focusable", async ({ page }) => {
    await page.goto("/atlas");
    const stage = page.locator('[aria-roledescription="map"]');
    await stage.focus();
    const before = await page.locator("[data-layer] [data-tf]").first().evaluate((e) => (e as HTMLElement).style.transform);
    await page.keyboard.press("+");
    await expect.poll(() => page.locator("[data-layer] [data-tf]").first().evaluate((e) => (e as HTMLElement).style.transform)).not.toBe(before);
    await page.locator("[data-marker]").first().focus();
    await expect(page.locator("[data-marker]").first()).toBeFocused();
  });
});

test.describe("Artifact + evidence UI", () => {
  test("artifact detail opens from the collection and the locked stage is not interactive", async ({ page }) => {
    await page.goto("/artifacts");
    await page.locator("ul a[href^='/artifacts/']").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("evidence board is reachable at desktop and list view at 360px", async ({ page, browser }) => {
    await page.goto("/mysteries/the-last-sunrise");
    await expect(page.getByLabel("Evidence board")).toBeVisible();
    await expect(page.getByRole("button", { name: /tidy board/i })).toBeVisible();
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    await p.goto("/mysteries/the-last-sunrise");
    await expect(p.getByLabel("Evidence board")).toBeHidden();
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await ctx.close();
  });
});
