import type { QuestDef } from "../engine";
import { nocturneStation } from "./nocturne";
import { verdantGreenhouse } from "./verdant";
import { abyssSignalChamber } from "./abyss";
import { miniQuests } from "./minis";

/** SERVER-ONLY. Contains every puzzle solution. Never import from a client component (enforced by tests/experience-boundary.test.ts). */
export const QUESTS: QuestDef[] = [nocturneStation, verdantGreenhouse, abyssSignalChamber, ...miniQuests];
export const FLAGSHIPS = [nocturneStation, verdantGreenhouse, abyssSignalChamber].map((q) => q.location);
export const questFor = (worldSlug: string, locationSlug: string): QuestDef | undefined => QUESTS.find((q) => q.world === worldSlug && q.location === locationSlug);

/** Slugs of artifacts whose ONLY legitimate source is completing a quest (granted by server/experience.ts#grantRewards). */
export const QUEST_GATED_ARTIFACTS: ReadonlySet<string> = new Set(QUESTS.map((q) => q.rewardArtifact));
export const questForArtifact = (slug: string): QuestDef | undefined => QUESTS.find((q) => q.rewardArtifact === slug);
