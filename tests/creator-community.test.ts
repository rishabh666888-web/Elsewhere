import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, resetPlayers, makeUser, makeAdmin, validWorld } from "./helpers";
import { worlds, worldLikes, worldReports } from "@/db/schema";
import { deleteWorld, loadOwnedWorld, publishIssues, publishWorld, saveWorld, unpublishWorld } from "@/server/creator";
import { getAccessibleWorld } from "@/server/access";
import { listCommunityWorlds, reportWorld, setBookmark, setLike } from "@/server/community";
import { resolveReport } from "@/server/admin";
import { visitLocation } from "@/server/game";
import { worldInputSchema } from "@/lib/validation";

beforeEach(resetPlayers);

describe("world creator", () => {
  it("creates a draft that only the owner (and admins) can see", async () => {
    const owner = await makeUser("owner");
    const stranger = await makeUser("stranger");
    const admin = await makeAdmin();
    const { world } = await saveWorld(db, owner.id, null, validWorld());
    expect(world.status).toBe("DRAFT");
    expect(await getAccessibleWorld(db, world.slug, owner.viewer)).not.toBeNull();
    expect(await getAccessibleWorld(db, world.slug, admin.viewer)).not.toBeNull();
    expect(await getAccessibleWorld(db, world.slug, stranger.viewer)).toBeNull();
    expect(await getAccessibleWorld(db, world.slug, null)).toBeNull();
    await expect(visitLocation(db, stranger.viewer, world.slug, "foghorn-quay")).rejects.toMatchObject({ status: 404 });
  });

  it("persists locations and lets the owner edit them; others cannot", async () => {
    const owner = await makeUser("owner");
    const other = await makeUser("other");
    const { world, locations } = await saveWorld(db, owner.id, null, validWorld());
    expect(locations).toHaveLength(2);
    await expect(saveWorld(db, other.id, world.id, validWorld({ name: "Hijacked" }))).rejects.toMatchObject({ status: 404 });
    await expect(loadOwnedWorld(db, other.id, world.id)).rejects.toMatchObject({ status: 404 });
    await expect(publishWorld(db, other.id, world.id)).rejects.toMatchObject({ status: 404 });
    await expect(deleteWorld(db, other.id, world.id)).rejects.toMatchObject({ status: 404 });

    const updated = await saveWorld(db, owner.id, world.id, validWorld({
      name: "Gloamwick Reach II",
      locations: [{ id: locations[0].id, name: "Foghorn Quay (restored)", description: "A restored quay where the foghorn sounds again.", x: 30, y: 30 }],
    }));
    expect(updated.world.name).toBe("Gloamwick Reach II");
    expect(updated.world.slug).toBe(world.slug); // address is stable
    expect(updated.locations).toHaveLength(1);
    expect(updated.locations[0].id).toBe(locations[0].id);
  });

  it("generates unique slugs even under concurrent creation", async () => {
    const owner = await makeUser("owner");
    const made = await Promise.all(Array.from({ length: 6 }, () => saveWorld(db, owner.id, null, validWorld({ name: "Twin Moons" }))));
    const slugs = new Set(made.map((m) => m.world.slug));
    expect(slugs.size).toBe(6);
  });

  it("publish validates required content", async () => {
    const owner = await makeUser("owner");
    const { world } = await saveWorld(db, owner.id, null, validWorld({ description: "Too short.", locations: [], loreEntries: [] }));
    await expect(publishWorld(db, owner.id, world.id)).rejects.toMatchObject({ status: 422, code: "NOT_PUBLISHABLE" });
    expect(publishIssues(validWorld())).toEqual([]);
    expect(publishIssues(validWorld({ locations: [validWorld().locations[0]] })).some((i) => i.field === "locations")).toBe(true);
  });

  it("publish → public → unpublish → hidden again; republishing works for owners", async () => {
    const owner = await makeUser("owner");
    const visitor = await makeUser("visitor");
    const { world } = await saveWorld(db, owner.id, null, validWorld());
    const pub = await publishWorld(db, owner.id, world.id);
    expect(pub.newAchievements.map((a) => a.key)).toContain("world-builder");
    expect(await getAccessibleWorld(db, world.slug, visitor.viewer)).not.toBeNull();
    expect(await getAccessibleWorld(db, world.slug, null)).not.toBeNull();
    await unpublishWorld(db, owner.id, world.id);
    expect(await getAccessibleWorld(db, world.slug, visitor.viewer)).toBeNull();
    await publishWorld(db, owner.id, world.id);
    expect(await getAccessibleWorld(db, world.slug, visitor.viewer)).not.toBeNull();
  });

  it("rejects malformed world input", () => {
    expect(worldInputSchema.safeParse({ ...validWorld(), palette: { ...validWorld().palette, bg: "red" } }).success).toBe(false);
    expect(worldInputSchema.safeParse({ ...validWorld(), atmosphere: "NOPE" }).success).toBe(false);
    expect(worldInputSchema.safeParse({ ...validWorld(), locations: [{ name: "x", description: "", x: 500, y: 2 }] }).success).toBe(false);
  });

  it("stores hostile text verbatim as inert data (rendered only as text)", async () => {
    const owner = await makeUser("owner");
    const { world } = await saveWorld(db, owner.id, null, validWorld({ tagline: "<script>alert(1)</script>" }));
    expect(world.tagline).toBe("<script>alert(1)</script>"); // React escapes on render; never injected as HTML
  });
});

describe("community", () => {
  async function published(name: string, ownerId: string) {
    const description = `${name} is a place of invented weather, impossible stairs and one unanswered bell.`;
    const { world } = await saveWorld(db, ownerId, null, validWorld({ name, description, tagline: `The legend of ${name}` }));
    await publishWorld(db, ownerId, world.id);
    return world;
  }

  it("lists only published community worlds with search, filter and popularity sort", async () => {
    const owner = await makeUser("owner");
    const fan = await makeUser("fan");
    const a = await published("Alpha Spire", owner.id);
    const b = await published("Beta Harbour", owner.id);
    await saveWorld(db, owner.id, null, validWorld({ name: "Secret Draft" }));
    await setLike(db, fan.id, b.slug, true);

    const all = await listCommunityWorlds(db, fan.id, { page: 1, pageSize: 20 });
    const names = all.items.map((i) => i.name);
    expect(names).toContain("Alpha Spire");
    expect(names).not.toContain("Secret Draft");
    expect(names).not.toContain("NOCTURNE"); // built-in worlds live in the Atlas
    expect(all.items.find((i) => i.slug === b.slug)).toMatchObject({ likes: 1, liked: true });

    const popular = await listCommunityWorlds(db, null, { page: 1, pageSize: 20, sort: "popular" });
    expect(popular.items.findIndex((i) => i.slug === b.slug)).toBeLessThan(popular.items.findIndex((i) => i.slug === a.slug));

    const found = await listCommunityWorlds(db, null, { q: "harbour", page: 1, pageSize: 20 });
    expect(found.items.some((i) => i.slug === b.slug)).toBe(true);
    expect(found.items.some((i) => i.slug === a.slug)).toBe(false);
    const wild = await listCommunityWorlds(db, null, { q: "%", page: 1, pageSize: 20 });
    expect(wild.total).toBe(0); // wildcard characters are escaped

    const spectral = await listCommunityWorlds(db, null, { atmosphere: "SPECTRAL", page: 1, pageSize: 1 });
    expect(spectral.items).toHaveLength(1);
    expect(spectral.hasMore).toBe(true);
  });

  it("likes and bookmarks are idempotent and cannot be duplicated", async () => {
    const owner = await makeUser("owner");
    const fan = await makeUser("fan");
    const w = await published("Gamma Isle", owner.id);
    await Promise.all([setLike(db, fan.id, w.slug, true), setLike(db, fan.id, w.slug, true), setLike(db, fan.id, w.slug, true)]);
    expect((await db.select().from(worldLikes).where(eq(worldLikes.worldId, w.id)))).toHaveLength(1);
    expect(await setLike(db, fan.id, w.slug, false)).toMatchObject({ liked: false, likes: 0 });
    expect(await setBookmark(db, fan.id, w.slug, true)).toMatchObject({ bookmarked: true, bookmarks: 1 });
    expect(await setBookmark(db, fan.id, w.slug, true)).toMatchObject({ bookmarks: 1 });
  });

  it("cannot like drafts or built-in worlds", async () => {
    const owner = await makeUser("owner");
    const fan = await makeUser("fan");
    const { world } = await saveWorld(db, owner.id, null, validWorld());
    await expect(setLike(db, fan.id, world.slug, true)).rejects.toMatchObject({ status: 404 });
    await expect(setLike(db, fan.id, "nocturne", true)).rejects.toMatchObject({ status: 404 });
  });

  it("reporting is deduplicated and moderators can unpublish with a permanent lock", async () => {
    const owner = await makeUser("owner");
    const reporter = await makeUser("reporter");
    const w = await published("Bad Place", owner.id);
    await expect(reportWorld(db, owner.id, w.slug, "reporting my own world")).rejects.toMatchObject({ status: 403 });
    expect(await reportWorld(db, reporter.id, w.slug, "This world is inappropriate.")).toEqual({ alreadyReported: false });
    expect(await reportWorld(db, reporter.id, w.slug, "This world is inappropriate.")).toEqual({ alreadyReported: true });
    const [rep] = await db.select().from(worldReports).where(eq(worldReports.worldId, w.id));
    await resolveReport(db, rep.id, "unpublish");
    const [after] = await db.select().from(worlds).where(eq(worlds.id, w.id));
    expect(after).toMatchObject({ status: "UNPUBLISHED", moderationLocked: true });
    await expect(publishWorld(db, owner.id, w.id)).rejects.toMatchObject({ status: 403 });
    expect(await getAccessibleWorld(db, w.slug, reporter.viewer)).toBeNull();
  });
});
