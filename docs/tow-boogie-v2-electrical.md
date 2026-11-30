# Tow Boogie V2 – electrical system

Status: concept, 2026-11. **Candidates are not decisions.** Numbers marked ≈ are estimates. The battery builder sets the cells, BMS, fuse and cable size. The [Parts list](tow-boogie-v2-parts-list.md) tracks each item's status.

## Architecture

Two sealed modules instead of V1's single crowded case:

1. **Battery module** (NANUK 925, removable): pack, BMS, main fuse, DC sockets, charge port. **No VESC.**
2. **VESC box** (IP67 aluminium, fixed in the hull): Flipsky 75200 Pro V2, BREmote receiver, 12 V BEC for the servo.

```mermaid
flowchart LR
  subgraph BM["Battery module – NANUK 925 (lifts out)"]
    P["12S ≈50 Ah pack + BMS"] --> F["Main fuse, close to +"]
    F --> SP["+ socket"]
    P --> SN["− socket"]
    P --> CH["Charge port"]
  end
  SP -- "DC lead ≈440 mm" --> V
  SN -- "DC lead" --> V
  subgraph VB["VESC box – IP67 aluminium (fixed)"]
    V["75200 Pro V2"]
    RX["BREmote RX"] --> V
    BEC["BEC 12 V"]
  end
  V --> BEC
  V -- "3 phase leads ≈750 mm, up the mast duct" --> M["65161 pod"]
  BEC --> S["Rudder servo"]
  RX --> S
```

Pre-charge is not drawn: where it sits is still open (see below).

**Why separate them**
- The VESC's heat stays out of the battery case.
- A VESC failure happens outside the battery case. Don't treat the NANUK as fire containment.
- The battery case needs only the DC sockets and the charge port. No cut-out cooling plate, no phase glands.
- The VESC box can be opened or swapped without touching the battery.
- The hull (≈12.2 kg) and the battery module (≈12.5 kg) are carried separately, and the battery charges off the boat.

## Battery module

| | |
| --- | --- |
| Case | [NANUK 925](https://nanuk.com/products/nanuk-925), IP67. Inside 432 × 300 × 163 (base 108 + lid 53), ≈21 L, 2.8 kg empty |
| Outside | 475 × 376 × 178 in the viewer. NANUK sheets also give 457 × 356. **Measure yours** and enter it: the channel width follows it |
| Pack target | 12S Li-ion, ≈50 Ah, 50.4 V max, ≈2.2 kWh, built by a pro. V1 draws 100–110 A; aim for ≈150 A continuous capability |
| Pack example | 12S15P with 3.5 Ah 18650 = 180 cells, ≈52.5 Ah, roughly 290 × 235 × 75. **Example only**: the builder sets the real size. Don't fill the case |
| Mass | 12.5 kg modelled (case + pack + fuse + wiring) |
| In the hull | Front at X 990, rear at X 515, on brackets in 2 T-tracks. Slides 91 mm aft for trim. Stands 39 mm above the deck; the lid seam is 16 mm below it |
| Penetrations | 2 DC sockets + charge port. The viewer puts the sockets on the aft wall, facing the VESC box |
| Retention | Submerged, the case lifts ≈14.5 kgf (27 L − 12.5 kg). Add slamming and capsize: rate the quick release **≥100 kgf** (my margin, not a spec). Cam straps or latches to the track brackets |
| Lifting | The NANUK handle is on a long side, against the channel wall. Add a webbing loop on the lid or a finger pocket in the wall |

### Main fuse
- Inside the module, **as close to battery + as possible**, so the sockets and leads are protected.
- DC-rated **above 50.4 V**, bolt-down. 58 V or 80 V DC MEGA types have been considered.
- Not a 32 V automotive Maxi/ANL fuse. Don't size it as "VESC 110 A, so a 125 A fuse".
- The builder checks the interrupting capacity against the pack's short-circuit current, with the BMS, cable and time-current curve as one system.

### DC connectors (candidates)

| Option | Rating | Notes |
| --- | --- | --- |
| **Amphenol Energy Pole 200 A**, single pole | ≈200 A, IP67 mated | Sockets: [10176857-002LF](https://www.mouser.se/ProductDetail/649-10176857-002LF) (+ orange), [10176857-001LF](https://www.mouser.se/ProductDetail/649-10176857-001LF) (− black). Plugs: AU10178271-1A000LF (+), AU10178270-1A000LF (−). Mouser listed the socket as a new part with no stock yet: **check lead time and minimum order** |
| [Amphenol SurLok Plus](https://www.amphenol-industrial.com/surlok-plus) Gen 2.5, 10.3 mm | ≈200 A with 50 mm² | Touch-safe, press-to-release, flange receptacles, colour keying. A smaller size may suit if the cable ends up well under 50 mm² |
| Amphenol ePower, 2-pole | 200–700 A | One plug for + and −. Large, expensive, special tooling |
| Amphe-PD / PD Mini / PD Gen2 | 120 / 120 / 140 A | Too close to the 100–110 A draw. Kept as a fallback only |

Still open: **bulkhead socket on the case vs a short strain-relieved pigtail**, and dust caps for storage. Don't oversize the cable just to reach a connector's headline rating.

### Pre-charge / anti-spark
- The battery gets reconnected every session. Plugging 50 V into the VESC's empty capacitors gives an inrush spark at the connector. The fuse doesn't prevent that.
- The 75200 Pro V2's own switch has no spark protection.
- Options:
  - Simplest: a pre-charge resistor + button, used before mating or switching on.
  - [Flipsky Antispark Switch Pro](https://flipsky.net/products/flipsky-antispark-switch-pro-with-aluminum-pcb-case-200a-for-electric-skateboard-ebike-scooter-robots): 100 A continuous, marginal for a 100–110 A draw.
  - A full contactor system: not needed now.

### Charging
- Charge the module out of the hull, with its own **small charge connector**, not the 200 A sockets.
- IP67 with its cap on. The type depends on the charger and the builder.

## VESC box

| | |
| --- | --- |
| Contents | 75200 Pro V2 (130 × 68 × 41, 8 AWG leads), BREmote receiver, [Matek BEC12S-PRO](https://www.mateksys.com/?portfolio=bec12s-pro) (12 V for the servo) |
| Enclosure | IP67 die-cast aluminium, ≈180 × 115 × 75 outside, ≥145 × 80 × 50 inside. CamdenBoss or Bopla candidates. **Model not chosen** |
| Position | X 150–330, Y 67–182 on the channel floor, starboard of the servo box. Bolted down through potted inserts in the floor (the bottom plate is under its inboard part) |
| Why there | Short phase leads (≈450 mm from the pod + slack). If it sits right behind the case instead, the DC plugs need 90 mm there and the case can only slide 5 mm aft |
| Glands | DC in × 2, phase leads (one multi-hole gland), servo lead, RX antenna. **The antenna must exit the box**: aluminium blocks the radio |
| Cooling | VESC base → thermal pad → box wall → air and spray outside. Passive first, and log the VESC temperature on the water. A sealed cold plate only if that's not enough. No raw water through the electronics |
| Mass | 1.8 kg modelled (VESC, RX, BEC, box, DC leads) |

## IP checklist (every sealed part)

For each connector, gland, case and enclosure, write down:
- the rating **mated** and **unmated**
- immersion depth and time
- whether the cap keeps the rating
- gland installation: cable diameter range, torque, sealing washers

The craft can flip or submarine, so assume everything goes under.

## Setup and pack-up

Nothing needs opening for normal use.

| Setup | Pack-up |
| --- | --- |
| 1. Hull and battery carried separately | 1. Power down |
| 2. Battery module onto the tracks | 2. Unplug the DC leads |
| 3. Lock the retention | 3. Release the retention |
| 4. Plug in the DC leads, with pre-charge | 4. Lift the module out, carry it separately |
| 5. Power on, ride | 5. Charge and store the module on its own |

## Open (with the battery builder)

Cells and pack size, BMS, fuse, cable size, connector family, bulkhead vs pigtail, pre-charge method, charge connector, retention, VESC enclosure model, passive vs cold-plate cooling, final switching/disconnect.
