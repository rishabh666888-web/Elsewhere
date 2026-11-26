import type { ActionDef, Req } from "../engine";

/** A repeatable look-at action. Optionally leaves a permanent note the player can re-read. */
export const inspect = (id: string, object: string, label: string, inStages: string[], text: string[], extra: Partial<ActionDef> = {}): ActionDef => ({
  id, object, verb: "inspect", label, in: inStages, repeatable: true, text, ...extra,
});

export const take = (id: string, object: string, label: string, inStages: string[], item: string, text: string[], requires?: Req, extra: Partial<ActionDef> = {}): ActionDef => ({
  id, object, verb: "take", label, in: inStages, requires, addItems: [item], text, ...extra,
});
