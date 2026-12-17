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
- **Acceleration**: start from rest, ramp linearly to the chosen throttle, then hold it for the balance of 12 s. Forward speed is integrated from thrust and resistance; no final speed is prescribed.

Drag to orbit, scroll to zoom, or select **Side** for an orthographic waterline. The tracking grid has 0.25 m divisions. Force arrows scale with the square root of magnitude; drag is drawn at its effective height. Carriage and damping forces are not drawn. Traces sample at 20 Hz with independent vertical scales. Playback speed changes the clock, not the physics step.

### What the tank estimates

This is a provisional comparison model, **not measured performance**. It adds transient motion to the viewer's static calculations, not proof of greater accuracy. It covers an empty craft on still water only: no rope, rider, foil, steering, incident waves, prop suction, ventilation, motor map or CFD.

`src/tank.js` advances surge, heave and pitch at 240 Hz using semi-implicit Euler, with trapezoidal distance integration. Coordinates are SI, CG height is above the still surface, and trim is positive bow up (the opposite of the viewer's body-frame waterline slope). Inertia sums the component masses times squared distance from the CG in the pitch plane, plus `mass × (length² + height²) / 12` for the main distributed items. Smaller items are point masses. Added mass and impact loads are not modelled.

At each step the solver intersects the waterline with roughly 10 mm strips of the shared hull, integrating the flared section width minus the open channel. Displaced volume gives buoyancy; its horizontal first moment in world axes gives the pitching moment. The viewer's static float ignores the small rotation of the vertical CG-to-buoyancy offset, so a small initial adjustment is expected. As in that check, the case and appendages do not displace water. Wetted area estimates bottom, sides and flooded channel surfaces, not end faces, deck or appendages.

The following closures need calibration:

- **Planing:** keep hydrostatic support from actual immersion. Add only the velocity-dependent term of the viewer's zero-deadrise Savitsky relation: `q b² × 0.012 α^1.1 √(l/b)`, with dynamic pressure `q`, wet length `l`, mean wetted bottom beam `b` and positive incidence `α` in degrees. Use the wet keel chord including rocker, corrected for vertical velocity at the assumed pressure centre (75% of the patch from aft). Smoothstep this term from zero to full over length Froude number `Fr = V/√(gL)` of 0.3 to 1.0. **Do not add Savitsky's speed-independent support term.** As the craft rises, displaced volume and wetted length decrease.
- **Resistance:** pressure drag is dynamic lift times the tangent of positive chord angle. Add ITTC-style skin friction (`Re` floor 100,000, roughness allowance 0.0004), the viewer's pod, fairing and rudder drag at their own heights, and a provisional wave-making hump `0.12 × buoyancy × r² exp(1 − r²)` where `r = Fr/0.55`. Appendages are assumed submerged.
- **Damping:** oppose vertical and angular velocity at rates `15 + 3V/L` and `18 + 5V/L` per second, respectively, scaled by wet footprint up to full damping at 40% of length × max beam. These empirical rates affect overshoot and settling. No results are extrapolated beyond ±30° trim or ±1 m CG height; incompatible loads may also have no static float solution.
- **Propulsion:** apply thrust along the tilted shaft at the prop, `static pull × throttle fraction × max(0, 1 − V/10)` with `V` in m/s. The default 240 N static pull and 10 m/s zero-thrust intercept are assumptions, not specifications. The interception speed is not a speed command.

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
           tank.js (empty-craft solver), tank-view.js (tracking scene), tank-main.js (experiments + telemetry)
           servobox.js (servo box layout + linkage), servobox-main.js (servo box page)
test/      node:test suite
tools/     screenshot helper
docs/      notes, parts list, images
archive/   first viewer, built from the original station/offset spec (superseded)
```

Hull geometry is in mm. X runs forward from the transom, Y is to the side of the centreline, and Z is up from the flat bottom.
