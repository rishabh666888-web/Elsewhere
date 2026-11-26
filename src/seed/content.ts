import type { LoreEntry, WorldPalette } from "@/db/schema";

/**
 * THE SHARED LORE
 * Meridian is one city that exists three times. In 2091 the Orrery Engine in Observatory 09 attempted to
 * synchronise every clock in the city. At 03:17 it forked time instead. Registrar-Operator Marguerite Vale
 * is the only person present at all three endings — and the only person absent from every record.
 * The motif "317" appears in every world as the fingerprint of the Seam.
 */

export type SeedLocation = {
  slug: string; name: string; description: string; coordinates: string;
  x: number; y: number; hidden?: boolean; sortOrder: number;
};
export type SeedArtifact = {
  slug: string; designation: string; name: string; classification: string;
  description: string; history: string; glyph: string;
  location: string | null; isReward?: boolean; mystery?: string;
};
export type SeedClue = {
  slug: string; mystery: string; artifact?: string; location?: string;
  title: string; body: string; sortOrder: number;
};
export type SeedMystery = {
  slug: string; world: string; title: string; intro: string; ending: string; question: string;
  answerOptions: { key: string; label: string }[];
  /** "<clueIdxA>-<clueIdxB>|<answerKey>" — verified on the server only. */
  solutionKey: string; rewardArtifactSlug: string;
};
export type SeedWorld = {
  slug: string; name: string; tagline: string; description: string; atmosphere: string; theme: string;
  palette: WorldPalette; loreEntries: LoreEntry[]; isSystem?: boolean; isDemo?: boolean;
  locations: SeedLocation[];
};

export const SLOT_COORDS = {
  A: { x: 18, y: 64, coordinates: "41.317° N, 02.031° E" },
  B: { x: 54, y: 22, coordinates: "41.331° N, 02.178° E" },
  C: { x: 76, y: 58, coordinates: "41.302° N, 02.204° E" },
  D: { x: 38, y: 82, coordinates: "41.287° N, 02.119° E" },
  E: { x: 90, y: 88 },
} as const;

export const systemWorlds: SeedWorld[] = [
  {
    slug: "nocturne",
    name: "NOCTURNE",
    tagline: "The City That Never Sleeps",
    atmosphere: "NEON",
    theme: "nocturne",
    isSystem: true,
    palette: { bg: "#070613", surface: "#120d2b", primary: "#4a7bff", accent: "#ff3d9a", ink: "#e9e6ff" },
    description:
      "Meridian, after dark. The sun left this city decades ago and nobody remembers the day it happened — only that the lights never went out afterward. Transit lines hum through fog the colour of old bruises, signs advertise a dawn that arrives on a schedule, and somewhere beneath Observatory 09 a machine is still ticking.",
    loreEntries: [
      { title: "The Bureau of Light", body: "Nocturne's council replaced the sunrise with the Meridian Bureau of Light. Citizens are issued a 'dawn allowance' of forty-one minutes of broadcast daylight, shown on the great screens at 05:40." },
      { title: "The Quiet Rule", body: "It is considered impolite in Nocturne to ask what time the sun last rose. Children learn the rule before they learn to read." },
      { title: "The Hum", body: "A low tone, just under hearing, can be felt in the rails of the Last Train Station. Engineers insist it is the transit grid. The transit grid has been offline for thirty years." },
    ],
    locations: [
      { slug: "last-train-station", name: "The Last Train Station", sortOrder: 0, ...SLOT_COORDS.A,
        description: "Meridian Central still keeps its timetable. Every platform is lit, every board announces a departure, and the departures board for 03:17 has never once changed. A stationmaster's cabinet stands open by platform nine, its last page torn from the timetable inside." },
      { slug: "observatory-09", name: "Observatory 09", sortOrder: 1, ...SLOT_COORDS.B,
        description: "A dome of black glass above the financial district, its telescope aimed at a patch of sky where the sun would be. The control gallery is full of instruments that were calibrated for a machine that no longer appears on the building plans." },
      { slug: "silent-market", name: "The Silent Market", sortOrder: 2, ...SLOT_COORDS.C,
        description: "Hundreds of stalls, no voices. Traders here conduct business in a hand-sign language that evolved after the council's Quiet Rule. Under one awning a cylinder player sits running, with nobody to have switched it on." },
      { slug: "underground-archive", name: "The Underground Archive", sortOrder: 3, ...SLOT_COORDS.D,
        description: "Four floors beneath the market, the council's records are shelved in pneumatic drawers that hiss when approached. The air is refrigerated to keep paper from remembering what is written on it." },
      { slug: "sub-level-zero", name: "Sub-Level Zero", sortOrder: 4, hidden: true, x: SLOT_COORDS.E.x, y: SLOT_COORDS.E.y,
        coordinates: "03.170° N, 31.700° E",
        description: "Below the Archive is a floor that appears on no elevator panel. Its walls are a single continuous sheet of folded light, and the hum you have heard across the city is loudest here — the sound of a sunrise being held very still." },
    ],
  },
  {
    slug: "verdant",
    name: "VERDANT",
    tagline: "The City Nature Reclaimed",
    atmosphere: "VERDANT",
    theme: "verdant",
    isSystem: true,
    palette: { bg: "#0b180f", surface: "#13301b", primary: "#7fcf6a", accent: "#f2c14e", ink: "#f4f0dc" },
    description:
      "Meridian, long after. Nobody is here, and nothing is missing: the streets are swept by roots, the towers have become trellises, and light pours through the canopy as though the city has been waiting politely for the world to take it back. Whatever happened here did not feel like an ending.",
    loreEntries: [
      { title: "The Tidy Ruin", body: "No looting, no fire, no struggle. Doors are closed, kettles are cold, and the last meals were cleared away. Surveyors call Verdant 'the most orderly abandonment on record'." },
      { title: "Weathervanes", body: "Every weathervane in the old city points the same way, regardless of wind. Botanists have noticed that the trees lean the same way too." },
      { title: "The Keeping", body: "The forest does not seem to be reclaiming Meridian so much as keeping it: hedges clipped by growth patterns, doors held open by vine. It feels like a house being kept for someone's return." },
    ],
    locations: [
      { slug: "glass-greenhouse", name: "The Glass Greenhouse", sortOrder: 0, ...SLOT_COORDS.A,
        description: "Where the central station once stood, a vast greenhouse of fused glass arches over the old platforms. Rails have become raised beds. The ferns here glow faintly after dark, and their soil is damp, though the roof has not had a pane replaced in three centuries." },
      { slug: "solar-gardens", name: "The Solar Gardens", sortOrder: 1, ...SLOT_COORDS.B,
        description: "On the hill where the observatory stood, terraced beds follow the arc of a sun now filtered by canopy. Every bed is weeded and staked. The irrigation channels run clear, and a ledger of watering times stops, mid-line, one minute before dawn." },
      { slug: "root-cathedral", name: "The Root Cathedral", sortOrder: 2, ...SLOT_COORDS.C,
        description: "The old market hall was grown over by a single vast tree whose roots form flying buttresses and whose heartwood has swallowed the municipal register. Light falls through the nave in coloured shafts. It is the quietest place in the city, and the most inhabited." },
      { slug: "forgotten-library", name: "The Forgotten Library", sortOrder: 3, ...SLOT_COORDS.D,
        description: "Below a lattice of ivy, the city library's reading rooms are dry and immaculate. Books lean toward one wall, as if listening to it. A brass compass sits on the issue desk, fixed to a bearing the room has no door for." },
      { slug: "the-seam-orchard", name: "The Seam Orchard", sortOrder: 4, hidden: true, x: SLOT_COORDS.E.x, y: SLOT_COORDS.E.y,
        coordinates: "17.317° N, 03.170° W",
        description: "A ring of fruit trees grown around a doorway that opens onto nothing. The apples are stamped 03:17 in the skin. Wind blows through the doorway from a direction that does not exist, and carries the sound of a great many people walking in step." },
    ],
  },
  {
    slug: "abyss",
    name: "ABYSS",
    tagline: "The City Beneath the Ocean",
    atmosphere: "ABYSS",
    theme: "abyss",
    isSystem: true,
    palette: { bg: "#031420", surface: "#06293a", primary: "#14c8d6", accent: "#7ffbe8", ink: "#d9f7fb" },
    description:
      "Meridian, drowned. The sea did not storm in; it arrived like a tenant, patient and total. The city's lights still burn in the dark water, and from somewhere beneath the seabed a machine keeps sending messages to a surface that stopped listening.",
    loreEntries: [
      { title: "The Patient Sea", body: "Tide records show no flood. The water rose by eleven centimetres an hour for four hundred and one hours and then stopped exactly at the old dome of Observatory 09." },
      { title: "The Research Station", body: "Station Fathom was built to study the city. Its logs mention a signal 'with a period of exactly 317 seconds' in the first entry, and in every entry thereafter." },
      { title: "Lights", body: "No one knows what powers the lamps of the drowned city. They are brighter now than in the surface records, and slightly warmer than they should be." },
    ],
    locations: [
      { slug: "submerged-transit-hub", name: "The Submerged Transit Hub", sortOrder: 0, ...SLOT_COORDS.A,
        description: "Platforms of the old central station lie under thirty metres of water, still lit. Carriages sit at the platform edge, doors open, hung with kelp. Fare tokens are fused to the tile, stamped with the last hour any of them were used." },
      { slug: "flooded-observatory", name: "The Flooded Observatory", sortOrder: 1, ...SLOT_COORDS.B,
        description: "The dome stands half-open like an eye, schools of silver fish moving through the telescope's mount. Charts on the walls are drawn in a sky no ocean could show, and one of them has a single star circled in red." },
      { slug: "lighthouse-below", name: "The Lighthouse Below", sortOrder: 2, ...SLOT_COORDS.C,
        description: "A lighthouse built to guide ships now guides nothing, and still turns. Its beam sweeps the dark in slow arcs, bending, for reasons nobody has explained, downward — toward the seabed rather than the surface." },
      { slug: "deep-signal-chamber", name: "The Deep Signal Chamber", sortOrder: 3, ...SLOT_COORDS.D,
        description: "Station Fathom's listening room, a sealed bell on the seabed where the signal is loudest. The walls are lined with cylinders, each one holding a different pass of the same repeating broadcast. In the quiet between passes, something can be heard breathing." },
      { slug: "the-engine-core", name: "The Engine Core", sortOrder: 4, hidden: true, x: SLOT_COORDS.E.x, y: SLOT_COORDS.E.y,
        coordinates: "03.170° S, 71.317° W",
        description: "Behind a hatch the size of a cathedral door, the Meridian Engine turns slowly in the dark: a hundred rings of brass and lamp-light, each one a different hour. It is still running. It is still 03:17 in here." },
    ],
  },
];

export const systemArtifacts: SeedArtifact[] = [
  // NOCTURNE
  { slug: "ticket-to-2391", designation: "EA-N-001", name: "Ticket to 2391", classification: "Temporal Document",
    glyph: "ticket", location: "last-train-station",
    description: "A rail ticket for the 03:17 service from Meridian Central to Meridian Central. The date printed on it is the ninth of March, 2391. The ink is dry. The paper is warm.",
    history: "Found in the stationmaster's cabinet beside a timetable whose final page has been torn out. Passengers who handle it report a vivid memory of a journey they have never taken, ending at the same platform they started on." },
  { slug: "backward-clock", designation: "EA-N-002", name: "The Backward Clock", classification: "Chronometric Instrument",
    glyph: "clock", location: "observatory-09",
    description: "A brass wall clock whose hands run counter-clockwise. It has stopped at precisely 03:17 and will only restart when the room is entirely silent.",
    history: "Recovered from Observatory 09's control gallery. Its escapement is a prototype of the Meridian Engine's, hand-signed on the underside of the dial: 'M. Vale, Operator.'" },
  { slug: "recording-of-marguerite-vale", designation: "EA-N-003", name: "Recording of Marguerite Vale", classification: "Recorded Voice",
    glyph: "recording", location: "silent-market",
    description: "A wax-and-wire cylinder of a woman's voice calmly describing the weather over a city that has never had that weather. No Marguerite Vale appears in any registry of Nocturne.",
    history: "Transcript, final lines: 'Should anyone find this — the Engine does not need a key, it needs a coordinate. South, three point one seven. West, seventy-one point three one seven. Go down. I will keep the lamp lit.'" },
  { slug: "dawn-broadcast-reel", designation: "EA-N-004", name: "Dawn Broadcast Reel", classification: "Broadcast Media",
    glyph: "reel", location: "underground-archive",
    description: "Forty-one minutes of sunrise: warm light on glass, birdsong, a gentle announcer. The film stock shows it was shot on a studio stage, and that it has been broadcast every morning for decades.",
    history: "Archived under 'Public Morale — Light'. The leader tape carries a handwritten date: the day after the Seam. The sunrise it shows has never been seen from any window in Nocturne." },
  { slug: "seam-key", designation: "EA-N-005", name: "The Seam Key", classification: "Operator Credential",
    glyph: "keystone", location: "sub-level-zero",
    description: "A brass key engraved 'ENGINE — OPERATOR VALE'. It fits no lock in Nocturne. It would fit one in Verdant.",
    history: "Found hanging in the folded light of Sub-Level Zero, as if someone had just hung it there. The teeth are cut in a pattern that matches the roots of the Root Cathedral." },
  { slug: "folded-dawn", designation: "EA-N-R01", name: "Folded Dawn", classification: "Sealed Phenomenon",
    glyph: "vial", location: null, isReward: true, mystery: "the-last-sunrise",
    description: "A sealed glass vial holding the first minute of a sunrise, folded eleven times. When held to the light it warms the hand.",
    history: "The Engine did not destroy the sunrise; it kept it. This is the small portion it has agreed to give back." },

  // VERDANT
  { slug: "luminous-specimen", designation: "EA-V-001", name: "The Luminous Specimen", classification: "Botanical Specimen",
    glyph: "specimen", location: "glass-greenhouse",
    description: "A fern whose spore cases glow a steady amber after dark. Its soil is damp. The greenhouse has been sealed for three centuries.",
    history: "Cuttings taken from it root in an hour and are warm to the touch. Botanists classify it as an unknown genus; a label in neat handwriting reads, 'Remember to water on the 9th.'" },
  { slug: "compass-pointing-elsewhere", designation: "EA-V-002", name: "The Compass That Points Elsewhere", classification: "Navigational Instrument",
    glyph: "compass", location: "forgotten-library",
    description: "A brass compass with a cracked crystal. The needle ignores north and holds on a bearing of 317°, toward a point where the library wall has no door.",
    history: "Engraved on the back plate in a careful hand: '03.170° N, 31.700° E — if the Seam ever needs finding from the other side.' Every compass in the library has the same bearing." },
  { slug: "grown-ledger", designation: "EA-V-003", name: "The Grown Ledger", classification: "Civic Record",
    glyph: "ledger", location: "root-cathedral",
    description: "A municipal register fused into the heartwood of the Root Cathedral. The last page lists 14,212 residents, each marked 'Departed — orderly, bearing 317.'",
    history: "The final signature belongs to Marguerite Vale, Registrar of the Last Hour, with the note: 'All accounted for. Nobody is lost. Leave the lamps.'" },
  { slug: "sundial-seed", designation: "EA-V-004", name: "Sundial Seed", classification: "Horticultural Artifact",
    glyph: "seed", location: "solar-gardens",
    description: "A seed that unfurls toward a sun that is not in the sky. Planted in the Solar Gardens, it casts a long shadow at midnight.",
    history: "The gardeners of Verdant bred it to track the sun through the canopy. The sun it tracks now is somewhere else entirely." },
  { slug: "hour-apple", designation: "EA-V-005", name: "The Hour Apple", classification: "Horticultural Artifact",
    glyph: "seed", location: "the-seam-orchard",
    description: "An apple stamped 03:17 in its skin. Cut open, it has no seeds — only a tiny, perfect doorway.",
    history: "Grown at the edge of the Seam. Anyone who eats one is said to remember the walk, and to want, very badly, to finish it." },
  { slug: "departure-seed", designation: "EA-V-R01", name: "Departure Seed", classification: "Sealed Phenomenon",
    glyph: "seed", location: null, isReward: true, mystery: "the-day-everyone-left",
    description: "A seed that leans in one direction and cannot be made to lean another. Planted anywhere, it grows a single sapling pointing bearing 317.",
    history: "Left on the Registrar's desk for whoever finally worked out where everyone went." },

  // ABYSS
  { slug: "transmission-cylinder", designation: "EA-A-001", name: "The Transmission Cylinder", classification: "Transmission Record",
    glyph: "cylinder", location: "deep-signal-chamber",
    description: "A pressure-sealed cylinder holding a loop of audio that repeats every 317 seconds. Acoustic triangulation places its origin beneath the seabed, under where Observatory 09 stood.",
    history: "Station Fathom has two hundred and six of these. Each is a separate pass of the same broadcast, and each is a few milliseconds further from silence." },
  { slug: "lighthouse-lens-shard", designation: "EA-A-002", name: "Lighthouse Lens Shard", classification: "Optical Instrument",
    glyph: "lens", location: "lighthouse-below",
    description: "A fragment of Fresnel lens that still bends light toward the surface — and in a second, fainter beam, toward something below.",
    history: "Engraved on its brass setting, in tiny letters: '17.317° N, 03.170° W — the orchard, if you're lost.' The lighthouse keeper's log is not signed." },
  { slug: "transit-token", designation: "EA-A-003", name: "Transit Token", classification: "Civic Currency",
    glyph: "token", location: "submerged-transit-hub",
    description: "A fare token stamped with the hour 03:17. Tokens like it are fused to the platform edge — the last fares ever paid.",
    history: "Every token in the Hub carries the same stamp. Either the whole city boarded at once, or nobody ever got off." },
  { slug: "star-chart-wrong-sky", designation: "EA-A-004", name: "Star Chart of the Wrong Sky", classification: "Astronomical Record",
    glyph: "chart", location: "flooded-observatory",
    description: "A star chart drawn from the seabed: constellations of a sky no ocean could show. One point is circled in red ink and labelled 'ENGINE core, below'.",
    history: "Drawn by hand, in a different ink for every constellation, in a hand that appears across all three worlds." },
  { slug: "engine-core-fragment", designation: "EA-A-005", name: "Fragment of the Engine", classification: "Machine Component",
    glyph: "core", location: "the-engine-core",
    description: "A ring of brass the width of a hand, etched with the numerals of an hour that does not exist. It is ticking.",
    history: "Removed from the Engine, it keeps its own time. It is, as far as anyone can tell, still 03:17 for it." },
  { slug: "engines-heartbeat", designation: "EA-A-R01", name: "The Engine's Heartbeat", classification: "Sealed Phenomenon",
    glyph: "core", location: null, isReward: true, mystery: "the-signal-from-below",
    description: "A small brass cylinder that pulses once every 317 seconds. Held to the ear, it says a name, then waits.",
    history: "The Engine's operators have been waiting a very long time for someone to answer. This is the first reply they have ever been given." },
];

export const systemMysteries: SeedMystery[] = [
  {
    slug: "the-last-sunrise", world: "nocturne", title: "The Last Sunrise",
    question: "What happened to Nocturne's sun?",
    intro: "Nobody in Nocturne can say when the sun last rose. The council says it is a matter of record that it never did. You have a ticket, a clock, and a municipal memo that disagree about almost everything — but not about the hour. Find the evidence, find which two pieces corroborate each other, and decide what actually happened.",
    answerOptions: [
      { key: "sun-burned-out", label: "The sun burned out, and the council hid the truth to prevent panic." },
      { key: "engine-captured", label: "The Meridian Engine captured the sunrise at 03:17, and the council covered it with scheduled false dawns." },
      { key: "ash-storm", label: "A permanent ash cloud swallowed the sky; the dawn broadcasts are a mercy." },
      { key: "simulation", label: "Nocturne is a simulation, and the sun was never part of it." },
    ],
    solutionKey: "0-1|engine-captured",
    rewardArtifactSlug: "folded-dawn",
    ending: "The sun was never lost. At 03:17 the Meridian Engine folded the coming sunrise into itself, and Nocturne's council — frightened by what a missing hour might mean — scheduled a counterfeit dawn and taught a city to stop asking. The sunrise is not gone. It is waiting, folded, inside the machine beneath Observatory 09. And a woman named Marguerite Vale has left you the first minute of it.",
  },
  {
    slug: "the-day-everyone-left", world: "verdant", title: "The Day Everyone Left",
    question: "Where did the people of Verdant go?",
    intro: "Fourteen thousand people left Meridian in one night and took nothing with them. There are no graves, no burn marks, no barricades; the beds in the Solar Gardens were watered an hour before dawn. Whatever happened was not an accident, and it was not a catastrophe. Find out which two pieces of evidence point to the same direction, and decide what it means.",
    answerOptions: [
      { key: "plague", label: "A plague emptied the city, and the forest buried the dead." },
      { key: "evacuation", label: "A military evacuation ahead of a war that never came." },
      { key: "walked-the-seam", label: "The population walked, in good order, through the seam opened by the Meridian Engine at 03:17." },
      { key: "taken-by-forest", label: "The forest consumed the city before its people could leave." },
    ],
    solutionKey: "0-1|walked-the-seam",
    rewardArtifactSlug: "departure-seed",
    ending: "Nobody was lost. When the Engine opened its seam, Registrar Marguerite Vale logged every resident and let them walk, bearing 317, into the Elsewhere between worlds. The gardeners watered their beds before they left because they meant to return. The forest has not conquered Verdant. It has only been keeping the house.",
  },
  {
    slug: "the-signal-from-below", world: "abyss", title: "The Signal From Below",
    question: "What is broadcasting from beneath the seabed?",
    intro: "Station Fathom has recorded the same signal for two hundred and six nights, and it has never missed its mark by a fraction of a second. The surface calls it noise. The station calls it company. You have cylinders, charts, and a lamp that bends in the wrong direction. Find the two pieces of evidence that together say where it comes from and who is speaking, and decide what it is.",
    answerOptions: [
      { key: "alien", label: "An alien intelligence is transmitting from the abyssal plain." },
      { key: "whale-song", label: "Distorted whale song, misread by the research station's equipment." },
      { key: "engine-distress", label: "A looping distress call from the Meridian Engine's operators, still transmitting from its core beneath the seabed." },
      { key: "navy", label: "A lost surface navy submarine, broadcasting on a stuck loop." },
    ],
    solutionKey: "0-2|engine-distress",
    rewardArtifactSlug: "engines-heartbeat",
    ending: "The signal was never a mystery sent to the world; it is a plea sent to a city. Beneath the seabed the Meridian Engine's operators are still calling the hour back — Marguerite Vale's voice, looping every 317 seconds — because from where they stand it is still 03:17, and the night has not yet ended. You are the first to answer.",
  },
];

export const systemClues: SeedClue[] = [
  { slug: "clue-departure-0317", mystery: "the-last-sunrise", artifact: "ticket-to-2391", sortOrder: 0,
    title: "Departure 03:17", body: "The ticket stub is punched at 03:17 — the departure time of the last train out of Meridian Central, on the night the sun is said to have failed to rise. The date on it is three centuries in the future. Whoever issued it knew the hour of the Seam before it happened." },
  { slug: "clue-stopped-hour", mystery: "the-last-sunrise", artifact: "backward-clock", sortOrder: 1,
    title: "The Stopped Hour", body: "The clock carries the Engine's prototype escapement and is stopped at 03:17 — the same minute as the ticket. Two instruments, built to disagree about everything, agree on one moment. The sunrise was not lost; it was interrupted at 03:17." },
  { slug: "clue-dawn-schedule", mystery: "the-last-sunrise", location: "underground-archive", sortOrder: 2,
    title: "The Dawn Schedule", body: "A council memorandum stamped 03:18: 'Commence scheduled dawn broadcasts at 05:40 daily. Public inquiries concerning the sun are to be redirected to the Meridian Bureau of Light.' The cover-up began one minute after the Seam." },

  { slug: "clue-orderly-departure", mystery: "the-day-everyone-left", artifact: "grown-ledger", sortOrder: 0,
    title: "The Orderly Departure", body: "The final ledger page records every resident of Meridian as 'Departed — orderly, bearing 317', timed 03:17. No panic, no violence, no remains. Fourteen thousand people left in the same direction at the same minute." },
  { slug: "clue-bearing-317", mystery: "the-day-everyone-left", artifact: "compass-pointing-elsewhere", sortOrder: 1,
    title: "Bearing 317", body: "The compass needle holds on 317° — and so does every weathervane in the Forgotten Library, though there is no wind. Something in that direction is pulling at the city's instruments, and the residents followed it." },
  { slug: "clue-tended-garden", mystery: "the-day-everyone-left", location: "solar-gardens", sortOrder: 2,
    title: "Tended Until the End", body: "The garden beds were weeded, staked and watered on the morning of the departure; the irrigation log ends at 03:16. Nobody who tends a garden that carefully believes they are fleeing." },

  { slug: "clue-317-loop", mystery: "the-signal-from-below", artifact: "transmission-cylinder", sortOrder: 0,
    title: "The 317-Second Loop", body: "The signal repeats every 317 seconds, precisely. Triangulated against the old harbour grid, it originates 41.317 km below the Flooded Observatory's foundations: inside the Engine's core chamber." },
  { slug: "clue-circled-star", mystery: "the-signal-from-below", artifact: "star-chart-wrong-sky", sortOrder: 1,
    title: "The Circled Star", body: "The chart circles one point labelled 'ENGINE core, below', and its coordinates match the origin of the signal. The sea did not hide the Engine. The city sank on top of it." },
  { slug: "clue-voice-in-noise", mystery: "the-signal-from-below", location: "deep-signal-chamber", sortOrder: 2,
    title: "The Voice in the Noise", body: "Filtered, the loop resolves into a woman's voice: 'Orrery Engine to Meridian. If you can hear this, return the hour.' It is not a message to the surface. It is a call to the city." },
];

export const achievementDefs = [
  { key: "first-steps", name: "First Steps", description: "Visit your first location." },
  { key: "first-find", name: "First Find", description: "Discover your first artifact." },
  { key: "cartographer", name: "Cartographer", description: "Visit every location in a single world." },
  { key: "archivist", name: "Archivist", description: "Discover ten artifacts." },
  { key: "detective", name: "Detective", description: "Solve your first mystery." },
  { key: "convergence", name: "Convergence", description: "Solve all three mysteries of Meridian." },
  { key: "seam-walker", name: "Seam-Walker", description: "Unlock a hidden location by its coordinates." },
  { key: "note-taker", name: "Note-Taker", description: "Write a field note." },
  { key: "world-builder", name: "World-Builder", description: "Publish a world of your own." },
  { key: "completionist", name: "Completionist", description: "Discover every artifact in the Atlas." },
  { key: "world-changer", name: "World-Changer", description: "Solve a place's central puzzle and watch it change." },
] as const;

export const demoWorlds: SeedWorld[] = [
  {
    slug: "saltglass-reach", name: "Saltglass Reach", tagline: "A desert that remembers the sea",
    atmosphere: "ARID", theme: "dunes", isDemo: true,
    palette: { bg: "#1a0f08", surface: "#33200f", primary: "#f0a24b", accent: "#ffe3b0", ink: "#fbeed8" },
    description: "A desert of fused glass where caravans navigate by the singing of dunes. Every night the glass remembers the tide, and the whole horizon hums.",
    loreEntries: [{ title: "The Singing", body: "The dunes sing at dusk in a rising scale that caravan-masters use to judge distance." }],
    locations: [
      { slug: "mirror-ford", name: "The Mirror Ford", sortOrder: 0, x: 22, y: 60, coordinates: "22.000° N, 60.000° E", description: "A river of polished glass that reflects a sky two hours behind the real one." },
      { slug: "caravan-bell", name: "The Caravan Bell", sortOrder: 1, x: 55, y: 35, coordinates: "55.000° N, 35.000° E", description: "A bell the size of a house, half-buried, rung only when a traveller has gone missing." },
      { slug: "tide-clock", name: "The Tide Clock", sortOrder: 2, x: 74, y: 70, coordinates: "74.000° N, 70.000° E", description: "A dial in the sand that predicts tides for an ocean that left a thousand years ago." },
    ],
  },
  {
    slug: "halcyon-ring", name: "Halcyon Orbital Ring", tagline: "A day run by a committee",
    atmosphere: "CELESTIAL", theme: "orbital", isDemo: true,
    palette: { bg: "#080a1c", surface: "#12163a", primary: "#a9b8ff", accent: "#ffd27a", ink: "#eef0ff" },
    description: "A ring-world whose day cycle is run by a committee of retired astronomers. Dawn is voted on every evening, and has not yet been unanimous.",
    loreEntries: [{ title: "The Standing Committee", body: "The committee has met every evening for two hundred years and has never once agreed on the exact colour of morning." }],
    locations: [
      { slug: "dawn-chamber", name: "The Dawn Chamber", sortOrder: 0, x: 25, y: 40, coordinates: "25.000° N, 40.000° E", description: "A circular room where the committee votes on the colour of tomorrow." },
      { slug: "spoke-nine", name: "Spoke Nine", sortOrder: 1, x: 60, y: 65, coordinates: "60.000° N, 65.000° E", description: "A cable-lift to the ring's inner face, where you can see the sun's thread pulling." },
      { slug: "quiet-hub", name: "The Quiet Hub", sortOrder: 2, x: 78, y: 28, coordinates: "78.000° N, 28.000° E", description: "A weightless garden at the ring's axis, where the committee goes to disagree in private." },
    ],
  },
  {
    slug: "frostwake-archive", name: "The Frostwake Archive", tagline: "A library under the ice",
    atmosphere: "FROZEN", theme: "ruins", isDemo: true,
    palette: { bg: "#08131c", surface: "#10283a", primary: "#a6e1ff", accent: "#ffffff", ink: "#eaf7ff" },
    description: "A library preserved under a glacier, whose shelves have been rearranged each winter by something that reads. The catalogue is current to last Tuesday.",
    loreEntries: [{ title: "The Reader", body: "Nobody has seen the reader. Each morning a new book is open on the central desk, at a page about whoever visited yesterday." }],
    locations: [
      { slug: "ice-stacks", name: "The Ice Stacks", sortOrder: 0, x: 20, y: 70, coordinates: "20.000° N, 70.000° E", description: "Shelves of books preserved in clear ice, readable but not openable." },
      { slug: "reading-desk", name: "The Reading Desk", sortOrder: 1, x: 52, y: 45, coordinates: "52.000° N, 45.000° E", description: "A single lit desk with a book open to a page about you." },
      { slug: "meltwater-vault", name: "The Meltwater Vault", sortOrder: 2, x: 80, y: 78, coordinates: "80.000° N, 78.000° E", description: "A cistern of slowly melting words, where ink rises to the surface and runs." },
    ],
  },
];
