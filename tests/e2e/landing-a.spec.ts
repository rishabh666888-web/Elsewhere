import { expect, test } from "@playwright/test";

test.describe("Homepage: first-screen sound + reality dial", () => {
  test("sound choice is on the first screen, muted by default, and silent path persists", async ({ page }) => {
    await page.goto("/");
    const vh = page.viewportSize()!.height;
    await expect(page.getByText("BEST EXPERIENCED WITH SOUND")).toBeVisible();
    const silent = page.getByRole("button", { name: "CONTINUE SILENTLY" });
    const box = await silent.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(vh);
    await expect(page.getByRole("button", { name: "ENABLE IMMERSIVE AUDIO" })).toBeVisible();
    await silent.click();
    expect(await page.evaluate(() => localStorage.getItem("elsewhere.audio.pref"))).toBe("off");
    await page.reload();
    await expect(page.getByRole("button", { name: /ENABLE IMMERSIVE AUDIO/ })).toBeVisible(); // compact chip, not the full prompt
    await expect(page.getByText("BEST EXPERIENCED WITH SOUND")).toHaveCount(0);
  });

  test("enabling sound from the hero and muting from the nav stay in sync", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "ENABLE IMMERSIVE AUDIO" }).click();
    await expect(page.getByText(/Immersive audio on/)).toBeVisible();
    await page.getByRole("button", { name: "Mute immersive sound" }).click();
    await expect(page.getByRole("button", { name: /ENABLE IMMERSIVE AUDIO/ })).toBeVisible();
  });

  test("reality dial is keyboard operable", async ({ page }) => {
    await page.goto("/");
    const r = page.getByRole("radio", { name: /NOCTURNE/ });
    await r.focus(); await r.press("ArrowRight");
    await expect(page.getByRole("radio", { name: /VERDANT/ })).toHaveAttribute("aria-checked", "true");
  });

  test("Enter Elsewhere crosses to the threshold", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /enter elsewhere/i }).first().click();
    await expect(page).toHaveURL(/\/enter/, { timeout: 10_000 });
  });

  test("fracture dividers respond to the keyboard", async ({ page }) => {
    await page.goto("/");
    const grip = page.getByRole("slider").first();
    await grip.scrollIntoViewIfNeeded();
    const before = Number(await grip.getAttribute("aria-valuenow"));
    await grip.focus(); await grip.press("ArrowLeft");
    expect(Number(await grip.getAttribute("aria-valuenow"))).toBeLessThan(before);
  });
});
