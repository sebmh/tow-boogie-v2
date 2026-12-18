// Parts list (BOM) for buying and building, computed from the parameters and the built model.
// Prices are rough SEK estimates incl. VAT, excl. shipping unless noted (1 EUR ≈ 11 SEK).
import { towBolts, towEye, bottomZ, notched, caseName, WELL_LINER } from './geom.js';
import { servoBoxLayout } from './servobox.js';

export const STATUS = {
  buy: 'Buy',
  make: 'Make',
  print: 'Print',
  have: 'Have',
  check: 'Check',
  decide: 'Decide',
  quote: 'Quote',
};

const ANTISPARK_URL = 'https://flipsky.net/products/flipsky-antispark-switch-pro-with-aluminum-pcb-case-200a-for-electric-skateboard-ebike-scooter-robots';

const PROFILE_URL = {
  3030: 'https://www.myaluprofil.de/Aluminium-profile-30x30-groove-8-B-type.html?language=en',
  3060: 'https://www.myaluprofil.de/Aluminium-profile-30x60-groove-8-B-type.html?language=en',
};

// FKM radial shaft seals confirmed in stock at Kullagret, by shaft diameter.
const SEALS = { 10: '10×22×7', 15: '15×28×7', 16: '16×24×4' };
const r5 = (v) => Math.ceil(v / 5) * 5;
const r10 = (v) => Math.ceil(v / 10) * 10;
const plyName = (d) => (d < 900 ? 'plywood (WBP / marine)' : d < 2200 ? 'G10 / FR4' : 'aluminium');

export function partsList(p, m) {
  const mt = m.mast, f = mt.fairing, pr = mt.pr, wl = mt.well, hd = m.handles, vb = m.vesc;
  const cn = caseName(p), nanuk = cn === 'NANUK 925', storm = cn === 'Storm iM2300';
  const vbAt = `X ${Math.round(vb.x0)}–${Math.round(vb.x1)}`;
  const areaM2 = m.area / 1e6, planM2 = (p.L * p.widest * 0.85) / 1e6;
  const sheetLen = p.L + 20 <= 1250 ? 1250 : 2500;
  const glassM2 = areaM2 * 2 * 1.15;
  const epoxyKg = areaM2 * p.skin * 0.55 + (m.layers - 1) * planM2 * 0.25;
  const printG = f.grams + mt.socketGrams + mt.adapterGrams, testG = 3 * mt.socketGrams;
  const spools = Math.max(2, Math.ceil((printG + testG + 550) / 1000));
  const taps = pr.bores === 2 ? 8 : 4;
  const podBolt = r5(p.podAdapterT + 16);
  const leads = r10(vb.phaseRun + 300);
  const dcLen = r10(Math.max(0, vb.dcGap) + 250);
  const sb = servoBoxLayout(p), stockLen = r5(sb.stock.len), sbX = `X ${sb.box.X[0]}–${sb.box.X[1]}`;
  const nTow = towBolts(p).length;
  const strapLen = r10(p.towBar + p.towMount + p.towW + 20);
  const handleBar = r10(p.handleGrip + 2 * (hd.foot + p.handleClear) + 40);
  const plyOnHand = (t, d) => (d < 900 && t === 12 ? 'have' : 'check');

  return [
    { title: 'Hull & laminate', rows: [
      { id: 'xps', item: 'XPS foam, 50 mm', spec: `${m.layers} blanks of ${p.L + 20} × ${p.widest + 20} mm. ${sheetLen === 2500 ? '1250 mm sheets are too short: use 2500 × 600 (one blank per sheet).' : '1250 × 600 sheets are long enough.'}${p.widest + 20 > 600 ? ' Wider than a 600 sheet: glue on a side strip.' : ''}`, qty: `${m.layers}`, sek: [0, 0], status: 'have' },
      { id: 'glass', item: 'Glass cloth (≈200 g/m²)', spec: `Skin ${areaM2.toFixed(2)} m² × 2 layers + 15% overlap`, qty: `${glassM2.toFixed(1)} m²`, sek: [0, 0], status: 'have' },
      { id: 'epoxy', item: 'Epoxy (laminating + sheet glue)', spec: `≈${epoxyKg.toFixed(1)} kg: skin ${(areaM2 * p.skin * 0.55).toFixed(1)} kg + ${m.layers - 1} glue joints. Use epoxy or PU glue on XPS, never polyester.`, qty: `${epoxyKg.toFixed(1)} kg`, sek: [0, 0], status: 'have' },
      { id: 'bot-ply', item: `Bottom plate, ${plyName(p.plateDensity)}`, spec: `${p.plateLen} × ${p.plateW} × ${p.plateT} mm, flush in the bottom from the transom. Mast well hole ${wl.cutL} × ${wl.cutW} at X ${Math.round(wl.cx - wl.cutL / 2)}–${Math.round(wl.cx + wl.cutL / 2)}.${p.plateT !== 12 && p.plateDensity < 900 ? ' You have 12 mm WBP.' : ''}`, qty: '1', sek: [0, 150], status: plyOnHand(p.plateT, p.plateDensity) },
      { id: 'top-ply', item: `Top mast plate, ${plyName(p.plateDensity)}`, spec: `${p.topPlateL} × ${p.topPlateW} × ${p.topPlateT} mm, recessed flush in the ${notched(p, mt.x) ? 'channel floor' : 'deck'} at X ${Math.round(mt.x)}. ${wl.L + 2 * wl.f} × ${wl.W + 2 * wl.f} × ${mt.rebate} rebate for the cassette flange, ${wl.cutL} × ${wl.cutW} hole.`, qty: '1', sek: [0, 80], status: plyOnHand(p.topPlateT, p.plateDensity) },
      { id: 'filler', item: 'Microballoons / fairing filler', spec: 'Fillets around the plates, fairing the skin', qty: '1', sek: [100, 200], status: 'buy' },
      { id: 'silica', item: 'Colloidal silica (epoxy thickener)', spec: `${WELL_LINER} mm mast-well liner, bedded around a taped dummy cassette so the fit is exact; potting the M5 inserts`, qty: '1', sek: [100, 200], status: 'buy' },
    ] },
    { title: 'Drive & motor mast', rows: [
      { id: 'pod', item: 'Flipsky 65161 pod + prop', spec: `Ø${p.propD} prop, shaft ${p.shaftDepth} mm below the hull`, qty: '1', sek: [0, 0], status: 'have' },
      { id: 'extrusion', item: `Aluminium extrusion ${pr.name}`, spec: `Cut to ${Math.ceil(mt.cut)} mm (in the cassette ${Math.round(mt.socket)} + below hull ${Math.round(mt.below)}), M8 tapped both ends (+${taps} EUR), ${pr.a} mm side fore-aft. Order 2 for a spare.`, qty: '2', sek: [250, 500], status: 'buy', where: 'myaluprofil.de', url: PROFILE_URL[p.mastProfile] || 'https://www.myaluprofil.de' },
      { id: 'mast-bolts-top', item: `M8 × ${mt.boltLen} low-head cap screw A4 (DIN 7984)`, spec: `In ${mt.cbore} mm counterbores in the cassette top, down into the extrusion bore${mt.bolts > 1 ? 's' : ''}, with washers and bonded seal washers`, qty: `${mt.bolts}`, sek: [20, 60], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      { id: 'mast-bolts-pod', item: `M8 × ${podBolt} A4 + washers`, spec: `Pod clamp / ${p.podAdapterT} mm adapter into the lower bore${mt.bolts > 1 ? 's' : ''}`, qty: `${mt.bolts}`, sek: [20, 50], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      { id: 'seal-washers', item: 'Bonded seal washers M8 (Dowty)', spec: 'Under the top bolt heads: keeps air out of the mast well (ventilation)', qty: `${mt.bolts + 2}`, sek: [30, 80], status: 'buy' },
      { id: 'tefgel', item: 'Tef-Gel or Duralac', spec: 'On every A4 bolt into aluminium (galvanic corrosion in salt water)', qty: '1', sek: [150, 250], status: 'buy' },
      { id: 'gland-mast', item: 'IP68 cable gland, multi-hole insert', spec: `Motor leads up through the cassette top (duct Ø${p.cableD} in the fairing)`, qty: '1', sek: [40, 100], status: 'buy' },
      { id: 'leads', item: 'Motor lead reach', spec: `Needs ≈${leads} mm from the pod, up the mast duct, to the VESC box at ${vbAt}. Extend with soldered silicone wire + adhesive heat-shrink if short.`, qty: '3', sek: [0, 300], status: 'check' },
      { id: 'fairing', item: 'Mast fairing (PETG / ASA)', spec: `NACA 00${p.fairingTC}, chord ${Math.round(f.c)}, ${Math.round(f.thick)} thick, span ${Math.round(f.span)}, LE at X ${Math.round(f.le)}. Slides up to the hull. ≈${Math.round(f.grams)} g`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'cassette', item: 'Mast cassette, straight (PETG)', spec: `Fills the ${wl.L} × ${wl.W} well, ${Math.round(mt.depth)} tall, flange ${wl.f} × ${wl.ft}. Pocket for the extrusion ${Math.round(mt.socket)} deep (wall ${p.socketWall}) + cable channel aft. Removable: bolts in, never glued. ≈${Math.round(mt.socketGrams)} g`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'test-cassettes', item: 'Angled test cassettes (PETG)', spec: `Same outside, pocket turned 10°, 20°, 30°: pinned-pod test with the rudder blade off. Print one side; mirror for the other. ≈${Math.round(mt.socketGrams)} g each`, qty: '3', sek: [0, 0], status: 'print' },
      { id: 'well-fix', item: 'M5 threaded inserts + M5 × 16 countersunk A4', spec: '6 inserts potted in the top ply around the rebate; the screws hold the cassette flange down', qty: '6 + 6', sek: [60, 150], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      { id: 'gasket', item: 'Closed-cell neoprene sheet, 1 mm', spec: `Gasket under the cassette flange (${wl.L + 2 * wl.f} × ${wl.W + 2 * wl.f}): keeps air away from the prop and water out of the well`, qty: '1', sek: [50, 120], status: 'buy' },
      { id: 'adapter', item: 'Pod adapter (PETG / ASA)', spec: `${p.podAdapterT} mm saddle from the extrusion to the 65161 clamp. ≈${Math.round(mt.adapterGrams)} g`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'filament', item: 'Filament PETG / ASA, 1 kg', spec: `≈${Math.round(printG)} g for the mast parts, ≈${Math.round(testG)} g for the test cassettes, ≈400 g for the servo box and rudder tube, ≈150 g per test blade`, qty: `${spools}`, sek: [200 * spools, 300 * spools], status: 'buy' },
    ] },
    { title: 'Rudder steering', rows: [
      { id: 'servo', item: 'DS51150 servo, 12 V, 180°', spec: '150 kg·cm, IP66. One spare.', qty: '2', sek: [600, 900], status: 'buy', where: 'AliExpress' },
      { id: 'horn', item: '18T metal servo horn', spec: 'Spare / stronger arm', qty: '1', sek: [30, 80], status: 'buy', where: 'AliExpress', url: 'https://www.aliexpress.com/item/1005009558512309.html' },
      { id: 'rod-ends', item: 'TESCUBAL CFX5-M5 rod ends', spec: 'Stainless, M5 female', qty: '2', sek: [100, 200], status: 'buy', where: 'Kullagergrossisten', url: 'https://kullagergrossisten.se/sv/products/tescubal-cfx5-m5-ledhuvuden' },
      { id: 'pushrod', item: 'M5 A4 threaded rod + lock nuts', spec: 'Push rod servo → tiller', qty: '1', sek: [30, 60], status: 'buy', where: 'Rostfriskruv', url: 'https://rostfriskruv.se/maskinskruv/g%C3%A4ngst%C3%A5ng-mhgs-a4/m5' },
      { id: 'stock', item: `Rudder stock Ø${p.stockD}, 316 stainless (A4)`, spec: `≈${stockLen} mm (30 into the fork, through the hull and box, 12 above the tiller), cut from a 1 m drawn h9 bar, EN 1.4404. Ø5.2 cross-hole for the tiller bolt`, qty: '1', sek: [300, 550], status: 'buy', where: 'Materialexperten', url: p.stockD === 15 ? 'https://materialexperten.se/produkt/rostfri-rundstang-15-mm/' : 'https://materialexperten.se/produkt-kategori/material/rundstang/rostfri-rundstang/' },
      { id: 'bushings', item: `Flanged plastic bushings, ${p.stockD} mm bore`, spec: p.stockD === 15 ? 'iglidur G GFM-1517-17 (Ø17 outside, 23 flange, 17 long). One in the lower tube at the bottom plate, one at the top of the trunk in the servo box. Not ball bearings: they rust and grind on sand' : 'iglidur G or similar. One in the lower tube at the bottom plate, one at the top of the trunk in the servo box', qty: '2', sek: [60, 150], status: 'buy', where: 'igus', url: p.stockD === 15 ? 'https://www.igus.co.uk/iglidur-ibh/flanged-bearings/product-details/iglidur-g-m?artnr=GFM-1517-17' : 'https://www.igus.co.uk/iglidur-ibh/flanged-bearings/product-details/iglidur-g-m' },
      { id: 'seal', item: `FKM radial shaft seal, ${p.stockD} mm shaft + marine grease`, spec: `${SEALS[p.stockD] ? `${SEALS[p.stockD]} in stock` : `No ${p.stockD} mm seal confirmed in stock (10, 15, 16, 20 are): check, or use a 15 mm stock`}. On top of the trunk inside the servo box, lip facing down. Pack it and the bore between the bushings with marine grease (keeps sand out; the lip seal does the sealing)`, qty: '1', sek: [100, 200], status: 'buy', where: 'Kullagret', url: 'https://www.kullagret.com/category/fpm-radialtatningar' },
      { id: 'tiller', item: 'Tiller arm, 8 mm 6082 aluminium', spec: `${sb.tiller.arm} mm arm to the rod end (1.4 × the ${sb.horn.len} mm horn hole), Ø${p.stockD} bore, M5 cross-bolt through the stock, slit tail with an M6 pinch bolt. The tail hits the stop posts at ±${sb.stopDeg}°`, qty: '1', sek: [50, 150], status: 'make' },
      { id: 'servo-box', item: 'Sealed servo box, printed PETG, ≈160 × 120 × 110', spec: `One print, floor down, no supports: servo mount, bolt-down flange and the upper trunk (top bushing + lip seal pocket) built in, so there is no trunk joint to seal. At ${sbX}, servo ${-sb.servo.shaft.x} mm aft of the stock. White or light grey, 4–5 walls, solid; epoxy-coat inside if the bath test weeps. Lid: silicone gasket cord in a groove, A4 screws in heat-set inserts. IP68 gland for the servo lead. The servo is only IP66, so this keeps it dry if the boogie flips or submarines`, qty: '1', sek: [100, 250], status: 'print' },
      { id: 'fork', item: 'Welded blade fork on the stock', spec: 'Local welder / metal shop', qty: '1', sek: [200, 600], status: 'make' },
      { id: 'trunk', item: 'Lower rudder tube (printed PETG)', spec: `Through the bottom plate and channel floor at X ${p.rudderX}, bottom bushing seat at its lower end. The servo box sits on its top spigot (no seal needed there: outside the box). Bedded in epoxy`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'doubler', item: `G10 / FR4 doubler, ${sb.doubler.t} mm`, spec: `${sb.doubler.x[1] - sb.doubler.x[0]} × ${2 * sb.doubler.y} mm at X ${p.rudderX + sb.doubler.x[0]}–${p.rudderX + sb.doubler.x[1]}, bonded on top of the bottom ply around the stock hole before the ply goes in. Stops short of the tow strap`, qty: '1', sek: [50, 150], status: 'buy' },
      { id: 'box-hw', item: 'Servo box hardware, A4', spec: '8× M4 × 12 + 8 M4 heat-set inserts (lid + servo), 4× M6 × 30 + bonded washers + 4 potted M6 inserts (hold-down), Ø3 silicone cord 0.6 m, PTFE washer 15 × 28 × 1.5, IP68 M12 gland, 3 mm rubber for the stop pads', qty: '1 set', sek: [200, 400], status: 'buy' },
      { id: 'blades', item: 'Test blades + Ø8 carbon rods + M6 A4', spec: `${p.rudderChord} × ${p.rudderDepth} mm, ${p.rudderBalance}% balance. Print 2–3 to test.`, qty: '2–3', sek: [150, 400], status: 'print' },
    ] },
    { title: 'Battery module (removable case)', rows: [
      { id: 'case', item: nanuk ? 'NANUK 925 case (empty, no foam)' : cn, spec: `${p.boxL} × ${p.boxW} × ${p.boxH} mm outside, front at X ${p.boxFront}. IP67.${nanuk ? ' Measure it: NANUK sheets give 356–376 wide. Inside 432 × 300 × 163. Fallback: your Storm iM2300 (preset).' : ''}`, qty: '1', sek: storm ? [0, 0] : [2000, 3200], status: storm ? 'have' : 'buy', ...(nanuk ? { where: 'stegar.se', url: 'https://stegar.se/products/nanuk-925' } : {}) },
      { id: 'battery', item: 'Battery pack 12S ≈50 Ah, pro-built', spec: `≈2.2 kWh, 50.4 V max, BMS ≥150 A continuous (V1 draws 100–110 A), temperature sensing. Must fit inside the case with the fuse and wiring (e.g. 12S15P 3.5 Ah 18650 ≈ 290 × 235 × 75). ${p.mBattery} kg modelled for case + pack. Price is a rough guess: get quotes.`, qty: '1', sek: [10000, 18000], status: 'quote' },
      { id: 'fuse', item: 'Main fuse, DC-rated above 50.4 V, bolt-down', spec: 'In the case, close to battery +. 58 V or 80 V DC MEGA type, not a 32 V Maxi/ANL. Builder sets the rating and checks interrupt capacity.', qty: '1', sek: [150, 400], status: 'quote' },
      { id: 'dc-conn', item: 'Amphenol Energy Pole 200 A, socket + plug, + and −', spec: 'Sockets in the case aft wall: 10176857-002LF (+ orange), 10176857-001LF (− black). Plugs on the VESC leads: AU10178271-1A000LF (+), AU10178270-1A000LF (−). IP67 mated. Check stock/MOQ (new part), unmated IP, caps, crimp and cable size. Alternative: SurLok Plus Gen 2.5, 10.3 mm.', qty: '2 + 2', sek: [600, 1200], status: 'check', where: 'Mouser', url: 'https://www.mouser.se/ProductDetail/649-10176857-001LF' },
      { id: 'charge-conn', item: 'Charge connector (dedicated, small)', spec: 'Separate from the 200 A plugs, IP67 with its cap on. Match the charger.', qty: '1', sek: [150, 400], status: 'decide' },
      { id: 'precharge', item: 'Pre-charge / anti-spark', spec: 'Needed: the 75200 Pro V2 key switch has no spark protection. Simple: pre-charge resistor + button. Flipsky Antispark Switch Pro is 100 A continuous (marginal).', qty: '1', sek: [100, 800], status: 'decide', where: 'Flipsky antispark', url: ANTISPARK_URL },
      { id: 'retention', item: 'Battery retention, quick release', spec: `Holds the case down against ≈${Math.round(m.box.liftKg)} kgf buoyancy when submerged (${Math.round(m.box.volL)} L case), plus slamming and capsize. Rate it ≥100 kgf. Cam straps or latches to the track brackets.`, qty: '1 set', sek: [150, 500], status: 'decide' },
      { id: 'lift-strap', item: 'Lift strap / finger pocket', spec: 'The case handle is on a long side, against the channel wall. Add a webbing loop on the lid or a pocket in the wall.', qty: '1', sek: [50, 150], status: 'make' },
    ] },
    { title: 'VESC box & wiring', rows: [
      { id: 'vesc', item: 'Flipsky 75200 Pro V2', spec: '130 × 68 × 41 mm, 8 AWG leads', qty: '1', sek: [0, 0], status: 'have' },
      { id: 'remote', item: 'BREmote V2 remote + receiver', spec: 'Receiver in the VESC box: antenna out through a gland (aluminium blocks the radio)', qty: '1', sek: [0, 0], status: 'have' },
      { id: 'vesc-box', item: 'IP67 die-cast aluminium enclosure', spec: `≈${p.vescL} × ${p.vescW} × ${p.vescH} outside, inside ≥ 145 × 80 × 50 for the 75200 + RX + BEC. CamdenBoss / Bopla candidates. At ${vbAt}, ${vb.onFloor ? 'on the channel floor' : 'on the deck'}.`, qty: '1', sek: [300, 900], status: 'decide' },
      { id: 'bec', item: 'Matek BEC12S-PRO', spec: '12 V for the servo, inside the VESC box', qty: '1', sek: [250, 400], status: 'buy' },
      { id: 'thermal', item: 'Thermal pad, 1–2 mm, ≥6 W/mK', spec: 'VESC heat plate to the box wall. Passive first, log the VESC temperature; water cold plate only if needed.', qty: '1', sek: [100, 250], status: 'buy' },
      { id: 'glands-vesc', item: 'IP68 cable glands for the VESC box', spec: 'DC in ×2 (8 AWG), phase leads (multi-hole insert), servo lead, RX antenna', qty: '4–5', sek: [200, 400], status: 'buy' },
      { id: 'dc-cable', item: 'Silicone wire 8 AWG, red + black', spec: `≈${dcLen} mm each, VESC box to the case plugs. Battery builder confirms the gauge for 150 A.`, qty: '2', sek: [100, 250], status: 'buy' },
    ] },
    { title: 'Fittings & hardware', rows: [
      { id: 'tracks', item: 'Aluminium T-track (M6 / M8 slot)', spec: `${p.trackLen} mm each, ${p.trackSpacing} c-c, X ${p.trackFront - p.trackLen}–${p.trackFront} in the channel floor`, qty: '2', sek: [200, 400], status: 'buy' },
      { id: 'box-brackets', item: 'Case brackets to the T-tracks', spec: `${p.bracket} mm under the case, slide fore-aft for trim`, qty: '4', sek: [50, 150], status: 'print' },
      { id: 'tow-strap', item: `Tow backing, A4 flat bar ${p.towW} × ${p.towT}`, spec: p.towBar
        ? `≈${strapLen} mm: ${p.towMount} on the plate + ${p.towBar} behind the transom + eye`
        : `${p.towMount} mm inboard on the bottom plate, flush at the transom`, qty: '1', sek: [100, 250], status: 'buy' },
      { id: 'tow-bolts', item: 'M8 A4 bolts + nyloc + large washers', spec: `Backing through the bottom plate at X ${towBolts(p).map((x) => Math.round(x)).join(', ')}`, qty: `${nTow}`, sek: [40, 80], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      p.towBar ? { id: 'shackle', item: 'A4 shackle / tow ring', spec: 'Rope end to the strap eye', qty: '1', sek: [80, 200], status: 'buy' }
        : { id: 'stern-eye', item: 'Recessed stern eyelet', spec: `Centreline X 0, Z ${towEye(p).z}, tied to backing. Verify tow rating, sealing and line clearance.`, qty: '1', sek: [80, 200], status: 'check' },
      { id: 'handles', item: 'Carry handles, Ø20 bar', spec: `≈${handleBar} mm per handle (grip ${p.handleGrip}, clearance ${p.handleClear}), feet ${Math.round(2 * hd.span)} apart. Bow at X ${p.bowHandleX} across, mid at X ${p.midHandleX} lengthwise.`, qty: '2', sek: [100, 250], status: 'make' },
      { id: 'inserts', item: 'M6 A4 inserts / T-nuts + bolts', spec: 'Handles, brackets, servo and VESC boxes. Over-drill, fill with epoxy, re-drill.', qty: '~20', sek: [150, 350], status: 'buy' },
      { id: 'sealant', item: 'Sikaflex 291i or 3M 4200', spec: 'Bedding the strap, glands, servo box and fittings', qty: '1', sek: [150, 250], status: 'buy' },
    ] },
  ];
}

// Key positions and sizes to transfer onto the foam and plates.
export function buildDims(p, m) {
  const mt = m.mast, f = mt.fairing, wl = mt.well;
  return [
    ['Hull', `${p.L} long, ${p.widest} wide at ${p.widestFromBow} from the bow, stern ${p.sternWidth}, ${p.thickness} thick at the bow, ${p.thickness - p.deckDrop} at the stern`],
    ['Rocker', `starts ${p.rockerFromBow} from the bow, ${Math.round(bottomZ(p, p.L))} high at the tip`],
    ['Channel', p.channelLen > 0 ? `${p.channelLen} long × ${p.channelW} wide from the transom, floor ${p.floor} above the bottom` : 'none'],
    ['Bottom plate', `${p.plateLen} × ${p.plateW} × ${p.plateT}, flush from the transom`],
    ['Prop / pod', `prop at X ${p.propX}, pod X ${p.propX + 20}–${p.propX + 20 + p.podLen}, shaft ${p.shaftDepth} below, tilted ${p.thrustDeg}°`],
    ['Mast', `${p.mastProfile} at X ${Math.round(mt.x)} (${p.mastOnPod}% along the pod), cut ${Math.ceil(mt.cut)}, ${Math.round(mt.socket)} into the cassette`],
    ['Mast well', `${wl.L} × ${wl.W} finished, X ${Math.round(wl.x0)}–${Math.round(wl.x1)}: cut ${wl.cutL} × ${wl.cutW} through both plies, ${WELL_LINER} mm epoxy liner`],
    ['Top ply recess', `${p.topPlateL} × ${p.topPlateW} × ${p.topPlateT} deep, X ${Math.round(mt.plate.x0)}–${Math.round(mt.plate.x1)}; flange rebate ${wl.L + 2 * wl.f} × ${wl.W + 2 * wl.f} × ${mt.rebate}`],
    ['Fairing', `chord ${Math.round(f.c)}, ${Math.round(f.thick)} thick, X ${Math.round(f.te)}–${Math.round(f.le)}, ${Math.round(f.propClear)} clear of the prop`],
    ['Rudder stock', `Ø${p.stockD} at X ${p.rudderX}, blade ${p.rudderChord} × ${p.rudderDepth}`],
    ['Battery case', `${caseName(p)} ${p.boxL} × ${p.boxW} × ${p.boxH}, X ${m.box.rear}–${p.boxFront}, on ${p.bracket} mm brackets`],
    ['VESC box', `${p.vescL} × ${p.vescW} × ${p.vescH}, X ${Math.round(m.vesc.x0)}–${Math.round(m.vesc.x1)}, Y ${Math.round(m.vesc.y0)} to ${Math.round(m.vesc.y1)}, ${m.vesc.dcGap.toFixed(0)} mm to the case`],
    ['T-tracks', `2 × ${p.trackLen} at ±${p.trackSpacing / 2}, X ${p.trackFront - p.trackLen}–${p.trackFront}`],
    ['Tow eye', `${p.towBar ? 'Extended' : 'Flush'} at X ${towEye(p).x}, Y 0, Z ${towEye(p).z}; backing ${p.towW} × ${p.towT} to X ${p.towMount}`],
    ['Handles', `bow at X ${p.bowHandleX} (across), mid at X ${p.midHandleX} (lengthwise)`],
  ];
}

export function partsTotals(sections, ticked = {}) {
  const t = { lo: 0, hi: 0, n: 0, all: [0, 0] };
  for (const s of sections) for (const r of s.rows) {
    if (r.status === 'have') continue;
    t.all[0] += r.sek[0];
    t.all[1] += r.sek[1];
    if (ticked[r.id]) continue;
    t.lo += r.sek[0];
    t.hi += r.sek[1];
    t.n++;
  }
  return t;
}

const sek = ([lo, hi]) => (hi === 0 ? '–' : lo === hi ? `${lo}` : `${lo}–${hi}`);

export function partsMarkdown(sections, ticked = {}, dims = null) {
  const out = ['# Tow Boogie V2 – parts list', '', 'Generated from the hull concept viewer. Prices are rough SEK incl. VAT, excl. shipping.', ''];
  if (dims) {
    out.push('## Key build dimensions (mm, X from the transom)', '', '| | |', '|---|---|');
    for (const [k, v] of dims) out.push(`| ${k} | ${v} |`);
    out.push('');
  }
  for (const s of sections) {
    out.push(`## ${s.title}`, '', '| ✓ | Qty | Item | Spec | ≈ SEK | Status | Where |', '|---|---|---|---|---|---|---|');
    for (const r of s.rows) {
      const where = r.url ? `[${r.where || 'link'}](${r.url})` : r.where || '';
      out.push(`| [${ticked[r.id] || r.status === 'have' ? 'x' : ' '}] | ${r.qty} | ${r.item} | ${r.spec.replace(/\|/g, '/')} | ${sek(r.sek)} | ${STATUS[r.status]} | ${where} |`);
    }
    out.push('');
  }
  const t = partsTotals(sections, ticked);
  out.push(`**Still to get:** ≈ ${t.lo.toLocaleString('en-US')}–${t.hi.toLocaleString('en-US')} SEK (${t.n} items). Total excluding what you have: ≈ ${t.all[0].toLocaleString('en-US')}–${t.all[1].toLocaleString('en-US')} SEK.`);
  return out.join('\n');
}

export function partsCsv(sections, ticked = {}) {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const rows = [['section', 'got', 'qty', 'item', 'spec', 'sek_lo', 'sek_hi', 'status', 'where', 'url']];
  for (const s of sections) for (const r of s.rows) rows.push([s.title, ticked[r.id] || r.status === 'have' ? 1 : 0, r.qty, r.item, r.spec, r.sek[0], r.sek[1], STATUS[r.status], r.where || '', r.url || '']);
  return rows.map((r) => r.map(q).join(',')).join('\n');
}
