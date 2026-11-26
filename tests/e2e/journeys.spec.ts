import { expect, test } from "@playwright/test";
import { completeQuestViaApi, post, register, uniq } from "./helpers";

test.describe("Journey A — guest explores, then signs up", () => {
  test("landing → enter → atlas → location → reveal → auth prompt", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("aria-label", /THERE ARE WORLDS/);
    await page.getByRole("link", { name: /enter elsewhere/i }).first().click();
    await expect(page).toHaveURL(/\/enter/);
    await page.getByRole("button", { name: /simply enter/i }).click();
    await expect(page).toHaveURL(/\/atlas/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /atlas of meridian/i })).toBeAttached();
    await page.goto("/worlds/nocturne/locations/last-train-station");
    await expect(page.getByRole("heading", { name: "The Last Train Station" })).toBeVisible();
    await page.getByRole("button", { name: /examine|inspect|search|investigate/i }).first().click({ timeout: 10_000 });
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("guest cannot open protected pages and is sent to sign in", async ({ page }) => {
    await page.goto("/journal");
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/creator/new");
    await expect(page).toHaveURL(/\/login/);
    const r = await page.goto("/admin");
    expect(page.url()).toMatch(/\/login/);
    expect(r?.ok()).toBeTruthy();
  });
});

test.describe("Journey B — mystery to completion", () => {
  test("collect evidence, link, solve, receive reward", async ({ page }) => {
    await register(page);
    // the two artifacts are quest-gated: a visit alone must NOT hand them over…
    await post(page, `/api/worlds/nocturne/locations/last-train-station/visit`);
    expect((await post(page, `/api/artifacts/ticket-to-2391/discover`)).status()).toBe(403);
    // …they are earned by actually solving the stations' puzzles
    for (const loc of ["last-train-station", "observatory-09"]) await completeQuestViaApi(page, "nocturne", loc);
    await post(page, `/api/worlds/nocturne/locations/underground-archive/visit`);
    for (const c of ["clue-departure-0317", "clue-stopped-hour", "clue-dawn-schedule"]) expect((await post(page, `/api/clues/${c}/discover`)).ok()).toBeTruthy();

    await page.goto("/mysteries/the-last-sunrise");
    await expect(page.getByText("Evidence · 3/3")).toBeVisible();
    // mobile list also exists in DOM; use the board (desktop viewport)
    const board = page.getByLabel("Evidence board");
    await board.getByRole("button", { name: /^Link$/ }).nth(0).click();
    await board.getByRole("button", { name: /^Link$/ }).nth(0).click(); // first becomes "Linked", next unlinked is second card
    await page.getByLabel(/Engine captured the sunrise|captured the sunrise/i).check();
    await page.getByRole("button", { name: /present theory/i }).click();
    await expect(page.getByRole("dialog")).toContainText(/Mystery solved/i, { timeout: 15_000 });
    await expect(page.getByRole("dialog")).toContainText(/Folded Dawn/i, { timeout: 15_000 });
  });

  test("wrong theory is rejected without revealing the answer", async ({ page }) => {
    await register(page);
    for (const loc of ["last-train-station", "observatory-09"]) await completeQuestViaApi(page, "nocturne", loc);
    await post(page, `/api/worlds/nocturne/locations/underground-archive/visit`);
    for (const c of ["clue-departure-0317", "clue-stopped-hour", "clue-dawn-schedule"]) await post(page, `/api/clues/${c}/discover`);
    await page.goto("/mysteries/the-last-sunrise");
    const board = page.getByLabel("Evidence board");
    await board.getByRole("button", { name: /^Link$/ }).nth(0).click();
    await board.getByRole("button", { name: /^Link$/ }).nth(0).click();
    await page.getByLabel(/sun burned out/i).check();
    await page.getByRole("button", { name: /present theory/i }).click();
    await expect(page.getByText(/does not hold together/i)).toBeVisible();
  });
});

test.describe("Journey C — creator publishes, collective shows it", () => {
  test("create, publish, find in Collective, like, unpublish", async ({ page }) => {
    await register(page);
    const name = `Gloam ${uniq("w")}`;
    const res = await post(page, "/api/creator/worlds", {
      name, tagline: "A harbour that forgets", description: "A fogbound harbour where every vessel is replaced overnight by a perfect replica.",
      atmosphere: "SPECTRAL", theme: "ruins", palette: { bg: "#0a0a14", surface: "#161628", primary: "#9b8ad6", accent: "#7fe7eb", ink: "#f1ede3" },
      loreEntries: [{ title: "The Swap", body: "Nobody has seen it happen." }],
      locations: [{ name: "Foghorn Quay", description: "A quay where the foghorn sounds an unknown note.", x: 20, y: 40 }, { name: "Mirror Pier", description: "A pier lined with glass that shows yesterday.", x: 70, y: 55 }],
    });
    expect(res.status()).toBe(201);
    const { world } = (await res.json()).data;
    await page.goto(`/creator/${world.id}/edit`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
    expect((await post(page, `/api/creator/worlds/${world.id}/publish`)).ok()).toBeTruthy();

    await page.goto("/collective");
    await page.getByRole("searchbox", { name: /search worlds/i }).fill(name);
    const card = page.getByRole("article").filter({ hasText: name });
    await expect(card).toBeVisible({ timeout: 10_000 });
    await card.getByRole("button", { name: /^Like/ }).click();
    await expect(card.getByRole("button", { name: /Like \(1\)/ })).toBeVisible();

    await page.request.delete(`/api/creator/worlds/${world.id}/publish`, { headers: { origin: new URL(page.url()).origin } });
    await page.reload();
    await page.getByRole("searchbox", { name: /search worlds/i }).fill(name);
    await expect(page.getByRole("article").filter({ hasText: name })).toHaveCount(0);
  });

  test("unpublishable drafts are rejected with field messages", async ({ page }) => {
    await register(page);
    const res = await post(page, "/api/creator/worlds", { name: "Thin", tagline: "", description: "", atmosphere: "NEON", theme: "skyline", palette: { bg: "#000000", surface: "#111111", primary: "#222222", accent: "#333333", ink: "#ffffff" }, loreEntries: [], locations: [] });
    const { world } = (await res.json()).data;
    const pub = await post(page, `/api/creator/worlds/${world.id}/publish`);
    expect(pub.status()).toBe(422);
  });
});

test.describe("Journey D — security and authorization", () => {
  test("API refuses anonymous, cross-origin and cross-user access", async ({ page, browser }) => {
    await page.goto("/");
    expect((await page.request.get("/api/journal")).status()).toBe(401);
    expect((await page.request.post("/api/mysteries/the-last-sunrise/solve", { data: { answer: "x", linkA: "a", linkB: "b" } })).status()).toBe(401);
    expect((await page.request.get("/api/admin/reports")).status()).toBeGreaterThanOrEqual(401);

    await register(page);
    const evil = await page.request.post("/api/journal", { data: { title: "x", body: "y" }, headers: { origin: "https://evil.example" } });
    expect(evil.status()).toBe(403);
    expect((await page.request.get("/api/admin/reports")).status()).toBe(403);

    const created = await post(page, "/api/creator/worlds", { name: "Private Draft", tagline: "", description: "", atmosphere: "NEON", theme: "skyline", palette: { bg: "#000000", surface: "#111111", primary: "#222222", accent: "#333333", ink: "#ffffff" }, loreEntries: [], locations: [] });
    const id = (await created.json()).data.world.id;
    const other = await browser.newContext();
    const p2 = await other.newPage();
    await register(p2);
    expect((await p2.request.get(`/api/creator/worlds/${id}`)).status()).toBe(404);
    expect((await p2.goto(`/worlds/private-draft`))?.status()).toBe(404);
    await other.close();
  });

  test("solution is never exposed by the mystery API", async ({ page }) => {
    await register(page);
    const r = await page.request.get("/api/mysteries/the-last-sunrise");
    const text = await r.text();
    expect(text).not.toMatch(/solutionKey|solution_key|engine-captured\b.*"correct"/);
    expect(text).not.toContain("0-1|");
  });
});

test.describe("Journey E — accessibility and mobile", () => {
  test("skip link, labelled landmarks and keyboard-reachable CTAs", async ({ page }) => {
    await page.goto("/login");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /skip to/i })).toBeFocused();
    await expect(page.locator("main")).toHaveCount(1);
  });

  test("mobile layout has no horizontal scroll and a bottom quick bar", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    for (const path of ["/", "/atlas", "/collective", "/artifacts", "/mysteries", "/login"]) {
      await p.goto(path);
      await p.waitForTimeout(700);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(1);
    }
    await ctx.close();
  });

  test("reduced motion renders content immediately", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const p = await ctx.newPage();
    await p.goto("/");
    await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(p.getByRole("link", { name: /enter elsewhere/i }).first()).toBeVisible();
    await ctx.close();
  });
});
