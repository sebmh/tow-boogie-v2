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

Open **Virtual towing tank** from the hull viewer on the same origin. The tank reads that browser's saved hull, including custom dimensions and weights. Select **Default hull** for a baseline, or switch case presets and adjust the hull, load and drive in the tank. Changes reset the experiment without writing back to the viewer. **Restore configuration** reloads the selected source. The tank starts with a straight cassette; Handling has a separate lateral thrust control. Use the viewer's checks for component fit.

- **Float & settle**: release the craft from the selected height above its static floating position, at the static trim, with zero velocity. Follow CG height and buoyancy for 6 s.
- **Resistance**: a carriage through the CG prescribes six equal speed increments up to the selected maximum. Each takes 1 s followed by a 2 s hold. **Resistance table** records speed, drag (excluding acceleration force), trim and wetted area at each hold's end. These are samples, not guaranteed equilibria.
- **Acceleration**: start from rest, ramp linearly to the requested controller duty ceiling, then hold it for the balance of 12 s. Forward speed is integrated from thrust and resistance; no final speed is prescribed. **Drive data & comparison** captures the operating point and compares the last two completed powered runs in this page. Peak thrust and acceleration use all physics steps. Cruise speed and DC power average the final second; an asterisk marks runs still changing speed (absolute acceleration at least 0.1 m/s² during that second).
- **Tow & foil**: tow a separate rider and board for 20 s. Choose **Both craft**, **Rider** or **Tow craft** to track either end of the line. **Release line** works while running or paused. For repeatable releases set a time under **Tow line** (0 stays attached); the motor continues its ramp and the rider coasts independently. Reset reconnects the line. The last two tow results are kept separately from unloaded acceleration runs.
- **Handling & waves**: compare a timed turn with an empty craft or the same rider setup. V2 has an editable rudder. V1 has no blade; try a rider turn, lateral tow attachment or crosswind instead. **Mid-turn** and **Finish run** advance the same fixed steps without waiting for playback. Run history is separate from the straight tests. **Straight run in calm water** zeros the commands and disturbances without changing gear or throttle.
- **Manual drive**: open `towing-tank.html#manual` for a three-minute, simulation-only free drive in **Follow** view. This runs the same handling, powertrain, tow and stability solvers without timed turns, throttle profiles or scheduled release. It never writes to hardware or to scripted run history.

Drag to orbit, scroll to zoom, or select **Side** for an orthographic waterline. The tracking grid has 0.25 m divisions. Force arrows scale with the square root of magnitude; drag is drawn at its effective height. Carriage and damping forces are not drawn. Traces sample at 20 Hz with independent vertical scales. Playback speed changes the clock, not the physics step.

### What the tank estimates

This is a provisional comparison model, **not measured performance**. It adds transient motion to the viewer's static calculations, not proof of greater accuracy. The first three experiments use an empty craft. The first four run straight on still water. No experiment includes prop suction, measured motor maps or CFD.

`src/tank.js` advances surge, heave and pitch at 240 Hz using semi-implicit Euler, with trapezoidal distance integration. Coordinates are SI, CG height is above the still surface, and trim is positive bow up (the opposite of the viewer's body-frame waterline slope). Inertia sums the component masses times squared distance from the CG in the pitch plane, plus `mass × (length² + height²) / 12` for the main distributed items. Smaller items are point masses. Added mass and impact loads are not modelled.

At each step the solver intersects the waterline with roughly 10 mm strips of the shared hull, integrating the flared section width minus the open channel. Displaced volume gives buoyancy; its horizontal first moment in world axes gives the pitching moment. The viewer's static float ignores the small rotation of the vertical CG-to-buoyancy offset, so a small initial adjustment is expected. As in that check, the case and appendages do not displace water. Wetted area estimates bottom, sides and flooded channel surfaces, not end faces or appendages. Heeled sections also count wet deck edges.

The following closures need calibration:

- **Planing:** keep hydrostatic support from actual immersion. Add only the velocity-dependent term of the viewer's zero-deadrise Savitsky relation: `q b² × 0.012 α^1.1 √(l/b)`, with dynamic pressure `q`, wet length `l`, mean wetted bottom beam `b` and positive incidence `α` in degrees. Use the wet keel chord including rocker, corrected for vertical velocity at the assumed pressure centre (75% of the patch from aft). Smoothstep this term from zero to full over length Froude number `Fr = V/√(gL)` of 0.3 to 1.0. **Do not add Savitsky's speed-independent support term.** As the craft rises, displaced volume and wetted length decrease.
- **Resistance:** pressure drag is dynamic lift times the tangent of positive chord angle. Add ITTC-style skin friction (`Re` floor 100,000, roughness allowance 0.0004), the viewer's pod, fairing and rudder drag at their own heights, and a provisional wave-making hump `0.12 × buoyancy × r² exp(1 − r²)` where `r = Fr/0.55`. Pod drag scales with submerged midsection, mast and rudder drag with wet span. These terms enter once, not as a second deduction from prop thrust.
- **Damping:** oppose vertical and angular velocity at rates `15 + 3V/L` and `18 + 5V/L` per second, respectively, scaled by wet footprint up to full damping at 40% of length × max beam. These empirical rates affect overshoot and settling. No results are extrapolated beyond ±30° trim or ±1 m CG height; incompatible loads may also have no static float solution.

### Design sweep · Stability lab (Phase 8)

Open **Design sweep → Stability lab** or `towing-tank.html#lab` for stock V2. The lab captures your V2 geometry, powertrain and tow gear when first opened. **Use current tank** replaces this snapshot; on V1 it uses stock V2 and your tow gear. The baseline retains the V2 installation including the starboard controller, with the battery centred, no flap and zero lateral thrust angle. All trials start prone with default shaft reaction, centred tow eye and zero helm. The V2 rudder remains passive. The separate V1 reference uses its own hull, pack, −15 mm provisional box offset and bent fin; it never competes with V2.

1. Set rider mass (excluding gear), command and cruise distance. Under **Search bounds** set equal endpoints to lock a dimension. Defaults sample length 1100–1500, stern 350–650, thickness 150–250, rocker 75–200, case front X 890–1000, shaft depth 150–300 and prop X 200–600 mm. X is forward from the stern. Each sample pairs a neutral installation with optional equal and opposite lateral **force on craft** angles (magnitude 0–5°, independent of vertical tilt), a starboard flap (span 40–180, chord 25–120 mm, incidence −6° to +10°), or both. Zero angle is already neutral. Flap centre is as far outboard as fits with a 5 mm margin, snapped down to 5 mm and capped at 260 mm.
2. **Run trials** starts a local worker embedded in the standalone HTML. Cancel or close to discard unfinished work. The same snapshot, start index, bounds and counts reproduce a deterministic Halton sequence snapped to control increments. Up to 10,000 samples undergo fit and static screening, **not** 10,000 full simulations. The beam widens where necessary to match the stern, the bow handle retains its distance from the nose, the plate extends to cover the pod, and the channel and tracks shorten to avoid the rocker. Mass and CG follow the shared geometry. Search rejects duplicates, capped rocker, unfloatable hulls, interference or clearance failures for the case, VESC, tracks, handles, rudder and mast installation, and channel walls below 10 mm. Many short hulls cannot house this equipment. The wall cutoff is a geometric filter, not a structural recommendation; the viewer still advises on walls below 60 mm. Flap weight, attachment loads, manufacturing tolerances and structural adequacy are unresolved.
3. The weaker restoring moment at ±20° (equal displacement, fixed rest trim) must be positive. Shortlist the strongest and, if space permits, the lightest meeting the baseline moment, then the next strongest up to the requested count (maximum 24). This biases selection toward static stiffness and can miss better dynamic designs. Only shortlisted hulls, their requested passive variants and the two references get full **240 Hz Handling** trials.
4. Select a design for exact dimensions, individual failures, peak heel, lesser stern clearance, bow clearance, standing and takeoff times. **Inspect** loads that trial including any perturbation, paused at peak heel or a model stop. Reset to replay from rest. Reopen the sweep to compare another without overwriting the snapshot. Results are local to the page; no saved viewer hull is modified.

**Trials.** Run 20 s from rest with a 6 s throttle ramp unless specified: steady cruise, 1 s aggressive ramp, a dip to 10% beginning 0.5 s after standing (0.25 s down, 1 s hold, 0.5 s up), straight release at 16 s, and 70 mm waves at 135° with 2.5 s period, 3 m/s wind and 0.5 m/s current toward 90°. Both wide carves use 12.5 percentage points/s, rider input from 11 s, release at 20 s and glide to 24 s. Five paired checks rerun cruise with static KT −10%, aggressive launch with KT +10%, dip with wet rider CdA +20%, right carve with intact case buoyancy, and left carve with maximum ventilation loss +20 percentage points. An inactive mechanism can give zero change. These are sensitivity checks, not confidence bounds.

**Comparison.** Require completed pop-up and 2 s continuous upright flight at the end or just before the scheduled release. Wide turns also need at least 180° of taut sweep in the commanded sense; the dip must recover command. Takeoff is the start of the first qualifying flight. Cruise Wh interpolates pack energy at the same rider through-water path length (integrated surge/sway magnitude), requiring 2 s continuous flight there too. Every run continues to its deadline or an explicit stop. Wet stern rails fail the dry-rail objective. Bow edge immersion, powered partial disk exposure, heel ≥35°, outward buoyancy, model stops and out-of-range probes are unresolved. Ventilation risk alone is flagged separately. Mixed means a paired check changed pass/fail. Only fully passing V2 configurations can be on the **stability front**: none of the other passing designs has equal or lower worst absolute heel and equal or greater minimum rail and bow clearances, with at least one strict improvement. These extrema include all stress checks. Mass, build changes, takeoff and cruise Wh are separate trade-offs; Δ Wh requires a passing baseline and a sign reversal under lower KT is flagged. A pass is not a safety claim.

**Reproducible fast-model example.** Stock V2, Code 810X, 90 kg plus 8 kg gear, 70%, 60 m, index 1, 1,024 samples, two finalists, both angles and flap separately. 408 samples passed fit and static screening. The 120 dynamic trials covered nine V2 configurations and V1; six V2 configurations passed all 12 checks. Sample 647 is 1460 × 650 × 205 mm, rocker 135, case front 985, prop X 225 and depth 275 mm.

| V2 configuration | Peak heel | Min rail / bow | Takeoff | 60 m | Installed mass |
|---|---:|---:|---:|---:|---:|
| Baseline | 14.42° | 26.60 / 91.59 mm | 11.10 s | 8.59 Wh | 24.88 kg |
| 647 neutral | 9.36° | 30.70 / 137.17 mm | 11.38 s | 8.77 Wh | 26.93 kg |
| 647 with 60 × 55 mm flap, Y 260, +8.5° | 7.92° | 40.93 / 151.28 mm | 11.48 s | 8.85 Wh | 26.93 kg + flap |

The lighter 430 neutral wetted a rail despite a lower peak heel than baseline. V1 reached the beam-ends stop in the aggressive launch. At **75%**, none of these nine V2 configurations cleared all checks: even 647 with the flap exceeded 35° and wetted the bow in a right-turn check. The 70% comparison does not establish a robust winner. No CFD, measured foil polar or historical rider-load fit underpins these estimates.

### Design sweep · Calm tow (Phase 6)

Open **Design sweep** in the tank header or load `towing-tank.html#designs`. This is a comparison of model predictions, **not validated optimization**. CFD is deferred. No rider loads, drag corrections or wing assignments are fitted from recordings.

1. Set the craft, drive and **Tow & foil** gear in the tank. The sweep snapshots these on first opening. **Use tank as baseline** replaces that snapshot with your current settings. Viewing a candidate does not replace it. **Restore original** reloads the captured configuration into Tow & foil, including the original rider weight. Switching between V1 and V2 starts a separate comparison; nothing is written to the saved viewer hull. Results last only in this page.
2. Set rider mass (initially 90 kg, excluding gear), throttle, ramp, rider travel, minimum continuous flight at the finish and optional peak pull cap. The last is a comparison constraint, **not a safe working load**. Each design gets the same calm start, line, release schedule, battery state, controller limits and 20 s deadline. The sweep does not use the handling experiment's weather or manoeuvres.
3. Under **Design changes**, set symmetric increments, or 0 to hold a parameter fixed. Each row changes **one** hull or installation dimension relative to the snapshot: V2 length, width, case front, shaft depth or thrust angle. V1 keeps its 54″ length and uses box centre rather than case front. Optionally cross these changes with both front wing references, preserving any custom baseline, profile, incidence and rear gear. This is not a search over interactions between every dimension.
4. **Run sweep**. Select any design name to inspect individual runs and failure reasons. **View** loads its nominal setup into the tank and pauses at the first 240 Hz tick reaching the target or ending the attempt. Reset and run to replay from rest. The main tank distance is **craft** travel; the sweep uses **rider assembly CG** travel.

**Scoring.** A pass requires reaching the requested distance before or at 20 s with no release, meeting the peak limit if set, and finishing in continuous flight for at least the requested duration (minimum 2 s). A prone rider must complete the pop-up; crouched runs keep the comparison posture. Launch is the start of the final uninterrupted qualifying flight, not first momentary lift or standing. Battery Wh includes launch and pack losses; interpolate elapsed time and energy between the steps bracketing the rider's finish line. The replay tick may therefore show slightly different energy. Δ is candidate minus baseline, only when both nominal tasks pass. Failures never count as energy savings.

**Limits.** Infeasible means a starting flotation, line, gear or selected fit check failed (including case footprint, V2 channel and plug room, or mast clearance). These checks do not establish structural or installation safety. Use the viewer for detailed V2 warnings. Out of range means a design or perturbation exceeded control bounds or the dynamics left the model envelope. Failed means the simulated attempt missed a task requirement. The solver does not clip invalid designs into the search range.

**Sensitivity.** In addition to nominal, perturb the static prop thrust coefficient by ±10% and, for prone launches, wet rider drag area × Cd by ±20%, one at a time. These are illustrative stress tests, not confidence intervals. The Wh range includes only passes; check the pass count. Ambiguous flags mixed outcomes, a partially emerged prop disk or a reversal in the energy difference versus the baseline under matching perturbations. No flag guarantees a robust result. The tests do not span other major uncertainties such as hull resistance, foil polars, rider balance and actual controller settings.

**Repeatable example:** V2 defaults, 90 kg plus 8 kg gear, prone, 75% over 6 s, 80 m, 2 s final flight and no pull cap. Code 810X starts its finishing flight at 9.62 s and uses 11.63 Wh; AXIS PNG 1150 starts at 7.29 s and uses 11.72 Wh. Changing to 555 mm width with AXIS gives +0.069 Wh relative to the original Code baseline, but −0.014 Wh under the lower static thrust coefficient. The difference changes sign, not evidence of a real-world advantage.

### Offline bare-hull comparison (Phase 5, deferred)

**Status: case generator and comparison workflow, not a CFD result.** No solver or cached OpenFOAM image was available on the development host. Geometry and post-processing have numerical tests; the mesher, wall treatment and solver must still be run and inspected. No CFD or VESC-derived correction has been applied to the tank.

Use Node as for the rest of the project. Generate a **new** directory for each condition. No cloud account, image pull or solver installation is part of these commands.

```sh
mkdir -p cfd-runs
node tools/cfd.mjs generate cfd-runs/v1-3-coarse v1 3 coarse
node tools/cfd.mjs generate cfd-runs/v2-3-coarse v2 3 coarse
```

Arguments: output directory, `v1` (estimated Beater) or `v2` (design defaults), water speed **1–8 m/s**, and `coarse`, `medium`, `fine` or `halfCo`. These are repository defaults, not browser storage. `case.json` contains SI properties, the five fast-model predictions and an input digest. Generation refuses existing output. Generated meshes and histories do not belong in Git.

On a suitably provisioned machine with **OpenFOAM Foundation 10** already installed, source its environment. Use `interFoam` from this release (not a date-numbered OpenCFD release). Run a single centre case first. Check the logs and fields before spending time on the four perturbations. The runner is serial, writes logs inside each pose, refuses used directories and stops on utility failure, an open or self-intersecting surface or a failed mesh check.

```sh
caseRoot=cfd-runs/v2-3-coarse
sh tools/cfd/run.sh "$caseRoot/centre"
node tools/cfd.mjs compare "$caseRoot"
for pose in lower higher down up; do
  sh tools/cfd/run.sh "$caseRoot/$pose" || break
done
node tools/cfd.mjs compare "$caseRoot"
```

**Matched condition.** `bareHullReference()` runs the same 240 Hz resistance sweep to the requested speed without pod, mast or rudder forces **or their moments**. It checks settling, then evaluates fixed poses with zero heave and pitch rates, so no artificial damping force enters the reference. Both models use the installed mass and CG; only the bare hull displaces water. No propulsion, line, rider, appendage, strap, box or carved installation detail is present in the CFD surface. Do not compare directly with the browser's total drag. Both hulls keep their own hydrostatics and weights.

The exporter uses `model.mesh`, converts mm to m, removes two collapsed bow triangles and splits the V2 deck triangle at the end of the open channel so every edge has two opposite uses. It checks positive signed volume. X points toward the bow, Z up, the undisturbed surface is Z = 0 and the CG is `(0, 0, cgHeightM)`. The mesh rotates **bow up** about the CG before translation. `centre` uses the fast model's attitude. The four other solves perturb it by ±10 mm CG height or ±1° trim at the same speed. These are **captive** runs, not moving-mesh predictions of free trim.

**Case physics.** Air/water VOF, gravity 9.81 m/s², 1000 and 1.2 kg/m³ water and air, kinematic viscosities 1e−6 and 1.5e−5 m²/s, surface tension 0.072 N/m. Both phases enter at `−speed` along X with a split at Z = 0. The outlet and open top use zero reduced pressure; sides and bottom use symmetry. Domain X −9.6…3.2 m, Y ±3.2 m, Z −2.4…1.6 m. Start from uniform flow and a flat interface; allow at least 16 hull transit times. `snappyHexMesh` refines the interface region and hull. The initial k–ω SST closure uses 1% inlet turbulence, 40 mm length scale and wall functions, **without prism layers**. This is a screening mesh; check `y+`, wet near-wall resolution, the narrow channel, waterline, wake and air entrainment before trusting pressure or viscous resistance. Open boundaries can reflect waves. Check domain size separately.

**Reading the output.** `compare` reads Foundation 10 `postProcessing/hullLoads/0/forces.dat`, not a user-supplied speed or drag estimate. It requires a completed solver log, passing mesh check, matching input digest and CG, valid pressure/viscous pairs and a continuous final window. The force object integrates reconstructed `p` in Pa (not `p_rgh`) and viscous stress on the entire hull including the air side. Do **not** multiply by density again or add buoyancy separately. Resistance is `−Fx`, support `Fz`, bow-up moment `−My` about CG. Weight is subtracted only when solving for equilibrium. The fast model omits explicit hull air drag, a residual difference.

`results` reports matched-pose means, component drag, half-window drift and CFD-minus-fast differences. Integration uses physical time, including interpolation at the ends of the final four `L/U` transits. The two adjacent halves must agree within 3% of mean resistance, 2% of weight for support, and 0.5% of weight × length for moment. These are **screening tolerances**, not confidence bounds. Exit 2 indicates drift; inspect the histories, residuals, interface and mass conservation, and lengthen or refine a fresh run. Missing centre data, invalid or truncated histories and changed case inputs fail rather than returning an estimate.

Only five stationary poses allow a local coupled heave/trim estimate. Central differences give the Jacobian of `(Fz − mg, −My)` with respect to height and trim. Solve the linearized balance and interpolate resistance. Reject non-restoring, ill-conditioned or out-of-stencil solutions (`|Δz|/10 mm + |Δtrim|/1° > 1`). `localEquilibrium` is an interpolation, not a simulated motion or an independently validated trim. Check a new captive solve at the inferred pose before using it.

**Resolution and uncertainty.** Repeat at identical hull and speed on `medium`, `fine`, then `halfCo` and pass all four directories to `node tools/cfd.mjs compare`. Nominal hull cells are 12.5, 8.33 and 6.25 mm; `halfCo` repeats medium with both Courant limits and maximum timestep halved. `sensitivity` reports signed changes for available stationary pairs. Inspect whether successive drag and trim differences decrease, check timestep sensitivity independently and report any oscillation. A small stationarity drift alone does not establish grid convergence. Refine further if discrepancies are comparable to the design effect.

For optimization, first compare displacement, transition and planing conditions separately (e.g. 2, 3 and 5 m/s). At **3 m/s the fast model alone** gives V1 24.97 N at −2.14° and V2 28.94 N at −0.83°. Holding V2 trim fixed and moving height ±10 mm changes its prediction to 23.76–36.53 N. This is pose sensitivity, not a CFD error bar or a hull ranking at equal mass. Preserve per-hull differences, mesh/time sensitivity and the input hash. Do not fit V1 residuals to V2, tune against mixed-load recordings, or promote a design until the effect exceeds numerical and model uncertainty.

Reference conventions: [Foundation v10 DTCHull tutorial](https://github.com/OpenFOAM/OpenFOAM-10/tree/master/tutorials/multiphase/interFoam/RAS/DTCHull), [interFoam fields](https://github.com/OpenFOAM/OpenFOAM-10/blob/master/applications/solvers/multiphase/interFoam/createFields.H) and [forces output](https://github.com/OpenFOAM/OpenFOAM-10/blob/master/src/functionObjects/forces/forces/forces.C).

### Handling, stability and water

Open `towing-tank.html#handling` to start directly in this experiment. The link selects the test only; it does not store or transmit any configuration.

For a baseline select **V2 · Default hull**, **Handling & waves**, **Empty craft**, 75% throttle and a 6 s ramp. Try 5° then 10° rudder with no other commands. The default turn runs from 11 to 17 s including 0.75 s ramps. **Drive data & comparison** shows the last two runs. Under these assumptions the held-command water radius is about 27 m then 14 m. This is a sensitivity example, **not a measured turning circle**. For a disturbance test use 100 mm waves travelling at 135° with period 2.5 s, a 4 m/s wind and a 0.5 m/s current both toward 90°. Reset repeats the same phase. Initial heel tests recovery even without forward motion.

- **Frames:** ground X follows the initial bow, Y points right, Z up; heading and all direction controls are positive toward +Y. Wind, current and waves point **toward** travel. Positive roll raises the right edge. Start at rest relative to water. Surge and sway are water-relative, rotated into the new heading after each impulse. Add current only to transform velocity into the ground frame. **Top**, **Follow** and the map keep initial forward up and initial starboard right. With both craft shown, mint marks the bow axis, amber the perpendicular rider offset and grey the turn-entry heading. The readout tracks changes in heading and ground course from the start of each manual command or timed window through key-up. Ground course change is unavailable if ground speed falls to 0.5 m/s or less. Use **ground speed**, not water speed or shaft speed, when comparing valid GNSS fixes.
- **Turn measurement:** the live radius uses water-relative path curvature `(u ay − v ax) / speed³` from body velocity and force acceleration. The comparison instead divides water distance by absolute net change in course (heading plus drift angle) during the plateau. Exclude speeds ≤0.5 m/s; report no held radius below 2° of net turn. This is not a circle fit for a reversing or oscillatory path. Peak angles are absolute; heading change is signed and unwrapped.
- **Loads:** `src/handling.js` adds sway, yaw and roll to surge, heave and pitch. Two hull cross-flow stations and the immersed mast oppose local slip including angular rates. Neither fixes a pivot. Roll and yaw inertia use component offsets and an estimated transverse radius of gyration of 21% of beam. The craft can pass 35°; see the limits below.
- **Steering:** the rudder uses wet span, chord, quarter-chord arm and overlap with the viewer's spreading prop jet. Add `overlap fraction × 2T/(ρ × jet area)` to squared forward speed for the blade only. With local drift included, lift slope is `2π AR/(AR + 2.5)` per radian, capped at ±0.9 lift coefficient. Side force acts at mid-wet-span. Induced drag uses efficiency 0.8, in addition to the original skin drag counted once. No measured rudder polar, prop swirl or actuator dynamics.
- **Rider:** the full 3D line acts at the offset eye and hands with opposite forces and local moments. Offset represents a hypothetical mounting arm. For ordinary turns under tension the rider aims along the line plus the rider angle, with yaw-rate feedback limited to ±0.9 rad/s, a bank target based on `atan(speed × requested yaw rate / g)` limited to ±0.45 rad, and line moments superimposed. The foil polar uses local normal velocity `w cos(bank) − v sin(bank)`; resolve its normal force back into vertical and lateral components so redirecting lift cannot produce thrust for free. Lateral slip is damped. See wide turns below for the alternate control strategy.
- **Weather:** apparent wind is air velocity minus ground velocity. Use drag areas 0.085 m² for the craft and 0.45 m² for the rider. Only the incremental longitudinal wind load is added to the calm model, which already includes rider air drag. The water shader and solver share `η = H/2 × sin(k·(position − current × t) − ωt)` with `ω = 2π/period`, `|k| = ω²/g` and a two-second smooth startup. Local elevations affect hull strips, appendages, board, mast and wings. Vertical water velocity affects incidence and damping, attenuated with depth at the wings. There is no horizontal wave orbital flow, diffraction, slamming or breaking. Wake ribbons follow past stern positions and drift with current; **the wake is visual only** and does not feed forces to the rider. Sierra Water is a visual reference, not a solver or dependency.

### Roll, stern rails and launch trim

Open `towing-tank.html#roll` for **Stern**. Looking forward, port is left and starboard right. **Moment breakdown** pauses at the current tick. Handling, Manual drive and Stability lab include these transverse loads; the first four experiments and Calm tow sweep stay straight. None of the following comparisons are measurements, calibration targets or safety predictions.

- `src/rails.js` solves displacement, pitch and roll together at rest. The provisional V1 combined box offset of 15 mm to port gives +0.91° list (port down); the V2 starboard VESC and centred battery give −1.13°. Box displacement is limited by both ends of the footprint, with 2 mm per side in the V2 channel. Initial heel is an extra disturbance.
- Each heeled section clips its polygon, including both rails and the channel, to a local waterline (wave linearized across the slice). Displaced first moments supply righting moments directly. The **one** planing load uses projected beam (`cos(heel)` inside the beam power), tilts with heel and acts at a depth-weighted transverse centre. Roll damping starts at 0.625 of critical using the equilibrium derivative and scales as the square root of current/rest transverse waterplane second moment about the CG. Signed waterline crossings handle disconnected rails. This is an estimated radiation loss, not an added static spring.
- In heading axes, moments of force **on the craft** about the CG are `y Fz − z Fy` (roll), `x Fz − z Fx` (bow up), `x Fy − y Fx` (yaw right). Positive pod yaw directs thrust to starboard, jet aft and to port, independent of vertical tilt. A below-CG aft force to starboard can lift starboard yet turn the bow left. Shaft reaction is a separate signed couple from estimated operating torque projected along the shaft, assumed starboard down, reversible or disabled for diagnosis. Depth and fore/aft position can change moment arms, inflow, trim and load, not the torque multiplier.
- Mast and rudder loads use rotated endpoints, wet centroids and local flow normal to each blade, including roll and yaw. Prop depth and the leading-edge air path use their own water elevations. Ventilation risk starts before partial disk exposure; neither means a measured loss of thrust.
- V1 has two estimated rectangular blades and an inboard horizontal tip at the starboard foot. Set tip span to zero for plain fins. V2 optionally trails a starboard flap. Eight samples use projected chord and span immersion, local relative flow, the rudder lift slope and cap, profile Cd 0.014 and induced Cd `Cl²/(π × 0.8 × AR)`. The uncertain V1 junction effect interpolates between a free tip and a mirror extension (twice the effective AR at full root immersion, **unchanged physical area**), fading over one chord of root depth. Default 50% is the midpoint, not fitted. There is no measured polar, prop swirl, resolved spray or separated wake.
- **Left / Straight / Right** centres the eye and shows the mid-turn state. At 14 s the V1 rider is 1.15 m to starboard, the line pulls right by 21 N and the bow turns left at 3.8°/s despite heading +11.4°. V2 turns left at 6.6°/s. A scripted tow ignores helm commands even after release. The centred V2 blade still resists slip.
- **Compare roll cases** uses calm water, no release, zero helm and centred eye. At 75% in 6 s V1 peak starboard-down heel is 9.1° bent, 19.0° plain and 13.9° without fins. The bent tip helps, but vertical blades alone can add adverse lateral moment. Junction effect 0–100% gives 10.6–8.0°; incidence 0–6° gives 11.4–7.2°. Minimum starboard clearance with/without fins (−10.8/−14.5 mm) still differs less than reported. With a 1 s ramp even fitted fins fail to prevent a beam-ends excursion. V2's 1 s minimum is 54.4 mm, 60.2 with the flap or 46.1/62.4 at −2°/+2°. These are configuration sensitivities, not hardware corrections.

**Large heel.** Open `towing-tank.html#stability` for a 75% V2 hard starboard carve at 17 s. **Moment breakdown** shows both the live moment and a separate calm cross curve: at resting trim, bisect heave to equal loaded displacement every 5° on each side. The peak is maximum sampled restoring moment, not an angle of capsize. Dry reserve is the remaining unsubmerged volume; the forward fifth is hull only. Default excludes enclosures. **Include intact battery case** adds a separate rectangular envelope above the deck or in the open channel, never a second planing surface. It is an upper buoyancy estimate, excluding rounded corners, leakage, case drag and other boxes. On V1 at 60° starboard down this changes static restoring moment from 8.9 to 11.2 N·m; the same 70% wide right run changes from crossing 90° to reaching 85°. Neither extreme is a reliable prediction.

35° craft heel flags an exploratory region; an outward buoyancy moment beyond 5° from list describes instantaneous loading, not proof of irreversible instability. “Near level” records a subsequent return within 5° of list below 0.1 rad/s roll rate. Beam ends (90°) terminates the run before inversion. Roll rate 12 rad/s, yaw rate 5 rad/s, pitch 30° and rider bank 35° are model stops. A low bow edge is distinct from both deck edges submerged at 90% of length. Geometric emergence is tracked; trapped water, impact, full inversion, rider balance failure and submerged recovery are unresolved. **Fall** in Manual drive imposes separation, removes the rider from simulation and leaves the craft moving with helm neutral. **Release** keeps the rider gliding. Neither a failed pop-up nor board touchdown triggers a fall.

**Compare dip & battery** pairs steady and reduced commands at the present box position and adjustable fore/aft shifts (V1 centre, V2 front, both from stern). Other scenario inputs stay fixed. Invalid fits and partial runs are retained. **Throttle after standing** triggers from actual completion of a prone pop-up, never a speed threshold or log label. Defaults: wait 0.5 s, reduce to at most 10% over 0.25 s, hold 1 s, return to the underlying command over 0.5 s. A failed pop-up never triggers it. Line angle is from eye toward hands. Stern uplift is tension times sine of that angle, zero on slack or release. The actual pitch moment also includes the horizontal pull at eye height.

Bow clearance is the lowest local outer deck edge on the forward fifth, including the tip. Reserve is the remaining unsubmerged hull volume there using each hull's rocker, flare and channel. The **plough risk** heuristic is negative pitch with the keel at 90% of length wet above 1 m/s forward speed. It is not a measured onset. The first bow deck contact flags all subsequent motion as outside the model, even if the integrator continues.

With default V1, minimum bow clearance after standing falls from 73.7 to 8.0 mm with the dip. Moving the box 90 mm forward gives marginal contact (−0.6 mm) **during the hold**, not evidence that reapplying power caused a dive. This difference is smaller than plausible geometry uncertainty. V2 defaults give 181.9 versus 110.0 mm. Box position, hardware and hull differ; these are not isolated hull effects.

### Driving the simulation

Choose the hull and load first. **W** starts or resumes and adds 12.5 percentage points per simulated second. For the standard prone launch, hold it for six simulated seconds to reach 75%, then let go. **S** backs off at the same rate. Throttle holds on release and cannot reverse. **Space** cuts the command immediately without freezing motion. Press W again to reapply. The on-screen buttons also accept press-and-hold.

**A / D** control only the rider while attached. Tap for a small adjustment (±18° aim after 0.5 s); hold on foil for a wide carve. D sends the rider right; a taut line pulls the stern right and tends to turn the bow left. A reverses the pull. **R** or **Release** drops the rope, not the throttle. Only an empty or manually released V2 can steer with its rudder (±12°). Release centres the blade; press A/D afresh for recovery. V1 has no rudder and becomes throttle-only.

For an **ordinary** turn, untick **Progressive carve**. On foil at 75%, hold D from 11 to 17 s. V2 changes heading by −42.0°, ground course by −41.2° and travels 11.6 m left of its entry axis (hands-off: +8.8°, +8.8°, 3.3 m right). V1 changes by −24.1°, −23.7° and travels 7.2 m left (hands-off: +5.8°, +5.8°, 2.3 m right). Initial drift and steering lag matter: one second in, V1 can still travel right before the path bends left. These are fast-model comparisons, not measured turns.

**Wide carve and glide.** Open `towing-tank.html#carve` for V2 paused just before release. Resume for the glide, reset to replay, or select **Handling & waves → Rider manoeuvre → Wide left / right & glide**. These cases override command timing, eye offset, added heel and dip, not gear or weather. To drive a similar run manually use the default 6 m line and Code 810X, hold W for 5.6 simulated seconds (70%), then hold A or D from 11 s and press R at 20 s. The script eases in the initial aim over 0.75 s rather than the manual 0.5 s.

After one second of sustained on-foil input with a taut line, the rider banks out instead of aiming back at the eye. Assumed maximum bank demand is 0.48 rad, eased by the cosine of the angle between outward-going course and pull as the rider approaches a beam reach. The board follows water-relative velocity using course rate and slip feedback with counter-torque capped at rider assembly weight × 0.25 m. Key-up levels the board, but the line can keep bending the path. Small-turn control resumes once aligned and level. Slack or release removes line force and eye tracking, not momentum. Handling permits signed surge; drag opposes backing, planing and attached foil lift are forward-only. Reverse prop inflow uses static loading, not reverse drive or regeneration. Bank, foot authority, cross-flow and low-speed propulsion remain provisional.

In **Top**, mint and amber trails show the last 12 seconds of craft and rider ground tracks. Sweep unwraps rider CG bearing about the moving craft CG during taut intervals, clockwise positive. It is not bow yaw. **To line** measures the rider's horizontal water velocity against the hand-to-eye direction. At release those angles and the minimum craft water speed freeze; live speeds are magnitudes through water.

In calm scripted 70% V2 runs right/left inputs give −326°/+363° of sweep, with 6.26/6.38 s on foil below **2 m/s craft speed**. Just before release the craft moves at 1.70/1.49 m/s, rider 5.90/5.82 m/s, tension 384/396 N, DC power 3.09/3.10 kW. The rider glides about 10 m along the release tangent in two seconds. Default V1 reaches beam ends at 13.78/14.67 s instead. No inversion or safety inference.

Pause or leave the tab to clear held inputs and freeze the simulation. The setpoint is retained; reset starts again at zero. Controls do not capture typing in form fields or dialogs. After editing, select **Run** to focus the scene. Changing the setup resets the run. The ground trace and plots show at most the last 20 seconds; rail and bow events cover the entire run. The same motion limits apply as in Handling.

**Fullscreen** expands just the scene, transport and driving instruments. Exit with **Esc** or **Exit fullscreen**. If the host denies native fullscreen the panel fills the page instead. Resizing or expanding clears held inputs without resetting the current run. Switching **Scene** deliberately starts a fresh run with the same configuration. `#manual` defaults to the test tank; `#lake` opens Sierra lake. The lake Follow camera stays at a fixed slight shoulder angle to see past the rider. Use Top for exact launch axes. If the lake shader fails the simulation resets to the tank and reports the failure.

**Sierra lake.** Adapted from [Sierra Water by Rehan](https://patch.gg/rehan/sierra-water), revision `263fa89ec0531773bd45fc50d42858929b2a5e01` (MIT, full notice in `src/tank.html` and the built Model notes). `src/lake.js` uses the four forward swell components from `lake-swell.js`, dispersion from `spectrum.js`, and three portable wind waves from `breeze.js`. These replace, not augment, the single tank wave. Wind direction rotates the spectrum; wind-wave amplitudes scale by `0.5 + wind speed (m/s) / 12` for residual chop. **Lake waves** scales all amplitudes (default 50%); 0% gives flat physics. The spectrum is illustrative, not a forecast.

For each component, phase is `k · (ground position − current × time) − ωt + phase₀`. The 240 Hz solver and displaced GPU surface use the same phases, amplitudes and two-second startup. Hull strips sample water height and transverse slope; rails, appendages, rider and board sample their own positions. Vertical water velocity follows each wave in the current frame, decaying as `exp(−|k| × depth)` at the foil. There is no horizontal orbital velocity, shoreline interaction or wake feedback. `src/lake-view.js` adapts the reflected-ray and Fresnel treatment from `water.js` and `optics.js` with Three.js planar reflections and an original generated panorama. Fine ripples, glints and wake ribbons are visual only. No demo controller, artwork, Patch helper, network fetch or uploaded data.

### Rider, board and foil

Open `towing-tank.html#tow` and select **V2 · Default hull**. At 75% and a 6 s ramp the model starts the pop-up around 3.92 s, reaches standing at 5.52 s and lifts off at 8.57 s on Code or 6.82 s on AXIS. At 55% both stand but only AXIS lifts off. At 30% the rider stays prone; try a scheduled release at 5 s on the 75% run to interrupt the rise. **Drive data & comparison** keeps these events separate. These are sensitivity checks, **not measured takeoff thresholds**. Only the prone-to-standing sequence was confirmed, not the board, posture timings or drag coefficients.

Both tow experiments share **Prone → pop-up** and the earlier **Crouched from rest** option. For prone starts, solve initial draft by balancing weight with board plus effective rider displacement. At an assumed 1 L/kg, 22% of body volume represents limbs exposed alongside or behind the deck (180 mm vertical extent starting 90 mm below deck); the remaining 78% spans 240 mm above deck. Clip each immersion to 0–100%, fade it out during the rise and apply `q × immersed fraction × CdA` body drag with editable `CdA = 0.075 m²`. This is a lumped approximation, not anatomical geometry. A small board can start partly submerged but may never provide enough support for a pop-up.

The assumed rider waits until 3 s, 1.6 m/s board speed through water, >20 N tension and ≥90% weight support from board buoyancy, planing and foils. These are posture cues, **not flight criteria**. A 1.6 s smoothstep brings the hands from 900 mm reach and 160 mm above deck to 460 mm reach and 850 mm above base. Rider CG rises from 140 to 760 mm above deck, air drag area increases from 0.17 to 0.45 m², and pitch inertia and fore/aft balance authority change. Apply relative point velocities to the line and board without jumping the combined CG. Release, speed below 60% of the trigger or support below 65% during the rise reverses it. No retry, pumping, post-stance fall or active joint dynamics are simulated.

The reference selector changes the front planform only. Both wings start with the same editable section and incidence. Mean chord `S / b` and aspect ratio `b² / S` follow area and span; editing mean chord changes area at fixed span. The same geometry drives rendering, finite-wing lift and induced drag.

| Front wing | Span | Reference area | Mean chord | Outline used |
| --- | ---: | ---: | ---: | --- |
| [Code Foils 810X](https://codefoils.com/product/x-series-front-wing/) (default) | 814 mm | 810 cm² listed | 99.5 mm | Estimated ellipse, AR 8.18 (listed 8.2) |
| [AXIS PNG 1150](https://axisfoils.com/products/png-1150-carbon-hydrofoil-wing) | 1150 mm | [1713 cm² projected](https://www.watersportsbase.com/product/axis-png-1150-carbon-hydrofoil-wing/) | 149.0 mm calculated; 148.9 mm listed | Estimated taper with 180 mm maximum chord, AR 7.72 |

AXIS lists 1778 cm² **true** area; using that instead of projected area would change both load and aspect ratio. The outlines, profiles, stall curves, rear setup, board and rider are assumptions. Neither wing is assigned to any recording.

`src/tow.js` advances the rider assembly at the same 240 Hz as the craft. The two sets of position, velocity, pitch and pitch rate are independent. In particular the rider does not inherit boat speed.

- **Line:** initial slack shortens the straight distance between the eye and hands. For positive extension `e`, tension is `max(0, k e + c de/dt)` using endpoint velocities including pitch. Slack or release gives zero. Apply equal and opposite forces along the line and take each moment about its own CG. V2 uses the viewer tow eye; V1 assumes the aft deck edge. The massless line's sag is visual only. No water drag, breaking load or recoil is predicted.
- **Board:** the default 1800 × 640 × 125 mm elliptical prism displaces up to 113 L. Require enough volume for the crouched start. Forty longitudinal strips give local draft, buoyancy and moment. Each wet strip adds `0.45 q A α` planing support at positive local incidence capped at 0.35 rad, with a 15 mm contact ramp. Skin friction, pressure drag, a wave hump and vertical damping fade with contact. The board loses all water support when clear. Clearance is the lowest base point relative to calm water.
- **Balance:** the default 70 kg rider moves relative to 8 kg of gear. The combined CG and hand position follow the shift. Requested pitch in radians is `bias + 0.42 (target height − centre height) − 0.2 vertical speed`, limited to −5°…10°. Forward shift from stance is `1.8 (pitch − request) + 0.45 pitch rate` in metres, bounded by travel and approached with a 0.15 s lag and 1.2 m/s rate limit. Zero travel fixes stance. This controller cannot set actual pitch or height.
- **Foils:** each wing sees its own velocity including rotation. Effective incidence includes installation and profile zero-lift angle. `CL` slope is `2π / (1 + 2 / (AR e))` per radian up to stall. Beyond stall lift decays exponentially, while drag retains the stall value and adds a separated-flow term. Drag below stall is `CD₀ + CL² / (π AR e)`. Lift acts normal to local velocity, drag opposes it. Both fade over the last mean chord of submergence and vanish dry. Mast drag scales with wet span, chord and profile; fuselage drag uses length, diameter and immersion. Air drag uses an estimated 0.45 m² rider drag area. These approximations omit downwash, breach transients and wake interaction.
- **Flight:** first lift-off requires positive clearance, foil vertical support ≥80% of total weight and an immersed, unstalled front wing. Two continuous seconds qualifies as sustained. Losing support resets the current interval. A transient jump, a particular speed or a replay label cannot trigger sustained flight. Excessive trim or heave stops the run rather than extrapolating a fall.

### Battery, VESC, motor and propeller

The [electrical note](docs/tow-boogie-v2-electrical.md) targets a 12S, approximately 50 Ah Li-ion pack (50.4 V full, about 150 A continuous capability) and a Flipsky 75200 Pro V2. The [parts list](docs/tow-boogie-v2-parts-list.md) gives a single 65161 and a 150 mm prop. The tank uses the viewer's actual prop diameter, location, shaft depth and tilt. Battery capacity and component masses are independent inputs: adjust both when changing pack designs.

**Run hardware** applies the reference pack size and prop dimensions to the selected hull. Four Turnigy Graphene 6S 12 Ah packs in two parallel strings of two in series give 12S 24 Ah (44.4 V nominal, 1065.6 Wh at 3.7 V/cell). The EASYFOIL aluminium AW-7075 prop is Ø153 mm with 6-inch (152.4 mm) pitch. This is a configuration to try, not an identification of the prop in a recording. The Flipsky 65161 and 75200 V2 Pro are common to both setups. The preset keeps the current estimates for winding, blade count, losses and controller limits; nominal energy does not imply usable capacity. **V1 defaults** or **V2 defaults** restores the selected craft's drive estimates and prop diameter. Neither changes mass or mounting.

**Craft configuration → V1 · Beater 54″ reference** switches hulls, unlike the drive-only preset. The reference runs used a 1371.6 mm Catch Surf soft-top, a forward box containing battery and controller, a GONG Galaxy V1 mast stump and a shaft about 250 mm below the underside. V1 starts with the 12S run hardware; switching back restores V2 drive assumptions and the selected viewer geometry (default shaft depth 180 mm). Neither hull imports the other's resistance.

V1 is a dimensional approximation, not a scan. The reported tail is about 370 mm wide, board about 70 mm thick and wide point forward. The initial 510 mm beam, rocker, exact outline, four mass groups, box envelope and location, pod and mast section are estimates; adjust them under **Design estimates** and **Propeller & installation**. It has an intact deck, no V2 battery channel, reinforcement plates, separate VESC box, cassette, rudder or strap. The mast uses the same profile drag equation with its own estimated chord, thickness and span. The same planing assumptions apply; a forward-heavy, bow-down board under a CG carriage may never reach positive incidence. Do not treat this as a measured resistance curve. **Estimated thrust vs inflow** in the drive dialog isolates prop performance at the selected target duty, starting charge and full immersion, independent of hull speed.

**Assumptions, not measured curves or controller recommendations:** 120 rpm/V is one [65161 variant](https://flipsky.net/products/flipsky-electric-outboard-motor-65161-6000w-electric-propeller-outboard-motor-inflatable-boat-electric-outboard); the project's winding is unconfirmed. Try 100 rpm/V for comparison. The default 150 mm pitch, three blades, losses, charge state, current ceilings and curve coefficients are editable estimates. V1's reported 100–110 A draw is not a verified V2 limit. The model neither communicates with hardware nor predicts thermal or component safety limits.

`src/propulsion.js` solves the forward-motoring operating point at every physics step, assuming shaft speed settles quickly compared with craft motion:

1. **Inflow and prop:** project velocity at the prop (including heave and pitch rate) onto the shaft, taking nonnegative axial advance `Va`. For shaft speed `n` in revolutions/s, diameter `D` and pitch `P` in metres, use `J = Va/(nD)` and `KT = KT₀ (blades/3)^0.8 (P/D) max(0, 1 − J/(P/D))`. Gross thrust is `ρ n² D⁴ KT` times the immersion and ventilation factors. Zero RPM gives zero thrust. The linear fall to pitch speed is a surrogate, not a measured open-water curve.
2. **Immersion:** the disk area below still water follows the circular segment at the tilted shaft centre. Ventilation risk rises linearly as upper-tip depth falls below 0.3 diameters projected vertically, widening to 0.6 diameters as the mast leading edge clears the water by 10 mm. Risk scales the editable maximum loss. This is a clearance heuristic, not a prediction of ventilation onset or cavitation.
3. **Torque:** solve momentum theory `T = 2ρ A vi (Va + vi)` over immersed disk area `A`. Required shaft power is `T (Va + vi) / η` plus profile torque times angular speed. Profile torque is `ρ n² D⁵ KQprofile (blades/3)` scaled by the same wet and ventilation factors. This requires power even at zero boat speed. No reverse, regeneration or freewheeling prop drag is modelled, including during the unpowered resistance sweep.
4. **Motor and VESC:** use a DC-equivalent torque constant `60/(2π Kv)` in N·m/A. Equivalent phase current is shaft torque divided by this constant plus a speed-proportional loss current. Motor voltage is `rpm/Kv + Iphase Rmotor`. Divide electrical input power by estimated VESC efficiency to get DC demand. This is not a reconstruction of VESC firmware or phase-current conventions.
5. **Battery:** approximate open-circuit volts per cell as `3.2 + remaining charge fraction`. Solve `Pdc = Ibat (Voc − Ibat Rpack)` on the lower-current branch. Bisect RPM for the highest speed satisfying loaded voltage floor, duty, pack current, VESC battery current and phase current simultaneously. Integrate `Ibat` for charge and `Voc Ibat` for battery Wh, including internal losses. Displayed DC watts use loaded terminal voltage. Reset restores the starting charge.

### Local VESC replay

In the tank, open **VESC replay → Open CSV files**. Choose one or more semicolon-separated VESC Tool recordings. Use the original `2025-MM-DD` filenames for the pack and recording split. Processing stays in the browser tab; closing the dialog pauses playback and keeps the work, while **Clear all** or a reload removes it. Do not commit raw recordings or locations. The analyzer (`src/vesc.mjs`) reads only `ms_today`, `input_voltage`, `current_in`, `current_motor`, `erpm`, `duty_cycle`, `fault_code`, `gnss_posTime`, `gnss_gVel` and `gnss_hAcc`.

Play, scrub or click a trace. The four traces scale independently. Electrical power is terminal volts times input amps. Energy is **observed-only net DC Wh**, integrated between successive good samples, never across faults, clock breaks or gaps over 0.5 s. This is not full-trip consumption: counters can advance across missing time, notably on July 30 and September 1. Do not compare it directly with the simulation's open-circuit Wh.

Only valid GNSS/GLONASS speed over ground (`gnss_gVel`, m/s) appears as dots at `gnss_posTime`, never VESC shaft-derived `speed_meters_per_sec`. The two clocks are milliseconds of day. Repeated or stale timestamps, poor accuracy, implausible jumps and unalignable fixes are filtered. Each accepted fix maps to one controller sample within 150 ms; the cursor otherwise shows no speed. Orange indicates motion with negligible power and ERPM, not a powered speed record. Water current can make ground speed differ from the tank's still-water speed.

Select an **Event** and **Focus event** to inspect it. Suggested states use power, electrical RPM and speed progression; they cannot establish rider presence, a fall, foil lift-off or release. A high-RPM flare can also indicate prop unloading. Set a reviewed label and confidence separately for each interval. An unreviewed suggestion is never a confirmed label. Change the label to reset confidence.

The 2025 switch from a 52 V Li-ion e-bike pack to the 12S LiPos has no confirmed date. **Exclude July 6 from 12S calibration**: the reported 57.2 V peak suggests the earlier pack. The 15 recordings from July 12 onward peak at 49.7–50.1 V, consistent with 12S. These are inferred pack assignments, not confirmed labels.

### Matched checks and limitations

**Measured vs model** reports per-recording means, signed bias (model minus measured) and mean absolute error (MAE). The split is by whole recording. Unknown packs and July 6 can be replayed but do not score. No fitting occurs in the browser.

- **Voltage sag:** the V1 12S default is **17.53 mΩ effective pack-to-controller resistance**, including wiring. V2 retains its independent 25 mΩ estimate. Use the V1 battery control to test other slopes. The check predicts signed voltage drop from the measured change in current (`ΔI × R`), not from end voltage. It uses non-overlapping clean 1.5 s windows in suggested starts and sustained tows solely to locate electrical activity. Compare medians in the first and last 0.5 s (at least five rows each, current range ≤7 A, absolute change ≥15 A). Keep both rises and recoveries. No rider or prop inference is required.
- **Evidence:** the median of 11 per-recording median slopes (293 development steps) gave the V1 estimate. On four held-out recordings from September 7 onward (65 steps), voltage-change MAE was **0.077 V**, versus 0.491 V for no sag. Temperature, wiring, state of charge and controller sampling affect this result. Applying the same slope to steady running is provisional. It does not identify cell resistance, open-circuit voltage, capacity, propulsion efficiency or hull drag.
- **DC power hypothesis:** select V1, adjust its drive assumptions, and supply an assumed pole-pair count. Only high-confidence, manually reviewed **Empty craft** segments with positive motoring, usable satellite fixes, no flare and positive slip are scored. The shared prop/motor equations take GNSS speed as axial inflow and `ERPM / pole pairs` as mechanical RPM at full immersion. Compare the resulting unclipped DC demand with measured terminal power. Voltage-infeasible matches are counted, not clipped to the measurement. Logged duty is never throttle. This conditional test does **not** predict speed or validate the free-running hull.

The EASYFOIL shipped July 18, 2025. July 12–15 probably used the prior setup; July 23 onward likely used the EASYFOIL. Motor and battery current limits may also have been raised. The installation date and controller settings are unconfirmed. Different ERPM bands at comparable speed and power cannot isolate a propeller effect or identify exact current limits. Keep the two development groups separate and the four later recordings held out. No prop curve, load, rider, foil or hull parameters are fitted, and changing event reviews never retunes the battery model.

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
           tank.js (hull solver), propulsion.js (coupled drive), tow.js (rider and line), handling.js (turns and sea state),
           tank-view.js (tracking scene), tank-main.js (experiments + telemetry), screening.js and screening-controls.js (design sweeps),
           vesc.mjs and replay.js (local recordings)
           servobox.js (servo box layout + linkage), servobox-main.js (servo box page)
test/      node:test suite
tools/     screenshot helper; cfd.mjs and cfd/ for offline bare-hull comparisons
docs/      notes, parts list, images
archive/   first viewer, built from the original station/offset spec (superseded)
```

Hull geometry is in mm. X runs forward from the transom, Y is to the side of the centreline, and Z is up from the flat bottom.
