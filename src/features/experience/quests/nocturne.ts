import { dialsCheck, sequenceCheck, type QuestDef } from "../engine";
import { inspect, take } from "./helpers";

const BREAKERS = [
  { id: "lock", label: "DOOR LOCK" },
  { id: "platform", label: "PLATFORM LIGHTS" },
  { id: "reserve", label: "RESERVE CELL" },
  { id: "signals", label: "SIGNAL RELAYS" },
];

export const nocturneStation: QuestDef = {
  id: "nocturne.last-train-station",
  world: "nocturne",
  location: "last-train-station",
  title: "The 03:17",
  rewardArtifact: "ticket-to-2391",
  links: { artifacts: ["ticket-to-2391"], clues: ["clue-departure-0317"], mystery: "the-last-sunrise" },
  stages: [
    { id: "dark", objective: "The station is dead. Look around for a way into the locked control room.", hints: ["Dead stations still have switchgear. Something here must be able to feed the control room door.", "Look closely at the grey panel on the platform."] },
    { id: "search", objective: "The panel needs a fuse, and someone left a wiring schematic behind. Search the station.", hints: ["Conductors kept their spares close to the timetable.", "The stationmaster's cabinet and the rain-soaked noticeboard both hide something.", "Take the fuse from the cabinet and the schematic from the noticeboard, then use the fuse on the panel."] },
    { id: "circuit", objective: "Wake the station in the right order using the schematic in your inventory.", hints: ["The schematic describes the order as a living thing. Re-read it.", "It starts with the heart and ends with the lock.", "Work out which breaker is the heart, which are the nerves and which are the eyes. Use the Reset button freely."] },
    { id: "powered", objective: "Power is back. Learn how the last conductor called the late service.", hints: ["The control room is open now. Conductors wrote things down.", "The departures board has a time. The cabinet stood by a platform number."] },
    { id: "arrival", objective: "The 03:17 has arrived. Board it and find what the conductor left behind.", hints: ["Doors open from the inside of a station. Try the carriage door.", "Look at the conductor's seat."] },
    { id: "complete", objective: "You changed this place. The ticket is yours to examine.", hints: [] },
  ],
  items: {
    fuse: { name: "Conductor's fuse", glyph: "fuse", detail: "A ceramic 40A fuse with a brass cap. The label reads RESERVE — CONDUCTOR." },
    diagram: {
      name: "Wiring schematic", glyph: "diagram",
      detail: "Pencilled under the diagram: 'Wake the station like a sleeper. The heart first (that is the reserve cell), then the nerves (the signal relays), then the eyes (platform lights). Only when it can see do you let anyone through the door.'",
    },
  },
  actions: [
    inspect("inspect-board-dark", "board", "Read the departures board", ["dark", "search", "circuit"], ["The big departures board is dead glass. Rain has run down it in long lines, and somewhere under the dust is a row that has never changed."]),
    inspect("inspect-tracks", "tracks", "Look down the tracks", ["dark", "search", "circuit", "powered"], ["Two rails run into the dark, filmed with water. The hum is in the metal — you feel it in your teeth rather than hear it."]),
    inspect("inspect-door", "door", "Try the control room door", ["dark", "search", "circuit"], ["A heavy door, brass plate: CONTROL — AUTHORISED CONDUCTORS. The magnetic lock is cold. Nothing will move it without power."]),
    { id: "inspect-panel", object: "panel", verb: "inspect", label: "Examine the grey panel", in: ["dark"], advance: "search", setFlags: ["panel-seen"],
      text: ["A switchgear panel, four breakers under a hinged cover. The fuse socket at the bottom is empty and scorched around the rim.", "Whatever fed this station needs a fuse, and some idea of the order it was meant to be woken in."] },
    inspect("inspect-panel-again", "panel", "Examine the panel", ["search", "circuit"], ["Four breakers: DOOR LOCK, PLATFORM LIGHTS, RESERVE CELL, SIGNAL RELAYS. The fuse socket is waiting."]),
    inspect("inspect-cabinet", "cabinet", "Search the stationmaster's cabinet", ["dark", "search"], ["The cabinet by platform nine hangs open. The last page of its timetable has been torn out, and behind the stub a ceramic fuse sits in a paper cradle labelled RESERVE — CONDUCTOR."], { setFlags: ["cabinet-searched"] }),
    take("take-fuse", "cabinet", "Take the fuse", ["dark", "search"], "fuse", ["You pocket the fuse. It is warm, as if just handled."], { flags: ["cabinet-searched"] }),
    inspect("inspect-noticeboard", "noticeboard", "Read the noticeboard", ["dark", "search", "circuit"], ["Rain-warped notices about a bureau that no longer exists. Pinned beneath them, a maintenance schematic with a conductor's handwriting."], { setFlags: ["schematic-seen"] }),
    take("take-diagram", "noticeboard", "Take the schematic", ["dark", "search", "circuit"], "diagram", ["You peel the schematic free. The pencilled note underneath is still legible — it is in your inventory now."], { flags: ["schematic-seen"] }),
    { id: "use-fuse", object: "panel", verb: "use", label: "Fit the fuse to the panel", in: ["search"], requires: { items: ["fuse"] }, removeItems: ["fuse"], advance: "circuit", challenge: "nocturne.fuse", setFlags: ["fuse-fitted"],
      text: ["The fuse seats with a small, final click. The breakers are live — but only if they are thrown in the right order."] },
    {
      id: "set-breakers", object: "panel", verb: "puzzle", label: "Throw the breakers", in: ["circuit"], requires: { items: ["diagram"] },
      advance: "powered", challenge: "nocturne.power", setFlags: ["power-restored", "door-open"], cinematic: "power-restored", title: "Power",
      text: ["Light travels the length of the station like a held breath let go. Signs hiss, the boards run through a long boot sequence, and with a heavy clunk the control room door swings open."],
      puzzle: {
        cooldownMs: 1000,
        spec: { kind: "sequence", title: "Breaker panel", prompt: "Throw all four breakers, in order, first to last.", length: 4, options: BREAKERS, submitLabel: "Engage" },
        check: sequenceCheck(["reserve", "signals", "platform", "lock"], BREAKERS.map((b) => b.id), { what: "breakers", successText: "Each breaker holds." }),
      },
    },
    inspect("inspect-board-lit", "board", "Read the departures board", ["powered", "arrival", "complete"], ["The board has woken. One row is bright: 03:17 · PLATFORM 9 · NOT IN SERVICE."],
      { note: { id: "board", title: "The departures board", body: "03:17 · PLATFORM 9 · NOT IN SERVICE. It is the only row that has ever been lit." } }),
    inspect("enter-control-room", "door", "Go into the control room", ["powered"], ["The control room smells of ozone and cold tea. A logbook lies open under a dead lamp, beside a brass lever the size of a forearm."], { setFlags: ["control-room"] }),
    inspect("read-logbook", "logbook", "Read the conductor's logbook", ["powered"], ["The final entry is in the same hand as the schematic:", "'To call the late service: set the time off the board, the platform where the cabinet stands, and throw the lever last. She does not come to a platform that is not asked for.'"],
      { requires: { flags: ["control-room"] }, setFlags: ["log-read"], note: { id: "log", title: "The conductor's last entry", body: "To call the late service: set the time off the board, the platform where the cabinet stands, and throw the lever last." } }),
    {
      id: "call-train", object: "lever", verb: "puzzle", label: "Call the late service", in: ["powered"], requires: { flags: ["log-read"] },
      advance: "arrival", challenge: "nocturne.train", setFlags: ["train-arrived"], cinematic: "train-arrives", title: "03:17",
      text: ["Far down the line a headlamp opens in the dark. The rails sing, then the whole platform does, and a train that is three hundred years late slides in out of the rain and stops exactly where the board said it would."],
      puzzle: {
        cooldownMs: 1500,
        spec: { kind: "dials", title: "Service caller", prompt: "Set the time and platform, then throw the lever.", submitLabel: "Throw the lever", dials: [
          { id: "hour", label: "Hour", min: 0, max: 23, step: 1 }, { id: "minute", label: "Minute", min: 0, max: 59, step: 1 }, { id: "platform", label: "Platform", min: 1, max: 12, step: 1 },
        ] },
        check: dialsCheck({ hour: 3, minute: 17, platform: 9 }, { hour: { min: 0, max: 23 }, minute: { min: 0, max: 59 }, platform: { min: 1, max: 12 } }, { hour: 0, minute: 0, platform: 0 }, { what: "settings" }),
      },
    },
    inspect("board-train", "train-door", "Step aboard", ["arrival"], ["The doors sigh open. Inside, the carriage is lit, warm and entirely empty, every seat facing the same way."], { setFlags: ["aboard"] }),
    inspect("inspect-seat", "seat", "Look at the conductor's seat", ["arrival"], ["A folded coat, a flask, and a brass clip on the armrest holding a single rail ticket."], { requires: { flags: ["aboard"] }, setFlags: ["seat-seen"] }),
    {
      id: "take-ticket", object: "seat", verb: "take", label: "Take the ticket", in: ["arrival"], requires: { flags: ["seat-seen"] }, advance: "complete", completes: true, challenge: "nocturne.ticket",
      text: ["03:17, Meridian Central to Meridian Central, the ninth of March, 2391. The ink is dry. The paper is warm.", "Someone was meant to be on this train. Someone still is."],
    },
    { id: "view-ticket", object: "seat", verb: "claim", label: "Examine the ticket", in: ["complete"], repeatable: true, claim: { artifact: "ticket-to-2391" } },
    { id: "view-ticket-evidence", object: "train-door", verb: "claim", label: "Study the punch mark (evidence)", in: ["complete"], repeatable: true, claim: { clue: "clue-departure-0317" } },
  ],
};
