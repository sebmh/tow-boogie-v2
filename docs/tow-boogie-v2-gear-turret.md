# Tow Boogie V2: gear turret (pivoting pod, ZeroTow V3 style) – draft plan

**Status:** draft plan. This is the preferred drive for stage 4 of the [steering plan](tow-boogie-v2-build.md#steering-plan). The [capstan pivot](tow-boogie-v2-capstan-pivot.md) stays as the alternative. The first build still uses the [servo rudder](tow-boogie-v2-rudder-steering.md).

We copy the concept of ZeroTow V3 but design our own parts. ZeroTow is a commercial 1.3 m tow boogie with a similar motor, battery and size, so its steering counts as validated:

- **One aluminium box over the pivot** holds the motor controller, the electronics and the steering gears.
- **A threaded through-hull neck** goes up through the hull and the box floor and is clamped with a nut inside the box. The steering tube turns inside it.
- **The phase wires run up inside the hollow steering tube**, straight to the controller. There is no phase gland.
- **A worm gearmotor drives two printed spur stages**, about 2000:1 in total. Pod speed is about 4 rpm.
- **The pod drops out of the bottom** once the phase wires are unscrewed.

Numbers are estimates based on the [viewer](https://sebmh.github.io/tow-boogie-v2/) defaults, which are not final.

## 1. How ZeroTow V3 does it

From the photos and text of the iFixit guide [Zerotow Boogie V3 Hull Replacement](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414). The V3 hull is inflatable; the case slides in through a zip.

| Part | What the photos show | iFixit step |
|---|---|---|
| Box | One black aluminium box (it looks die-cast). The deep cover has a gasket and lifts off after 4 corner screws. The GPS is velcroed to the outside. | [2](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420987), [3](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420988) |
| Layout | The control PCB sits in an orange printed tray at one end. Under it is the ZeroTow ESC block, with screw terminals for the DC and the three phases. The steering drive is at the other end. | [8](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420993) |
| Top plate | A printed plate with ball bearings for the shaft tops. It carries some wiring ("do not unplug the top plate") and routes the small cables in slots. It is held by friction, with no screws. | [4](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420989), [13](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420999) |
| Gears | A 555 motor on a 5840 worm gearbox with an encoder. Stage 1: ~13T → 75T idler. Stage 2: the idler's ~14T pinion → a printed sector on the steering tube. The total ratio is ~2000:1 ([foil.zone 25396/11](https://foil.zone/t/25396/11)). | [5](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420990), [6](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420991), [10](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420995) |
| Sector clamp | The sector has a plain round bore, split and clamped on the tube with one M6 × 35 high-tensile bolt, done up very tight. There is no key or pin: friction alone drives the tube. | [5](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420990) |
| Gearmotor mount | A printed base plate, held by a single M4 screw. The idler's lower bearing sits in the printed floor next to it. | [8](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420993), [10](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420995) |
| Through-hull | An oval metal base plate with concentric grooves sits under the hull. Its long threaded neck goes up through the hull skin, an orange printed spacer ring and the case floor. A red fibre washer and a castle nut inside the case clamp it all. The spacer must end flush with the case. | [11](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420996), [12](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420998), [13](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420999) |
| Bushing | A black bushing sits in the top of the neck. The photos don't show a seal; there may be one lower down. | [12](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420998) |
| Wires | Three phase wires (ring terminals) and a breather tube run up inside the steering tube to the ESC. The phase wires have different lengths, so they go back on the right terminals. They come out through a notch cut in the tube's top end, and orange printed guides there hold them. | [7](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420992), [8](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420993), [9](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420994) |
| Breather tube | It fed air from the inflatable hull into the drive motor to keep salt water out past its seals. It didn't work well: oil vapour came back up it and fouled the steering motor's brushes. Since August 2026 ZeroTow fills the motors with oil instead and tells owners to block the tube. | [Breather guide](https://www.ifixit.com/Guide/V3+Motor+Breather+Tube+Modification+and+Steering+Motor+Fix/252559) |
| Pod | A plain metal steering tube, roughly 25 mm across by eye, comes straight out of the strut top. The chunky threaded part is the fixed neck, not the tube. When refitting, the strut must sit tight against the base plate ("no gap below the motor and the hull"). | [9](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420994), [13](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s420999) |
| Calibration | The steering homes on limit switches. Centre the pod roughly first. | [14](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414#s421000) |

## 2. Our version

Same concept, adapted to a rigid XPS hull with the existing mast well:

| ZeroTow V3 | Ours |
|---|---|
| Metal base plate with a threaded neck | Bought **TruDesign 1½" composite skin fitting**: a mushroom head with a long thread and a nut |
| Printed spacer ring through the inflatable skin | Printed **turret cassette** that fills the existing 100 × 85 × 50 mast well |
| Metal steering tube out of the strut top | 6082 aluminium **Ø30 × 3**: it is the mast too, and the phase wires fit inside |
| One bushing at the top of the neck. The case is the structure in the inflatable hull | **Two bushings inside the neck, plus a lip seal**. The hull carries the pod loads, not the box |
| Encoder on the gearmotor, homes on limit switches | **AS5600 on the tube top**: it reads the real pod angle at power-up, so there is no homing. Limit switches are a backup |
| 24 V motor, 50:1 gearbox | **12 V** NFP 5840, 54:1, powered from the planned 12 V BEC |

```
 SIDE SECTION through the pivot (bow →)
                pivot−195                                  pivot      pivot+55
 lid top ≈ Z 152  ┌──────────────────────────────────────────────────────┐
                  │ top plate ── 608 (idler) ──────────── AS5600 ▣      │
                  │ motor ══[gearbox]13T══75T                ┌┴┐ magnet cap
                  │                       14T═══ sector ═════╡ ╞ hub: clamp + 2 pins
                  │ VESC (on the port wall) 608   base plate ┤seal├      │
 box floor Z 51–54└──────────────────────────────────────╔══nut══╗───────┘
 top ply /                                     ▓▓▓▓▓▓▓▓▓║▒     ▒║▓▓▓▓▓  turret cassette
 channel floor Z 38–50                         ▓▓▓▓▓▓▓▓▓║  neck  ║▓▓▓▓▓  (PETG) in the well
 hull bottom Z 0 ──────────────────────────────▓▓▓▓▓▓▓══╩▒═════▒╩══▓▓▓── head Ø74, flush
                                                          │Ø30 │        ▒ bushings
                                         prop ◄══[       pod      ]     tube end potted
```

## 3. Through-hull: skin fitting in a turret cassette

**[TruDesign 1½" BSP composite skin fitting](https://www.watski.se/trudesign-bordgenomforing-komposit-svart-1-12-11KiW)** (Watski, 164 SEK). It is glass-reinforced nylon, so there is no galvanic corrosion against the aluminium tube and box.

TruDesign's table ([Ocean Chandlery](https://www.oceanchandlery.com/trudesign-composite-skin-fitting-threaded-1-12-bsp.html)):

| | |
|---|---|
| Head diameter | 74 |
| Thread length | 84 (Watski lists 70: **measure it**) |
| Overall length | 91 |
| Cut-out | 48 |
| Nut hex | 60 AF |
| Minimum bore | 36 |

- **Turret cassette:** printed PETG, the same outside shape as the straight cassette, with the same flange, gasket and 6 × M5.
  - It has a Ø48 bore for the neck, and a Ø76 × 7 pocket in its bottom face so the head sits flush with the hull bottom.
  - Bed the head in Sikaflex 291i, not epoxy, so it can come out.
- **Stack, bottom to top** (Z from the hull bottom):

  | Part | Z |
  |---|---|
  | Head, in the cassette pocket | 0–7 |
  | Cassette | 7–50 |
  | 1 mm neoprene gasket | 50–51 |
  | Box floor (2.5–3) | 51–54 |
  | Rubber or fibre washer | 54–56 |
  | Nut (~15) | 56–71 |

  The thread needs ~64 mm, so even Watski's 70 mm works.
- **Pivot position:** the Ø74 head must fit inside the 85-wide well. That allows the pivot up to about ±13 mm off the well centre in X (X ~486–512) and ±5 mm in Y.
- **Bushings:** two 30 mm-bore sleeves with 3 mm walls in the 36 mm bore, one at the head and one at the top of the neck, ~43 mm apart.
  - At the 40 kgf design load, the lower one carries ~2 kN, about 4–5 MPa. That is the same as the capstan cassette.
  - Print the first ones, sized to the measured bore.
  - Bought option: [iglidur H370SM-3034-40](https://www.igus.eu/iglidur-ibh/sleeve-bearings/product-details/iglidur-h370-m?artnr=H370SM-3034-40) (30 × 34 × 40), igus's underwater grade. Fill the gap to the 36 bore with a printed 1 mm sleeve, or bed them in thickened epoxy with the tube in place so they line up. H370 conducts electricity; on the hard-anodised tube that's fine, because the anodising insulates.
  - **Turning friction** at the full 40 kgf pull is ~5–11 Nm (μ 0.1–0.2), and about half that at normal thrust. That fits under the 20 Nm limit. Space the bushings as far apart as the neck allows: 60 mm instead of 43 cuts the friction by a quarter.
- **Seal:** standard 30×42×7 NBR radial shaft seal ([Remlagret](https://www.remlagret.se/en/products/30x42x7-ba-wa-sc-dichtomatik-radialtatning-packbox-nbr-enkellapp), 127 SEK) in the printed base plate over the nut, lip down, greased. It sits in our printed part, not the skin fitting, so any 30×42×7 fits. The tube must be smooth where the lip runs: the hard-anodised surface suits it.
  - Afloat at rest, the water inside the neck sits near the outside waterline: roughly Z 35–45 (estimate), below the box floor.
  - So the seal sees splash and surge, not steady pressure.
  - The bushings below it run wet: pack them with marine grease.
- **Vertical loads:**
  - Up (slams, lift): the fairing top bears on the skin-fitting head through a UHMW washer. This is ZeroTow's "no gap".
  - Down (pod weight): the sector hub rests on a UHMW washer on the seal housing.
- **Neck bending:** 68.5 Nm at the head gives ~13 MPa at the thread root. Glass-filled nylon is good for >100 MPa, and the cassette bore supports the neck along its length.

## 4. Steering tube and pod

- **Tube:** 6082 Ø30 × 3, one piece from the pod to ~Z 145, ~0.35 m long. Fairing and pod adapter are as in the [capstan note §4](tow-boogie-v2-capstan-pivot.md#4-mast-stock-bushings-and-seal), cross-bolted at the pod end.
  - **Strength** at the 40 kgf design load: ~44 MPa bending at the hull bottom against ~250 MPa yield for 6082‑T6 (≈5.7×). The pod moves ~0.4 mm sideways. Twist is 0.3° at 20 Nm, 1° at stall. A thicker or solid shaft isn't needed.
  - **Hard-anodise it** after the slot and holes are made. Bare aluminium wears and pits under a lip seal in salt water; a hard-anodised surface suits plastic bushings and the seal. Fallback: 316 stainless Ø30 × 2 (+0.25 kg; isolate it from the aluminium pod).
- **Phase wires** run up the tube. Pot the bottom end so the tube stays dry.
  - They leave through a side slot (~15 × 40) inside the box, above the sector, with a service loop for ±45°.
  - The top end stays free for the AS5600 magnet cap.
  - The slot is where the tube carries almost no bending.
- **Pod removal:**
  1. Lift out the top plate.
  2. Unplug the three phases.
  3. Feed the plugs back into the slot.
  4. Back out the two grub screws and loosen the sector clamp.
  5. Drop the pod out of the bottom.

  Stagger the plug lengths, as ZeroTow does, so they fit down the 24 mm bore one behind the other.
- **No breather tube.** The 65161 is a sealed IP68 motor with its own ceramic shaft seals and no breather port. The foam hull has no air pressure to feed it, and ZeroTow has dropped theirs anyway ([guide](https://www.ifixit.com/Guide/V3+Motor+Breather+Tube+Modification+and+Steering+Motor+Fix/252559)).

## 5. Gear train

Copy ZeroTow's stages, with a wider and slightly coarser final stage because printed teeth are the weak point.

| | Spec |
|---|---|
| Gearmotor | [NFP‑5840‑555‑EN](https://nfpshop.ch/product/36mm-worm-gear-model-nfp-5840-555-en), **12 V, 54:1** (140 rpm no-load, 100 rpm rated). <ul><li>Torque: 7.5 kg·cm rated, ≥20 kg·cm stall.</li><li>Current: ≤6 A rated, ≤14 A stall.</li><li>Ø8 output shaft, 15 long. 435 g.</li><li>The worm self-locks.</li></ul> |
| Stage 1 | Printed 13T pinion on the gearmotor → 75T on the idler. Module 1.25, centre distance 55, 15 wide. PETG is fine (the idler sees ~3 Nm). |
| Stage 2 | The idler's 14T → a 95T-equivalent **sector**. Module 1.5, pitch radius 71, centre distance 82. **30 wide, PA‑CF** (or PETG ≥45 wide). The arc is ±55°: ±45° of travel plus stops. |
| Idler | 75T and 14T printed as one part on a Ø8 steel shaft. Two 608s: one in the base plate, one in the top plate. |
| Sector hub | Printed split clamp like ZeroTow's (M6 × 35, 12.9), **plus 2 × M6 dog-point grub screws** in captured nuts. Their dogs sit in holes drilled through one tube wall each, 180° apart. The screws drive the tube, so plastic creep can't make it slip; the clamp only takes out play. They don't reach into the bore, so the wires still pass. At 30 Nm each screw takes ~1 kN. |
| Ratio | 75/13 × 95/14 = 39:1. **Total 54 × 39 ≈ 2,100:1** (ZeroTow ≈ 2,000:1). |
| Speed | 3.6 rpm no-load (21°/s), ~2.6 rpm loaded. Centre to 40° takes 2–3 s, like ZeroTow (~4 rpm). If that's too slow, the 36:1 version is a drop-in: 5.5 rpm. |
| Torque at the pod | ~24 Nm rated and ~65 Nm at stall. **Current limit 5 A ≈ 20 Nm.** The strut's cross-flow load is ~5–15 Nm. |
| Tooth check | Lewis, 14T, at 30 Nm (shock margin): ~420 N at the mesh, which needs ~25 mm of PA‑CF. 30 mm is the plan. |
| Lube | Silicone grease, like ZeroTow. |
| Stops | Tabs on the sector hit printed stops on the base plate at ±48°. |

- The worm self-locks, so wave and impact torque goes into the teeth rather than back-driving the motor. The current limit only protects against the motor itself.
- Reprinting a sector takes about an hour. Carry a spare for the first sessions.

## 6. The enclosure

**[Hammond 1550WNBK](https://www.hammfg.com/part/1550WN)** die-cast aluminium, black.

| | |
|---|---|
| Size | 250 × 250 × 97 (+4 lid) |
| Inside | ~240 × 240 × 93 |
| Wall | 2.5 mm |
| Mass | 1.55 kg (shipping weight) |
| Sealing | IP66 with the supplied gasket. Buy the **1550NSGASKET** silicone kit for **IP67** ([Hammond 1550W](https://www.hammfg.com/1550w.htm)) |
| Price | [Mouser](https://eu.mouser.com/ProductDetail/Hammond-Manufacturing/1550WNBK?qs=fnYUjNMxfVDhfBOiqS2uLg%3D%3D) €67.40 ≈ 740 SEK |

```
 TOP VIEW of the box (bow →), pivot 55 mm from the front wall, on the centreline
           pivot−195              pivot−82                 pivot   pivot+55
 Y +125  ┌────────────────────────────────────────────────────────┐
         │ motor + encoder ══[gearbox]          ┌ tray: Jrk, BEC, ┐│
         │                       13T            └ RX, switches    ┘│
         │                     ╭───75T───╮       ╭──╮              │
 Y 0     │                     │   14T ══╪═══════╡  ◎ tube         │◄ glands: DC in ×2,
         │                     ╰─────────╯ sector╰──╯ (R71, ±55°)  │  RX antenna
         │ ┌───── VESC 130 × 68, base on the port wall ─────┐      │
 Y −125  └────────────────────────────────────────────────────────┘
```

- **Inside:**
  - 75200 Pro V2 (130 × 68 × 41), BREmote RX, BEC12S‑PRO, Jrk G2, the NFP gearmotor, the idler and the sector.
  - AS5600 under the top plate, over the tube's magnet.
  - Two limit microswitches.
- **Printed base plate** on the floor: it holds the seal over the nut, the gearmotor and the idler's lower 608. It is keyed on the nut hex.
- **Printed top plate:** it holds the idler's upper 608, the AS5600 and the cable channels, like ZeroTow's. It is a push fit, so it lifts out.
- **Heights** (check in CAD):
  - Nut and seal to ~Z 80.
  - Sector and 14T ~Z 82–112.
  - 75T and 13T above them, with the gearmotor on a small riser.
  - Top plate ~Z 135.
- **Mounting:**
  - The skin-fitting nut clamps the box floor in the middle.
  - 4 × M5 go through the floor, with bonded sealing washers, into potted inserts.
  - The box (X ~313–563) runs past the aft end of the top ply (X 398), so extend the top ply aft to ~X 300.
- **Glands:**
  - DC in × 2 and the RX antenna. **The antenna must be outside the aluminium.**
  - The phase gland and the servo lead are gone.
- **Cooling:** VESC base → thermal pad → port wall → air and spray, as in the [electrical note](tow-boogie-v2-electrical.md#vesc-box). The floor sits on foam and ply, so it is not a heat sink.
- **It replaces** the separate VESC box (≈180 × 115 × 75, not bought yet) and the servo box.

## 7. Electronics and control

```
BREmote RX steering channel ── RC pulse ─────► Jrk G2 24v13 (RC input)
AS5600 on the tube top ─────── 0–5 V analog ──► Jrk (analog feedback, PID)
Jrk ──► NFP 5840 gearmotor, current limit 5 A
BEC12S-PRO 12 V ──► Jrk VIN
limit switches ±43°, in series with the motor (diode across each)    hard stops ±48°
```

- **[Pololu Jrk G2 24v13](https://www.pololu.com/product/3147)** ($109.95): 6.5–40 V, 13 A, RC input, analog feedback, PID, current chopping. It can't use the gearmotor's quadrature encoder for position, so the AS5600 does that job.
  - Enable the "Input invalid" and "Feedback disconnect" errors.
  - On signal loss the Jrk stops, the worm holds the angle, and the BREmote cuts the throttle.
- **Limit switches:** wired as in the [pivot note §4](tow-boogie-v2-pivot-steering.md). The motor can always back off a switch, but it can't drive past one, even if the sensor or controller fails.
- **Power:** with the servo gone, the BEC12S‑PRO (5 A continuous, 9 A peak) only feeds the Jrk. The 5 A current limit fits.

## 8. Layout

The box takes **X pivot−195 to pivot+55, Y ±125, up to Z ~152**. Nothing can sit on its lid.

- **The battery case must move forward.** With the pivot at X 508, the case starts at ~X 570, so its front reaches ~X 1045.
  - That is 55 mm past X 990, where the bow channel wall gets too thin.
  - With the pivot at the aft limit of the well (~X 486), it is ~35 mm past.
  - The ways out are the same as for the capstan: [§3 of the capstan note](tow-boogie-v2-capstan-pivot.md#3-layout-keep-the-drive-area-clear) (move the pivot aft, a shorter case, or a longer bow channel). Moving the pivot more than ~13 mm means a new well.
- **DC plugs:** today the case's DC sockets face aft and need ~90 mm of free space.
  - Put them **high on the aft wall, above the box lid**. The box top is at Z ~152 and the case top at Z ~228.
  - The plugs then overhang the front edge of the box, and no gap is needed.
- The servo box (X 35–195) and the VESC box (X 150–330) go away, and the stern is left clear.
- The mid handle (X 246–414) and the aft ends of the T-tracks (X 395) clash with the box and must move.
- **Mass:**
  - New: box 1.55, gearmotor 0.44, tube, fitting, cassette and prints ~0.8.
  - Removed: rudder and servo box ~1.0, VESC enclosure ~0.6, 3060 mast 0.4.
  - Net: **+0.5 to +1 kg**, centred near the pivot rather than at the stern, so the LCG moves forward. Check it in the viewer when the layout is redone.

## 9. Build and test order

1. **Stage 2 pinned-pod test** (angled cassettes) on the rudder build. ZeroTow shows that a turret steers a boat of this size, so this is now a cheap check rather than a gate.
2. **Bench rig:**
   - Clamp the skin fitting in a 50 mm board and mount the base plate, gearmotor, idler, sector and tube.
   - Run it with the Jrk in RC mode and the AS5600.
   - Measure the torque at the 5 A limit with a luggage scale on a 0.5 m arm (~4 kg expected).
   - Do 1,000 lock-to-lock sweeps, then check the tooth wear and backlash.
   - Failsafe tests: pull the RC lead, remove the magnet, cut the 12 V.
3. **Leak test:** fit the closed box onto the cassette and the skin fitting on the bench, then stand it in a bucket to ~Z 60 while the tube sweeps.
4. **Fit to the hull:** swap in the turret cassette and bolt down the box. Dock test, then water.

## 10. Parts and cost (SEK, estimates unless linked)

| Item | SEK |
|---|---|
| [NFP‑5840‑555‑EN](https://nfpshop.ch/product/36mm-worm-gear-model-nfp-5840-555-en) 12 V 54:1 (€35.50) | ~400 + shipping |
| [Jrk G2 24v13](https://www.pololu.com/product/3147) ($109.95) | ~1,200 + shipping |
| AS5600 board + diametric magnet | ~100 |
| [Hammond 1550WNBK](https://eu.mouser.com/ProductDetail/Hammond-Manufacturing/1550WNBK?qs=fnYUjNMxfVDhfBOiqS2uLg%3D%3D) (€67.40) + 1550NSGASKET IP67 kit | ~740 + 100–200 |
| [TruDesign 1½" skin fitting](https://www.watski.se/trudesign-bordgenomforing-komposit-svart-1-12-11KiW) | 164 |
| 6082 tube Ø30 × 3 (~0.35 m), UHMW washers, M6 12.9 bolt, 2 dog-point grub screws | 150–350 |
| Hard anodising the tube | get a quote |
| Lip seal 30×42×7 (127), 2 bushings (printed first; iglidur later, price on igus shop) | 130–400 |
| Ø8 steel shaft, 2 × 608, 2 sealed microswitches, bonded washers, inserts | 150–250 |
| PA‑CF + PETG (cassette, gears, base and top plates, tray) | 300–500 |
| **Total** | **~3,400–4,300 + shipping + anodising** |

- **It replaces** the servo and rudder parts ([2,250–5,150](tow-boogie-v2-rudder-steering.md#8-cost-sek-extra-over-the-current-setup)) and the separate VESC enclosure. Glands and connectors carry over.
- **Comparison:** the capstan is ~2,700–4,200.

## 11. Open decisions

- **Pivot X vs. battery case:** see section 8. Decide before cutting the well if the turret is likely.
- **Skin fitting:** measure the thread length (70 or 84), the true bore and the nut height before drawing the cassette.
- **Box:** lay out the VESC, gears and gearmotor in CAD to confirm that the 1550WN fits. If not, look at a deeper or longer die-cast box.
- **Tube surface:** hard-anodised 6082 (get a quote) or 316 stainless.
- **Final stage:** m1.5 PA‑CF at 30 wide (planned), or m1.25 like ZeroTow. Settle it on the bench.
- **Mid handle and T-tracks:** where they go once they move.

## Sources

- iFixit, [Zerotow Boogie V3 Hull Replacement](https://www.ifixit.com/Guide/Zerotow+Boogie+V3+Hull+Replacement/207414): photos and text for steps 1–14. The photos are not copied here.
- Strongarm (ZeroTow) on foil.zone: V3 uses an 8000 rpm 24 V motor, a 50:1 gearbox with an encoder, and 2 gear stages, for ~2000:1 and ~4 rpm ([25396/11](https://foil.zone/t/25396/11), [/13](https://foil.zone/t/25396/13)).
- TruDesign skin fitting dimensions: [Ocean Chandlery](https://www.oceanchandlery.com/trudesign-composite-skin-fitting-threaded-1-12-bsp.html). Swedish price and thread length: [Watski](https://www.watski.se/trudesign-bordgenomforing-komposit-svart-1-12-11KiW).
- ZeroTow breather tube: iFixit, [V3 Motor Breather Tube Modification](https://www.ifixit.com/Guide/V3+Motor+Breather+Tube+Modification+and+Steering+Motor+Fix/252559).
- Bushings and seal: [iglidur H370SM-3034-40](https://www.igus.eu/iglidur-ibh/sleeve-bearings/product-details/iglidur-h370-m?artnr=H370SM-3034-40), [30×42×7 seal at Remlagret](https://www.remlagret.se/en/products/30x42x7-ba-wa-sc-dichtomatik-radialtatning-packbox-nbr-enkellapp).
- Hammond: [1550W series](https://www.hammfg.com/1550w.htm) (sizes, IP67 gasket kits), [1550WN](https://www.hammfg.com/part/1550WN) (weight).
- NFP: [5840‑555‑EN](https://nfpshop.ch/product/36mm-worm-gear-model-nfp-5840-555-en) (12 V table). Pololu: [Jrk G2 24v13](https://www.pololu.com/product/3147).
