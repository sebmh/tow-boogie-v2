// Tow Boogie V2 dimensional specification (millimetres).
// X = 0 transom -> 1300 stem, Y = 0 centreline (+ starboard), Z = 0 lowest point of aft planing surface.
// Values flagged in INFERRED were not given explicitly in the spec and are editable.

export const STATION_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const STATION_COLUMNS = [
  { key: 'x', label: 'X', title: 'Longitudinal position' },
  { key: 'deckHalf', label: 'Top ½W', title: 'Top/deck half-width = maximum half-width near deck level' },
  { key: 'chineHalf', label: 'Bottom ½W', title: 'Bottom/chine half-width (theoretical chine corner)' },
  { key: 'chineZ', label: 'Chine Z', title: 'Theoretical chine height' },
  { key: 'deckZ', label: 'Deck ctr Z', title: 'Deck centreline height' },
  { key: 'edgeZ', label: 'Deck edge Z', title: 'Deck height at the outer shoulder (crown evaluated at top half-width, before rounding)' },
  { key: 'chineR', label: 'Chine R', title: 'Bottom chine edge radius' },
  { key: 'edgeR', label: 'Shoulder R', title: 'Upper deck-edge / shoulder radius (clamped automatically if the section is too small)' },
];

export const DEFAULT_SPEC = {
  stations: [
    { id: 'A', x: 0, deckHalf: 275, chineHalf: 275, chineZ: 4, deckZ: 200, edgeZ: 200, chineR: 8, edgeR: 25 },
    { id: 'B', x: 250, deckHalf: 300, chineHalf: 300, chineZ: 4, deckZ: 200, edgeZ: 200, chineR: 8, edgeR: 25 },
    { id: 'C', x: 500, deckHalf: 300, chineHalf: 300, chineZ: 5, deckZ: 200, edgeZ: 200, chineR: 8, edgeR: 25 },
    { id: 'D', x: 750, deckHalf: 300, chineHalf: 300, chineZ: 7, deckZ: 200, edgeZ: 200, chineR: 8, edgeR: 25 },
    { id: 'E', x: 950, deckHalf: 290, chineHalf: 255, chineZ: 20, deckZ: 202, edgeZ: 200, chineR: 8, edgeR: 30 },
    { id: 'F', x: 1100, deckHalf: 235, chineHalf: 175, chineZ: 65, deckZ: 205, edgeZ: 195, chineR: 8, edgeR: 40 },
    { id: 'G', x: 1225, deckHalf: 145, chineHalf: 80, chineZ: 117, deckZ: 210, edgeZ: 198, chineR: 8, edgeR: 45 },
    { id: 'H', x: 1300, deckHalf: 55, chineHalf: 15, chineZ: 125, deckZ: 210, edgeZ: 200, chineR: 8, edgeR: 45 },
  ],
  // [x, keel Z, foam Z]: keel = water-contact line (V-strip apex when the strip is on);
  // foam = flat foam bottom you cut (used only with the strip on; strip depth = foam − keel)
  rocker: [
    [0, 0, 0], [250, 0, 0], [500, 0, 0], [750, 0, 0], [900, 3, 14], [950, 6, 22], [1000, 10, 31],
    [1100, 28, 53], [1200, 60, 80], [1225, 69, 87], [1250, 82, 94], [1300, 110, 110],
  ],
  // Buildable bow: foam bottom flat across (no V in the foam) + bolt-on 3D-printed TPU V-strip on the
  // centreline. halfWidth = strip base half-width (auto-limited to 85 % of the flat bottom forward).
  strip: { on: true, halfWidth: 75 },
  stem: {
    capLength: 25, // rounded stem cap ahead of the X = 1300 section (0 = flat truncated face)
    planRadius: 50, // plan-view radius at the tip of the top outline (spec: 40–55)
    forefootRadius: 40, // side-view radius where the rocker turns up into the stem
    topRadius: 30, // side-view radius where the stem turns into the deck
  },
  // channel: the recess is open aft through the transom (x0 is then ignored)
  recess: { x0: 450, x1: 950, halfWidth: 175, floorZ: 90, channel: true },
  // Bought waterproof enclosure sitting on the recess floor, centred on Y = 0.
  // height = body up to the lid seam; deckFollows keeps the deck flush with the seam.
  box: { x0: 460, length: 480, width: 330, height: 110, lid: 40, radius: 15, deckFollows: true },
  motors: { x0: 380, x1: 480, y: 170, diameter: 60, gap: 45 },
};

export const INFERRED = {
  stations: {
    chineHalf: ['A', 'B', 'C', 'D', 'E'],
    edgeZ: ['A', 'B', 'C', 'D', 'E', 'H'],
    chineR: ['E', 'F', 'G', 'H'],
    edgeR: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
  },
  notes: [
    'Deck edge Z at A–E and H inferred (spec gives edge Z only at F = 195 and G = 198).',
    'Shoulder radius per station chosen inside the spec ranges (aft 20–30 → 25, forward 30–50 → 30/40/45). Forward it is automatically reduced where the section is too small to keep the full top width with a convex chine.',
    'Chine radius 8 mm everywhere (spec: 5–10 mm aft; forward not specified).',
    'Top half-width is treated as the true maximum width: the rounded shoulder reaches exactly that width.',
    'Side between chine and shoulder is a straight flare line (hot-wire / sanding-block friendly).',
    'Sides vertical aft (A–D: bottom width = top width, spec had 15–25 mm less per side) for maximum planing width; flare starts forward of D. E bottom eased 245 → 255 to keep the chine line fair.',
    'Deck crown is a parabola from deck-edge Z to deck centre Z.',
    'Stem: the X = 1300 section is exact; a rounded cap (default 25 mm) closes the bow, so LOA = 1300 + cap.',
    'Motor pods hang below the hull bottom (diameter and gap are visual guesses); moved aft so the props sit ≈340 mm from the transom.',
    'Recess runs aft through the transom as an open channel (mounting spine, low tow point, self-draining).',
    'Enclosure box 480 × 330, body 110 + lid 40 are placeholders – enter your real box. With "Deck = seam" on, changing body height or floor Z moves the whole deck so the lid seam stays flush.',
    'Bow V-strip (on by default): the foam bottom is flat across everywhere and rises along "Foam Z"; the station Chine Z column is then ignored. A separate TPU strip glued/screwed on the centreline forms the V, its apex following the original rocker ("Keel Z"). Foam Z values are a fair curve meeting the keel at X 750 and 1300, so the strip fades out at both ends (max ≈25 mm deep at X 1100).',
  ],
};

export function cloneSpec(spec) {
  return JSON.parse(JSON.stringify(spec));
}
