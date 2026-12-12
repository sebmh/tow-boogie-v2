# Tow Boogie V2: capstan-driven pivoting pod (concept)

**Status:** concept, not chosen. It is an alternative to the [servo rudder](tow-boogie-v2-rudder-steering.md) and replaces the worm-gear drive in the older [pivoting pod note](tow-boogie-v2-pivot-steering.md).

The whole mast, fairing and pod turn about the mast axis. A NEMA 23 stepper turns them through a Dyneema capstan drive, like [Aaed Musa's capstan drive](https://www.aaedmusa.com/projects/capstandrive).

- Most parts are printed in PETG.
- Metal parts: the stock tube, the drum, the anchor pins and the motor plate.
- The same RX channel that would drive the servo drives the capstan.
- The stern rudder and the servo box go away.

Numbers are the [viewer](https://sebmh.github.io/tow-boogie-v2/) defaults (2026-11):

- Mast centre at X 508; prop at X 350, 35 cm from the stern.
- LCG at X 598.
- Tow eye at X −212.

## 1. Pivot location and rope steering (the slingshot)

- **The pivot stays at the mast (X 508)** and the prop stays 35 cm from the stern.
- **Rope steering works as today.** The rider rides out left, the stern is pulled left and the nose points right.
- **Without the stern rudder, the boogie turns on the rope a bit more easily.**
  - The lateral-resistance centre of the underwater parts moves about 85 mm forward (≈ X 421 → ≈ X 506).
  - The rope's lever from the tow eye grows from ~633 mm to ~718 mm.
  - This is a rough area-weighted estimate of strut, pod and rudder; the hull is left out.
- **The stepper holds the pod straight while the rider steers.** The cross-flow on the strut gives ~5–15 Nm at the stock. Holding torque is ~44 Nm, so it holds even at reduced current.

## 2. How it steers: the big unknown

The steering force acts at the pivot, and the pivot is also roughly where the boogie turns under rope load. That gives it a short lever to the CG:

| Under tow, ~8 m/s (estimates) | Side force | Lever to CG | Yaw moment about CG |
|---|---|---|---|
| Servo rudder, 132 cm², in the prop jet, ~30° | ~300–400 N | ~450 mm (X 150) | ~135–180 Nm |
| Pivoting pod at 30°: thrust (~300 N × sin 30°) + strut lift | ~450–550 N | ~90 mm (X 508) | ~40–50 Nm |
| Standstill, 100 N thrust, full lock | rudder ~50 N · pod ~65 N | as above | rudder ~20 Nm · pod ~6 Nm |

- **The pod makes more side force but 3–4× less yaw moment.**
  - It mostly steers the boogie's *path*: the boogie crabs (slides sideways while moving).
  - The rope and the hull then bring the nose round.
  - A stern rudder swings the nose about the strut instead.
- **Spin turns from standstill will be weak.**
- **Moving the pivot aft adds authority but weakens the slingshot.** This is the same trade-off as with the puller pod. Option B below (pivot at X 448) gives a 150 mm lever.
- **I can't predict the feel or the turning circle from these numbers.** Settle it with the pinned-pod test (section 9) before building the capstan.

## 3. Layout: the battery case is in the way

The drive head sits on the channel floor around X 420–575. The case is in the way:

- Its rear is at X 515, only 5 mm off the floor.
- It slides aft to X 424.
- It **can't move forward**: its front is already at X 990 and the channel wall there is only 32 mm.

| Option | Change | Cost |
|---|---|---|
| **A. Raise the case ~35 mm (recommended)** | Case brackets 5 → 40 mm. The low part of the drive box fits under the case. | <ul><li>Battery CG +35 mm, craft CG about +18 mm.</li><li>The case stands ~75 mm above the deck (now ~40).</li><li>The 91 mm aft slide is kept, but only just: the slid-back case rear reaches X 424 and the tall box ends at X 420.</li></ul> |
| B. Move the prop to X 290 (pivot X 448) | <ul><li>The hub front (~X 498) clears the case rear (X 515) without raising it.</li><li>The steering lever grows from 90 to 150 mm.</li></ul> | <ul><li>No aft slide.</li><li>Prop 29 cm from the stern.</li><li>A little less slingshot, but still more than the rudder version (lateral-resistance centre ≈ 446 vs 421).</li></ul> |
| C. Move the case forward | Not possible | — |

Other layout changes:

- The servo box (X 35–195) goes away.
- The **mid handle (X 246–414)** clashes with the tall part of the box and must move.
- The VESC box (X 150–330) is clear.

```
 SIDE (port side, bow →)          X 340   381   420        508        575
                                    ┌──────────┐
                                    │ NEMA 23  │ tall part, top ≈ Z 200 (~20 above deck)
                                    │ shaft ↓  │                ┌──────────── battery case (option A:
                                    ├──Al plate┤                │              bottom ≈ Z 90)
                                    │   drum ◎═╪══ rope ══ sector ═╗hub ──┐ low part, lid ≈ Z 83
 channel floor / 12 ply  Z 38–50 ═══╧══════════╧═════════════▓║  ║▓═════╧═══════════
                         XPS                                 ║  ║   ▓ lip seal 80×100×10
                         10 ply  Z 0–10 ════════════════════▒║  ║▒═══  ▒ bushings
 hull bottom  Z 0 ──────────────────────────────────────────┴╨──╨┴── flange + UHMW washer
                                                              │3060│ fairing
                                                    prop ◄══[ pod  ]   shaft Z −175
```

## 4. Stock, bushings and seal

| Part | Spec |
|---|---|
| Stock | 6082 tube **Ø80 × 5** (ID 70), Z 0 to ~Z 80, sleeved over the top of the 3060 (diagonal 67.1). A printed PETG filler centres it and has channels for the phase wires. M6 bolts go through the tube wall into slot-8 T-nuts. |
| Trunk | Printed or glassed liner between the plies, epoxied. It floods below the seal, so there is no air path to the prop. |
| Bushings | Lower bushing in the 10 mm bottom ply, upper bushing in the 12 mm top ply, ~39 mm apart. Printed PETG or turned POM, 0.1–0.2 mm clearance, giving 0.1–0.3° wobble. |
| Bushing load | At the 40 kgf design load the mast moment is 68.5 Nm at the hull bottom. That is a ~2 kN couple, under 3 MPa on Ø80: easy for PETG or POM. |
| Axial | A flange ring at the tube bottom (under the hull) and the sector hub on top, each on a UHMW washer, trap the stock. The fairing top sits ~3 mm below the flange. |
| Seal | Lip seal **80×100×10** (NBR or FKM) at the top ply, lip down, greased. |
| Top cap | <ul><li>O-ring plug.</li><li>AS5600 magnet on the axis, glued **and** mechanically captured.</li><li>Phase wires exit off-axis through a gland, with a service loop for ±45°.</li></ul> |

## 5. Capstan drive

| | Value |
|---|---|
| Drum | Turned aluminium or steel, groove root Ø12. Helical groove 2.5 mm pitch, ~20–25 mm long. |
| Rope | 2 mm Dyneema: effective drum Ø ≈ 14 (rope centre), r ≈ 7 |
| Sector | Printed PETG, facing aft, **pitch radius 120** (rope centre), arc ±60°. Its groove follows the drum's helix: the rope lead moves ~11 mm across full travel. |
| Ratio | 120 / 7 ≈ **17:1**. The exact value doesn't matter, because the AS5600 closes the loop. |
| Motor axis | 127 mm aft of the stock, at X ≈ 381 (body X 352–410), shaft down |
| Travel | ±45° = 94 mm of rope each way = ±2.1 drum turns |
| Anchors | <ul><li>Rope **pinned to the drum** at the middle, ≥ 3 wraps each side. Dyneema is slippery (μ ≈ 0.085), so friction alone won't hold it.</li><li>One fixed pin at one sector end, an M5 screw tensioner at the other.</li></ul> |
| Sector hub | Split clamp on the Ø80 tube plus one M6 cross bolt, for a positive drive |

**Torque** (23HS45-4204S, run at the Tic's ~4 A):

| | Motor | At the stock (×17 × 0.9) |
|---|---|---|
| Holding | ~2.85 Nm | **~44 Nm** |
| Running at 60°/s (motor ~170 rpm, 24 V) | ~2 Nm (estimate) | **~30 Nm** |
| Overload | Steps skip | ~45–50 Nm, rope ≈ 400 N |

- **Rope:** use [LIROS D-Pro 2 mm](https://www.liros.com/catalog/en/d-pro-2mm-p1851/) (Dyneema SK78, 410 daN breaking load), which gives a safety factor of ~10 at 400 N.
  - Musa used DM20 Dyneema, which has almost no creep, but DM20 is hard to buy in 2 mm (Marlow's DM20 line starts at 2.5 mm, on 100 m spools).
  - SK78 creeps a little, so re-tension after the first hours and then each season.
- **Overload:** the old target of ≥ 100 Nm stall is dropped. Shocks above ~50 Nm (a weed hit, grounding, the beach) make the stepper skip; they don't break the drive. The AS5600 sees the real angle and the loop drives back.
- **Not self-locking.** With the power off the pod back-drives, and because the prop is 158 mm aft of the axis it trails straight. That is a safe failure.

```
 TOP (aft ←  → bow)
        ┌────────────┬──────────────────────────────┐ Y ≈ +125
        │            │    fixed pin ●─╮             │
        │  ┌───────┐ │                 ╲             │
        │  │NEMA 23│ │   sector R 120   ╲            │
        │  │   ◎ ══╪═╪══ rope on arc ═)  ⊙ stock X 508
        │  │ drum  │ │                  ╱            │
        │  └───────┘ │                 ╱             │
        │            │   tensioner ●─╯              │
        └────────────┴──────────────────────────────┘ Y ≈ −125 (sector ends swing out at full lock)
        X 340  381   420                            575
```

## 6. Drive box

- **Printed PETG, one piece, stepped.**
  - Low part: X ~420–575, Z 50–83, over the hub and sector.
  - Tall part: X ~340–420, top ≈ Z 200, over the motor.
  - Width about Y ±125.
- **Fixing and sealing:**
  - Bolted through the top ply into potted inserts.
  - The lid closes on a gasket with heat-set inserts.
  - Splash-proof like the servo box; it is not meant to stay sealed under water.
- **Inside:**
  - The motor hangs shaft-down from a 5–6 mm **aluminium plate**, which also spreads heat.
  - The Tic, the micro, the AS5600 and the DC/DC sit beside the motor.
- **Glands:** RC lead, 24 V in, phase wires out to the VESC box.
- **Heat:** at full current the motor makes roughly 25–30 W (estimate). Drop to ~1.5–2 A when it is on target (~22 Nm holding, still above the cross-flow load). Check the motor case temperature in the first runs.

## 7. Electronics and control

```
BREmote RX Aux1 ── RC pulse 1000–2000 µs ──► micro (Nano / RP2040)
AS5600 on stock ── I²C ────────────────────► micro
micro ── I²C or serial ──► Pololu Tic 36v4 ──► NEMA 23
12S pack ── 3 A fuse ── DC/DC 24 V ──► Tic, plus a 5 V regulator for the micro
limit switches ±43° ──► Tic limit inputs        rubber hard stops ±47°
```

- **Power:** a full 12S pack is 50.4 V, over the Tic's 50 V maximum, so feed it 24 V. Use a [Mean Well DDR-60L-24](https://www.meanwell.com/Upload/PDF/DDR-60/DDR-60-SPEC.PDF): 18–75 V in, 24 V 2.5 A out.
- **Control loop (50 Hz, about 60 lines of Arduino):**
  1. Target = RC pulse mapped to −40…+40°.
  2. Error = target − AS5600 angle.
  3. Tic target velocity = gain × error, capped at 60°/s, with a ±0.5° deadband.
  4. Full current while moving, reduced current on target.
- **Failsafe:**
  - No valid pulse for 0.5 s → centre the pod. The BREmote also cuts throttle on link loss.
  - AS5600 fault (magnet lost, out of range) → de-energise, and the pod trails straight.
- **Limits:** software ±40°, switches ±43°, rubber stops ±47°.
- **First bench test with no code:** the Tic's RC-position mode works straight from the receiver. It counts steps blindly, though, so it needs homing against a switch at power-up. Use it on the bench only.

## 8. Mass

About **+1.5 kg** over the rudder version:

- motor 1.4, tube 0.5, box and sector 0.5, electronics 0.2;
- minus ~1.0 for the rudder and servo box.

LCG stays ≈ 598–599. Option A raises the craft CG by ~18 mm.

## 9. First tests (in this order)

1. **Pinned-pod test.** This answers section 2 cheaply.
   - Build only the rotating stock, the bushings, the seal and a printed index plate with pin holes at 0, ±10, ±20 and ±30°.
   - **Rider on the rope, pin at 0°:** does the slingshot feel the same or better?
   - **Solo runs at fixed angles:** how big is the turning circle, how much does it crab, does it trip on a chine or heel?
   - **Pin pulled at low speed:** does the pod trail straight?
2. **Bench capstan.**
   - Mount the motor, drum and sector on a plank and run the Tic in RC-position mode.
   - Measure the skip torque with a luggage scale on a 0.5 m arm (target ~45–50 Nm).
   - Check that the rope doesn't walk off the grooves.
3. **Closed loop on the bench.**
   - Micro and AS5600.
   - Failsafe tests: pull the RC lead, remove the magnet, cut the 24 V.
4. **Fit to the hull.** Dock test, then water.

## 10. Parts and cost (SEK, extra over the current setup)

| Item | SEK |
|---|---|
| NEMA 23 3 Nm, [StepperOnline 23HS45-4204S](https://www.omc-stepperonline.com/nema-23-bipolar-3nm-425oz-in-4-2a-57x57x114mm-4-wires-stepper-motor-cnc-23hs45-4204s) (from $28.70) | ~300 + shipping |
| [Pololu Tic 36v4](https://www.pololu.com/product/3140) ($64.95) | ~700 |
| Micro (Arduino Nano / RP2040), AS5600 board + diametric magnet | 150–350 |
| 24 V DC/DC (Mean Well DDR-60L-24), 3 A fuse + holder | 550–900 |
| 2 sealed microswitches, rubber stops | 100–150 |
| 6082 tube Ø80×5 (~150 mm), flange ring, UHMW washers | 200–400 |
| Lip seal 80×100×10, bushings (printed, or POM to turn) | 100–450 |
| Drum (turned), anchor pins, M5 tensioner | 100–300 |
| 2 mm Dyneema (~5 m) | 100–200 |
| Aluminium motor plate, PETG (box, sector, filler, liner, index plate), glands, O-rings, inserts, wire | 450–700 |
| **Total** | **~2,750–4,450** |

- **It replaces the rudder parts:** servos, linkage, BEC, stock, bushings, seal, servo box, fork and test blades. That is ~2,050–4,750 of the rudder's [2,250–5,150](tow-boogie-v2-rudder-steering.md#8-cost-sek-extra-over-the-current-setup), so **the two cost about the same**.
- **Comparison:** the older worm-gear pivot came to 3,500–6,000.
- Prices are estimates except the two linked prices.

## 11. Open decisions

- **Rudder vs. capstan pivot:** decide after the pinned-pod test.
- **Layout:** option A (raise the case) or B (prop at X 290).
- **Rope:** SK78 with re-tensioning, or a DM20 source.
- **Mid handle:** where it goes once it is moved.
- **Electronics:** whether the DC/DC sits in the drive box or the VESC box (the VESC box is tight).

## Sources

- Aaed Musa, [Capstan Drive](https://www.aaedmusa.com/projects/capstandrive): 8.55:1 with helical grooves on both drums; the ratio uses rope-centre diameters.
- Aaed Musa, [CARA](https://www.aaedmusa.com/projects/cara): 2 mm Dyneema DM20, "essentially zero creep"; an exact 8:1 found by adjusting the big drum's OD.
- [Pololu Tic 36v4](https://www.pololu.com/product/3140): 8–50 V, ~4 A per phase without a heatsink; RC, I²C, serial and STEP/DIR inputs; limit switch inputs; Arduino library.
