# Tow Boogie V2: single motor with a pivoting pod (concept)

> **Drive superseded:** see the [gear turret](tow-boogie-v2-gear-turret.md) (ZeroTow V3 style, the preferred drive) and the [capstan-driven pivoting pod](tow-boogie-v2-capstan-pivot.md) (stepper plus Dyneema capstan). Both pivot at the mast. This note stays as background for the requirements and the Zerotow reference.

The 65161 motor, the 75200 VESC and the existing battery box are reused. The whole strut and pod rotate about a vertical shaft (the stock), driven by a sealed gearmotor on deck.

## 1. Requirements

| | Target | Why |
|---|---|---|
| Steering throw | ±40° (hard stops at ±45–50°) | Zerotow V3 added about 10° each way for tighter low-speed turns. |
| Speed | 8–10 rpm at the stock (60°/s); full lock to lock in ~1.5–2 s | Zerotow V3 runs at about 4 rpm, which works but is slow. |
| Running torque | ≥ 30 Nm | My estimate. Builders broke "380 kg" (about 37 Nm) RC servos, even with extra gearing. |
| Stall / holding torque | ≥ 100 Nm | Wave and weed shocks, grounding, and handling on the beach. |
| Holds when unpowered | Yes (self-locking worm or brake) | Zerotow V3 can't be back-driven: about 2000:1 overall. |
| Position sensing | Absolute, on the stock | Measures the real pod angle with no homing. Zerotow's known failure was a loose encoder magnet. |

## 2. How the gear reduction works

A small motor spins fast with little torque. Each gear stage **divides speed and multiplies torque** by its ratio, minus some friction.

```
DC motor ~3000 rpm, ~0.2 Nm
  └─ worm gear 76:1 (inside the gearmotor)  → ~40 rpm, ~12 Nm (stall ~34 Nm)
       └─ chain 10T → 40T (4:1)             → ~10 rpm, ~45 Nm (stall ~130 Nm) at the stock
```

- **The worm stage is self-locking.** The worm can turn the wheel, but the wheel can't turn the worm. Water loads on the pod therefore can't push the steering round, and no power is needed to hold an angle. This is why the RC servos broke: their spur gears get back-driven by shocks.
- **The chain stage** is a cheap final reduction. It also keeps the bending loads from the pod off the gearmotor's shaft, because the stock has its own bearings.
- Zerotow V3 does the same job with a small 24 V motor plus a 50:1 gearbox plus two more stages, about 2000:1 in total.

## 3. "Gearmotor with encoder": what's actually needed

- An encoder on the motor counts motor turns. It is relative, so it forgets its position at power-off and doesn't see slack in the chain.
- What steering needs is an **absolute angle sensor on the stock**. The gearmotor then doesn't need an encoder at all.
- **Spec to shop for:** a 24 V brushed DC **worm** gearmotor, self-locking, 40–80 W, 30–50 rpm output, ≥ 10 Nm rated, metal worm wheel, ball-bearing output shaft. An encoder is optional.

| Option | Data | Verdict |
|---|---|---|
| **24 V truck wiper motor** (used, from a scrapyard or Blocket) | Bosch wiper drive: 50 W, ~40 rpm, 8–12 Nm nominal, 34 Nm stall, 76:1 worm | ✅ Cheap and built for years of reversing duty. Bulky (~1.3 kg); needs an adapter for the tapered output shaft. Bypass the park switch. |
| **Industrial / AliExpress 24 V 60 W worm gearmotor** (D63/D76 class, "10–20 Nm, self-locking") | Keyed shaft, encoder optional | ✅ Easiest to fit a sprocket to. Check the torque data before buying. |
| goBILDA 5203 188:1 planetary with encoder | 12 V, 30 rpm, 24.5 Nm stall, 9.2 A, 528 g, ~$50 | ⚠️ Compact and good quality, but **not self-locking**, so it depends on the controller to hold. With 3:1 it gives ~10 rpm and ~70 Nm stall. |
| 5840-31ZY small worm motor | 24 V 200:1: 40 rpm, 3.1 Nm rated, 5 Nm stall | ❌ Too weak. |
| Large RC servo ("380 kg") | Spur gears | ❌ Proven to break. |

## 4. Control loop

```
Remote steering toggle → receiver servo PWM → Jrk G2 (target)
AS5600 sensor on the stock → 0–5 V → Jrk G2 (feedback) → PID → H-bridge → gearmotor
```

- **Controller: Pololu Jrk G2 24v13** (6.5–40 V, 13 A continuous, ~$110).
  - It accepts RC pulses and analog feedback, and has built-in PID and a current limit.
  - Set the current limit to about 8–10 A.
  - Enable the "Input invalid" and "Feedback disconnect" errors.
  - DIY alternative: Arduino Nano + BTS7960 H-bridge + AS5600, about 300 SEK, but you write the PID code yourself.
- **Sensor: AS5600 magnetic angle sensor** with a diametric magnet in a plug at the top of the stock.
  - **Glue the magnet and mechanically capture it** (Zerotow's failure mode).
  - It sits inside the sealed box, so it doesn't need to be waterproof.
- **Limit switches:** microswitches at about ±42°, wired in series with the motor with a diode across each. This is classic actuator end-stop wiring: the motor can always reverse, but can't drive past the end even if the sensor or controller fails.
- **Mechanical stops:** a steel lug on the stock hitting rubber-faced blocks at about ±47°. The stops take shocks at full lock, not the gears.
- **Power:** a potted DC/DC step-down from 12S (36–50 V) to 24 V, 10 A, with a 10–15 A fuse on its input.
- **Remote:**
  - BREmote supports servo steering on Aux1; its docs say the receiver needs a modification, and you email the author for it. Steering is a toggle on the remote.
  - Per its source code, the servo pulses stop when the signal is lost. The Jrk then stops the motor, the worm holds the angle, and the throttle cuts.

## 5. Mechanical layout

```
          ┌──────────── sealed drive box on deck ─────────────┐
          │ AS5600 ◉ magnet │ 40T sprocket ═ chain ═ 10T ◄ worm gearmotor
          │ Jrk G2 · DC/DC · limit switches · hard stops · 75200 VESC
          └─────────────── FKM lip seal ┼ (stock enters) ──────┘
 deck ply 12 mm ═════ igus flange bearing ╪ ══════════════════
                foam  │ trunk tube Ø40 │   ~200 mm bearing span
 bottom ply 12 mm ═══ igus flange bearing ╪ ══════════════════
                                          ║  stock: 6082-T6 Al tube 30×3 (motor wires inside)
                                     ┌────╨────┐ strut clamp; axis at ~25–30 % of strut chord
                                     │  65161  ├─ prop      (pod canted ~2° against torque roll)
```

- **Position:** on the centreline at X ≈ 350–400 mm from the transom, the same prop position as in the design notes.
- **Stock:** 30 × 3 mm 6082-T6 aluminium tube.
  - 600 N of thrust about 200 mm below the hull gives roughly 120 Nm of bending, or about 77 MPa in the tube. That is a safety factor of about 3 against yield.
  - The 24 mm bore fits the three phase wires.
- **Bearings:** two igus iglidur flange bearings with 30 mm bore, set in the top and bottom plywood about 200 mm apart. They don't corrode and need no grease.
  - A shaft collar with a PTFE or UHMW thrust washer above the top bearing carries the vertical load.
- **Sealing:**
  - The trunk floods up to the waterline, which is fine.
  - Its top is closed by the drive box and a lip seal (30 × 42 × 7 FKM). There is **no air path to the prop**, which avoids ventilation.
  - Seal the top of the stock around the phase wires with a gland or potting, so the inside of the stock can't carry water into the box.
  - Leave a service loop for ±45° of movement.
- **Geometry:** put the pod and prop as close under the pivot axis as possible. Short lever arms mean small steering loads.
- **Tow point:** on the hull (U-bolt or tow bar). It must **never** be on the pivoting part.
- **Drive box:** one sealed aluminium box over the pivot holds the gearmotor, the Jrk, the DC/DC and the VESC. The phase wires go straight down the stock, so the leads stay short.

## 6. Extra parts and cost (SEK, estimates)

| Item | ≈ SEK |
|---|---|
| 24 V worm gearmotor (used wiper motor 200–500; new 60 W worm gearmotor 600–1 200) | 200 – 1 200 |
| Sprockets 10T + 40T (06B, 3/8") and chain | 300 – 500 |
| Pololu Jrk G2 24v13 | ≈ 1 300 |
| AS5600 board and diametric magnet | ≈ 100 |
| DC/DC 48 → 24 V 10 A (potted) and fuse | 250 – 450 |
| Microswitches, diodes, rubber stop blocks | ≈ 150 |
| 6082 Al tube 30×3 (0.5 m), trunk tube, glass and epoxy | 300 – 500 |
| 2 × igus 30 mm flange bearings, thrust washer, shaft collar | 300 – 500 |
| FKM lip seal and seal plate | 150 – 300 |
| Strut clamp block (machined or welded) | 200 – 600 |
| Larger drive box (instead of the planned VESC box) | +200 – 500 |
| **Total** | **≈ 3 500 – 6 000** |

## 7. Compared with the twin-motor plan

- **Twin-motor parts you no longer buy:** 2 × 7070 (3 100–4 100), the second 75200 (1 800–2 400), and one prop/pod set. That is roughly **5 500 – 7 500 SEK**.
- **Minus the steering parts above:** the **net saving is about 1 000 – 3 000 SEK**, plus much more build time.
- **The battery doesn't change.** Two hours needs the same energy either way.
- **Gains:** one motor and one VESC (both already owned), simpler wiring, a 10 m turning circle (Zerotow), and you keep the stronger 65161.
- **Risks:**
  - Moving parts and a seal under water.
  - Steering-drive failures.
  - Prop torque roll: expect about 10° of steering trim or a 2° pod cant.
