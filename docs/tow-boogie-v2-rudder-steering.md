# Tow Boogie V2: single 65161 + rudder (secondary concept)

This concept reuses the current 65161 and the 75200 VESC (now in its own VESC box beside the NANUK battery module), and adds a servo-driven spade rudder. The servo sits in a **sealed servo box** (section 3a, item 5). The key idea is to put the rudder **in the prop's slipstream, just behind the prop**. That is the one thing the failed attempts on foil.zone didn't do.

> **Current design (viewer defaults):** Ø15 **316 (A4) stainless** stock at X 150 (no titanium), blade 110 chord × 120 deep, prop at X 350. Servo, push rod and tiller sit in a sealed box at X 35–195 on the channel floor. Sections 1–3 are the original study (stock at X ≈ 265, 220-deep blade). Where they differ, the viewer and the [hull concept note](tow-boogie-v2-hull-concept.md) win.

## 1. What others found on foil.zone

| Builder | Setup | Result | Lesson |
|---|---|---|---|
| **Etiennebzh** ([26351/1](https://foil.zone/t/26351/1)) | Zerotow hull, single 70165, **Nelo surfski carbon rudder behind the prop**, 70 kg servo with push-rods, BREmote V2 | ✅ **Works.** 4 h sessions with an 88 kg rider. | Prop moved 7 cm forward to make room. The first rudder was **too big** (heavy list, bad take-off), so he cut it down. It needs about 10° of constant trim, plus 2 kg of ballast to starboard. |
| **Strongarm** ([18950/6](https://foil.zone/t/18950/6), [/16](https://foil.zone/t/18950/16)) | Stern rudder **80 × 50 mm (~40 cm²)**, RC servo with 3:1 printed gears | ❌ 50 m+ turning circle, "plows forward". 100 m+ with the rudder on the pod. | The blade was tiny and **outside the prop wash**. It broke when the rope tangled under throttle. |
| **Toto44** ([11848/13](https://foil.zone/t/11848/13), [11059/159](https://foil.zone/t/11059/159)) | Rudder behind a 56114 pod | ⚠️ "So-so" steering; the rudder made torque roll worse. | "If it would be right behind the prop, it should work fine." He moved it off the centreline. |
| **freefoil** ([19048/30](https://foil.zone/t/19048/30)) | Servo + rudder | ⚠️ Brings the board back, but caused **cavitation** and **doesn't always centre**. | Watch ventilation and the rudder's balance (section 3). |
| **mark, "Tow Bogan"** ([24017/5](https://foil.zone/t/24017/5), [/37](https://foil.zone/t/24017/37)) | Rudders at 45° behind twin inline props | ⚠️ 25–50 m turning circle. | He is now building a **manual twin-rope rudder** steered from the tow handle. |
| **Grbndd** ([25468/29](https://foil.zone/t/25468/29), [/36](https://foil.zone/t/25468/36)) | 60 kg servo with the **horn directly on the rudder** | ❌ "Too flimsy", so he switched to dual motors. | The servo shaft must never carry the rudder loads. HOF: put the stock near the centre of pressure ([/42](https://foil.zone/t/25468/42)). |
| **ScotY** ([18950/13](https://foil.zone/t/18950/13)) | Comment | | A flat-bottom board may need a keel for a rudder to bite. |

Strongarm's rudder was about 1/5 of a sensible size and sat in dead water. Etienne's is the only one placed right behind the prop, and it is the only one with a working result.

## 2. Why placement in the slipstream matters (rough numbers)

Side force: `L = ½ · ρ · V² · A · CL`.

| Case | Inflow V | Area A | Side force | Yaw moment about CoG (arm ~0.4 m) |
|---|---|---|---|---|
| Strongarm-style: 40 cm², out of the wash, 5 m/s | 5 m/s | 0.004 m² | ~45 N | ~18 Nm |
| **This concept: 200 cm² in the jet, under tow** | ~7–8 m/s (jet) | 0.020 m² | ~450–600 N | ~180–240 Nm |
| **This concept: standstill, ~100 N of thrust** | ~3.5 m/s (jet only) | ~0.012 m² in the jet | ~75 N | ~30 Nm |

- **Assumptions:** CL ≈ 0.9–1.0 at 25–30°; jet speed from simple momentum theory for a ~140 mm prop. These are estimates.
- **About 10× more authority** than Strongarm's test.
- **It works from standstill.** A short burst of throttle with full rudder kicks the stern round, the way a single-screw ship turns. A rudder outside the jet can't do this.

## 3. Rudder design

```
SIDE VIEW (stern on the left; X measured from the transom; Z below the hull bottom)

                 sealed servo box
  tow bar          [S]═rod═╗ tiller arm
   o──┐           ┌────────╫────────────────────────────── deck  Z=+200
      │ transom   │        ║ stock in trunk (2 bushings)
      └───────────┴────────╫─────────────────┬──────────── hull bottom  Z=0
                      ┌────╨─────┐           │ strut
                      │  blade   │  gap      │
                      │ ~90–140  │ 40–60  ╪══╧════╗ pod
                      │  chord   │  mm   ╪ prop Ø~140, centre Z=-180
                      └──────────┘       ╪
  X:   0             ~180  ~265  ~290   ~340     ~400–500
```

**Position**
- Leading edge **40–60 mm behind the prop blades** (about 0.3–0.4 D). This avoids prop-wash ventilation and leaves room for weed.
- Keep it **at least 150 mm forward of the transom**, so the air pocket behind the transom can't feed down the blade.
- Centreline. Handle torque steer with a trim tab (section 5), not by offsetting the rudder.

**Size (first blade)**
- A plain **rectangular blade, about 110 mm chord × 220 mm deep (~240 cm²)**, running from the hull bottom down to roughly the shaft line + 0.3 D. That covers the upper ~80 % of the jet.
- Start deliberately big, then **print smaller blades (about 190 and 140 cm²)** instead of cutting one down. Etienne had to shrink his. See section 3b.

**Balance**
- Stock at **18–20 % of chord** from the leading edge. Underbalanced like this, the rudder **self-centres**, which avoids freefoil's centring problem and makes failsafe safe.
- It also cuts servo torque by about 60 % compared with a stock at the leading edge.
- **Never go past ~25 %.** An overbalanced rudder snaps to full lock by itself. (Explained in section 3b.)

**Section and seal**
- Test blades: **3D-printed PETG/ASA with carbon rods** (section 3b). Final blade: the best printed one, or 10 mm G10 with 3 mm cheeks to fill the 16 mm fork.
- Round the leading edge and taper the last 30 % to a 1–2 mm trailing edge.
- The top edge sits **≤ 3 mm below the hull bottom**. A tight gap stops air being sucked down (freefoil's cavitation).

**Throw**
- ±35°. Low-aspect blades stall beyond that.
- Hard stops at about ±38° on the tiller, not in the servo.

**Stock and trunk** (build details in section 3a)
- **Ø15 solid 316 (A4) stainless**: drawn h9 bar, so it runs true in the bushings and the lip seal. No titanium.
- Load check for the current 120-deep blade: ~21 Nm at the hull bottom → ~63 MPa in Ø15, safety factor ~4.8. A 150-deep blade gives ~97 MPa (×3.1). A 180-deep blade needs Ø16. The original 220-deep blade (~70 Nm) would need Ø20.
- Use a **3D-printed trunk** in two PETG parts: a lower tube through the bottom plate and channel floor (bottom bushing), and an upper trunk printed into the servo box (top bushing + lip seal), ~100 mm+ apart.
- **Flanged polymer bushings, not ball bearings.** The stock only swings ±35°, slowly. Ball bearings rust in brackish water, grind on sand and need their own seals; iglidur bushings don't corrode and run dry.
- With the 120-deep blade the bottom bushing takes about 550 N and the top about 210 N (estimate).

**Blade mount**
- The printed blade is **bolted solid into a fork** on the bottom of the stock with 2× M6 A4 bolts, so swapping blades takes a minute.
- **No kick-up:** rope snags and weed are rare, so a breakaway isn't worth the complexity. Keep a spare blade in the bag.
- Use a **floating tow rope** so a slack line stays at the surface when the boogie comes back.

## 3a. Construction

**See it in 3D:** [servo box & rudder trunk](https://sebmh.github.io/tow-boogie-v2/servo-box.html): exploded view, section cut, steering slider and order list.

```
SECTION THROUGH THE STOCK (side view, bow to the LEFT)

        M5 cross-bolt (drive)   M6 pinch bolt (no play)
              ┌──┴─────────┴──┐
              │  tiller hub    │═══════ arm 35 mm → M5 rod end → servo
              └──────┬────────┘ ═══ tail → rubber hard stops ±38°
   PTFE washer  ═════╪═════
box floor   ▓▓▓▓▓┌───┤ ├───┐▓▓▓▓▓  top bushing + FKM lip seal at the top of the upper trunk, printed into the servo box
                 │   │ │   │
   XPS foam      │   │ │   │  PRINTED LOWER TUBE (PETG), bedded in thickened epoxy; bore packed with marine grease
                 │   │ │   │  Ø15 stock with ~1 mm clearance in the bore
bottom plate ▓▓▓▓└───┤ ├───┘▓▓▓▓  bottom bushing (flange flush) + 3 mm G10 doubler on top of the ply, glassed over
═════════════════════│ │═══════════════════  hull bottom
            3 mm gap │ │
          ┌──────────┤ ├─────────────────┐  FORK: 2× 4 mm 316 plates welded either
          │ blade    │ │  ○ M6      ○ M6  │  side of the stock end; 16 mm gap,
          │ nose     └┬┘                  │  ~45 mm tall, ~80 mm long
          │           ┆                   │
          │           ┆  printed blade:   │  nose ahead of the stock sets the
          │           ┆  16 mm root,      │  balance (section 3b)
          │           ┆  2× Ø6–8 carbon   │
          └───────────┆───────────────────┘
          LE    stock axis               TE
```

**1. Printed servo box and trunk** (two PETG prints, both upright so the bores are round)
- **Servo box** (one print, floor down, no supports): walls, floor, servo mount, bolt-down flange and the **upper trunk**, rising ~70 mm from the floor. The upper trunk holds the top bushing and the lip-seal pocket. Because the trunk is part of the box, there is no trunk-to-box joint to seal.
- **Lower tube** (~60 mm: 10 mm bottom plate + 50 mm channel floor): bottom bushing seat at its lower end, a short spigot at the top that locates in a socket under the box floor. Water at that joint is outside the box, so it needs no seal.
- **Why two prints:** in one piece the box floor would need support under its whole area. Line the two up with the real stock through both while the epoxy cures.
- **Load path:** the bottom bushing seat sits **inside the bottom plate and doubler**, which carry most of the load (~550 N), not the foam. The top bushing takes about a third (~210 N) through the box floor: give the lower tube a wide flange (~100 mm) bonded to the channel floor, and bolt the box down right next to the trunk. That is only a few MPa on the PETG.
- **Print only the box and tube.** The stock itself must stay metal (~60–100 MPa bending, more than a printed part can take).
- **Material:** PETG, white or light grey: it softens at ~75–80 °C and a dark box gets hot in the sun. ASA if you want it to last more seasons in UV. Not PLA: it creeps.
- **Strength settings:** 4–6 walls, 100 % infill around the bushing seats and servo mount. Print slightly hot and slow so the layers fuse watertight.
- **Bore:** about 17 mm (clearance). Bushing seats at both ends, 0.1–0.2 mm oversize, glued in with epoxy. Bushing: igus iglidur G **GFM-1517-17** (15 mm bore, 17 mm outside, 23 mm flange, 17 mm long, 1 mm flange), so print the seats ~17.1–17.2 mm.
- **Top:** a pocket above the top bushing for the **FKM 15×28×7 lip seal** (28 mm seat), lip facing down toward the water. The trunk floods to the waterline, and deeper when the boogie submarines or flips, so this seal is what keeps the servo box dry. It is the **only moving seal** into the box. Make the pocket 14 mm deep so a second seal can go above the first if it ever weeps. Pack with marine grease, polish the stock where the lip runs (fine wet-and-dry), and chamfer the stock end so it doesn't cut the lip on assembly.
- **Lower tube outside:** thin flanges or ribs where it passes the plywood plates, so it can't slide or twist, and the epoxy has something to grip.
- **Bonding:** sand the lower tube's outside and bed it in thickened epoxy (cabosil or microballoons) in an oversize hole. With the stock in, set it **square to the hull bottom** before the epoxy cures.
- **Sealing:** brush thin epoxy inside the lower tube's bore (keep it off the bushing seats) to seal layer gaps, so water can't wick into the foam.
- **Grease:** on assembly, fill the bore between the bushings with marine grease. It keeps sand out and slows water, but it washes out over time, so it is not the seal: the lip seal is. Repack each season.
- **Bottom plate:** bond a 3 mm G10 doubler (90 × 100 mm) on top of the bottom ply around the tube when you laminate the hull, stopping short of the tow strap. Glass over the bottom.

**2. Stock (Ø15 316 / A4, ~180 mm long)**
- **Vertical location:** the tiller hub sits on the top bushing (with a PTFE washer) so the stock can't drop. The fork sits under the bottom bushing so it can't rise. No shaft collars needed; set the 3 mm blade gap with the washer thickness.
- **Fork:** get a local welder or metal shop to TIG two 4 mm 316 plates either side of the stock end, set 16 mm apart with a spacer (the Ø15 stock sits in the gap with 0.5 mm each side). It's a small job. A **16 mm gap** fits stiff printed blades; a 10 mm G10 blade needs 3 mm cheeks bonded on.
- **No welder?** A quick test option is Etienne's exact rudder, the **Nelo anti-weed surfski rudder**: 175 × 150 mm carbon blade, 8 mm shaft. It has no kick-up and a much thinner shaft, so print the trunk for 8 mm.

**3. Tiller (connecting to the stock)**
- **Hub:** 8 mm 6082 aluminium flat bar, 40 mm wide, with a 15 mm bore.
- **Positive drive:** an **M5 A4 bolt through a 5.2 mm cross-hole in the stock** (drill press plus V-block). The torque can't slip. M5 rather than M6 so the hole doesn't take too much out of the Ø15 stock.
- **No play:** slit the hub and add an **M6 pinch bolt**.
- **Holes:** rod-end hole at 35 mm. The tail on the opposite side hits rubber hard stops at ±38°.
- The cross-hole is at the top of the stock, where bending is low, so it doesn't weaken anything important.

**4. Linkage (servo to stock)**

```
TOP VIEW inside the servo box (bow UP, rudder centred)

               ▯ rubber stop
      tail ━━━━━━━━━━◉━━━━━━━━━━━━━━●  ◉ Ø15 stock → 35 mm tiller arm → ● M5 rod end
               ▯ rubber stop        │
                                    │  M5 A4 rod, 75 mm between rod-end centres
                                    │  (lock nuts at both ends: unhook one end and turn it to trim centre)
               ┌───────────────┐    │
               │  SERVO     ◎━━━━━━━●  ◎ servo shaft → 25 mm horn → ● M5 rod end
               └───────────────┘
               long side across the boat, on printed towers, 75 mm aft of the stock
```

- At centre, **both arms point the same way (sideways) and the rod runs straight fore-aft**, at 90° to both arms. That puts the servo shaft 10 mm to starboard of the stock.
- The servo sits 75 mm aft of the stock, so the box stays short and the servo stays clear of the trunk and stops.
- The servo turns about ±53°, and the longer tiller arm turns that into ±35° of rudder: 1.4× the torque at centre, ~1.9–2× at full lock.
- **Why 35 mm, not 42 mm:** in this layout a 42 mm arm goes over centre before −35°, and 38 mm gets close (the rod pushes at only 23° to the horn). With 35 mm the rod pushes at ≥ 33° throughout ±35°.
- **Rod:** M5 A4 threaded rod with **M5 stainless rod ends (heim joints)**.
- **Use one rod, not two.** Two parallel rods only work with equal-length arms, which gives no torque gain. With 25 and 35 mm arms, two rods would fight each other and bind.
- **Adjustable length:** right-hand threads at both ends, each locked with an A4 lock nut. To trim centre, unbolt one rod end from its arm and turn it half a turn (0.4 mm). Left-hand M5 threaded rod is hard to find, so skip it.
- **Load:** ~1.0 kN in the rod with the servo at stall at ±35°, up to ~1.3 kN at the hard stops. The rod ends are rated well above that. An M4 rod with plastic ball links is too weak.
- **Servo horn:** the DS51150 has a large **18-tooth** spline, so use an 18T aluminium clamp horn (one comes with the servo). Bolt the rod end close to the horn face (short bolt, no overhang).

**5. Servo mount and sealed servo box**
- **Servo mount printed into the box:** two thick, ribbed towers for the servo's ear tabs, with brass heat-set inserts. Put the box's hold-down bolts right beside the mount and the trunk (through the floor into potted inserts in the channel floor, with bonded seal washers), so the rod load goes straight into the hull: 4× M6, two aft beside the servo towers, two forward just outside the tube flange. PETG creeps under constant load, so keep the plastic between servo and bolts short and chunky.
- Servo shaft parallel to the stock, with the horn and tiller arm at the same height.
- Arms perpendicular to the rod at centre.
- **Put it in a sealed box.** The DS51150 is only IP66 (splash-proof, not submersible), and the boogie can flip or submarine. The box (≈160 × 120 × 110, X 35–195 on the channel floor) holds the servo, horn, push rod, tiller and hard stops.
- **One moving seal only:** the lip seal on the stock at the top of the trunk (item 1). The stock turns slowly (±35°), so the seal lasts. The servo shaft stays inside the box and needs no seal.
- **Static seals:** a screw-down lid (removable for trimming the push rod) with silicone gasket cord in a groove and A4 screws in heat-set inserts, bonded seal washers on the hold-down bolts, and an IP68 gland for the servo lead, which runs to the BEC in the VESC box.
- **Box:** printed PETG, 4–5 walls, solid. Printed walls can weep along the layers: if the bath test shows water, sand the inside and coat it with epoxy (it won't stick to glossy PETG). Bed it on Sikaflex (scuff the base first). Keep it within Y ±60 so the VESC box fits beside it.
- Test with the lid off so you can watch it work. After a capsize, open the lid and check for water. If the seal weeps, fit the second seal.

**Build order**
1. Get the stock and welded fork made first, so the real stock can be used for alignment.
2. Print the servo box and lower tube. Test-fit both bushings and the stock through both parts: it should turn freely with no wobble.
3. Cut an oversize hole through the channel floor and bottom plate at X 150 (hole saw from both sides).
4. Wax the stock, fit the bushings, put the stock through the lower tube and the box (box sitting dry on the spigot), and bed the lower tube in thickened epoxy. Hold it square to the hull bottom with a square or a jig while it cures.
5. Glass over the bottom (the G10 doubler is already on the ply), then trim the bushing flange flush.
6. Pack the bore with marine grease, bed the servo box on Sikaflex and bolt it down, fit the lip seal, then the tiller (drill the cross-hole once the stock height is set), hard stops, servo and rod.
7. Close the lid and bath-test: hold the stern under water for a few minutes while moving the rudder, then open the box and check it is dry.

**Parts and links (what each piece looks like)**
- **The whole idea in miniature:** RC boat rudder with blade, stock and tiller arm: [AliExpress](https://www.aliexpress.com/item/1005006141424758.html). Ours is the same layout, scaled up.
- **Tiller:** same shape as this RC clamp tiller arm, [AliExpress](https://www.aliexpress.com/item/1005012256466756.html), but cut from 8 mm aluminium with a 15 mm bore. Full-size boats use the same part to connect an autopilot to the rudder: [Edson tiller arms](https://edsonmarine.com/shop/sailboat-steering/autopilot-tiller-arms/).
- **Rod ends:** 2× TESCUBAL CFX5-M5, stainless, M5 female thread: [Kullagergrossisten](https://kullagergrossisten.se/sv/products/tescubal-cfx5-m5-ledhuvuden).
- **Push rod:** M5 A4 threaded rod: [Rostfriskruv](https://rostfriskruv.se/maskinskruv/g%C3%A4ngst%C3%A5ng-mhgs-a4/m5), plus A4 lock nuts.
- **Servo horn:** the DS51150 comes with an 18T arm. Spare 18T metal horn: [AliExpress](https://www.aliexpress.com/item/1005009558512309.html).
- **Stock:** Ø15 316L (EN 1.4404) drawn h9 bar, 1 m: [Materialexperten](https://materialexperten.se/produkt/rostfri-rundstang-15-mm/).
- **Bushings:** 2× igus iglidur G GFM-1517-17 (15 mm bore, 17 mm outside, 23 mm flange): [igus](https://www.igus.co.uk/iglidur-ibh/flanged-bearings/product-details/iglidur-g-m?artnr=GFM-1517-17).
- **Lip seal:** FKM 15×28×7 radial shaft seal: [Kullagret](https://www.kullagret.com/category/fpm-radialtatningar).

## 3b. Printed test blades: balance and printing

Printing makes the blade the cheap variable, while the stock, fork, and bolts stay fixed.
- **Every blade shares the same root tab:** the 16 mm thick part that sits in the fork, with both bolt holes and a notch around the stock end.
- Below the tab, each print can change size and balance. Balance is set simply by how far the nose sticks out ahead of the stock.

**Balance and self-centring**

```
TOP VIEW of the blade at mid-depth. Water flows from the leading edge (LE) to the trailing edge (TE).
● = stock (the turning axis)   P = centre of pressure, where the water pushes (~25 % of chord)

               TE    ◄── water flow ──     LE
UNDERBALANCED  ═════════════════════P══●═════   stock ahead of P: the water pulls it straight
BALANCED       ═════════════════════●════════   P on the stock: no centring, it wanders
OVERBALANCED   ═════════════════●═══P════════   stock behind P: the water pushes it to full lock
```

- The water's sideways push acts at one point, P. At normal angles P is ~25 % of the chord behind the leading edge. Near stall it moves back to 35–40 %.
- "Balance" means the share of the blade that is ahead of the stock.
- **Underbalanced (15–22 %):** P trails behind the stock like a weathervane, so the rudder wants to go straight. The servo always pushes the same way, so linkage play doesn't rattle. If the rod or horn breaks, the rudder trails straight and the boogie keeps going straight.
- **Balanced (~25 %):** there is almost no force at small angles. Any play lets the rudder wander and flutter.
- **Overbalanced (> 25 %):** the water pushes the rudder further over. The servo has to hold it back all the time, and if anything breaks it slams to full lock. Because P moves aft as the angle grows, the load flips direction partway into a turn, so the servo hunts and buzzes.
- **The trade-off:** the further forward the stock, the stronger the centring and the higher the servo load. A stock at the leading edge (0 %, like a canoe rudder) needs roughly 2.5× the torque of 18 %.
- **Keep the blades rectangular** (straight leading edge). Sweep or taper moves P aft and makes the balance harder to judge. If you do try a swept blade, measure the balance on the chord ~40 % of the way down.
- Set the receiver failsafe to **centre**. A high-ratio servo may not back-drive when unpowered, so don't rely on the water to centre the rudder.

**Printing the blade**
- **A plain 10 mm solid PETG blade is not enough.** It would bend ~20 mm at the tip when the rider carves, and reach ~50 MPa at full lock, which is about where printed PETG breaks.
- **Thickness:** 16 mm at the root (fills the fork), tapering to ~10 mm at the tip. That's ~12–15 % of the chord, which is normal for a rudder.
- **Spar:** two **Ø6–8 mm pultruded carbon rods**, vertical, at about 30 % and 55 % of the chord. Run them from the top of the root tab to 40–60 mm above the tip, where the blade gets thin. Keep the bolt holes clear of them.
  - Print the channels 0.3 mm oversize and glue the rods in with epoxy.
  - With Ø8 rods, tip bend drops to ~2 mm and plastic stress to ~4–8 MPa (estimate).
- **Orientation:** print it **lying flat or on its edge, never standing up**. Standing up, the bending load pulls the layers apart and it snaps at a layer line.
- **Material:** PETG or ASA, with 100 % infill (or 6+ walls). Not PLA.
- **Bolt holes:** print them undersize and drill to size.
- **Finish:** sand to ~400 grit and round the leading edge. A 1–2 mm blunt trailing edge is fine.

**Suggested test series** (rectangular blades; "nose" is how far the leading edge sits ahead of the stock axis)

| Blade | Chord × depth | Area | Balance | Nose | Purpose |
|---|---|---|---|---|---|
| 1 | 110 × 220 mm | ~240 cm² | 18 % | 20 mm | Start big |
| 2 | 100 × 190 mm | ~190 cm² | 18 % | 18 mm | Less list and yaw at take-off |
| 3 | 90 × 160 mm | ~145 cm² | 18 % | 16 mm | Etienne-sized |
| 4, 5 | Best size | — | 12 % and 22 % | e.g. 12 and 22 mm on a 100 mm chord | Tune the balance |

- **Signs of too much balance** (stock too far back): the servo buzzes or hunts around centre, and the steering feels twitchy.
- **Signs of too little balance** (stock too far forward): the servo gets warm, and the rudder doesn't reach full lock at speed.

## 4. Drive and electronics

| Part | Choice | Notes |
|---|---|---|
| Servo | **DSServo DS51150 (12 V, 180° version)**: 150 kg·cm, about 14 Nm at 12 V, IP66, metal gears, 7.4–8.3 A stall. About 300–450 SEK on AliExpress, so **buy two** and keep one spare. | Premium alternative: **Savox SW-2290SG**: 6.9 Nm at 8.4 V, IP67, brushless, ~130° max travel, ~1,600–1,800 SEK in Sweden. Too weak with this linkage (~14 Nm stall at full lock, see section 4a). For reference, Etienne used a 70 kg servo and MaseSaturo a 120 kg one. |
| Linkage | 18T aluminium clamp horn (or a servo saver) on the servo → **M5 A4 rod, 75 mm between M5 rod-end centres** (section 3a) → **servo arm 25 mm, tiller arm 35 mm** (1.4:1 at centre). Both arms point to starboard, perpendicular to the rod at centre. | Push-rods aren't linear: leverage rises toward full lock (1.4:1 at centre, ~1.9–2:1 at 35°). Set the servo end points to **about ±53° → ±35° rudder**, tiller hard stops at ±38°. That gives the DS51150 ~20 Nm at the stock at centre and ~26–28 Nm (stall) at full lock. A longer arm would give more but goes over centre in this box (section 3a). The stock bushings take all bending loads. |
| Servo power | **Matek BEC12S-PRO** set to **12 V** (9–55 V in, 5 A continuous, 9 A peak; 12 V output needs ≥ 14 V in) | It runs straight off 12S (50.4 V full). The VESC's 5 V can't run a big servo; Grbndd hit this. **Common ground** with the receiver. Set the servo end points so it never stalls against the hard stops. If using the Savox, set the BEC to 8 V instead. |
| Mounting | Servo in a **sealed box** on the channel floor (X 35–195) with the push rod and tiller; lead through an IP68 gland to the VESC box | The DS51150 is only IP66 (splash-proof), and a flip or submarine would put it under water. The only moving seal is the FKM lip seal on the rudder stock (section 3a). |
| Remote | **BREmote V2** with servo steering (Aux output) and steering trim | It needs a 2nd channel. Etienne runs this setup. Servo pulses stop on signal loss, so the servo goes limp and the underbalanced rudder trails to centre while the throttle cuts. |

## 4a. Loads while the rider steers by rope (rough estimates)

When the rider rides out to one side, the rope swings the stern sideways. The rudder then sees cross-flow at about 5–15°, even when it is centred.

| Case | Side force (into the bushings) | Hinge moment at the stock (into the servo) |
|---|---|---|
| Rider carving, rudder centred (~10° cross-flow) | ~300–400 N | **~2–4 Nm.** The stock is close to the centre of pressure. |
| Full lock in the jet, or the rider pulling one way while the rudder is steered the other way (angles add, blade near stall) | ~600–700 N | **~10–15 Nm.** The centre of pressure moves aft toward ~35–40 % of chord. |
| Constant torque-steer trim (~10°) | ~300 N | ~2–3 Nm, held continuously. A trim tab takes this off the servo. |
| Boogie pushed backwards (reverse flow) | Low speed only | The centre of pressure is now on the far side of the stock, so the rudder swings to a hard stop. The hard stops take this, not the servo. |
| Rope snatch, wave slam, rope wrapping the blade | Shock loads | Handled by the servo saver; the stock bushings take the side load. |

- **Side loads never reach the servo** as long as the stock runs in its own bushings. This is why Grbndd's design (servo horn carrying the rudder directly) failed.
- Because the rudder is **underbalanced, it weathervanes with the cross-flow** if the servo is weak or limp. That is harmless: it simply stops resisting the rider.
- Rudder area at the stern adds a little resistance to the rope pivoting the boogie. The rider holds the remote, though, so they can **steer the rudder into the turn** to help.
- **Design target:** ≥ 15 Nm at the stock at large rudder angles, which is where the worst loads occur. The push-rod leverage is also highest there (~2:1), so the 150 kg servo gives ~26–28 Nm stall, about 9–14 Nm usable: enough for normal loads, a little under target for the rare worst case. A 70 kg servo is too weak. Servo stall ratings are optimistic, so plan on about ⅓–½ of the rated torque being usable continuously.

## 4b. 3D-printed gear reduction?

It is possible, but **a push-rod linkage gives a similar reduction with no gear teeth**, no added backlash, easy adjustment, and room for a servo saver. Its leverage also rises toward full lock, where loads are highest. The one advantage of gears is a **linear** ratio: a 180° servo through 2:1 gears gives the full ±45°, which a linkage can't reach.

If you do use gears:
- **Material:** PETG, ASA or PA-CF. Not PLA, which creeps in the sun.
- **Teeth:** module ≥ 1.5–2, face width ≥ 15 mm, herringbone, 100 % infill.
- **Servo end:** bolt a **metal servo horn** into the printed gear. Never print the spline.
- **Stock end:** clamp or key the output gear to the stock. The stock keeps its own bearings.
- **Track record:** Strongarm's 3:1 printed gears survived on a rudder. Bzhwindtalker broke two "380 kg" servos with 2:1 printed gears, but that was a pivoting outboard, which sees far higher loads.

## 5. Torque steer and roll from a single prop

Expect it whatever you do; Etienne needs ~10° of trim. Fixes, cheapest first:

1. **Battery or ballast offset:** CCW prop → mass to the left; CW prop → mass to the right (holagato, [24446/8](https://foil.zone/t/24446/8)). Grbndd moved his Pelican to the right and raised the pod; torque steer reduced.
2. **Trim tab** on the rudder's trailing edge: a bendable 1–2 mm aluminium strip, like the tab behind an outboard's prop. It removes the constant 10° the servo would otherwise hold.
3. **Remote trim** (BREmote) for fine-tuning on the day.
4. **Pod cant of ~2°** (Etienne's own suggestion): build the pod mount with an adjustable or shimmed angle.

## 6. Grip on a flat hull

- Under tow, the rope tension aligns the boogie behind the rider, so the rider mostly steers it by position. The rudder's main job is **returning to the rider and trimming course**.
- At return speeds the V2's V-forebody is in the water and gives forward grip.
- If it still "plows" (ScotY's keel point), add lateral area **forward of the CoG**. **Embed two side fin boxes now** (US-box or FCS) at X ≈ 650–750 near the chines. holagato says side fins helped tracking and roll and still steered well ([24446/8](https://foil.zone/t/24446/8)). Leave them empty if they aren't needed.

## 7. Expected performance (my estimate)

- **Turning:** wider than a pivoting pod (~10 m for Zerotow). A realistic target is **15–25 m at low throttle**, and tighter from standstill using throttle bursts. Unverified.
- **Drag:** about 5–10 N when centred, a few % of tow thrust. A blade in the jet also recovers a little of the prop swirl.
- **Risk:** low. If it disappoints, the V2 hull can still take a pivoting pod or twin motors.

## 8. Cost (SEK, extra over the current setup)

| Item | SEK |
|---|---|
| Servo: 2× DS51150 12 V (~600–900), or 1× Savox SW-2290SG (~1,600–1,800) | 600–1,800 |
| Aluminium horn or servo saver, M5 A4 rod + 2 stainless rod ends + lock nuts, 6082 flat bar for the tiller | 200–400 |
| Matek BEC12S-PRO + gland + wiring | 250–400 |
| Ø15 316 stock (1 m bar), 2 flanged iglidur bushings, FKM lip seal, PTFE washer, marine grease, G10 doubler | 550–900 |
| Printed PETG servo box + lower tube (filament), gasket cord, heat-set inserts, IP68 gland | 100–250 |
| Welded fork on the stock (local welder or metal shop, estimate) | 200–600 |
| Printed test blades (PETG/ASA), 2–4 Ø8 mm pultruded carbon rods, M6 A4 bolts | 150–400 |
| Side fin boxes ×2 (optional) | 200–400 |
| **Subtotal** | **~2,250–5,150** |
| BREmote V2 build, if the current remote has no 2nd channel | ~1,000–2,000 (estimate) |

Compare: pivoting pod ~3,500–6,000 SEK extra; twin motors ~5,000–8,000 SEK for a 2nd motor + VESC.

## 9. Build so the V2 hull keeps all three options open

- **Rudder trunk:** at X 150 on the centreline. Printed lower tube bedded in epoxy through the bottom plate and channel floor, with a doubler on the bottom. The printed servo box, with the upper trunk built in, sits on top (section 3a).
- **Centre pod mount:** a hard point at X ≈ 400–500 with a shimmable cant (±3°).
- **Twin pod pads:** reinforced plywood areas for later twin pods (cheap to add while building).
- **Fin boxes:** at X ≈ 650–750 (optional).

## 10. First tests

1. Bench test:
   - Check the servo end points and the hard stops.
   - Check that switching off the transmitter makes the failsafe drive the rudder to centre.
   - Dunk the stern for a few minutes, then open the servo box and check it is dry.
2. Low throttle: try kick-ahead turns from standstill, then measure the turning circle at idle, ¼ and ½ throttle.
3. Under tow: note the constant trim needed and bend the tab to suit. Check for ventilation at full lock.
4. Swap to the next smaller printed blade if the boogie lists or yaws heavily at take-off (Etienne's symptom). Then tune the balance (section 3b).
