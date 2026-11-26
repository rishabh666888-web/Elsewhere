import { assignCheck, dialsCheck, sequenceCheck, type PuzzleDef, type QuestDef } from "../engine";
import type { PuzzleOption } from "../types";

/**
 * Compact single-challenge interactions for the remaining visible seeded locations.
 * Roles map to stable scene object ids: `focus` (the apparatus), `clue` (what explains it), `reward` (what it gives up).
 */
type MiniCfg = {
  world: string; location: string; title: string; artifact: string; clues?: string[]; mystery?: string;
  focus: { label: string; text: string[] };
  clue: { label: string; text: string[]; noteTitle: string };
  puzzle: { label: string; success: string[]; cinematic: string; def: PuzzleDef };
  reward: { label: string; text: string[] };
  hints: [string, string];
  completeLine: string;
};

const mini = (c: MiniCfg): QuestDef => ({
  id: `${c.world}.${c.location}`, world: c.world, location: c.location, title: c.title, rewardArtifact: c.artifact,
  links: { artifacts: [c.artifact], clues: c.clues ?? [], mystery: c.mystery },
  stages: [
    { id: "look", objective: "Something here is meant to be worked, not just looked at. Examine it.", hints: [c.hints[0]] },
    { id: "solve", objective: "Learn how it works, then set it right.", hints: [c.hints[0], c.hints[1]] },
    { id: "reveal", objective: "It responded. Claim what it gave up.", hints: ["Look at the thing that has just changed."] },
    { id: "complete", objective: "You changed this place. What you found is yours to examine.", hints: [] },
  ],
  items: {},
  actions: [
    { id: "inspect-focus", object: "focus", verb: "inspect", label: c.focus.label, in: ["look"], advance: "solve", setFlags: ["focus-seen"], text: c.focus.text },
    { id: "inspect-focus-again", object: "focus", verb: "inspect", label: c.focus.label, in: ["solve", "reveal", "complete"], repeatable: true, text: [c.focus.text[0]] },
    { id: "read-clue", object: "clue", verb: "inspect", label: c.clue.label, in: ["solve"], repeatable: true, setFlags: ["clue-read"], text: c.clue.text, note: { id: "clue", title: c.clue.noteTitle, body: c.clue.text.join(" ") } },
    { id: "work-it", object: "focus", verb: "puzzle", label: c.puzzle.label, in: ["solve"], requires: { flags: ["clue-read"] }, advance: "reveal", challenge: `${c.world}.${c.location}.solved`, setFlags: ["solved"], cinematic: c.puzzle.cinematic, text: c.puzzle.success, puzzle: c.puzzle.def },
    { id: "take-reward", object: "reward", verb: "take", label: c.reward.label, in: ["reveal"], advance: "complete", completes: true, challenge: `${c.world}.${c.location}.reward`, text: [...c.reward.text, c.completeLine] },
    { id: "view-reward", object: "reward", verb: "claim", label: "Examine what you found", in: ["complete"], repeatable: true, claim: { artifact: c.artifact } },
    ...(c.clues ?? []).map((clue, i) => ({ id: `view-clue-${i}`, object: "clue", verb: "claim" as const, label: "Study the evidence", in: ["complete"], repeatable: true, claim: { clue } })),
  ],
});

const opts = (pairs: [string, string][]): PuzzleOption[] => pairs.map(([id, label]) => ({ id, label }));
const ids = (o: PuzzleOption[]) => o.map((x) => x.id);
const r = (min: number, max: number) => ({ min, max });

const CYL = opts([["silence", "Cylinder: SILENCE"], ["rain", "Cylinder: RAIN"], ["dawn", "Cylinder: DAWN"], ["fog", "Cylinder: FOG"]]);
const DRAWERS = opts([["dawn", "Drawer: DAWN SCHEDULE"], ["quiet", "Drawer: QUIET RULE"], ["council", "Drawer: COUNCIL MINUTES"], ["bureau", "Drawer: BUREAU OF LIGHT"]]);
const ORDER = opts([["first", "First"], ["second", "Second"], ["third", "Third"]]);
const COLOURS = opts([["amber", "Amber"], ["green", "Green"], ["violet", "Violet"]]);
const TOKENS = opts([["t0309", "Token 03:09"], ["t0317", "Token 03:17"], ["t0258", "Token 02:58"]]);
const STARS = opts([["a", "Star A"], ["b", "Star B"], ["c", "Star C"], ["d", "Star D"]]);

export const miniQuests: QuestDef[] = [
  mini({
    world: "nocturne", location: "observatory-09", title: "Aimed at the Sun", artifact: "backward-clock", clues: ["clue-stopped-hour"], mystery: "the-last-sunrise",
    focus: { label: "Examine the telescope mount", text: ["The great telescope is clamped on a patch of sky where the sun should be. Its azimuth and altitude rings have been re-set by hand, and then unset again."] },
    clue: { label: "Read the calibration log", noteTitle: "Calibration log", text: ["'Calibrated for the Engine, not the sun. Azimuth three-one-seven, altitude one-seven. If the numbers are right, the room goes quiet.'"] },
    puzzle: { label: "Calibrate the telescope", cinematic: "dome-opens", success: ["The rings settle, the dome shutters slide back, and for one long second the instruments in the gallery fall completely silent. A brass clock on the far wall begins, very slightly, to run backwards."],
      def: { cooldownMs: 800, spec: { kind: "dials", title: "Telescope mount", prompt: "Align the telescope.", submitLabel: "Lock the mount", dials: [{ id: "az", label: "Azimuth", min: 0, max: 359, step: 1, unit: "°" }, { id: "alt", label: "Altitude", min: 0, max: 90, step: 1, unit: "°" }] }, check: dialsCheck({ az: 317, alt: 17 }, { az: r(0, 359), alt: r(0, 90) }, { az: 2, alt: 1 }, { what: "axes" }) } },
    reward: { label: "Take the backward clock", text: ["The clock lifts from its bracket. The hands run counter-clockwise, and stop at 03:17."] },
    hints: ["Observatories keep logs. Find the one that was written for this machine.", "Both numbers are in the log; set each ring to match."], completeLine: "The silence in the dome is yours now.",
  }),
  mini({
    world: "nocturne", location: "silent-market", title: "The Quiet Rule", artifact: "recording-of-marguerite-vale",
    focus: { label: "Examine the cylinder player", text: ["The cylinder player runs on, switched on by nobody. A tray of four unlabelled cylinders waits beside it, each stamped only with the weather it holds."] },
    clue: { label: "Read the trader's hand-signs", noteTitle: "Trader's hand-signs", text: ["A stall owner has chalked a hand-sign sequence on the awning: 'The report goes: rain first, then fog. Silence after that. Dawn last — the one nobody has seen.'"] },
    puzzle: { label: "Load the cylinders", cinematic: "market-hum", success: ["The cylinders turn in the right order. For the first time in decades the Silent Market hears a voice, a calm woman's voice describing weather over a city that has never had it."],
      def: { cooldownMs: 800, spec: { kind: "sequence", title: "Cylinder tray", prompt: "Load all four cylinders in playing order.", length: 4, options: CYL, submitLabel: "Play" }, check: sequenceCheck(["rain", "fog", "silence", "dawn"], ids(CYL), { what: "cylinders" }) } },
    reward: { label: "Take the recording", text: ["The wax-and-wire cylinder drops into your hand: Marguerite Vale, describing the weather."] },
    hints: ["Traders here communicate by hand-sign. Find what they have signed.", "The awning gives the order of the weather report."], completeLine: "Somewhere, a market is listening.",
  }),
  mini({
    world: "nocturne", location: "underground-archive", title: "Pneumatic Order", artifact: "dawn-broadcast-reel", clues: ["clue-dawn-schedule"], mystery: "the-last-sunrise",
    focus: { label: "Examine the pneumatic drawers", text: ["The drawers hiss as you near them, four of them out of their rack and waiting to be reseated. Each carries a label, and a brass pull that will not seat unless the order is right."] },
    clue: { label: "Read the filing memorandum", noteTitle: "Filing memorandum", text: ["'File in the order of events. The Council met; then the Bureau of Light was formed; then the Quiet Rule followed; and lastly the Dawn Schedule, which was drafted a minute after.'"] },
    puzzle: { label: "Reseat the drawers", cinematic: "drawers-open", success: ["The drawers seat one by one with a long exhale of cold air, and a fifth drawer, which had no label, slides open on its own."],
      def: { cooldownMs: 800, spec: { kind: "sequence", title: "Drawer rack", prompt: "Reseat all four drawers in filing order.", length: 4, options: DRAWERS, submitLabel: "Seat drawers" }, check: sequenceCheck(["council", "bureau", "quiet", "dawn"], ids(DRAWERS), { what: "drawers" }) } },
    reward: { label: "Take the film reel", text: ["Inside the fifth drawer lies a reel of forty-one minutes of sunrise."] },
    hints: ["Archives keep a memo about how they are filed.", "The memo tells you the order of events."], completeLine: "The cold air takes a long time to settle.",
  }),
  mini({
    world: "verdant", location: "solar-gardens", title: "Tended Until the End", artifact: "sundial-seed", clues: ["clue-tended-garden"], mystery: "the-day-everyone-left",
    focus: { label: "Examine the terrace beds", text: ["Three terraced beds step down the hill, weeded and staked, each with a small brass sluice. The irrigation channels run clear but still."] },
    clue: { label: "Read the watering ledger", noteTitle: "Watering ledger", text: ["'Watered that morning from the lowest bed to the highest. Bed A is the highest, bed C the lowest, bed B between them. Stopped one minute before dawn.'"] },
    puzzle: { label: "Open the sluices", cinematic: "garden-drinks", success: ["Water runs down the terraces in the old order, bed to bed, and the sundial seed at the centre of the highest terrace unfurls toward a sun that is somewhere else."],
      def: { cooldownMs: 800, spec: { kind: "assign", title: "Terrace sluices", prompt: "Decide which bed drinks first, second and third.", slots: opts([["a", "Bed A"], ["b", "Bed B"], ["c", "Bed C"]]), options: ORDER, submitLabel: "Open sluices" }, check: assignCheck({ a: "third", b: "second", c: "first" }, ids(ORDER), { exclusive: true, what: "beds" }) } },
    reward: { label: "Take the sundial seed", text: ["The seed is warm and already leaning, toward a sun that is not in the sky."] },
    hints: ["The gardeners kept a ledger. It says how the watering ran.", "Lowest drinks first; highest last."], completeLine: "The beds will keep their order.",
  }),
  mini({
    world: "verdant", location: "root-cathedral", title: "Coloured Light", artifact: "grown-ledger", clues: ["clue-orderly-departure"], mystery: "the-day-everyone-left",
    focus: { label: "Examine the nave", text: ["Light falls through the root-vaulted nave in three coloured shafts. Three niches in the heartwood are carved to receive them, but each shaft lands on the wrong niche."] },
    clue: { label: "Read the carved inscription", noteTitle: "Carved inscription", text: ["'Amber for the nearest, who left first. Violet for the farthest, who left last. Green between, for those who held the door.'"] },
    puzzle: { label: "Turn the light panes", cinematic: "nave-glows", success: ["The shafts slide into their niches, and the heartwood parts like a book. Inside, a municipal register has been grown into the wood."],
      def: { cooldownMs: 800, spec: { kind: "assign", title: "Light panes", prompt: "Which colour falls on which niche?", slots: opts([["near", "Niche nearest the door"], ["mid", "Middle niche"], ["far", "Niche farthest from the door"]]), options: COLOURS, submitLabel: "Turn panes" }, check: assignCheck({ near: "amber", mid: "green", far: "violet" }, ids(COLOURS), { exclusive: true, what: "niches" }) } },
    reward: { label: "Take the register page", text: ["The last page comes away in your hands, still warm from the heartwood."] },
    hints: ["Something carved here explains the colours.", "Nearest to farthest: first to leave, those between, last to leave."], completeLine: "The nave holds its breath.",
  }),
  mini({
    world: "verdant", location: "forgotten-library", title: "The Bearing", artifact: "compass-pointing-elsewhere", clues: ["clue-bearing-317"], mystery: "the-day-everyone-left",
    focus: { label: "Examine the issue desk", text: ["A brass compass sits on the issue desk, its needle loose in a cracked crystal. A bezel ring around it can be turned by hand to set a heading."] },
    clue: { label: "Study the leaning books", noteTitle: "The leaning books", text: ["Every book in the room leans toward one wall. A librarian's pencilled note on the desk reads: 'Set the ring to the bearing the weathervanes hold. It is in the shape of the date everyone remembers.'"] },
    puzzle: { label: "Set the bezel", cinematic: "compass-settles", success: ["The needle drops onto the bearing and holds. Every book in the reading room leans a degree further, and a section of wall that had no door has the outline of one."],
      def: { cooldownMs: 800, spec: { kind: "dials", title: "Compass bezel", prompt: "Set the bearing.", submitLabel: "Set bezel", dials: [{ id: "bearing", label: "Bearing", min: 0, max: 359, step: 1, unit: "°" }] }, check: dialsCheck({ bearing: 317 }, { bearing: r(0, 359) }, { bearing: 2 }, { what: "bearing" }) } },
    reward: { label: "Take the compass", text: ["The compass is yours. It does not point north. It points where everyone went."] },
    hints: ["The leaning books and the note both point the same way.", "03:17 — and every weathervane in this city. The bearing is a number you have seen before."], completeLine: "You feel the pull more clearly now.",
  }),
  mini({
    world: "abyss", location: "submerged-transit-hub", title: "Last Fares", artifact: "transit-token",
    focus: { label: "Examine the turnstiles", text: ["Three turnstiles stand under the kelp, each with a token slot. A tray of fused fare tokens waits beside them, each stamped with the hour it was used."] },
    clue: { label: "Read the fare board", noteTitle: "Fare board", text: ["'Gate 1 took the earliest fare of the last night. Gate 3 took the last fare of all. Gate 2 the one between.'"] },
    puzzle: { label: "Feed the turnstiles", cinematic: "gates-open", success: ["Each gate takes its token with a soft click. The carriage doors, which have hung open for centuries, close. One by one, the lights inside come on."],
      def: { cooldownMs: 800, spec: { kind: "assign", title: "Turnstiles", prompt: "Put each token in the gate that took it.", slots: opts([["g1", "Gate 1"], ["g2", "Gate 2"], ["g3", "Gate 3"]]), options: TOKENS, submitLabel: "Insert tokens" }, check: assignCheck({ g1: "t0258", g2: "t0309", g3: "t0317" }, ids(TOKENS), { exclusive: true, what: "gates" }) } },
    reward: { label: "Take the last token", text: ["The final token is still in the slot. It is stamped with the hour that nobody got off."] },
    hints: ["The board tells you which gate saw which fare.", "Earliest at gate 1; last at gate 3."], completeLine: "The carriages stay lit.",
  }),
  mini({
    world: "abyss", location: "flooded-observatory", title: "The Wrong Sky", artifact: "star-chart-wrong-sky", clues: ["clue-circled-star"], mystery: "the-signal-from-below",
    focus: { label: "Examine the chart table", text: ["A star chart lies under a film of seawater with four stars standing proud of the paper, each can be pressed in. A fifth, circled in red, has no pin."] },
    clue: { label: "Read the observer's margin note", noteTitle: "Observer's margin note", text: ["'Press from the brightest to the faintest, and the sky will tell you where it lies. Magnitudes — A: 1.2, B: 3.4, C: 0.4, D: 2.2. Lower is brighter.'"] },
    puzzle: { label: "Press the stars", cinematic: "stars-align", success: ["The stars lock in a line that points straight down. The red-circled star lights, and the water in the dome parts around a point on the floor."],
      def: { cooldownMs: 800, spec: { kind: "sequence", title: "Star pins", prompt: "Press all four stars, brightest to faintest.", length: 4, options: STARS, submitLabel: "Lock the chart" }, check: sequenceCheck(["c", "a", "d", "b"], ids(STARS), { what: "stars" }) } },
    reward: { label: "Take the star chart", text: ["The chart lifts dry from the water. In red ink, one point is labelled ENGINE core, below."] },
    hints: ["The observer left a margin note about the order.", "Lower magnitude is brighter. Sort the four by that."], completeLine: "You now know where the signal ends.",
  }),
  mini({
    world: "abyss", location: "lighthouse-below", title: "The Bent Beam", artifact: "lighthouse-lens-shard",
    focus: { label: "Examine the lens housing", text: ["The great lens still turns. A brass lever swings the housing round; a second tilts it down. Both are loose and stamped with degree marks."] },
    clue: { label: "Read the keeper's log", noteTitle: "Keeper's log", text: ["'It does not light the way up any more. Hold the sweep to the south and bend it seventeen degrees to the floor of the sea, and the beam goes where it is wanted.'"] },
    puzzle: { label: "Aim the lens", cinematic: "beam-bends", success: ["The beam slides down into the dark and strikes something far below, which answers with a second, fainter beam of its own."],
      def: { cooldownMs: 800, spec: { kind: "dials", title: "Lens housing", prompt: "Swing and tilt the lens.", submitLabel: "Fix the beam", dials: [{ id: "sweep", label: "Sweep", min: 0, max: 359, step: 1, unit: "°" }, { id: "tilt", label: "Downward tilt", min: 0, max: 45, step: 1, unit: "°" }] }, check: dialsCheck({ sweep: 180, tilt: 17 }, { sweep: r(0, 359), tilt: r(0, 45) }, { sweep: 3, tilt: 1 }, { what: "axes" }) } },
    reward: { label: "Take the lens shard", text: ["A shard of Fresnel lens comes away in your hand. It bends the light toward the surface, and, fainter, toward something below."] },
    hints: ["The keeper wrote down where the beam should point.", "South is 180°. The tilt is a small number you have seen all over this city."], completeLine: "The lighthouse turns on.",
  }),
];
