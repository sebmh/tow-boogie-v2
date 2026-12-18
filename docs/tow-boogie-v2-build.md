# Tow Boogie V2 – build summary

The short version of what to build. Dimensions are the [viewer](https://sebmh.github.io/tow-boogie-v2/) defaults (2026-11). Change them there, then re-export the parts list.

- Shape and reasoning: [Hull concept note](tow-boogie-v2-hull-concept.md)
- Everything to buy, make and print: [Parts list](tow-boogie-v2-parts-list.md)
- Battery, VESC box, connectors, fuse, pre-charge: [Electrical note](tow-boogie-v2-electrical.md)
- Rudder details: [Rudder steering](tow-boogie-v2-rudder-steering.md)
- Pivoting pod, preferred drive: [Gear turret (ZeroTow V3 style)](tow-boogie-v2-gear-turret.md). Alternative: [Capstan-driven pivoting pod](tow-boogie-v2-capstan-pivot.md)

## The craft

A hand-shaped XPS hull, glassed, with a single Flipsky 65161 pod on an aluminium-extrusion mast and a servo rudder. The mast sits in a swappable printed cassette, so the steering can be changed later without touching the hull (see the [steering plan](#steering-plan)). The battery is a removable NANUK module; the VESC sits in its own sealed box.

**≈24.9 kg ready to ride = hull ≈12.4 kg + battery module ≈12.5 kg** (estimates). The target of 25–30 kg is fine.

## Modules

| Module | What | Main dimensions (mm, X from the transom) |
| --- | --- | --- |
| Hull | 4 × 50 mm XPS, 2 layers of 200 g glass. 10 mm ply bottom plate, 12 mm ply top plate for the mast | 1300 × 580 × 200 (175 at the stern). Channel 1000 × 386, open aft, floor 50 |
| Drive | 65161 pod on a 3060 extrusion in a removable printed cassette, NACA 0022 printed fairing. The cassette bolts into a lined mast well through the hull | Prop X 350, shaft 180 below. Mast X 508, cut 166. Well 100 × 85, X 449–549 |
| Steering | DS51150 servo, push rod and tiller inside a sealed, printed PETG servo box (servo mount and upper trunk built in). Ø15 316 stock in two iglidur bushings, FKM lip seal at the top, bore packed with marine grease; printed blade | Stock X 150, blade 110 × 120. Servo box X 35–195, servo 75 mm aft of the stock ([3D](https://sebmh.github.io/tow-boogie-v2/servo-box.html)) |
| Battery module | NANUK 925: pack, BMS, main fuse, 2 DC sockets, charge port. Lifts out | 475 × 376 × 178 (**measure**), X 515–990, slides 91 aft |
| VESC box | IP67 aluminium: 75200 Pro V2, BREmote RX, 12 V BEC | ≈180 × 115 × 75, X 150–330, starboard of the servo |
| Fittings | 2 T-tracks + case brackets, recessed stern eyelet with inboard backing, 2 handles, potted inserts | Tracks X 395–995 at ±100. Eye X 0, Y 0, Z 14. Handles: bow across at X 1180, mid lengthwise at X 330 |

Along the hull:

| X | What |
| --- | --- |
| 0 | Flush centreline tow eyelet. Backing X 0–110 on the bottom plate; no projecting bar |
| 0–700 | Bottom plate, flush under the hull |
| 35–195 | Sealed servo box (servo, push rod, tiller); rudder stock at X 150 |
| 150–330 | VESC box, starboard (Y 67–182) |
| 246–414 | Mid handle, lengthwise on the channel floor |
| 350 | Prop (pod X 370–600) |
| 508 | Mast in the 100 × 85 mast well (X 449–549); top ply X 398–618 |
| 515–990 | NANUK case on the T-tracks (X 395–995) |
| 1000 | Widest point, 580; rocker starts |
| 1180 | Bow handle, across the deck |

## Decision status

| Firm | Strong direction | Open |
| --- | --- | --- |
| Single motor + single VESC | NANUK 925 battery case | Thickness 200 vs 150 (200 recommended) |
| Flipsky 65161 pod, 75200 Pro V2 | ≈150 A+ design margin | Wall at the front of the channel (32 mm): move "bottom = deck" to X 750, or shorten the channel |
| 12S ≈50 Ah pro-built battery | 200 A-class single-pole connectors (Energy Pole or SurLok) | Cells, pack size, BMS, fuse, cable size |
| Removable battery module | Dedicated charge connector | Connector family; bulkhead vs pigtail |
| Battery and VESC in separate boxes | Passive cooling through the aluminium box | Pre-charge method |
| Main fuse in the battery module | Rudder steering, DS51150 servo in a sealed box | Battery retention (≥100 kgf) |
| External VESC/RX box | 3060 mast in a swappable printed cassette; prop 350 from the stern, 180 deep | VESC enclosure model; charge connector |
| Mast well + swappable cassettes | | Rudder vs [gear turret](tow-boogie-v2-gear-turret.md) (or [capstan pivot](tow-boogie-v2-capstan-pivot.md)): see the [steering plan](#steering-plan) |

## Steering plan

The mast sits in a printed **cassette** that bolts into a lined **mast well** through the hull. The well stays the same; to change the setup, unbolt the cassette and drop in another one.

- **Well:** 100 × 85 finished, 50 deep (through the bottom ply and sheet 1), X 449–549. Cut 106 × 91 and line it with 3 mm of thickened epoxy.
- **Cassette:** PETG, fills the well, with a 124 × 109 × 5 flange in a rebate in the top ply. It sits on a 1 mm neoprene gasket and is held by 6 × M5 into potted inserts. It is never glued.
- **Mast:** the extrusion slides 38 mm up into the cassette and is held by 2 × M8 low-head screws in counterbores in the cassette top.

| Stage | Cassette | Steering | What it answers |
| --- | --- | --- | --- |
| 1. First build | Straight | Servo rudder | The baseline. Ride it and tune the trim. |
| 2. Pinned-pod test | 10°, 20°, 30°: the pocket is turned, the outside is the same. Mirror the print for the other side | Rudder blade off | Does a turned pod turn the boat, or just make it crab? Turning circle, heel, the slingshot with no blade aft. |
| 3. Turret bench test | none | Skin fitting in a board, gearmotor, printed gears, Jrk and AS5600 | Torque at the current limit, tooth wear after 1,000 sweeps, failsafe, leak test. |
| 4. Gear turret | Turret cassette: a TruDesign 1½" skin fitting through it, Ø30 tube in two bushings and a lip seal. One aluminium box over it holds the gears, VESC and electronics | The pod turns, as on ZeroTow V3 | The preferred pivot. Nothing can sit over the box, so the battery case has to move forward. See the [gear turret plan](tow-boogie-v2-gear-turret.md). |
| 4 (alt). Capstan pivot | Capstan cassette: Ø30 tube in two bushings and a lip seal; the drive box bolts to the channel floor around it | The pod turns | Zero-backlash alternative. See the [capstan note](tow-boogie-v2-capstan-pivot.md#3-layout-keep-the-drive-area-clear). |

- At 30° the cassette wall is 7 mm (10.5 mm straight). In the viewer, set **Test cassette angle** to see it; it warns if a well size gets too thin.
- The pivot stages keep the well, but the tube can only sit about ±20 mm off the well centre (capstan), or ±13 mm in X for the turret's Ø74 skin-fitting head. If you think you'll want the pivot somewhere else, decide before cutting the well.

## Things the viewer flagged

- The NANUK is 23 mm wider than the Storm, so the channel is 386 wide and the wall near X 1000 is only **32 mm**. Measure the case first.
- The VESC box must sit **beside the servo**, not right behind the case. Its DC plugs need about 90 mm there, which would leave the case only 5 mm of slide.
- Submerged, the case pulls up with ≈14.5 kgf. Use a quick release rated **≥100 kgf** for slamming and capsizes.
- The NANUK handle is hidden by the channel wall. Add a **lift strap** on the lid.
- **Pre-charge is needed**: the battery is reconnected every session and the 75200's switch has no spark protection.

## Build order

1. **Buy the long-lead and size-setting parts first**: NANUK 925, VESC enclosure, connectors (check Energy Pole stock), T-tracks. Talk to the battery builder about the pack size, fuse, cable and pre-charge.
2. **Measure them** and enter the real sizes in the viewer (case, VESC box). Re-check the channel wall, slide room and warnings.
3. **Foam**: cut 4 blanks; cut the channel through sheets 2–4 and the plate pocket under sheet 1 before gluing. Glue the stack, shape to the offsets table.
4. **Plates and mast well**: bond in the bottom plate and the top ply. Cut the well 106 × 91 through both, and rout the 124 × 109 × 6 flange rebate in the top ply. Wrap a printed dummy cassette in packing tape, then bed a 3 mm epoxy + colloidal silica liner around it so the fit is exact. Pot the 6 M5 flange inserts, plus inserts for the T-tracks, handles, VESC box and servo.
5. **Glass** the hull (2 × 200 g), fair it, then re-drill the inserts and the rudder trunk.
6. **Fit**: T-tracks, case brackets, backed stern eyelet, handles, rudder trunk, stock and servo. Straight cassette on a 1 mm neoprene gasket (6 × M5), then the mast and pod. The eyelet is a packaging assumption, not a rated load detail. Check anchorage, sealing and line clearance. The simulator's flush-eye hard right exceeds its heel limit on both wings.
7. **Electrics**: VESC box (thermal pad, glands, RX antenna out), phase leads up the mast duct, DC leads and plugs. Battery module from the builder.
8. **Test**: leak-test the VESC box and the module (submerge them), bench-run the motor, check the float and trim at rest against the viewer, then slide the case to tune.

## Setup and pack-up

Setup: hull and battery carried separately → module onto the tracks → lock → plug in (with pre-charge) → power on.
Pack-up: power down → unplug → release → lift out → charge the module on its own. Neither box is opened for normal use.
