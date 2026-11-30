# Tow Boogie V2 – shopping list

> **Superseded.** This list is for the earlier twin-7070 / Pelican 1450 concept. The current list (single 65161 pod, 3060 mast, rudder, Storm iM2300) is the **Parts & build list** tab in the hull concept viewer, with a snapshot in `tow-boogie-v2-parts-list.md`.

Setup:
- **Propulsion:** twin Flipsky 7070 110 KV motors with two Flipsky 75200 Pro V2 VESCs, using differential thrust for steering.
- **Battery:** 12S11P Li-ion pack (about 2.4 kWh, aiming for about 2 h runtime) in a used Pelican 1450.
- **VESCs:** in a separate sealed aluminium box.

**How the prices were estimated (rough, in SEK)**
- Assumed rates: 1 USD ≈ 9.5 SEK and 1 EUR ≈ 11 SEK.
- Imported items include 25 % VAT. Shipping is not included.
- Flipsky prices are taken from flipsky.net (sale price to list price).
- Cell prices are EU retail, about €5.5–7.8 per cell.
- SurLok prices are from Mouser. The JK BMS price is from AliExpress.
- Everything else is a typical price at Biltema, Clas Ohlson, RS or AliExpress.

## Cost summary

| Section | ≈ SEK |
|---|---|
| Propulsion | 6 750 – 10 950 |
| Battery | 9 900 – 17 000 |
| Enclosures and sealing | 1 760 – 3 650 |
| Power wiring and connectors | 1 830 – 3 100 |
| Control | 150 – 510 |
| Hardware | 1 050 – 2 400 |
| **Must-buy total** | **≈ 21 000 – 38 000** (realistically about 28 000) |
| Only if needed: spot welder, crimper, remote, prop guards, capacitors | + 2 900 – 7 200 |

The biggest costs are the cells (about 40 %), the motors and the second VESC.

## Already have

- [x] 1× Flipsky 75200 Pro V2
- [x] Hull materials: XPS, epoxy, glass, 12 mm WBP plywood
- [x] Maxi fuse and holder. **Check the voltage printed on it.** Standard Maxi fuses are rated **32 V DC**. A 12S pack reaches 50.4 V, so a 32 V fuse may not break a short safely. If yours says 32 V, replace it (see Power wiring).
- [ ] From V1, if you're reusing them: remote and receiver, tow rope, charger. 12S LiPo and Li-ion both charge to 50.4 V, so a 12S charger that doesn't need balance leads can be reused.

## Propulsion

| ✓ | Qty | Item | ≈ SEK | Notes |
|---|---|---|---|---|
| [ ] | 2 | Flipsky 7070 110 KV motor | 3 100 – 4 100 | $132–172 each. Flipsky sells versions with a 140 mm 3-blade prop. Stay at 12S. |
| [ ] | 1 | Flipsky 75200 Pro V2 | 1 800 – 2 400 | $150–198. Same model as the one you have. |
| [ ] | 2 | Props, 140–156 mm, thin-blade | 600 – 1 400 | **One left-hand and one right-hand (counter-rotating).** Use an FD-clone or a folding aluminium 3-blade, not thick printed props. |
| [ ] | 2 | Prop adapters for the 7070's 10 mm round shaft | 300 – 600 | |
| [ ] | 2 | Pod or motor clamp and nose cone for a Ø70 mm motor | 200 – 600 | Buy, or 3D print for the lower price. |
| [ ] | 2 | Struts | 300 – 900 | Hollow or faired, with the cables inside. Make the depth adjustable so the shaft sits 150–230 mm below the hull (start at 180). Prop spacing 220 mm c-c. |
| [ ] | – | Mount plates and tilt shims | 200 – 500 | Aluminium or G10. Slot them ±60 mm fore and aft. Make shims for 0°, −2.5° and −5°. |
| [ ] | ~6 m | 8–10 AWG silicone wire in 3 colours | 250 – 450 | Motor phase extensions, about 1 m × 3 per motor. The motor leads are already 1.3 m, so you may not need these. Solder and use adhesive-lined heat-shrink. Don't use bullet connectors where they can get wet. |
| [ ] | opt. | Prop guards | 300 – 800 | For rider safety near the props. |

## Battery (12S11P, about 2.4 kWh)

| ✓ | Qty | Item | ≈ SEK | Notes |
|---|---|---|---|---|
| [ ] | ~140 | 21700 cells, 5 Ah: **Samsung 50S** or **Molicel P50B** | 7 500 – 11 500 | 132 are needed; the rest are spares for matching. About €5.5–7.8 each, cheaper in bulk (try NKON, akkuteile.de). Buy from a reputable seller, because fakes are common. |
| [ ] | 1 | Smart BMS, 12S, ≥150 A, e.g. **JK BMS B2A20S20P** (200 A) | 700 – 1 400 | $60–120 on AliExpress. Has active balancing, Bluetooth and temperature sensors. Lets you charge through the main connectors. |
| [ ] | 1 | 21700 cell holders (brackets) | 150 – 350 | Enough for 12 × 11 cells. |
| [ ] | – | Pure nickel strip, 0.15–0.2 mm, or copper–nickel sandwich | 250 – 700 | Size the series links for about 160 A peak. |
| [ ] | 1 | Spot welder (kWeld or Malectrics), if you don't have one | 1 200 – 2 500 | Copper sandwich needs a strong welder. |
| [ ] | – | Fish-paper rings for 21700 cells, fish-paper sheet, Kapton tape | 150 – 300 | Insulation. |
| [ ] | – | Fibreglass tape plus large PVC heat-shrink, or a foam wrap | 150 – 350 | Pack wrap. |
| [ ] | – | Closed-cell foam | 100 – 200 | Locks the pack inside the case. |
| [ ] | 1 | 12S Li-ion charger, **50.4 V, 10–20 A** | 900 – 2 200 | At 10 A a full charge takes about 5.5 h; at 20 A about 3 h. Make its output lead end in a SurLok plug pair. |

## Enclosures and sealing

| ✓ | Qty | Item | ≈ SEK | Notes |
|---|---|---|---|---|
| [ ] | 1 | **Pelican 1450** (used) | 600 – 1 200 | Inside about 371 × 259 × 152 mm. About 2 200–2 800 SEK new. Check the O-ring, latches, hinges and purge valve. |
| [ ] | 1 | IP67/68 die-cast aluminium box, e.g. Hammond 1550W or the Bud AN series | 400 – 900 | Holds 2 × 75200s, each 130 × 68 × 41 mm. Aim for about 250 × 160 × 80 mm inside. AliExpress is at the low end of the range. |
| [ ] | – | Thermal pads, 0.5–1 mm | 100 – 200 | Between the VESCs and the box wall. |
| [ ] | 5 | IP68 glands: 2 × M20 for the main cables, 2 × M20/M25 with 3-hole inserts for the motor wires, 1 × M12 for the antenna | 200 – 400 | |
| [ ] | 1 | Pressure vent (Gore PolyVent type, M12) | 60 – 200 | For the VESC box. The Pelican already has a purge valve. |
| [ ] | – | Backing plate for the connector panel on the Pelican wall | 50 – 150 | Aluminium or G10. |
| [ ] | – | Marine sealant, e.g. Sikaflex or 3M 4200 | 150 – 250 | For the panel and gland seats. |
| [ ] | – | Conformal coating spray and silica gel packs | 200 – 350 | |

## Power wiring and connectors

| ✓ | Qty | Item | ≈ SEK | Notes |
|---|---|---|---|---|
| [ ] | 1+1 | **Amphenol SurLok Plus 8 mm panel receptacles**, red and black | 400 – 550 | Battery side. These are finger-safe sockets. **Key red and black differently** so they can't be swapped. |
| [ ] | 2+2 | SurLok Plus 8 mm plugs, red and black | 550 – 850 | One pair for the cable to the VESC box, one pair for the charger lead. Match the crimp size to your cable. |
| [ ] | 2 | Sealing caps for the receptacles | 100 – 250 | They are only IP67 when mated. Fit the caps whenever the pack is unplugged. |
| [ ] | 1 | **58 V-rated main fuse, about 150 A**, e.g. **Blue Sea MRBF** with an inline holder | 400 – 700 | Inside the Pelican, before the connectors. Rated 58 V DC, interrupt capacity 2 kA at 58 V. |
| [ ] | ~1 m each | 6 AWG (16 mm²) silicone wire, red and black | 200 – 350 | For the internal pack wiring and the cable to the VESC box. Keep the run from the battery to the VESCs **under 30–40 cm**. |
| [ ] | – | Copper lugs, ring terminals, adhesive heat-shrink | 150 – 300 | |
| [ ] | 1 | Hydraulic crimper (if you don't have one) | 300 – 600 | |
| [ ] | 1 | Precharge resistor, 47–100 Ω, 5–10 W, on a short lead | 30 – 100 | Stops sparks when you connect. |
| [ ] | opt. | Low-ESR capacitors | 100 – 300 | Only needed if the battery leads end up longer than about 40 cm. |

## Control

| ✓ | Qty | Item | ≈ SEK | Notes |
|---|---|---|---|---|
| [ ] | 2 | Potted reed switches, normally open, **rated ≥100 V DC** | 100 – 300 | Wired in place of the power buttons, one per VESC. Mount them inside the box wall. |
| [ ] | 1 | N52 magnet, 15–20 mm, on a lanyard key | 50 – 150 | Magnet present = on. Pulling it = everything off. |
| [ ] | 1 | VESC CAN cable | 0 – 60 | Often included with the VESC. |
| [ ] | ? | Remote and receiver with throttle **and steering** | 0 / 1 000 – 3 000 | Differential thrust needs mixing. Do it either in the transmitter (tank mix) or with a VESC Lisp script over CAN. Check whether your current remote can do it. |
| [ ] | – | Bluetooth for tuning | 0 | The 75200 Pro V2 has Bluetooth built in, but it won't get out through the aluminium box. Tune with the lid open or over USB. |

## Hardware

| ✓ | Qty | Item | ≈ SEK | Notes |
|---|---|---|---|---|
| [ ] | ~20 | Stainless M6 threaded inserts or T-nuts | 150 – 350 | For the 12 mm plywood. Over-drill, fill with epoxy, then re-drill. |
| [ ] | 1 | Stainless U-bolt or eye bolt (M8) with a backing plate | 100 – 250 | Tow point. Size it for about 2–3× the 60 kgf pull. |
| [ ] | 1 | Tow bar, aluminium or stainless tube | 200 – 500 | About 180 mm behind the transom, at the waterline. |
| [ ] | 2 | Handles | 150 – 400 | |
| [ ] | 2 | Stainless straps or cam buckles | 150 – 300 | Battery case hold-down. |
| [ ] | – | Nylon isolation washers and Tef-Gel (or Duralac) | 150 – 300 | Prevent corrosion between stainless and aluminium in saltwater. |
| [ ] | – | Dielectric grease, cable ties, stainless M4/M5 bolts | 150 – 300 | |
