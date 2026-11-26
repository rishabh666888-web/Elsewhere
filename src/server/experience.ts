import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { DB } from "@/db";
import { achievements, artifacts, experienceStates, explorationProgress, locations, userAchievements, userArtifacts } from "@/db/schema";
import { ApiError, badRequest, forbidden, notFound } from "@/lib/errors";
import { performAction, replay, sanitizeState, initialState, toPublic, type QuestDef, type RawState } from "@/features/experience/engine";
import { questFor } from "@/features/experience/quests";
import type { ActionResponse, ExperienceSnapshot } from "@/features/experience/types";
import { evaluateAchievements } from "./achievements";
import { getAccessibleWorld, recordsProgress } from "./access";
import type { Viewer } from "./types";

/* ───────────── guest tokens: server-signed state, so guests play without a database row and without trusting the client ───────────── */

const GUEST_TTL_MS = 24 * 3600 * 1000;
function key(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return `experience-guest:${s}`;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set (32+ characters).");
  return "experience-guest:dev-only-insecure-secret-do-not-use-in-production!!";
}
const b64 = (b: Buffer) => b.toString("base64url");
const sign = (payload: string) => b64(createHmac("sha256", key()).update(payload).digest());

export function signGuestState(questId: string, state: RawState, now = Date.now()): string {
  const payload = b64(Buffer.from(JSON.stringify({ v: 1, q: questId, s: state, exp: now + GUEST_TTL_MS })));
  return `${payload}.${sign(payload)}`;
}

export function readGuestState(q: QuestDef, token: string | undefined, now = Date.now()): RawState {
  if (!token) return initialState(q);
  const [payload, sig] = token.split(".");
  if (!payload || !sig) throw badRequest("That saved state is not valid.");
  const want = Buffer.from(sign(payload)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw badRequest("That saved state is not valid.");
  let data: { v?: number; q?: string; s?: Partial<RawState>; exp?: number };
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { throw badRequest("That saved state is not valid."); }
  if (data.q !== q.id || typeof data.exp !== "number" || data.exp < now) return initialState(q);
  return sanitizeState(q, data.s ?? null);
}

/* ───────────── resolution ───────────── */

async function resolve(db: DB, viewer: Viewer, worldSlug: string, locationSlug: string) {
  const world = await getAccessibleWorld(db, worldSlug, viewer);
  const q = world && recordsProgress(world) && world.isSystem ? questFor(world.slug, locationSlug) : undefined;
  if (!world || !q) throw notFound("There is nothing to do here yet.");
  const [loc] = await db.select().from(locations).where(and(eq(locations.worldId, world.id), eq(locations.slug, locationSlug)));
  if (!loc || loc.hidden) throw notFound("That location does not exist.");
  return { world, loc, q };
}

const rowToRaw = (q: QuestDef, r: typeof experienceStates.$inferSelect | undefined) =>
  sanitizeState(q, r ? { stage: r.stage, flags: r.flags, inventory: r.inventory, completed: r.completed, counters: r.counters, replayCount: r.replayCount } : null);

/** Safe public view of the current state. Never contains a solution. */
export async function loadExperience(db: DB, viewer: Viewer, worldSlug: string, locationSlug: string, guestToken?: string): Promise<ExperienceSnapshot> {
  const { loc, q } = await resolve(db, viewer, worldSlug, locationSlug);
  if (!viewer) {
    const raw = readGuestState(q, guestToken);
    return { state: toPublic(q, raw), persistence: "guest", guestToken: signGuestState(q.id, raw) };
  }
  const [row] = await db.select().from(experienceStates).where(and(eq(experienceStates.userId, viewer.id), eq(experienceStates.locationId, loc.id)));
  return { state: toPublic(q, rowToRaw(q, row)), persistence: "account" };
}

const QUEST_ACHIEVEMENT = "world-changer";

async function grantRewards(tx: Parameters<Parameters<DB["transaction"]>[0]>[0], userId: string, q: QuestDef, locationId: string): Promise<NonNullable<ActionResponse["rewards"]>> {
  const out: NonNullable<ActionResponse["rewards"]> = { artifacts: [], achievements: [] };
  const [art] = await tx.select().from(artifacts).where(and(eq(artifacts.slug, q.rewardArtifact), eq(artifacts.locationId, locationId)));
  if (!art || art.isReward) throw new ApiError(500, "INTERNAL", "Quest reward is misconfigured.");
  const rows = await tx.insert(userArtifacts).values({ userId, artifactId: art.id }).onConflictDoNothing().returning({ id: userArtifacts.id });
  out.artifacts.push({ slug: art.slug, isNew: rows.length > 0 });
  out.achievements.push(...(await evaluateAchievements(tx, userId)));
  const [def] = await tx.select().from(achievements).where(eq(achievements.key, QUEST_ACHIEVEMENT));
  if (def) {
    const ins = await tx.insert(userAchievements).values({ userId, achievementId: def.id }).onConflictDoNothing().returning({ id: userAchievements.id });
    if (ins.length) out.achievements.push({ key: def.key, name: def.name, description: def.description });
  }
  return out;
}

/**
 * The single entry point for every in-scene interaction. Authenticated: row-locked transaction, state persisted,
 * rewards granted idempotently inside the same transaction. Guest: stateless, server-signed token, no writes.
 */
export async function runAction(
  db: DB, viewer: Viewer, worldSlug: string, locationSlug: string,
  input: { actionId: string; payload?: unknown; guestToken?: string },
): Promise<ActionResponse> {
  const { world, loc, q } = await resolve(db, viewer, worldSlug, locationSlug);
  const now = Date.now();

  if (!viewer) {
    let raw = readGuestState(q, input.guestToken, now);
    if (input.actionId === "replay") raw = replay(q, raw);
    else {
      const step = performAction(q, raw, input.actionId, input.payload, now);
      raw = step.state;
      return { state: toPublic(q, raw), event: step.event, puzzle: step.puzzle, guestToken: signGuestState(q.id, raw, now) };
    }
    return { state: toPublic(q, raw), guestToken: signGuestState(q.id, raw, now) };
  }

  const [seen] = await db.select({ id: explorationProgress.id }).from(explorationProgress)
    .where(and(eq(explorationProgress.userId, viewer.id), eq(explorationProgress.locationId, loc.id)));
  if (!seen) throw forbidden("You have not been to this place yet.");

  return db.transaction(async (tx) => {
    await tx.insert(experienceStates).values({ userId: viewer.id, worldId: world.id, locationId: loc.id, stage: q.stages[0].id }).onConflictDoNothing();
    const [row] = await tx.select().from(experienceStates)
      .where(and(eq(experienceStates.userId, viewer.id), eq(experienceStates.locationId, loc.id))).for("update");
    const raw = rowToRaw(q, row);

    let next: RawState, step: ReturnType<typeof performAction> | null = null;
    if (input.actionId === "replay") next = replay(q, raw);
    else { step = performAction(q, raw, input.actionId, input.payload, now); next = step.state; }

    const grants = new Set(row.rewards);
    let rewards: ActionResponse["rewards"];
    if (step?.questCompleted) {
      rewards = await grantRewards(tx, viewer.id, q, loc.id);
      grants.add(`artifact:${q.rewardArtifact}`); grants.add(`achievement:${QUEST_ACHIEVEMENT}`);
    }
    await tx.update(experienceStates).set({
      stage: next.stage, flags: next.flags, inventory: next.inventory, completed: next.completed, counters: next.counters,
      replayCount: next.replayCount, rewards: [...grants], version: row.version + 1, updatedAt: new Date(),
      completedAt: step?.questCompleted ? new Date() : row.completedAt,
    }).where(eq(experienceStates.id, row.id));

    return { state: toPublic(q, next), event: step?.event, puzzle: step?.puzzle, rewards };
  });
}
