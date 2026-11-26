/**
 * Client-safe contract for the exploration engine. NOTHING in this file may contain a puzzle answer.
 * Solutions live only in src/features/experience/quests/** (server-side) and never cross the API boundary.
 */

export type Verb = "inspect" | "take" | "use" | "operate" | "puzzle" | "enter" | "claim";

export type PuzzleOption = { id: string; label: string; hint?: string };
export type PuzzleDial = { id: string; label: string; min: number; max: number; step: number; unit?: string };

export type PuzzleSpec =
  | { kind: "sequence"; title: string; prompt: string; length: number; options: PuzzleOption[]; allowRepeats?: boolean; submitLabel: string }
  | { kind: "assign"; title: string; prompt: string; slots: PuzzleOption[]; options: PuzzleOption[]; submitLabel: string }
  | { kind: "dials"; title: string; prompt: string; dials: PuzzleDial[]; submitLabel: string };

export type PuzzleAnswer =
  | { answer: string[] }
  | { answer: Record<string, string> }
  | { values: Record<string, number> };

export type SlotStatus = "ok" | "close" | "off";
export type PuzzleFeedback = { ok: boolean; feedback: string; perSlot?: SlotStatus[] };

export type Affordance = {
  actionId: string;
  objectId: string;
  verb: Verb;
  label: string;
  /** true for repeatable actions (inspect) that the player has already performed once. */
  done: boolean;
  puzzle?: PuzzleSpec;
  /** For verb "claim": which existing artifact / clue (slug) the client should open through the ORIGINAL endpoints. */
  claim?: { artifact?: string; clue?: string };
};

export type InventoryItem = { id: string; name: string; glyph: string; detail: string };
export type Note = { id: string; title: string; body: string };

export type PublicEvent = {
  id: string;
  kind: "text" | "cinematic";
  title?: string;
  lines: string[];
  /** Names a staged sequence the client may play (always skippable; end-state comes from `flags`). */
  cinematic?: string;
};

export type PublicState = {
  schema: 1;
  questId: string;
  title: string;
  stage: string;
  stageIndex: number;
  stageCount: number;
  objective: string;
  flags: string[];
  inventory: InventoryItem[];
  completed: string[];
  notes: Note[];
  hints: string[];
  hintsRemaining: number;
  affordances: Affordance[];
  /** Existing artifact / clue slugs this scene now lets the player claim through the original authoritative endpoints. */
  links: { artifacts: string[]; clues: string[]; mystery?: string };
  done: boolean;
  replayCount: number;
};

export type ActionResponse = {
  state: PublicState;
  event?: PublicEvent;
  puzzle?: PuzzleFeedback;
  rewards?: { artifacts: { slug: string; isNew: boolean }[]; achievements: { key: string; name: string; description: string }[] };
  guestToken?: string;
};

export type ExperienceSnapshot = {
  state: PublicState;
  persistence: "account" | "guest";
  guestToken?: string;
};
