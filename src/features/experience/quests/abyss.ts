import { sequenceCheck, type QuestDef } from "../engine";
import { inspect } from "./helpers";

const RELAYS = [{ id: "bus", label: "MAIN BUS" }, { id: "buffer", label: "BUFFER CELL" }, { id: "bleed", label: "BLEED VALVE" }, { id: "coil", label: "PRIMARY COIL" }];
const SYM = [{ id: "tick", label: "·" }, { id: "dash", label: "—" }, { id: "pair", label: "::" }, { id: "drop", label: "▾" }];
const G: Record<string, string> = { tick: "·", dash: "—", pair: "::", drop: "▾" };
const pass = (ids: string[]) => ids.map((i) => G[i]).join("  ");

export const abyssSignalChamber: QuestDef = {
  id: "abyss.deep-signal-chamber",
  world: "abyss",
  location: "deep-signal-chamber",
  title: "Company",
  rewardArtifact: "transmission-cylinder",
  links: { artifacts: ["transmission-cylinder"], clues: ["clue-voice-in-noise"], mystery: "the-signal-from-below" },
  stages: [
    { id: "sealed", objective: "The chamber is dark and holding against the pressure. Find out what is still alive.", hints: ["Dead machinery leaves a trail. Start with what is lit.", "The relay bank on the left wall is where the power came from."] },
    { id: "relay", objective: "The relay bank is damaged. Restart it in the order the maintenance plate demands.", hints: ["Read the maintenance plate. It describes the order as a chain of dependencies.", "Something has to be bled off before anything is charged.", "Bleed first, then the coil, then the buffer, then the main bus."] },
    { id: "listening", objective: "The console is awake. Study the recorded passes and reconstruct the signal.", hints: ["Compare the three passes position by position.", "Noise never strikes the same position twice. Where two passes agree, trust them.", "Position five is a dash. Check the rest against the passes."] },
    { id: "transmit", objective: "You know what the signal says. Answer it.", hints: ["The transmitter lever is on the right wall."] },
    { id: "revealed", objective: "Something answered. Look at what the transmission has woken outside.", hints: ["Look out of the viewing window, then at the recording rack."] },
    { id: "complete", objective: "You changed this place. The cylinder is yours to examine.", hints: [] },
  ],
  items: {},
  actions: [
    inspect("inspect-window", "window", "Look out of the viewing window", ["sealed", "relay", "listening", "transmit"], ["Beyond the glass, black water. A sonar pulse crosses it every few seconds and, in the sweep, points of blue-green light drift and vanish: small things that glow for no one.", "Far below, once, something much larger than the light blocks out the dark."]),
    inspect("inspect-gauge", "gauge", "Read the pressure gauge", ["sealed", "relay", "listening", "transmit"], ["The needle sits in the red and does not move. The hull ticks, patient, like a thing being counted."]),
    { id: "inspect-relay", object: "relay-bay", verb: "inspect", label: "Examine the relay bank", in: ["sealed"], advance: "relay", setFlags: ["relay-seen"],
      text: ["A bank of four manual breakers behind a scorched cover. The status board reads OFFLINE in a font that has not been used in decades.", "A maintenance plate is riveted beneath it."] },
    inspect("inspect-relay-again", "relay-bay", "Examine the relay bank", ["relay"], ["Four manual breakers: MAIN BUS, BUFFER CELL, BLEED VALVE, PRIMARY COIL. Nothing is live."]),
    inspect("read-maintenance-plate", "plate", "Read the maintenance plate", ["relay"], ["'RESTART. The coil must be charged before the buffer. The buffer must be charged before the main bus. Bleed the pressure line before any of them. Never the bus first.'"],
      { setFlags: ["plate-read"], note: { id: "plate", title: "Maintenance plate", body: "Coil before buffer. Buffer before main bus. Bleed the pressure line before any of them. Never the bus first." } }),
    {
      id: "restart-relay", object: "relay-bay", verb: "puzzle", label: "Restart the relay bank", in: ["relay"], requires: { flags: ["plate-read"] },
      advance: "listening", challenge: "abyss.relay", setFlags: ["power-restored"], cinematic: "power-up", title: "Power",
      text: ["The hull shudders as the line bleeds, and one by one the lights come up, first amber, then white. The console wakes. Outside the glass, the sonar pulse comes back louder."],
      puzzle: {
        cooldownMs: 1000,
        spec: { kind: "sequence", title: "Relay bank", prompt: "Engage all four relays, first to last.", length: 4, options: RELAYS, submitLabel: "Engage", },
        check: sequenceCheck(["bleed", "coil", "buffer", "bus"], RELAYS.map((r) => r.id), { what: "relays", successText: "The relay bank holds." }),
      },
    },
    inspect("inspect-rack", "rack", "Look at the cylinder rack", ["listening", "transmit", "revealed"], ["Two hundred and six cylinders, each a separate pass of the same broadcast, each a few milliseconds further from silence."]),
    inspect("listen-passes", "console", "Play back three passes", ["listening"], ["The console plays three consecutive passes of the signal. Each is clean in most places and broken in a few; the breaks never fall in the same place twice."],
      { setFlags: ["passes-heard"], note: { id: "passes", title: "Three passes of the signal", body: `Pass 1:  ${pass(["dash", "pair", "tick", "drop", "dash", "tick"])}\nPass 2:  ${pass(["dash", "tick", "tick", "drop", "tick", "tick"])}\nPass 3:  ${pass(["pair", "tick", "tick", "drop", "dash", "tick"])}\nSymbols: tick ·  dash —  pair ::  drop ▾` } }),
    {
      id: "decode-signal", object: "console", verb: "puzzle", label: "Reconstruct the signal", in: ["listening"], requires: { flags: ["passes-heard"] },
      advance: "transmit", challenge: "abyss.decode", setFlags: ["signal-decoded"], title: "The signal",
      text: ["The six symbols lock into a repeating phrase, and under it, steady as a heartbeat, a woman's voice rises out of the noise."],
      puzzle: {
        cooldownMs: 1200,
        spec: { kind: "sequence", title: "Signal reconstruction", prompt: "Enter the clean six-symbol phrase the three passes are trying to say.", length: 6, options: SYM, allowRepeats: true, submitLabel: "Lock phrase" },
        check: sequenceCheck(["dash", "tick", "tick", "drop", "dash", "tick"], SYM.map((s) => s.id), { allowRepeats: true, what: "positions", successText: "The phrase locks." }),
      },
    },
    { id: "hear-voice", object: "console", verb: "claim", label: "Listen to the voice in the noise (evidence)", in: ["transmit", "revealed", "complete"], requires: { flags: ["signal-decoded"] }, repeatable: true, claim: { clue: "clue-voice-in-noise" } },
    { id: "activate-transmitter", object: "transmitter", verb: "operate", label: "Throw the transmitter lever", in: ["transmit"], requires: { flags: ["signal-decoded"] }, advance: "revealed", challenge: "abyss.transmit", setFlags: ["structure-revealed"], cinematic: "structure-reveal", title: "Reply",
      text: ["The lever drops. The phrase goes out through the hull, and the sea stops moving.", "Then, far below the window, lights come on. A hundred rings of brass and lamp-light, each a different hour, turning in the dark."] },
    inspect("inspect-structure", "structure", "Study the structure through the window", ["revealed"], ["Ring inside ring, each the width of a street, turning slowly under the seabed silt. At its centre, a lamp the size of a district burns at one hour only.", "It is still 03:17 down there. It has been waiting for someone to answer."], { setFlags: ["structure-seen"] }),
    { id: "take-cylinder", object: "rack", verb: "take", label: "Take the cylinder that answered", in: ["revealed"], requires: { flags: ["structure-seen"] }, advance: "complete", completes: true, challenge: "abyss.cylinder",
      text: ["A cylinder slides out of the rack warm to the touch, a new pass of the same broadcast, and this one is a reply."] },
    { id: "view-cylinder", object: "rack", verb: "claim", label: "Examine the cylinder", in: ["complete"], repeatable: true, claim: { artifact: "transmission-cylinder" } },
  ],
};
