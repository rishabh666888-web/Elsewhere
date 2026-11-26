import { assignCheck, dialsCheck, type QuestDef } from "../engine";
import { inspect, take } from "./helpers";

const DIRS = [{ id: "west", label: "WEST" }, { id: "east", label: "EAST" }, { id: "down", label: "DOWN" }];
const JUNCTIONS = [{ id: "j1", label: "Junction 1 (from the tank)" }, { id: "j2", label: "Junction 2" }, { id: "j3", label: "Junction 3" }];
const MIRRORS = { m1: { min: 0, max: 359 }, m2: { min: 0, max: 359 }, m3: { min: 0, max: 359 } };

export const verdantGreenhouse: QuestDef = {
  id: "verdant.glass-greenhouse",
  world: "verdant",
  location: "glass-greenhouse",
  title: "The Keeping",
  rewardArtifact: "luminous-specimen",
  links: { artifacts: ["luminous-specimen"], clues: [], mystery: "the-day-everyone-left" },
  stages: [
    { id: "dry", objective: "The greenhouse is beautiful and thirsty. Find out why the canals are dry.", hints: ["The water has to come from somewhere. Look for the machinery, not the plants.", "The pump housing at the left end of the canals is worth a close look."] },
    { id: "search", objective: "Someone took the valve handle and hid it somewhere dry. Find it, and a chart of the pipework.", hints: ["Gardeners keep tools on benches and notes on boards.", "The potting bench and the gardener's chart both hold something.", "Take the handle from the bench and the chart from the wall, then fit the handle to the pump."] },
    { id: "valves", objective: "Route the water. The chart tells you where each junction must send it.", hints: ["The chart describes each junction in terms of what lies beside it.", "Junction 2 sits above something. Water goes where it is needed.", "Fern beds lie west of junction 3, the trunk canal east of junction 1, and the root channel is below junction 2."] },
    { id: "light", objective: "The beds drink, but the glass still holds no sun. Aim the mirrors at the bloom-lamp.", hints: ["The grower's tuning plate describes the morning beam.", "Two of the bearings are written on the plate. The last is the one everyone in this city left on.", "The Grown Ledger and the Library compass both mention the bearing. Watch how far the beam travels as you tune each mirror."] },
    { id: "bloomed", objective: "The greenhouse has woken. A new passage waits behind the vines.", hints: ["Go in through the opening on the right."] },
    { id: "complete", objective: "You changed this place. The specimen is yours to examine.", hints: [] },
  ],
  items: {
    "valve-handle": { name: "Brass valve handle", glyph: "handle", detail: "A squared brass T-handle wrapped in oilcloth. A tag reads: 'valve handle — keep out of the damp'." },
    "irrigation-chart": {
      name: "Irrigation chart", glyph: "diagram",
      detail: "A gardener's pipework sketch: 'Junction 1 feeds the trunk canal, which lies to the EAST. Junction 2 sits directly above the root channel. Junction 3 faces the fern beds, which lie to its WEST. Tank pressure is steady; set the junctions and let it run.'",
    },
  },
  actions: [
    inspect("inspect-canals", "canals", "Look at the dry canals", ["dry", "search", "valves"], ["Stone channels run the length of the greenhouse, bone dry, lined with the pale tidemarks of a long-gone flood of green."]),
    inspect("inspect-vines", "vines", "Touch the vines", ["dry", "search", "valves", "light"], ["The vines curl away from your hand, then, a few moments later, lean slowly back toward you, as if deciding."]),
    { id: "inspect-pump", object: "pump", verb: "inspect", label: "Examine the pump housing", in: ["dry"], advance: "search", setFlags: ["pump-seen"],
      text: ["A brass pump the size of a wardrobe. Its valve wheel is missing; only a squared stub remains where a handle should be.", "Someone removed it carefully, and did not throw it away."] },
    inspect("inspect-pump-again", "pump", "Examine the pump housing", ["search", "valves"], ["A squared stub waits for a handle. Three junction valves branch from the pump to the canals."]),
    inspect("inspect-bench", "bench", "Search the potting bench", ["dry", "search"], ["Trowels, labelled seed packets, a tray of dry soil. Beneath the tray, wrapped in oilcloth, a brass handle with a tag."], { setFlags: ["bench-searched"] }),
    take("take-handle", "bench", "Take the valve handle", ["dry", "search"], "valve-handle", ["You unwrap a brass handle. It is clean and oiled, as though used yesterday."], { flags: ["bench-searched"] }),
    inspect("inspect-chart", "chart", "Read the gardener's chart", ["dry", "search", "valves"], ["A pipework sketch pinned beside a watering ledger. The ledger's final line stops one minute before dawn."], { setFlags: ["chart-seen"] }),
    take("take-chart", "chart", "Take the chart", ["dry", "search", "valves"], "irrigation-chart", ["You unpin the sketch. Its notes are in your inventory."], { flags: ["chart-seen"] }),
    { id: "fit-handle", object: "pump", verb: "use", label: "Fit the handle to the pump", in: ["search"], requires: { items: ["valve-handle"] }, removeItems: ["valve-handle"], advance: "valves", challenge: "verdant.pump", setFlags: ["handle-fitted"],
      text: ["The handle seats on its stub. Deep in the pipework, something old turns over, and the three junctions are ready to be set."] },
    {
      id: "route-water", object: "junctions", verb: "puzzle", label: "Set the junction valves", in: ["valves"], requires: { items: ["irrigation-chart"] },
      advance: "light", challenge: "verdant.water", setFlags: ["water-restored"], cinematic: "water-flows", title: "Water",
      text: ["Water finds the channels it remembers. It runs east along the trunk, drops into the roots, and fills the fern beds, and every canal in the greenhouse catches the light."],
      puzzle: {
        cooldownMs: 900,
        spec: { kind: "assign", title: "Junction valves", prompt: "Point each junction at where its water is needed.", slots: JUNCTIONS, options: DIRS, submitLabel: "Open the valves" },
        check: assignCheck({ j1: "east", j2: "down", j3: "west" }, DIRS.map((d) => d.id), { what: "junctions", successText: "The pipes sing." }),
      },
    },
    inspect("inspect-mirrors", "mirrors", "Look at the mirror gantries", ["light"], ["Three mirror frames hang from the roof gantries, each tilted at a different angle. Water has returned, but the high glass holds no light."]),
    inspect("read-plate", "plate", "Read the grower's tuning plate", ["light"], ["Etched brass, green with age: 'MORNING BEAM — first mirror to the north-east, the second to the south-east, and the third to the bearing everyone left on.'"],
      { setFlags: ["plate-read"], note: { id: "plate", title: "The grower's tuning plate", body: "Morning beam: first mirror to the north-east, the second to the south-east, the third to the bearing everyone left on." } }),
    {
      id: "tune-mirrors", object: "mirrors", verb: "puzzle", label: "Tune the mirrors", in: ["light"], requires: { flags: ["plate-read"] },
      advance: "bloomed", challenge: "verdant.bloom", setFlags: ["bloomed", "passage-open"], cinematic: "bloom", title: "Morning",
      text: ["The beam walks mirror to mirror and lands on the bloom-lamp. Light that has not been seen in this room for three centuries pours down, and the greenhouse answers all at once."],
      puzzle: {
        cooldownMs: 900,
        spec: { kind: "dials", title: "Solar mirrors", prompt: "Set each mirror's bearing in degrees.", submitLabel: "Release the beam", dials: [
          { id: "m1", label: "First mirror", min: 0, max: 359, step: 1, unit: "°" }, { id: "m2", label: "Second mirror", min: 0, max: 359, step: 1, unit: "°" }, { id: "m3", label: "Third mirror", min: 0, max: 359, step: 1, unit: "°" },
        ] },
        check: dialsCheck({ m1: 45, m2: 135, m3: 317 }, MIRRORS, { m1: 3, m2: 3, m3: 3 }, { what: "mirrors" }),
      },
    },
    inspect("inspect-bloom", "vines", "Look at the bloom", ["bloomed", "complete"], ["Every vine is in flower. Petals the colour of old lamplight drift down through the new sun."]),
    inspect("enter-passage", "passage", "Go through the passage", ["bloomed"], ["A section of trellis has folded back like a door. Beyond it, a short root-lined tunnel glows faintly, and at its end a single seed pod hangs open."], { setFlags: ["in-passage"] }),
    inspect("inspect-pod", "pod", "Listen to the seed pod", ["bloomed"], ["The pod splits as you near it, and a woman's voice, patient and unhurried, speaks from inside:", "'Water on the ninth. I will be back before the lamps go out. If you are hearing this, the beds were kept — and you followed the bearing. Good. Take the specimen. Bring it to the others.'"],
      { requires: { flags: ["in-passage"] }, setFlags: ["pod-heard"], note: { id: "pod", title: "The recording in the seed pod", body: "A woman's voice: 'Water on the ninth. I will be back before the lamps go out. Take the specimen. Bring it to the others.'" } }),
    { id: "take-specimen", object: "specimen", verb: "take", label: "Take the luminous specimen", in: ["bloomed"], requires: { flags: ["pod-heard"] }, advance: "complete", completes: true, challenge: "verdant.specimen",
      text: ["The fern lifts out of its bed as though it had been waiting to be asked. Its spore cases glow a steady amber, and the soil around its roots is damp."] },
    { id: "view-specimen", object: "specimen", verb: "claim", label: "Examine the specimen", in: ["complete"], repeatable: true, claim: { artifact: "luminous-specimen" } },
  ],
};
