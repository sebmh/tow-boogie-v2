# Tow Boogie V2

A small unmanned electric planing craft that tows a hydrofoil rider. The hull is hand-shaped from stacked 50 mm XPS foam, glassed, with plywood reinforcement plates. It has a single Flipsky 65161 pod on a 3060 aluminium-extrusion mast, a servo rudder, a removable NANUK 925 battery module in an open channel, and a separate sealed aluminium VESC box.

**Live viewer: https://sebmh.github.io/tow-boogie-v2/** · **Servo box & rudder trunk in 3D: https://sebmh.github.io/tow-boogie-v2/servo-box.html**

**Virtual towing tank: https://sebmh.github.io/tow-boogie-v2/towing-tank.html**

![3D view](docs/images/persp.png)

## The viewer

The viewer is one self-contained HTML page. Every dimension is a slider, and it remembers your changes in the browser.

- **3D**: the hull, 50 mm foam layers, plates, T-tracks, the battery case and VESC box, pod, mast and fairing, rudder, handles, tow strap, and the water surface. It shows three states: at rest, takeoff and foiling.
- **Drawings**: plan, profile, sections, the motor mast detail, and the tow and wake geometry.
- **Offsets**: a station table for Onshape and for marking out the foam.
- **Parts & build list**: a bill of materials that follows the sliders, with tick boxes, SEK estimates and Markdown/CSV export.
- **Physics**:
  - weight and CG (also without the battery), float and trim at rest, reserve buoyancy, case lift when submerged
  - Savitsky planing trim and drag
  - tow-rope geometry and pull for a rider at takeoff and foiling
  - prop thrust and prop suction moments
  - mast strength and fairing drag
  - wake depression and design checks

The numbers are estimates for comparing variants, not a validated hydrodynamic model.

A second page, **servo-box.html**, shows the printed servo box and rudder trunk as an assembly: exploded view, section cut, a steering slider that moves the linkage, and an order list.

| | |
|---|---|
| ![Motor mast detail](docs/images/mast-drawing.png) | ![Parts list](docs/images/parts-tab.png) |
| ![Tow forces](docs/images/tow-forces.png) | ![Wake](docs/images/wake-3d-takeoff.png) |

## Virtual towing tank

Open **Virtual towing tank** from the hull viewer on the same origin. The tank reads that browser's saved hull, including custom dimensions and weights. Select **Default hull** for a baseline, or switch case presets and adjust the hull, load and drive in the tank. Changes reset the experiment without writing back to the viewer. **Restore configuration** reloads the selected source. The pod is always straight. Use the viewer's checks for component fit.

- **Float & settle**: release the craft from the selected height above its static floating position, at the static trim, with zero velocity. Follow CG height and buoyancy for 6 s.
- **Resistance**: a carriage through the CG prescribes six equal speed increments up to the selected maximum. Each takes 1 s followed by a 2 s hold. **Resistance table** records speed, drag (excluding acceleration force), trim and wetted area at each hold's end. These are samples, not guaranteed equilibria.
- **Acceleration**: start from rest, ramp linearly to the requested controller duty ceiling, then hold it for the balance of 12 s. Forward speed is integrated from thrust and resistance; no final speed is prescribed. **Drive data & comparison** captures the operating point and compares the last two completed powered runs in this page. Peak thrust and acceleration use all physics steps. Cruise speed and DC power average the final second; an asterisk marks runs still changing speed (absolute acceleration at least 0.1 m/s² during that second).

Drag to orbit, scroll to zoom, or select **Side** for an orthographic waterline. The tracking grid has 0.25 m divisions. Force arrows scale with the square root of magnitude; drag is drawn at its effective height. Carriage and damping forces are not drawn. Traces sample at 20 Hz with independent vertical scales. Playback speed changes the clock, not the physics step.

### What the tank estimates

This is a provisional comparison model, **not measured performance**. It adds transient motion to the viewer's static calculations, not proof of greater accuracy. It covers an empty craft on still water only: no rope, rider, foil, steering, incident waves, prop suction, measured motor map or CFD.

`src/tank.js` advances surge, heave and pitch at 240 Hz using semi-implicit Euler, with trapezoidal distance integration. Coordinates are SI, CG height is above the still surface, and trim is positive bow up (the opposite of the viewer's body-frame waterline slope). Inertia sums the component masses times squared distance from the CG in the pitch plane, plus `mass × (length² + height²) / 12` for the main distributed items. Smaller items are point masses. Added mass and impact loads are not modelled.

At each step the solver intersects the waterline with roughly 10 mm strips of the shared hull, integrating the flared section width minus the open channel. Displaced volume gives buoyancy; its horizontal first moment in world axes gives the pitching moment. The viewer's static float ignores the small rotation of the vertical CG-to-buoyancy offset, so a small initial adjustment is expected. As in that check, the case and appendages do not displace water. Wetted area estimates bottom, sides and flooded channel surfaces, not end faces, deck or appendages.

The following closures need calibration:

- **Planing:** keep hydrostatic support from actual immersion. Add only the velocity-dependent term of the viewer's zero-deadrise Savitsky relation: `q b² × 0.012 α^1.1 √(l/b)`, with dynamic pressure `q`, wet length `l`, mean wetted bottom beam `b` and positive incidence `α` in degrees. Use the wet keel chord including rocker, corrected for vertical velocity at the assumed pressure centre (75% of the patch from aft). Smoothstep this term from zero to full over length Froude number `Fr = V/√(gL)` of 0.3 to 1.0. **Do not add Savitsky's speed-independent support term.** As the craft rises, displaced volume and wetted length decrease.
- **Resistance:** pressure drag is dynamic lift times the tangent of positive chord angle. Add ITTC-style skin friction (`Re` floor 100,000, roughness allowance 0.0004), the viewer's pod, fairing and rudder drag at their own heights, and a provisional wave-making hump `0.12 × buoyancy × r² exp(1 − r²)` where `r = Fr/0.55`. Pod drag scales with submerged midsection, mast and rudder drag with wet span. These terms enter once, not as a second deduction from prop thrust.
- **Damping:** oppose vertical and angular velocity at rates `15 + 3V/L` and `18 + 5V/L` per second, respectively, scaled by wet footprint up to full damping at 40% of length × max beam. These empirical rates affect overshoot and settling. No results are extrapolated beyond ±30° trim or ±1 m CG height; incompatible loads may also have no static float solution.

### Battery, VESC, motor and propeller

The [electrical note](docs/tow-boogie-v2-electrical.md) targets a 12S, approximately 50 Ah Li-ion pack (50.4 V full, about 150 A continuous capability) and a Flipsky 75200 Pro V2. The [parts list](docs/tow-boogie-v2-parts-list.md) gives a single 65161 and a 150 mm prop. The tank uses the viewer's actual prop diameter, location, shaft depth and tilt. Battery capacity and component masses are independent inputs: adjust both when changing pack designs.

**Run hardware** applies the earlier rig's known drive inputs to the selected V2 hull. Four Turnigy Graphene 6S 12 Ah packs in two parallel strings of two in series give 12S 24 Ah (44.4 V nominal, 1065.6 Wh at 3.7 V/cell). The EASYFOIL aluminium AW-7075 prop is Ø153 mm with 6-inch (152.4 mm) pitch. The Flipsky 65161 and 75200 V2 Pro are common to both setups. The preset keeps the current estimates for winding, blade count, losses and controller limits; nominal energy does not imply usable capacity. **V2 defaults** restores the drive estimates and the selected hull's prop diameter. Neither changes mass or mounting.

**Craft configuration → V1 · Beater 54″ reference** switches hulls, unlike the drive-only preset. The reference runs used a 1371.6 mm Catch Surf soft-top, a forward box containing battery and controller, a GONG Galaxy V1 mast stump and a shaft about 250 mm below the underside. V1 starts with the 12S run hardware; switching back restores V2 drive assumptions and the selected viewer geometry (default shaft depth 180 mm). Neither hull imports the other's resistance.

V1 is a dimensional approximation, not a scan. The initial 510 mm beam, 75 mm thickness, rocker, outline, four mass groups, box envelope and location, pod and mast section are estimates; adjust them under **Design estimates** and **Propeller & installation**. It has an intact deck, no V2 battery channel, reinforcement plates, separate VESC box, cassette, rudder or strap. The mast uses the same profile drag equation with its own estimated chord, thickness and span. The same planing assumptions apply; a forward-heavy, bow-down board under a CG carriage may never reach positive incidence. Do not treat this as a measured resistance curve. **Estimated thrust vs inflow** in the drive dialog isolates prop performance at the selected target duty, starting charge and full immersion, independent of hull speed.

**Assumptions, not measured curves or controller recommendations:** 120 rpm/V is one [65161 variant](https://flipsky.net/products/flipsky-electric-outboard-motor-65161-6000w-electric-propeller-outboard-motor-inflatable-boat-electric-outboard); the project's winding is unconfirmed. Try 100 rpm/V for comparison. The default 150 mm pitch, three blades, losses, charge state, current ceilings and curve coefficients are editable estimates. V1's reported 100–110 A draw is not a verified V2 limit. The model neither communicates with hardware nor predicts thermal or component safety limits.

`src/propulsion.js` solves the forward-motoring operating point at every physics step, assuming shaft speed settles quickly compared with craft motion:

1. **Inflow and prop:** project velocity at the prop (including heave and pitch rate) onto the shaft, taking nonnegative axial advance `Va`. For shaft speed `n` in revolutions/s, diameter `D` and pitch `P` in metres, use `J = Va/(nD)` and `KT = KT₀ (blades/3)^0.8 (P/D) max(0, 1 − J/(P/D))`. Gross thrust is `ρ n² D⁴ KT` times the immersion and ventilation factors. Zero RPM gives zero thrust. The linear fall to pitch speed is a surrogate, not a measured open-water curve.
2. **Immersion:** the disk area below still water follows the circular segment at the tilted shaft centre. Ventilation risk rises linearly as upper-tip depth falls below 0.3 diameters projected vertically, widening to 0.6 diameters as the mast leading edge clears the water by 10 mm. Risk scales the editable maximum loss. This is a clearance heuristic, not a prediction of ventilation onset or cavitation.
3. **Torque:** solve momentum theory `T = 2ρ A vi (Va + vi)` over immersed disk area `A`. Required shaft power is `T (Va + vi) / η` plus profile torque times angular speed. Profile torque is `ρ n² D⁵ KQprofile (blades/3)` scaled by the same wet and ventilation factors. This requires power even at zero boat speed. No reverse, regeneration or freewheeling prop drag is modelled, including during the unpowered resistance sweep.
4. **Motor and VESC:** use a DC-equivalent torque constant `60/(2π Kv)` in N·m/A. Equivalent phase current is shaft torque divided by this constant plus a speed-proportional loss current. Motor voltage is `rpm/Kv + Iphase Rmotor`. Divide electrical input power by estimated VESC efficiency to get DC demand. This is not a reconstruction of VESC firmware or phase-current conventions.
5. **Battery:** approximate open-circuit volts per cell as `3.2 + remaining charge fraction`. Solve `Pdc = Ibat (Voc − Ibat Rpack)` on the lower-current branch. Bisect RPM for the highest speed satisfying loaded voltage floor, duty, pack current, VESC battery current and phase current simultaneously. Integrate `Ibat` for charge and `Voc Ibat` for battery Wh, including internal losses. Displayed DC watts use loaded terminal voltage. Reset restores the starting charge.

**Calibration:** no run logs have been fitted. The tank reports craft speed through still water. For the reference logs, use only valid GNSS/GLONASS speed over ground (`gnss_gVel`, aligned using `gnss_posTime`) as the independent speed reference and account for current before comparing to water-relative speed. Keep VESC shaft-derived `speed_meters_per_sec` separate: it must never validate boat speed or fill gaps in satellite fixes. Leave missing fixes missing. Compare shaft RPM and electrical channels separately; pole pairs are unconfirmed, and the simulation uses mechanical RPM. Keep raw logs and locations outside the repository.

The 2025 switch from a 52 V Li-ion e-bike pack to the 12S LiPos has no confirmed date. **Exclude July 6 from 12S calibration**: the reported 57.2 V peak suggests the earlier pack. The 15 recordings from July 12 onward peak at 49.7–50.1 V, consistent with 12S. These are inferred pack assignments, not confirmed labels.

## Docs

- [Build summary](docs/tow-boogie-v2-build.md): modules, layout, decision status, build order
- [Electrical note](docs/tow-boogie-v2-electrical.md): battery module, VESC box, connectors, fuse, pre-charge, charging, cooling
- [Hull concept note](docs/tow-boogie-v2-hull-concept.md): the dimensions, the reasoning behind them, and the results at the defaults
- [Parts list](docs/tow-boogie-v2-parts-list.md): a snapshot of the Parts tab at the default settings
- [Design decisions](docs/tow-boogie-v2-design-decisions.md)
- [Rudder steering](docs/tow-boogie-v2-rudder-steering.md), with alternatives: the [gear turret pivoting pod](docs/tow-boogie-v2-gear-turret.md) (ZeroTow V3 style), the [capstan-driven pivoting pod](docs/tow-boogie-v2-capstan-pivot.md) and the older [worm-gear pivoting pod](docs/tow-boogie-v2-pivot-steering.md)
- [Old shopping list](docs/tow-boogie-v2-shopping-list.md) (superseded)

## Build

Needs Node 22.

```sh
npm install
npm test        # geometry and physics tests
npm run build   # → dist/index.html (also tow-boogie-v2-hull-concept.html), servo-box.html, towing-tank.html
```

Pushing to `main` runs the tests and deploys the built page to GitHub Pages.

`npm run shot` takes screenshots with local Chrome (`tools/shot.mjs`, macOS path). Serve `dist/` on port 8766 first, for example with `python3 -m http.server 8766`.

## Layout

```
src/       viewer: geom.js (model + physics), viewer.js (three.js), drawings.js (SVG), parts.js (BOM), wake.js, main.js (UI);
           tank.js (empty-craft solver), propulsion.js (coupled drive), tank-view.js (tracking scene), tank-main.js (experiments + telemetry)
           servobox.js (servo box layout + linkage), servobox-main.js (servo box page)
test/      node:test suite
tools/     screenshot helper
docs/      notes, parts list, images
archive/   first viewer, built from the original station/offset spec (superseded)
```

Hull geometry is in mm. X runs forward from the transom, Y is to the side of the centreline, and Z is up from the flat bottom.
