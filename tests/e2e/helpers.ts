import { expect, type Page } from "@playwright/test";

export const uniq = (p = "e2e") => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export async function register(page: Page, name = uniq()) {
  await page.goto("/register");
  await page.getByLabel(/email/i).fill(`${name}@example.com`);
  await page.getByLabel(/username/i).fill(name);
  await page.getByLabel(/display name/i).fill("E2E Explorer");
  await page.getByLabel(/password/i).first().fill("correct horse battery");
  await page.getByRole("button", { name: /create|register|enter|begin/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/register"), { timeout: 20_000 });
  return name;
}

/** Same-origin API call using the page's cookies. */
export async function post(page: Page, path: string, data?: unknown) {
  return page.request.post(path, { data, headers: { origin: new URL(page.url()).origin } });
}

export async function expectNoSeriousErrors(errors: string[]) {
  expect(errors.filter((e) => !/favicon|Failed to load resource.*(401|404)/i.test(e))).toEqual([]);
}

/**
 * Earns a location's reward the legitimate way: visit, then drive the real quest API
 * (/api/experiences/:world/:location/actions) until the server reports completion.
 * Quest-gated artifacts can no longer be obtained through /discover after a mere visit.
 */
export async function completeQuestViaApi(page: Page, world: string, location: string) {
  const { ANSWERS } = await import("../quest-answers");
  expect((await post(page, `/api/worlds/${world}/locations/${location}/visit`)).ok()).toBeTruthy();
  const first = await page.request.get(`/api/experiences/${world}/${location}`);
  expect(first.ok()).toBeTruthy();
  let state = (await first.json()).data.state;
  for (let i = 0; i < 60 && !state.done; i++) {
    const a = state.affordances.find((x: { verb: string; done: boolean }) => x.verb !== "claim" && !x.done);
    expect(a, `stuck at ${state.stage}`).toBeTruthy();
    const res = await post(page, `/api/experiences/${world}/${location}/actions`, { actionId: a.actionId, payload: ANSWERS[location]?.[a.actionId] });
    expect(res.ok(), `${a.actionId} -> ${res.status()}`).toBeTruthy();
    state = (await res.json()).data.state;
  }
  expect(state.done).toBe(true);
}
