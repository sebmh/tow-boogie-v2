# Tow Boogie V2

A small unmanned electric planing craft that tows a hydrofoil rider. The hull is hand-shaped from stacked 50 mm XPS foam, glassed, with plywood reinforcement plates. It has a single Flipsky 65161 pod on a 3060 aluminium-extrusion mast, a servo rudder, a removable NANUK 925 battery module in an open channel, and a separate sealed aluminium VESC box.

**Live viewer: https://sebmh.github.io/tow-boogie-v2/** · **Servo box & rudder trunk in 3D: https://sebmh.github.io/tow-boogie-v2/servo-box.html**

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
npm run build   # → dist/tow-boogie-v2-hull-concept.html, dist/servo-box.html
```

Pushing to `main` runs the tests and deploys the built page to GitHub Pages.

`npm run shot` takes screenshots with local Chrome (`tools/shot.mjs`, macOS path). Serve `dist/` on port 8766 first, for example with `python3 -m http.server 8766`.

## Layout

```
src/       viewer: geom.js (model + physics), viewer.js (three.js), drawings.js (SVG), parts.js (BOM), wake.js, main.js (UI);
           servobox.js (servo box layout + linkage), servobox-main.js (servo box page)
test/      node:test suite
tools/     screenshot helper
docs/      notes, parts list, images
archive/   first viewer, built from the original station/offset spec (superseded)
```

Coordinates are in mm. X runs forward from the transom, Y is to the side of the centreline, and Z is up from the flat bottom.
