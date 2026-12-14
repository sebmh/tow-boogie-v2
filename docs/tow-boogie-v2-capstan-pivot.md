# Tow Boogie V2: capstan-driven pivoting pod (concept)

**Status:** concept, not chosen. It is an alternative to the [servo rudder](tow-boogie-v2-rudder-steering.md) and replaces the worm-gear drive in the older [pivoting pod note](tow-boogie-v2-pivot-steering.md). The preferred pivot drive is now the [gear turret](tow-boogie-v2-gear-turret.md) (ZeroTow V3 style); the capstan stays as the zero-backlash alternative.

The whole mast, fairing and pod turn about the mast axis. A NEMA 23 stepper turns them through a Dyneema capstan drive, like [Aaed Musa's capstan drive](https://www.aaedmusa.com/projects/capstandrive).

- Most parts are printed in PETG, including both capstan drums.
- Nothing needs machining. The metal is bought: a Ø30 aluminium tube (mast and stock in one), shaft collars, a 10 mm flange coupling, a 608 bearing, a steel motor bracket, pins and bolts. The only metalwork is cutting the tube and drilling cross holes.
- The same RX channel that would drive the servo drives the capstan.
- The stern rudder and the servo box go away.
- It drops into the **same mast well** as the first build's straight cassette, so the hull doesn't change. It is stage 4 of the [steering plan](tow-boogie-v2-build.md#steering-plan).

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
- **The stepper holds the pod straight while the rider steers.** The cross-flow on the strut gives ~5–15 Nm at the stock. Holding torque is ~38 Nm, so it holds even at reduced current.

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
- **Moving the pivot aft adds authority but weakens the slingshot.** This is the same trade-off as with the puller pod. Moving it ~60 mm aft (pivot X 448, section 3) gives a 150 mm lever.
- **I can't predict the feel or the turning circle from these numbers.** Settle it with the pinned-pod test (section 9) before building the capstan.

## 3. Layout: keep the drive area clear

Nothing sits over the drive or the mast. Measured from the pivot (the mast axis), the drive needs:

- **Aft:** the motor tower, to ~190 mm behind the pivot. It is Y ±40 wide and stands ~55 mm above the deck.
- **Forward:** ~70 mm ahead of the pivot, for the hub, the sector's swing and the box wall.
- **Width:** up to Y ±170 over the front ~150 mm, where the sector ends swing out.
- **Low part:** ~50 mm above the channel floor.

**The battery case has to fit ahead of that zone.** With today's viewer numbers it doesn't quite:

- The NANUK 925 is 475 mm long. Starting ~70 mm ahead of the pivot (X ~580), its front would reach X ~1055.
- That is ~65 mm past X 990, where the bow channel wall gets too thin (32 mm).

Ways out, when the layout is redone:

| Option | Gains | Costs |
|---|---|---|
| **Move the pivot ~60 mm aft** (prop ~29 cm from the stern, pivot X 448) | <ul><li>The case fits ahead of the drive (rear X ~518, front X ~993).</li><li>The steering lever grows from 90 to 150 mm.</li></ul> | <ul><li>The case can't slide aft for trim any more.</li><li>The VESC box moves ~25 mm aft, out of the sector's sweep.</li><li>A little less slingshot, but still more than the rudder version (lateral-resistance centre ≈ 446 vs 421).</li><li>A new mast well: the cassette can only shift the tube about ±20 mm.</li></ul> |
| A shorter battery case | Keeps the pivot at X 508 | A new case or pack layout |
| A longer bow channel | Keeps the pivot and the case | Thinner bow walls, or a wider bow |

Other layout changes:

- The servo box (X 35–195) goes away.
- The **mid handle (X 246–414)** clashes with the motor tower (X ~315–385) and must move.
- The VESC box (X 150–330) is clear with the pivot at X 508: the tower is only Y ±40 wide, and beyond Y ±67 the sector stays forward of X ~368.

```
 SIDE (port side, bow →)          X 320 348 377                       508           575
                                  ┌───────┐ motor tower, top ≈ Z 240 (~55 above deck)
                                  │NEMA 23│
                                  │shaft ↓│
                                  ├bracket┤
                                  │▣ hub  │                           ┌──┐ AS5600 cap
                                  │◎ drum╞╡rim━━━ sector R 150 ━━━━━━┫║  ║┣ hub+collar   low part, lid ≈ Z 100
                                  │○ 608  │                           ║  ║ wire exit
 channel floor / 12 ply  Z 38–50 ═╧═══════╧══════════════════════════▓║  ║▓════════════════════
                         XPS                                          ║  ║   ▓ lip seal 30×42×7
                         10 ply  Z 0–10 ═════════════════════════════▒║  ║▒════  ▒ bushings
 hull bottom  Z 0 ───────────────────────────────────────────────────┴╨──╨┴── collar + UHMW washer
                                                                      │Ø30│ tube = mast = stock, wires inside
                                                         prop ◄══[  pod  ]   shaft Z −175, tube end potted
```

## 4. Mast, stock, bushings and seal

A round aluminium tube replaces the 3060 extrusion. It suits a pivot better:

- The tube is the stock, so the Ø80 sleeve and filler are gone.
- It turns in round bushings and takes a standard lip seal.
- The phase wires run inside it.

| Part | Spec |
|---|---|
| Tube | 6082 aluminium **Ø30 × 3** (ID 24), one piece from the pod to ~Z 100, ~0.4 m long. <ul><li>At the 40 kgf design load (68.5 Nm at the hull bottom) the stress is ~44 MPa, against ~240 MPa yield.</li><li>The pod moves ~0.4 mm sideways under that load.</li><li>Only hand work: cut it to length and drill the cross holes.</li></ul> |
| Fairing and pod | The NACA 0022 fairing is ~40 mm thick, so a Ø30 bore leaves ~5 mm walls. Fairing and pod adapter are printed and keyed to the tube with M5 cross bolts at the pod end, where the bending load is small. No holes in the tube near the hull. |
| Wires | Phase wires run up inside the tube. Pot the bottom end around them (epoxy or marine sealant) so the tube stays dry inside. They leave through a grommeted side hole inside the drive box, with a service loop for ±45°. |
| Capstan cassette | A printed cassette for the same 100 × 85 × 50 mast well. It holds both bushings and the seal, and its flange bolts into the top-ply rebate over the gasket (6 × M5), like the straight one. It floods below the seal, so there is no air path to the prop. The ~Ø54 bushing and seal boss leaves thick walls; the tube can sit up to ~20 mm off the well centre. |
| Bushings | Flanged plastic bushings, 30 mm bore, 0.1–0.2 mm clearance: one at the bottom of the cassette (bottom-ply level), one at the top (top-ply level), ~39 mm apart. Print PETG ones for the first tests; buy iglidur-type ones to keep. |
| Bushing load | Full thrust (~300 N) presses ~5 MPa into the bushings all the time, and the 40 kgf design load ~7 MPa. That is fine for bought plastic bushings. PETG can creep at that load, so check the play. |
| Axial | A 30 mm shaft collar under the hull and the sector hub on top, each on a UHMW washer, trap the tube. |
| Seal | Lip seal **30×42×7** (NBR or FKM) in the cassette top, lip down, greased. |
| Top cap | Printed plug in the top of the tube holding the AS5600 magnet, glued **and** mechanically captured. |

## 5. Capstan drive

A capstan is a reduction gear that uses a wrapped rope instead of teeth. The ratio is the sector radius over the drum radius. It has no backlash and is quiet, but it isn't self-locking.

Both drums are printed. Metal only goes where plastic can't take the load, and all of it is bought.

| | Value |
|---|---|
| Drum | **Printed PETG**, 100 % infill. <ul><li>Groove root Ø18, rope centre Ø20 (r 10).</li><li>Helical groove, 2.5 mm pitch, ~30 mm long: 8 turns wrapped plus ±1.9 turns of travel.</li><li>Ø30 flanges at both ends.</li></ul> |
| Drum drive | A bought **10 mm aluminium flange coupling** (the rigid kind sold for lead screws) on the motor's Ø10 D-shaft, set screw on the flat, with Loctite. The drum's top flange bolts to it, so the plastic never drives off the D-flat. |
| Outboard bearing | A **608 bearing** in the drum's lower flange runs on an M8 bolt standing in the box floor. The rope pulls the drum sideways with ~200–300 N, but the motor is rated for 75 N, so the bearing takes about half. |
| Rope | 2 mm Dyneema, so the effective drum Ø is 20 (rope centre). |
| Sector | **Printed PETG**, facing aft, **pitch radius 150** (rope centre), arc ±55°, rim ~35 mm tall. Its groove follows the drum's helix. |
| Sector loads | Rope pressure on the rim is only ~1 MPa, so plain PETG is fine there. The load concentrates at the hub and the anchors, so the metal goes there: <ul><li>**Hub:** a bought 30 mm split shaft collar bolted into the print, plus an M6 cross bolt through the tube for a positive drive.</li><li>**Anchors:** steel pins.</li><li>**If it flexes on the bench:** screw a 30×5 aluminium flat bar under it, from the hub to each end (hacksaw and drill).</li></ul> |
| Printing | The arc's chord is ~250 mm. That just fits a 256 mm bed; otherwise print two halves bolted at the hub. |
| Ratio | 150 / 10 = **15:1**. The exact value doesn't matter, because the AS5600 closes the loop. |
| Motor axis | 160 mm aft of the stock, at X ≈ 348 (body X 320–377), shaft down. A bought steel NEMA 23 bracket holds it on a printed **drum cage**. The cage also holds the M8 pin, so the two bearings line up. |
| Travel | ±45° = 118 mm of rope each way = ±1.9 drum turns |
| Anchors | <ul><li>Rope **pinned to the drum** at the middle, with ≥ 2 wraps each side at full lock. Dyneema is slippery (μ ≈ 0.085), so friction alone won't hold it.</li><li>One fixed pin at one sector end, an M5 screw tensioner at the other.</li></ul> |

**Torque** (23HS45-4204S, run at the Tic's ~4 A):

| | Motor | At the stock (×15 × 0.9) |
|---|---|---|
| Holding | ~2.85 Nm | **~38 Nm** |
| Running at 60°/s (motor 150 rpm, 24 V) | ~2 Nm (estimate) | **~27 Nm** |
| Overload | Steps skip | ~38–42 Nm, rope ≈ 270 N |

- **Rope:** use [LIROS D-Pro 2 mm](https://www.liros.com/catalog/en/d-pro-2mm-p1851/) (Dyneema SK78, 410 daN breaking load), which gives a safety factor of ~15 at 270 N.
  - Musa used DM20 Dyneema, which has almost no creep, but DM20 is hard to buy in 2 mm (Marlow's DM20 line starts at 2.5 mm, on 100 m spools).
  - SK78 creeps a little, so re-tension after the first hours and then each season.
- **Printed drum:** at full load the first wrap presses ~13 MPa into the groove. PETG takes that, but the grooves bed in a little, which is one more reason for the first re-tension.
- **Overload:** shocks above ~40 Nm (a weed hit, grounding, the beach) make the stepper skip; they don't break the drive. The AS5600 sees the real angle and the loop drives back.
- **Not self-locking.** With the power off the pod back-drives, and because the prop is 158 mm aft of the axis it trails straight. That is a safe failure.
- **Holding straight under load.**
  - Side pushes on the mast and pod try to bend the tube. The bushings take that, not the rope.
  - Only twist reaches the capstan: a side force acting ahead of or behind the axis. That is ~5–15 Nm in normal running, against ~38 Nm holding.
  - The pod gives a little before the motor resists: well under 0.5° even at full holding torque (stepper wind-up ÷ 15, plus rope stretch). The loop trims that out.
- **If the motor bearing suffers** (noise or play after the bench test), put the drum on its own 10 mm shaft in two bearings, with a jaw coupling to the motor. The tower grows ~40 mm.

```
 TOP (aft ←  → bow)
        ┌──────┬────────────────────────────────────────────┐ Y ≈ +170 (sector ends swing out at full lock)
        │      │        fixed pin ●─╮                       │
        │┌────┐│                     ╲                      │
        ││ N23││   sector R 150        ╲                    │
        ││ ◎ ═╪╪═══ rope on arc ═════)  ⊙ stock X 508       │
        ││drum││                       ╱                    │
        │└────┘│                     ╱                      │
        │      │       tensioner ●─╯                        │
        └──────┴────────────────────────────────────────────┘ Y ≈ −170
     X 320  348  385                                       575
```

## 6. Drive box

- **Printed PETG, stepped.**
  - Low part: X ~330–575, Z 50–100, over the sector and the hub. It widens to Y ±170 at the front, where the sector ends swing out (the channel is ±193).
  - Motor tower: X ~315–385, Y ±40, top ≈ Z 240 (~55 mm above the deck).
- **Fixing and sealing:**
  - Bolted through the top ply into potted inserts.
  - The lid closes on a gasket with heat-set inserts.
  - Splash-proof like the servo box; it is not meant to stay sealed under water.
- **Inside:**
  - The drum cage bolts through the box floor into the deck.
  - The Tic, the micro, the AS5600 and the DC/DC sit beside the motor.
- **Glands:** RC lead, 24 V in, phase wires out to the VESC box.
- **Heat:**
  - At full current the motor makes roughly 25–30 W (estimate).
  - Drop to ~2 A when it is on target (~18 Nm holding, still above the cross-flow load).
  - PETG softens from ~70 °C and the shaft carries heat into the drum. If the motor case runs above ~60 °C in the first runs, print the drum and the cage in ASA.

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

- motor 1.6, box + drum + sector + cage + bracket 0.8, electronics 0.2, Ø30 tube 0.3;
- minus ~1.0 for the rudder and servo box, and ~0.4 for the 3060 mast.

LCG stays ≈ 596–598 with the pivot at X 508.

## 9. First tests (in this order)

1. **Pinned-pod test.** This answers section 2 cheaply, on the first (rudder) build.
   - Print angled test cassettes for the mast well: pocket turned 10°, 20° and 30° (mirror for the other side). Swap them in for the straight one. No rotating stock, bushings or seal needed.
   - Take the rudder blade off.
   - **Rider on the rope, straight cassette:** does the slingshot feel the same or better without the blade aft?
   - **Solo runs at fixed angles:** how big is the turning circle, how much does it crab, does it trip on a chine or heel?
2. **Bench capstan.**
   - Mount the drum cage, motor and sector on a plank and run the Tic in RC-position mode.
   - Measure the skip torque with a luggage scale on a 0.5 m arm (target ~38–42 Nm).
   - Check that the rope doesn't walk off the grooves.
   - Run a few hundred full sweeps, then check the rope tension, the drum grooves and the motor bearing.
3. **Closed loop on the bench.**
   - Micro and AS5600.
   - Failsafe tests: pull the RC lead, remove the magnet, cut the 24 V.
4. **Fit to the hull.** Swap in the capstan cassette. Dock test: with the motor unpowered at low speed, does the pod trail straight? Then water.

## 10. Parts and cost (SEK, extra over the current setup)

| Item | SEK |
|---|---|
| NEMA 23 3 Nm, [StepperOnline 23HS45-4204S](https://www.omc-stepperonline.com/nema-23-bipolar-3nm-425oz-in-4-2a-57x57x114mm-4-wires-stepper-motor-cnc-23hs45-4204s) (from $28.70) | ~300 + shipping |
| [Pololu Tic 36v4](https://www.pololu.com/product/3140) ($64.95) | ~700 |
| Micro (Arduino Nano / RP2040), AS5600 board + diametric magnet | 150–350 |
| 24 V DC/DC (Mean Well DDR-60L-24), 3 A fuse + holder | 550–900 |
| 2 sealed microswitches, rubber stops | 100–150 |
| 6082 tube Ø30×3 (~0.4 m), 30 mm shaft collars (one split), UHMW washers | 150–350 |
| Lip seal 30×42×7, two 30 mm flanged bushings (printed first, bought later) | 100–300 |
| 10 mm aluminium flange coupling, 608 bearing, M8 pin, anchor pins, M5 tensioner | 100–250 |
| 2 mm Dyneema (~5 m) | 100–200 |
| Steel NEMA 23 bracket, PETG (box, drum cage, drum, sector, fairing, pod adapter, capstan cassette), glands, O-rings, inserts, wire | 450–700 |
| **Total** | **~2,700–4,200** |

- **It replaces the rudder parts:** servos, linkage, BEC, stock, bushings, seal, servo box, fork and test blades. That is ~2,050–4,750 of the rudder's [2,250–5,150](tow-boogie-v2-rudder-steering.md#8-cost-sek-extra-over-the-current-setup), so **the two cost about the same**.
- **Comparison:** the older worm-gear pivot came to 3,500–6,000.
- Prices are estimates except the two linked prices.

## 11. Open decisions

- **Rudder vs. capstan pivot:** decide after the pinned-pod test (angled cassettes, stage 2 of the [steering plan](tow-boogie-v2-build.md#steering-plan)).
- **Layout:** where the battery case goes: pivot ~60 mm aft, a shorter case, or a longer bow channel. Moving the pivot means moving the mast well, so decide before the well is cut if the capstan is likely.
- **Drum support:** on the motor shaft with the outboard 608 (planned), or on its own shaft with a jaw coupling if the bench test shows trouble.
- **Rope:** SK78 with re-tensioning, or a DM20 source.
- **Mid handle:** where it goes once it is moved.
- **Electronics:** whether the DC/DC sits in the drive box or the VESC box (the VESC box is tight).

## Sources

- Aaed Musa, [Capstan Drive](https://www.aaedmusa.com/projects/capstandrive): 8.55:1 with helical grooves on both drums; the ratio uses rope-centre diameters.
- Aaed Musa, [CARA](https://www.aaedmusa.com/projects/cara): 2 mm Dyneema DM20, "essentially zero creep"; an exact 8:1 found by adjusting the big drum's OD.
- StepperOnline [23HS45-4204S](https://www.omc-stepperonline.com/nema-23-bipolar-3nm-425oz-in-4-2a-57x57x114mm-4-wires-stepper-motor-cnc-23hs45-4204s): Ø10 shaft, 24 mm long with a 20 mm D-cut. StepperOnline's 23HS45 datasheets give 75 N max dynamic radial load at 20 mm from the flange.
- [Pololu Tic 36v4](https://www.pololu.com/product/3140): 8–50 V, ~4 A per phase without a heatsink; RC, I²C, serial and STEP/DIR inputs; limit switch inputs; Arduino library.
