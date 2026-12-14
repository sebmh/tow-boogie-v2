# Tow Boogie V2 – hull concept (stacked XPS + battery channel)

Concept note for the hand-shaped foam hull. The interactive viewer (`tow-boogie-v2-hull-concept.html`, self-contained) has every number below as a slider, so you can try variants before cutting foam. Its **Parts & build list** tab is the buy/build list: every size, cut length and bolt follows the sliders (snapshot for the defaults: `tow-boogie-v2-parts-list.md`).

Coordinates: **X 0 = transom → X 1300 = bow tip**, Y = across, **Z 0 = flat bottom aft**. All mm.

## 1. The concept (your numbers)

| Item | Value |
| --- | --- |
| Length | 1300 |
| Top (deck) outline | Oval nose, **widest 580 at 300 from the bow** (X 1000), tapering to **500 at the stern** |
| Bottom outline | Pointed at the bow, widens to match the deck outline around halfway |
| Rocker | Starts **300 from the bow**, rises progressively to **150** at the tip |
| Thickness | **200** (or 150), made of 50 mm XPS sheets. Deck cut on a slope: thickest at the bow |
| Battery channel | About 500 wide (set to 386 so the NANUK case fits), **1000 long, open at the transom**. Floor **50 or 100** above the bottom |
| Battery module | **NANUK 925** (IP67), removable: 475 × 376 × 178 outside (incl. latches; measure yours, sheets say 356–376 wide). Holds the pack, BMS, main fuse, DC sockets and charge port. Lifts out of the hull. Sits on brackets in **2 T-tracks** so it can slide to tune the CG. The old Storm iM2300 is a preset in the viewer |
| VESC box | Separate sealed aluminium box (≈180 × 115 × 75) for the 75200 Pro V2, receiver and BEC. On the channel floor, starboard of the servo box. See the [electrical note](tow-boogie-v2-electrical.md) |
| Prop | 350 from the stern |
| Motor mast | **30×60 (or 30×30) aluminium extrusion** in a 3D-printed fairing. It slides into a removable printed **cassette** that bolts into a lined **mast well** through the hull (flange on a gasket in a rebate in the **recessed plywood top plate**), and is held by M8 bolts from above. Swap the cassette to change the steering ([steering plan](tow-boogie-v2-build.md#steering-plan)) |
| Rudder stock | 150 from the stern. Blade 100–120 below the hull, reaching into the upper edge of the prop wash (the wash spreads like a cone, not a laser) |
| Bottom plate | Routed in flush from the stern forward. 300 wide × 600–800 long × ~10 thick. Ties the motor pod to the tow point |
| Tow eye | **Connected to the bottom plate**: a stainless strap bolted through the plate, exiting the transom to the eye |
| Carry handles | **120 wide** grip. **Bow handle** across the deck (perpendicular to travel). **Mid handle** lengthwise in the channel, between the servo box and the battery case |
| Tow rope | **6 m** (adjustable), rider **70 kg**, 180 cm tall, board 70 thick, mast 80 cm, hands at hip height with straight arms |

### Assumptions I added (all adjustable in the viewer)

| Assumption | Value | Why |
| --- | --- | --- |
| Deck drop at the stern | 25 (200 at bow → 175 at stern) | "Thickest at the front, tapers back slightly" |
| Bottom meets deck outline at | X 650 (halfway) | Sides are vertical aft of this, flared forward of it |
| Channel width | 386 | 376 case + 5 clearance per side. The walls get thin near the front of the channel, where the bottom narrows |
| Case position | Front at X 990 (front of the channel), on a 5 mm bracket | Puts the 12.5 kg module near the widest point |
| VESC box | X 150–330, Y 67–182, on the channel floor. DC plugs need 90 behind the case | Far enough aft that the case can still slide 91 mm aft |
| T-tracks | 2 tracks, 200 apart, 600 long, front end at X 995 | |
| Bottom plate | 300 × 700 × 10 plywood | |
| Prop / pod | Ø150 prop, shaft 180 below the hull, 2° thrust tilt | From the earlier pod design |
| Motor mast | 3060, 60 side fore-aft, at **60 % along the pod** (X 508). NACA 0022 fairing (2 wall + 0.5 gap), 10 mm printed pod adapter, Ø16 cable duct. Top ply 220 × 160 × 12. Design load 40 kgf thrust | The fairing chord (182) must clear the prop; at the old 45 % it would hit it |
| Rudder blade | 120 deep, 110 chord, Ø15 316 stainless stock | No titanium |
| Prop wash | Cone from the Ø150 prop disk, **5° half-angle** (slider 0–12°) | Typical spread of a small prop's wash a few diameters back. The real jet necks in slightly just behind the prop, then spreads |
| Tow strap | 40 × 8 stainless (A4) flat bar on top of the plate, from X 110 to 180 aft of the transom. 3 × M8 through the plate | Keeps the bolts 40 mm clear of the rudder stock bushing at X 150 |
| Handles | Ø20 bar on two foot pads, 45 finger clearance. Bow handle at X 1180 on the deck. Mid handle centred at X 330 on the channel floor. 0.15 kg each | The bow deck is 464 wide at X 1180, so the 168 mm footprint fits with margin |
| Rider & rope | Gear (board + foil + wetsuit) 8 kg. Takeoff: 12 km/h, pull = 35 % of rider + gear weight, hands 100 above water. Foiling: 18 km/h, pull = weight ÷ foil L/D 10 + air drag, wing 200 below the surface, so hands ≈ 600 + 70 + 0.5 × 1800 = **1570 above water** | Typical numbers for a small foil board behind a tow. All sliders |
| Masses | Battery module (NANUK + pack) 12.5 kg, VESC box + DC leads 1.8 kg, pod 2.5 kg, rudder and servo 1 kg, tow strap + eye 0.5 kg, XPS 33 kg/m³, glass skin 0.8 kg/m² | |

## 2. Layout along the hull

```
X:   0        150         330 350    508 515                   990 1000         1300
     |transom  |rudder      |   |prop  |mast|---- NANUK 925 -------|  |widest 580    |bow
     |<-------- channel 1000, open aft, floor 50 above bottom ------->|
     |<- plate 300 × 700 (under) ->|                                 |<- rocker 150 ->|
tow eye 180 aft of transom, on a strap bolted to the plate from X 20–110
VESC box X 150–330 on the floor, starboard of the servo box (Y 67–182) · DC plugs on the case's aft wall
mast: well X 449–549 through sheet 1 + bottom plate · top ply X 398–618 recessed in the floor · fairing X 385–566
handles: mid 246–414 lengthwise on the channel floor · bow across the deck at X 1180
```

## 3. Results for the default (200 thick, 50 floor)

| | |
| --- | --- |
| Volume, gross / with channel removed | 116.7 L / **64.6 L** |
| Total mass | **24.9 kg**: foam 2.1, skin 1.7, plate 1.4, **battery module 12.5**, pod 2.5, **mast 1.1** (extrusion 0.26, printed fairing + pod adapter 0.32, cassette 0.29, top ply 0.19), **VESC box 1.8**, rudder 1.0, tow strap 0.5, handles 0.3 |
| Hull without the battery module | **12.4 kg**, CG X 441 |
| CG | X 597 (46 % of length from the stern), **Z 77** above the bottom |
| Carrying by both handles | **7.8 kg on the bow handle, 16.9 kg on the mid handle**. Battery out: 1.6 / 10.6 |
| Draft at rest | **29 mm at the transom**, 55 at the rocker start, 1.5° bow down |
| Channel floor | 21 mm above the waterline at rest: **dry** |
| Reserve buoyancy | 40 L. Floats 2.6× its own weight, even with the open channel flooded |
| Case | Sticks up **39 mm** above the deck at its front. The **lid seam is 16 mm below the deck** |
| Case lift when submerged | 27 L case − 12.5 kg = **14.5 kgf up**. The retention must hold this, plus slamming and capsize loads |
| Thinnest channel wall | **32 mm at X 1000** (35 next to the case). The NANUK is 23 mm wider than the Storm |
| Case slide room on the tracks | 5 mm forward, **91 mm aft** (the mid handle is the aft stop). Fully aft moves the CG to X 552, draft 39, 0.4° bow down |
| VESC box | X 150–330. Phase leads ≈ 450 mm from the pod + slack. 185 mm from the box to the case's DC plugs |
| Rudder vs prop wash | Blade bottom Z −123. At the stock the 5° wash cone has spread to r ≈ 92, top edge ≈ Z −94, so the **lower 29 mm (24 %) of the blade is in the wash**. Spread 3° → 21 mm, 8° → 39 mm, 0° (laser) → 11 mm |
| Rudder stock bending | ~21 Nm at the hull → 63 MPa in the Ø15 316 stock. Safety factor 4.8 |

## 4. 200 vs 150 thick, 50 vs 100 floor

| Thickness / floor | XPS sheets | Net vol. | Mass | Reserve (× weight) | Floor above WL | Case above deck | Lid seam vs deck | Thinnest wall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **200 / 50** | 4 | 64.6 L | 24.7 kg | 1.6× | 21 | +39 | 16 below | 32 |
| 200 / 100 | 4 | 84.0 L | 25.4 kg | 2.3× | 69 | +89 | 34 above | 55 |
| 150 / 50 | 3 | 52.0 L | 24.1 kg | 1.2× | 21 | +89 | 34 above | 40 |
| 150 / 100 | 3 | 71.4 L | 24.8 kg | 1.9× | 69 | +139 | 84 above | 57 |

**Recommendation: 200 thick with a 50 mm floor.**
- Keeps the case low: CG lower and less windage. The case sits about 80 % inside the hull, so it is protected when the craft flips.
- It also has the most buoyancy around the case.
- The channel is simply sheets 2–4 cut straight through, and sheet 1 is the floor. That makes the stack easy to glue.

150 / 50 also works. It is lighter on foam, but the case sticks up 89 mm and reserve buoyancy drops to 1.2×. 100 mm floors raise the case for no real gain, because the 50 mm floor already sits dry at rest.

## 5. Recommendations

**Bottom plate**
- Use **birch or marine plywood (WBP / BFU-100), 9–12 mm**.
- Saturate it with epoxy and glass over it as part of the bottom skin. About 1.4 kg at 300 × 700 × 10.
- For bolts: drill oversize, fill with thickened epoxy, then redrill ("pot and redrill"). Fit stainless T-nuts or threaded inserts.
- Not recommended:
  - **Aluminium**: heavy, bonds poorly to epoxy, galvanic corrosion.
  - **HDPE**: can't be glued.
  - **G10 / FR4**: strongest, but expensive and hard to machine by hand.
- Mount the pod, tow strap and rudder bushing to it. The tow load then goes straight into the motor mount and doesn't peel the foam.

**Tow eye on the plate**
- **40 × 8 A4 stainless flat bar**, lying on top of the plate in a slot routed into sheet 1, from X 110 out through the transom about 10–18 mm above the bottom. End rounded, with a welded or bolted eye (or a 10 mm hole for a shackle) about 180 aft.
- **3 × M8 A4 bolts** at X 20 / 57 / 95, straight through the plate, with large washers or a 3 mm stainless backing strip underneath and nyloc nuts on top. Pot the holes in epoxy.
- The pull is in shear on the bolts and spread along the plate, which already carries the pod. Keep the strap's forward end ≥ 10 mm clear of the rudder bushing (warning in the viewer).
- Seal where the strap exits the transom with thickened epoxy and glass over it.
- Consider extending the plate to ~X 1000 (whole channel, +0.6 kg). The T-tracks can then be bolted through the 50 mm floor into it, using potted sleeves. XPS alone won't hold track screws.
  - If you keep it at 700, glass a ply strip under each track forward of X 700.

**Thin wall at X 1000**
- The narrowing bottom squeezes the wall at floor level near the front of the channel.
- With the 386 channel for the NANUK it is **32 mm at X 1000**: too thin for foam alone.
- Moving the "bottom = deck" point from X 650 to **X 750** gives 51 mm. X 850 gives 76 mm next to the case (57 at the transom). Either way you also gain 2–4 L forward.
- Alternatively, end the channel at X 960 (45 mm wall; the case moves 40 mm aft).

**Case fit**
- The case is a removable module: lift it out before opening it. Nothing needs to open in the hull.
- With the lid seam 16 mm below the deck, the channel walls hide the NANUK's side handle. Add a **lift strap** (webbing loop on the lid) or a finger pocket in the wall.
- Or make the track brackets about **21 mm tall**. The seam then sits level with the deck and the case stands 55 mm proud.

**Rudder**
- With the wash modelled as a cone, a 120 blade **does reach the wash**: about 29 mm (24 % of the blade). That part sits in the outer edge, where the flow is weaker than the core, so idle steering works but is soft.
- That's fine for slow return and follow-me. The blade is printed, so a **150 deep** test blade is cheap: 59 mm (39 %) in the wash, bending 32 Nm → 97 MPa in the Ø15 316 stock (safety factor 3.1, still fine).
- Only go to ~170–185 deep if you want hard steering at idle. Then use a **Ø16 316** stock (safety factor 2.6 at 180 deep; a 16×24×4 seal is also in stock).
- The trunk rises about **70 mm above the channel floor**, printed as part of the servo box (a separate printed tube goes through the hull below it). One bushing sits in the bottom plate, the other at the top of the trunk, so they are ≈100 mm apart rather than only 60 mm (floor + plate).
- The servo box is **printed PETG** with the servo mount and upper trunk built in, and **sealed**: the DS51150 is only IP66 (splash), and the boogie can flip or submarine. Servo, push rod, tiller and hard stops all sit inside it. The only moving seal is an FKM 15×28×7 lip seal on the stock at the top of the trunk. The servo lead leaves through an IP68 gland to the VESC box.
- The servo box spans about X 35–195 (servo 75 mm aft of the stock; [3D assembly](https://sebmh.github.io/tow-boogie-v2/servo-box.html)). The VESC box sits beside it to starboard (X 150–330), so the case keeps 91 mm of slide.

**Prop at 350**
- Matches the foil.zone boats (340–400 from the transom).
- Seal the mast cassette and cable gland airtight. Air drawn down through the hull ahead of the prop makes it ventilate.
- Keep the mast fairing's leading edge (X 566) under the wetted bottom at takeoff (see 6.2). At 180 deep it is well aft of the spray root; at 300 deep it would be in open water.

**Motor mast: aluminium extrusion in a swappable printed cassette (yes, this makes sense)**
- **Use 30×60 with the 60 side fore-aft.** At a 40 kgf design thrust it sees ~10 MPa: safety factor ~11 and 0.05 mm deflection. 30×30 works too (SF ~3, 0.4 mm), but the single top bolt bears twice the load and the fairing barely gets smaller (166 vs 182 chord).
- **Cut length 166 mm** (38 in the cassette + 127 below the hull), M8 tapped both ends. myaluprofil.de cuts to length and taps (+4 EUR per end on 3060). Order a spare.
- **Top: 2 × M8 × 25 low-head A4 (DIN 7984)** in 6 mm counterbores in the cassette top, down into the two 3060 bores, with bonded seal washers. **Bottom:** the two lower bores take the pod clamp through a 10 mm printed adapter.
- **Mast well + printed cassette.** The well is 100 × 85 × 50 deep through sheet 1 + bottom plate: cut 106 × 91, lined with 3 mm of thickened epoxy bedded around a taped dummy. The PETG cassette (≈285 g) fills it, with a pocket for the extrusion (3 mm wall) and the cable channel aft. Its 12 mm × 5 mm flange sits in a 6 mm rebate in the top ply on a 1 mm neoprene gasket, held by 6 × M5 into potted inserts. Never glue it: angled cassettes (10/20/30°) give the pinned-pod test, and a capstan or [gear turret](tow-boogie-v2-gear-turret.md) cassette fits the same well.
- **Top ply 220 × 160 × 12**, recessed flush into the channel floor between the T-tracks. It spreads the load into the foam (0.05 MPa) and carries the cassette flange.
- **Fairing: NACA 0022, chord 182, 40 thick**, slid up to the hull. A thick, short section suits a 127 mm span and hides the cable duct. At ~11 N drag at 18 km/h it costs little. Because of that chord the mast sits at **60 % along the pod** (X 508). Further aft, the fairing runs into the prop; the viewer warns.
- **Cassette depth vs couple.** With a 50 mm floor the extrusion is only 38 deep in the cassette, so the bottom and top plies take a ~1.8 kN couple at 40 kgf through the cassette and the liner. That's fine if both plies are bonded and glassed in. The extrusion bears 7.2 / 4.9 MPa on the PETG (bottom / top); the viewer warns above 15. If you want more margin, keep the floor 100 thick just around the mast: the couple drops to 0.8 kN.
- **Seal everything airtight**: bolts, gland and the cassette gasket. Any air path down the well ventilates the prop at takeoff.
- **Tef-Gel or Duralac** on every A4 bolt into aluminium (salt water corrosion).
- The 3D view (layer "Motor mast…") and the **Motor mast detail** drawing show all of this, and the left panel has a "Motor mast" slider group.

**CG and trim**
- At rest the CG is X 598. Sliding the case 91 mm aft (to the mid handle) moves it to X 552, trim 0.4° bow down. The draft at the transom then becomes 39 mm, leaving the floor 11 mm above the waterline.
- Start with the case forward. Slide it aft if the bow ploughs or steers on the rocker.

**Handles**
- The bow handle sits across the deck at X 1180, so you can lift the bow square to the hull. The mid handle runs lengthwise on the channel floor at X 330, between the servo box (ends at X 195) and the battery case (rear at X 515). The VESC box is beside it to starboard, with 50+ mm finger room.
- Lifted by both, the mid handle carries two thirds of the weight because the CG (X 598) is much closer to it. With the battery out the hull is 12.2 kg: 1.6 on the bow handle, 10.6 on the mid.
- Bolt both through the deck/floor into a glued-in plywood pad (or into the bottom plate for the mid handle). Don't trust foam alone.
- The mid handle sets how far aft the case can slide (91 mm). If you need more, move the handle aft (watch the finger room by the VESC box).

## 6. Towing simulation (calm sea, rough)

> The tables in 6–6.2 were computed with the Storm iM2300 (24.0 kg). With the NANUK module and the VESC box at the defaults (24.7 kg, CG X 598), the running trim is about 0.2° higher: **4.8° at takeoff, 2.6° foiling**, with wetted lengths 855 / 982. The trends are the same, and the viewer always shows the current values.

The viewer now has a **Takeoff / Foiling** switch above the 3D view, a **Tow** view showing the whole rope and rider to scale, and two new drawings (towing geometry and forces on the craft). The craft is drawn at its running trim with the water level.

**How it works**
- The rider sets the rope pull (see assumptions) and the rope runs straight from the hands to the tow eye.
- The hull is solved as a flat planing plate (Savitsky): it finds the trim, draft and thrust that balance weight, planing lift, rope pull, thrust and drag, and the pitch moments about the CG.
- Thrust acts along the pod, 180 below the hull, tilted 2°. Pod, mast fairing and rudder drag each act at their own depth.
- The working prop also sucks on the bottom ahead of it and pushes up behind it (see 6.2).

**Results at the defaults (6 m rope, 70 kg rider)**

| | Takeoff, 12 km/h | Foiling, 18 km/h |
| --- | --- | --- |
| Rope pull | **27 kgf** | **8.6 kgf** |
| Hands above water | 100 | 1570 |
| Rope angle to water / to keel | **1.6°** / 6.2° | **15.6°** / 18.1° |
| Pull back / up | 27.3 / 0.8 kgf | 8.3 / 2.3 kgf |
| Pitch moment, rope / thrust / prop suction | −40 / +75 / −15 N·m | −26 / +34 / −10 N·m |
| Running trim (without rider) | **4.6°** (4.2°) | **2.5°** (3.0°) |
| Wetted length | 869 | 1004 (just reaches the rocker) |
| Thrust needed (without rider) | **31 kgf** (4.1) | **14 kgf** (5.9) |
| Thrust power / battery (≈50 % efficiency) | ~1.0 / 2.0 kW | ~0.69 / 1.4 kW |

**What it tells you**
- **Takeoff sets the thrust.** Almost all of the 31 kgf is the rider; the hull alone needs 4.1 kgf (incl. the mast fairing). Takeoff is short, but the pod must deliver ~30 kgf of static-ish thrust.
- **At takeoff the rope is flat**, so it only pulls back. Its bow-down moment (the eye is low) is beaten by the thrust line 180 below the hull, which pushes the bow up. Net: the bow rises a little (4.2° → 4.6°).
- **Foiling lifts the rope.** With hands 1.57 m up, the rope comes down at 15.6° on 6 m. That pulls the stern up and the bow down, so trim drops to 2.5° and the wetted bottom (1004) just reaches the rocker start.
- **Rope length matters most when foiling:**

  | Rope | Foiling rope angle | Foiling trim | Wetted length |
  | --- | --- | --- | --- |
  | 3 m | 32° | 2.0° | 1244 (into the rocker) |
  | 4 m | 24° | 2.2° | 1116 (into the rocker) |
  | **6 m** | **15.6°** | **2.5°** | **1004** (at the rocker) |
  | 9 m | 10° | 2.7° | 940 |
  | 12 m | 7.7° | 2.8° | 910 |

  Keep the rope at **6 m or longer**. Shorter ropes pull the bow down onto the rocker.
- **Sliding the battery aft helps.** Fully aft (CG X 554) gives 5.3° / 2.7° trim and 718 / 883 wetted, clear of the rocker.
- **The eye runs 39–72 mm below calm-water level**, but the water behind the transom is lower still (see 6.1), so it stays just above the running surface.
- Heavier rider (90 kg): 34 kgf at takeoff, ~38 kgf thrust.

**Not modelled:** waves and porpoising, yaw from a rope pulling off-centre (turns), wind drag on the craft, spray, and the extra lift of the rocker once it gets wet. Use it to compare variants, not as absolute numbers.

### 6.1 Running water surface (wake)

At speed the water is no longer flat. The viewer now shows the **running water surface** in Takeoff and Foiling instead of the calm level:
- a **hollow** right behind the transom, where the water leaves the flat bottom and drops further
- the **stern wave** (rooster-tail hump) further back
- the diverging side waves (3D **Wake** view)

**How it's computed**
- The planing load is spread as a pressure patch over the wetted bottom (stagnation peak near the spray root, hydrostatic part under the transom), sized so it carries exactly the Savitsky lift.
- The water surface comes from linear free-surface wave theory for that moving pressure patch, solved with an FFT on a 32 × 8 m grid in ~50 ms.
- Under the hull the water is held at the bottom. Beside the wetted length it drops away from the hard chines.
- Cross-checked against the Savitsky & Morabito (2010) wake formula. It agreed on the hollow (within ~15 %); the crest differs. That formula is only fitted for faster boats (Cv 4–8).

**Results at the defaults (6 m rope)**

| | Takeoff, 12 km/h | Foiling, 18 km/h |
| --- | --- | --- |
| Water leaving the transom | −66 mm | −45 mm |
| Transom hollow | **−76 mm**, 0.2 m aft | **−51 mm**, 0.4 m aft |
| Back to calm level | 1.0 m aft | 1.5 m aft |
| Stern wave crest | **+32 mm**, 1.45 m aft | **+19 mm**, 2.2 m aft |
| Tow eye above running surface | +7 mm | +12 mm |
| Rope | **in the water 0.5–2.8 m aft** (up to 67 mm deep) | clears by ≥ 12 mm |

**What it tells you**
- **Slower = bigger wake.** Takeoff (Cv 1.4) is the worst case: a deep hollow and a steep stern wave. Foiling is flatter and longer.
- **The eye sits in the hollow**, just above the water, so the strap runs mostly dry.
- **At takeoff the near-flat rope runs through the stern wave.** Expect spray and a little drag until you're up. Rope length doesn't fix it (3 m: 0.6–1.7 m wet). Clearing it would need the eye ~80 mm higher (a short pylon). Probably not worth it for a few seconds per start.
- **Foiling**: the rope is steep enough to clear the wake at any length from 3 to 12 m.

**Limits**: linear theory (small waves), calm sea, steady speed, no spray sheet or breaking, straight rope (no sag). Expect roughly ±40 mm. Good for comparing variants, not exact heights.

Sources: Savitsky & Morabito, *Surface wave contours associated with the forebody wake of stepped planing hulls*, Marine Technology 47(1), 2010. Gray-Stephens, Tezdogan & Day, *Experimental measurement of the nearfield longitudinal wake profiles of a high-speed prismatic planing hull*, Ship Technology Research 68(2), 2021 (finds Savitsky's equations less reliable at low speed).

### 6.2 Prop position and depth

**Why they barely changed anything before**
- The thrust runs almost parallel to the bottom. Sliding the prop fore/aft slides the thrust along its own line, so its pitch moment hardly changes. That part of the math was right. The small effect you saw came mostly from the pod's 2.5 kg moving the CG.
- Depth sets the thrust lever, so it already mattered at takeoff (~+1° trim per 50 mm deeper). When foiling the thrust is only 13 kgf, so it mattered little there.
- **What was missing:** the prop's effect on the hull. A working prop sucks water in, which lowers the pressure on the bottom ahead of it and raises it between the prop and the transom. Ships call this thrust deduction. This is what makes fore/aft position matter.

**What changed in the model**
- **Prop suction on the bottom:** actuator-disk (momentum) theory. Outside its jet, the prop acts like a sink drawing in water. The flat bottom acts as a wall, and the pressure is summed over the wetted bottom only.
  - At default takeoff: **−5 kgf of suction** centred 585 from the transom and **+3.6 kgf of push** centred 170 from the transom.
  - That makes a **14 N·m bow-down** couple (thrust gives +75).
- **Fin drag split:** pod, mast fairing (at mid-span) and rudder drag each act at their own height and position. Before, they were lumped at 70 % of the shaft depth.
- **Ventilation check:** the mast fairing's leading edge must sit under the wetted bottom (aft of the spray root). Otherwise it pierces open water and can feed air down to the prop. The viewer also reports the prop top's depth under the running water surface.

**Prop position (shaft 180)**

| Prop X | Takeoff trim / wetted | Foiling trim / wetted | Suction moment (takeoff) |
| --- | --- | --- | --- |
| 200 | 5.6° / 753 | 2.8° / 898 | −3 N·m |
| 280 | 5.0° / 818 | 2.6° / 957 | −10 N·m |
| **350** | **4.6° / 869** | **2.5° / 1004** | **−14 N·m** |
| 450 | 4.2° / 924 | 2.3° / 1062 | −18 N·m |
| 550 | 3.9° / 953 | 2.2° / 1109 | −20 N·m |

Before: 220 → 650 only moved takeoff trim from 5.2° to 4.9°. Now 200 → 550 moves it from **5.6° to 3.9°** (with the 3060 mast and fairing).

**Pod depth (prop X 350)**

| Shaft below hull | Takeoff trim / wetted | Foiling trim / wetted | Mast fairing at takeoff |
| --- | --- | --- | --- |
| 130 | 3.7° / 1133 (into the rocker) | 2.4° / 1101 | sealed |
| **180** | **4.6° / 869** | **2.5° / 1004** | **sealed, 303 mm under** |
| 250 | 6.1° / 572 | 2.7° / 888 | sealed |
| 300 | 7.3° / 414 | 2.9° / 818 | **152 mm in open water** |

**What it tells you**
- **Prop further aft → more bow-up.** The suction then acts nearer the transom and the overpressure patch behind the prop shrinks. Prop forward pulls the bow down.
- **Shallower → stronger suction and a shorter thrust lever**, so both effects trim the bow down. At 130 the bottom runs onto the rocker at takeoff.
- **Deeper → more bow-up at takeoff, but it can unseal the mast.** At 300 the wetted bottom at takeoff is only 414 mm, so the fairing's front runs in open water. That's a ventilation risk just when you need full thrust.
- **350 / 180 is a sound middle.** If the bow runs low when foiling, first slide the battery aft. Moving the pod aft to ~280 also works (+0.4° takeoff, foiling wetted 957). Keep the rudder in the jet if you do.

**Limits:** linear theory, and takeoff is heavily loaded (the prop adds ~1.7 m/s to a 3.3 m/s flow). The wall model ignores that the bottom ends at the chines and transom. Treat the suction numbers as **±50 %**: right direction and size, not exact.

## 7. Cutting the XPS stack

- 4 × 50 mm sheets:

  | Sheet | Z range | Notes |
  | --- | --- | --- |
  | 1 | 0–50 | Channel floor and bottom plate pocket |
  | 2 | 50–100 | |
  | 3 | 100–150 | |
  | 4 | 150–200 | Planed to the deck slope: 25 thick at the stern, 50 at the bow |
- The **Offsets** tab gives, every 50 mm along X:
  - deck width and bottom width
  - rocker height and deck height
  - full width at **Z 50 / 100 / 150**, i.e. each sheet joint
  - side flare and channel width
- **Copy as CSV** puts it in a spreadsheet.
- Cut each sheet to the wider of its two joint outlines, glue the stack, then sand down to the lines:
  - the dashed layer lines in the drawings
  - the joint widths from the offsets table
- At the bow, rocker removes sheet 1 forward of about X 1165 and sheet 2 forward of about X 1245. Only sheet 4 reaches the tip.
- Cut the channel through sheets 2–4 **before** gluing.
- Route the plate pocket into the underside of sheet 1.

## 8. Using the viewer

- **Left panel**: every dimension is a slider plus a number box.
  - Quick buttons switch thickness between 150 and 200 and the floor between 50 and 100.
  - Changes are saved in the browser. **Copy params** copies them as JSON.
  - **Case** buttons load the NANUK 925 or the old Storm iM2300 dimensions. The **VESC box** group sets its size and position.
- **3D tab**: views (perspective, bow, under, **wake**, side, **tow**, top, bottom, front, rear), **At rest / Takeoff / Foiling**, solid or X-ray, and toggles for each part.
- **Drawings tab**: side profile, the **motor mast detail** (side section, fairing section A–A, top ply from above), plan view and body plan with dimensions, waterline at rest, CG and the 50 mm layer joints. Plus the **towing geometry** (rope and rider to scale), **forces on the craft** at takeoff and foiling, and the **running water surface** behind the craft (heights exaggerated).
- **Offsets tab**: the cutting table above.
- **Parts & build list tab**: key build dimensions, then every part grouped as hull, drive & mast, rudder, battery module, VESC box & wiring, and fittings. Each row shows size, quantity, rough SEK, status (buy / make / print / have / check / decide / quote) and a shop link where verified. Tick what you've got (saved in the browser); the total shows what's left to buy. **Copy Markdown / CSV** exports it.
- **Right panel**: volume, weight breakdown (also without the battery), float at rest, case fit and lift, VESC box, walls, the **towing & wake table** and rudder check. Warnings show in orange.
- **Tow rope & rider** sliders (left): rope length, rider mass and height, board, mast, speeds, takeoff pull and foil L/D.
