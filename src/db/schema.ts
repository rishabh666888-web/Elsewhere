import {
  pgTable, pgEnum, text, timestamp, boolean, integer, doublePrecision, jsonb,
  uniqueIndex, index, primaryKey, check,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { createId } from "./id";

export const roleEnum = pgEnum("role", ["USER", "ADMIN"]);
export const worldStatusEnum = pgEnum("world_status", ["DRAFT", "PUBLISHED", "UNPUBLISHED"]);
export const reportStatusEnum = pgEnum("report_status", ["OPEN", "DISMISSED", "ACTIONED"]);

const id = () => text("id").primaryKey().$defaultFn(createId);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  bio: text("bio").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("USER"),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index("sessions_user_idx").on(t.userId), index("sessions_exp_idx").on(t.expiresAt)]);

export const worlds = pgTable("worlds", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  description: text("description").notNull(),
  atmosphere: text("atmosphere").notNull(),
  theme: text("theme").notNull().default("nocturne"),
  palette: jsonb("palette").$type<WorldPalette>().notNull(),
  loreEntries: jsonb("lore_entries").$type<LoreEntry[]>().notNull().default(sql`'[]'::jsonb`),
  isSystem: boolean("is_system").notNull().default(false),
  isDemo: boolean("is_demo").notNull().default(false),
  status: worldStatusEnum("status").notNull().default("DRAFT"),
  creatorId: text("creator_id").references(() => users.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  moderationLocked: boolean("moderation_locked").notNull().default(false),
}, (t) => [
  index("worlds_status_pub_idx").on(t.status, t.publishedAt),
  index("worlds_creator_idx").on(t.creatorId),
  index("worlds_atmos_idx").on(t.atmosphere),
]);

export type WorldPalette = { bg: string; surface: string; primary: string; accent: string; ink: string };
export type LoreEntry = { title: string; body: string };

export const locations = pgTable("locations", {
  id: id(),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  coordinates: text("coordinates").notNull(),
  x: doublePrecision("x").notNull(),
  y: doublePrecision("y").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [uniqueIndex("loc_world_slug_uq").on(t.worldId, t.slug), index("loc_world_idx").on(t.worldId)]);

export const mysteries = pgTable("mysteries", {
  id: id(),
  slug: text("slug").notNull().unique(),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  intro: text("intro").notNull(),
  ending: text("ending").notNull(),
  question: text("question").notNull(),
  answerOptions: jsonb("answer_options").$type<{ key: string; label: string }[]>().notNull().default(sql`'[]'::jsonb`),
  // Server-only. Never serialize to clients.
  solutionKey: text("solution_key").notNull(),
  rewardArtifactSlug: text("reward_artifact_slug"),
}, (t) => [index("mys_world_idx").on(t.worldId)]);

export const artifacts = pgTable("artifacts", {
  id: id(),
  slug: text("slug").notNull().unique(),
  designation: text("designation").notNull(),
  name: text("name").notNull(),
  classification: text("classification").notNull(),
  description: text("description").notNull(),
  history: text("history").notNull(),
  glyph: text("glyph").notNull(),
  worldSlug: text("world_slug").notNull(),
  locationId: text("location_id").references(() => locations.id, { onDelete: "cascade" }),
  isReward: boolean("is_reward").notNull().default(false),
  mysteryId: text("mystery_id").references(() => mysteries.id),
}, (t) => [index("art_loc_idx").on(t.locationId), index("art_world_idx").on(t.worldSlug)]);

export const clues = pgTable("clues", {
  id: id(),
  slug: text("slug").notNull().unique(),
  mysteryId: text("mystery_id").notNull().references(() => mysteries.id, { onDelete: "cascade" }),
  locationId: text("location_id").references(() => locations.id),
  artifactId: text("artifact_id").references(() => artifacts.id),
  title: text("title").notNull(),
  body: text("body").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("clue_mys_idx").on(t.mysteryId)]);

export const locationUnlocks = pgTable("location_unlocks", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("lu_user_loc_uq").on(t.userId, t.locationId)]);

export const userArtifacts = pgTable("user_artifacts", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  artifactId: text("artifact_id").notNull().references(() => artifacts.id, { onDelete: "cascade" }),
  discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("ua_user_art_uq").on(t.userId, t.artifactId), index("ua_user_idx").on(t.userId)]);

export const userClueDiscoveries = pgTable("user_clue_discoveries", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clueId: text("clue_id").notNull().references(() => clues.id, { onDelete: "cascade" }),
  discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("ucd_user_clue_uq").on(t.userId, t.clueId), index("ucd_user_idx").on(t.userId)]);

export const userMysteryProgress = pgTable("user_mystery_progress", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mysteryId: text("mystery_id").notNull().references(() => mysteries.id, { onDelete: "cascade" }),
  attempts: integer("attempts").notNull().default(0),
  solvedAt: timestamp("solved_at", { withTimezone: true }),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("ump_user_mys_uq").on(t.userId, t.mysteryId), index("ump_user_idx").on(t.userId)]);

export const journalEntries = pgTable("journal_entries", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("je_user_idx").on(t.userId, t.createdAt)]);

export const worldBookmarks = pgTable("world_bookmarks", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.worldId] }), index("wb_world_idx").on(t.worldId)]);

export const worldLikes = pgTable("world_likes", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.worldId] }), index("wl_world_idx").on(t.worldId)]);

export const worldReports = pgTable("world_reports", {
  id: id(),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  reporterId: text("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  status: reportStatusEnum("status").notNull().default("OPEN"),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("wr_world_reporter_uq").on(t.worldId, t.reporterId), index("wr_status_idx").on(t.status)]);

export const achievements = pgTable("achievements", {
  id: id(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
});

export const userAchievements = pgTable("user_achievements", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  achievementId: text("achievement_id").notNull().references(() => achievements.id, { onDelete: "cascade" }),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("uach_user_ach_uq").on(t.userId, t.achievementId)]);

export const explorationProgress = pgTable("exploration_progress", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("ep_user_loc_uq").on(t.userId, t.locationId), index("ep_user_world_idx").on(t.userId, t.worldId)]);

/**
 * Authoritative, server-validated gameplay state for one player in one location (the "experience").
 * `flags`, `inventory`, `completed` are JSON arrays of ids; `counters` is a JSON object of small integers
 * (attempt counts, hint tiers, cooldown timestamps). `schemaVersion` lets future releases upgrade old rows;
 * unknown/obsolete ids are dropped when a row is loaded (see src/server/experience.ts).
 */
export const experienceStates = pgTable("experience_states", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  worldId: text("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  schemaVersion: integer("schema_version").notNull().default(1),
  stage: text("stage").notNull(),
  flags: jsonb("flags").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  inventory: jsonb("inventory").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  completed: jsonb("completed").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  counters: jsonb("counters").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
  rewards: jsonb("rewards").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  replayCount: integer("replay_count").notNull().default(0),
  version: integer("version").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("exp_user_loc_uq").on(t.userId, t.locationId),
  index("exp_user_idx").on(t.userId),
  index("exp_loc_idx").on(t.locationId),
  check("exp_stage_nonempty", sql`length(${t.stage}) > 0`),
  check("exp_flags_array", sql`jsonb_typeof(${t.flags}) = 'array'`),
  check("exp_inventory_array", sql`jsonb_typeof(${t.inventory}) = 'array'`),
  check("exp_completed_array", sql`jsonb_typeof(${t.completed}) = 'array'`),
  check("exp_rewards_array", sql`jsonb_typeof(${t.rewards}) = 'array'`),
  check("exp_counters_object", sql`jsonb_typeof(${t.counters}) = 'object'`),
  check("exp_replay_nonneg", sql`${t.replayCount} >= 0`),
]);

export const worldsRelations = relations(worlds, ({ many, one }) => ({
  locations: many(locations),
  mysteries: many(mysteries),
  creator: one(users, { fields: [worlds.creatorId], references: [users.id] }),
}));
export const locationsRelations = relations(locations, ({ one, many }) => ({
  world: one(worlds, { fields: [locations.worldId], references: [worlds.id] }),
  artifacts: many(artifacts),
}));
export const artifactsRelations = relations(artifacts, ({ one }) => ({
  location: one(locations, { fields: [artifacts.locationId], references: [locations.id] }),
}));
export const mysteriesRelations = relations(mysteries, ({ one, many }) => ({
  world: one(worlds, { fields: [mysteries.worldId], references: [worlds.id] }),
  clues: many(clues),
}));
export const cluesRelations = relations(clues, ({ one }) => ({
  mystery: one(mysteries, { fields: [clues.mysteryId], references: [mysteries.id] }),
}));
