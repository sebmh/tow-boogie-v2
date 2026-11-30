// Parts list (BOM) for buying and building, computed from the parameters and the built model.
// Prices are rough SEK estimates incl. VAT, excl. shipping unless noted (1 EUR ≈ 11 SEK).
import { towBolts, deckZ, bottomZ, notched } from './geom.js';

export const STATUS = {
  buy: 'Buy',
  make: 'Make',
  print: 'Print',
  have: 'Have',
  check: 'Check',
};

const PROFILE_URL = {
  3030: 'https://www.myaluprofil.de/Aluminium-profile-30x30-groove-8-B-type.html?language=en',
  3060: 'https://www.myaluprofil.de/Aluminium-profile-30x60-groove-8-B-type.html?language=en',
};

const r5 = (v) => Math.ceil(v / 5) * 5;
const r10 = (v) => Math.ceil(v / 10) * 10;
const plyName = (d) => (d < 900 ? 'plywood (WBP / marine)' : d < 2200 ? 'G10 / FR4' : 'aluminium');

export function partsList(p, m) {
  const mt = m.mast, f = mt.fairing, pr = mt.pr, hd = m.handles;
  const areaM2 = m.area / 1e6, planM2 = (p.L * p.widest * 0.85) / 1e6;
  const sheetLen = p.L + 20 <= 1250 ? 1250 : 2500;
  const glassM2 = areaM2 * 2 * 1.15;
  const epoxyKg = areaM2 * p.skin * 0.55 + (m.layers - 1) * planM2 * 0.25;
  const printG = f.grams + mt.socketGrams + mt.adapterGrams;
  const taps = pr.bores === 2 ? 8 : 4;
  const podBolt = r5(p.podAdapterT + 16);
  const leads = r10(mt.span + mt.depth + Math.abs(p.xElec - mt.x) + 300);
  const stockLen = r10(p.rudderDepth + (deckZ(p, p.rudderX) - bottomZ(p, p.rudderX)) + 60);
  const nTow = towBolts(p).length;
  const strapLen = r10(p.towBar + p.towMount + p.towW + 20);
  const handleBar = r10(p.handleGrip + 2 * (hd.foot + p.handleClear) + 40);
  const plyOnHand = (t, d) => (d < 900 && t === 12 ? 'have' : 'check');

  return [
    { title: 'Hull & laminate', rows: [
      { id: 'xps', item: 'XPS foam, 50 mm', spec: `${m.layers} blanks of ${p.L + 20} × ${p.widest + 20} mm. ${sheetLen === 2500 ? '1250 mm sheets are too short: use 2500 × 600 (one blank per sheet).' : '1250 × 600 sheets are long enough.'}${p.widest + 20 > 600 ? ' Wider than a 600 sheet: glue on a side strip.' : ''}`, qty: `${m.layers}`, sek: [0, 0], status: 'have' },
      { id: 'glass', item: 'Glass cloth (≈200 g/m²)', spec: `Skin ${areaM2.toFixed(2)} m² × 2 layers + 15% overlap`, qty: `${glassM2.toFixed(1)} m²`, sek: [0, 0], status: 'have' },
      { id: 'epoxy', item: 'Epoxy (laminating + sheet glue)', spec: `≈${epoxyKg.toFixed(1)} kg: skin ${(areaM2 * p.skin * 0.55).toFixed(1)} kg + ${m.layers - 1} glue joints. Use epoxy or PU glue on XPS, never polyester.`, qty: `${epoxyKg.toFixed(1)} kg`, sek: [0, 0], status: 'have' },
      { id: 'bot-ply', item: `Bottom plate, ${plyName(p.plateDensity)}`, spec: `${p.plateLen} × ${p.plateW} × ${p.plateT} mm, flush in the bottom from the transom. Socket hole ${Math.ceil(mt.sockA)} × ${Math.ceil(mt.sockB)} at X ${Math.round(mt.x)}.${p.plateT !== 12 && p.plateDensity < 900 ? ' You have 12 mm WBP.' : ''}`, qty: '1', sek: [0, 150], status: plyOnHand(p.plateT, p.plateDensity) },
      { id: 'top-ply', item: `Top mast plate, ${plyName(p.plateDensity)}`, spec: `${p.topPlateL} × ${p.topPlateW} × ${p.topPlateT} mm, recessed flush in the ${notched(p, mt.x) ? 'channel floor' : 'deck'} at X ${Math.round(mt.x)}`, qty: '1', sek: [0, 80], status: plyOnHand(p.topPlateT, p.plateDensity) },
      { id: 'filler', item: 'Microballoons / fairing filler', spec: 'Fillets around the plates and the socket, fairing the skin', qty: '1', sek: [100, 200], status: 'buy' },
    ] },
    { title: 'Drive & motor mast', rows: [
      { id: 'pod', item: 'Flipsky 65161 pod + prop', spec: `Ø${p.propD} prop, shaft ${p.shaftDepth} mm below the hull`, qty: '1', sek: [0, 0], status: 'have' },
      { id: 'extrusion', item: `Aluminium extrusion ${pr.name}`, spec: `Cut to ${Math.ceil(mt.cut)} mm (socket ${Math.round(mt.socket)} + below hull ${Math.round(mt.below)}), M8 tapped both ends (+${taps} EUR), ${pr.a} mm side fore-aft. Order 2 for a spare.`, qty: '2', sek: [250, 500], status: 'buy', where: 'myaluprofil.de', url: PROFILE_URL[p.mastProfile] || 'https://www.myaluprofil.de' },
      { id: 'mast-bolts-top', item: `M8 × ${mt.boltLen} countersunk A4 (DIN 7991)`, spec: `Down through the ${p.topPlateT} mm top ply into the extrusion bore${mt.bolts > 1 ? 's' : ''}, with bonded seal washers`, qty: `${mt.bolts}`, sek: [20, 60], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      { id: 'mast-bolts-pod', item: `M8 × ${podBolt} A4 + washers`, spec: `Pod clamp / ${p.podAdapterT} mm adapter into the lower bore${mt.bolts > 1 ? 's' : ''}`, qty: `${mt.bolts}`, sek: [20, 50], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      { id: 'seal-washers', item: 'Bonded seal washers M8 (Dowty)', spec: 'Under the top bolt heads: keeps air out of the socket (ventilation)', qty: `${mt.bolts + 2}`, sek: [30, 80], status: 'buy' },
      { id: 'tefgel', item: 'Tef-Gel or Duralac', spec: 'On every A4 bolt into aluminium (galvanic corrosion in salt water)', qty: '1', sek: [150, 250], status: 'buy' },
      { id: 'gland-mast', item: 'IP68 cable gland, multi-hole insert', spec: `Motor leads up through the top ply (duct Ø${p.cableD} in the fairing)`, qty: '1', sek: [40, 100], status: 'buy' },
      { id: 'leads', item: 'Motor lead reach', spec: `Needs ≈${leads} mm from the pod to the VESC at X ${p.xElec}. Extend with soldered silicone wire + adhesive heat-shrink if short.`, qty: '3', sek: [0, 300], status: 'check' },
      { id: 'fairing', item: 'Mast fairing (PETG / ASA)', spec: `NACA 00${p.fairingTC}, chord ${Math.round(f.c)}, ${Math.round(f.thick)} thick, span ${Math.round(f.span)}, LE at X ${Math.round(f.le)}. Slides up to the hull. ≈${Math.round(f.grams)} g`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'socket', item: 'Mast socket / key (PETG)', spec: `${Math.ceil(mt.sockA)} × ${Math.ceil(mt.sockB)} × ${Math.round(mt.socket)} deep, wall ${p.socketWall}, cable channel aft. Glued into the hull and top ply. ≈${Math.round(mt.socketGrams)} g`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'adapter', item: 'Pod adapter (PETG / ASA)', spec: `${p.podAdapterT} mm saddle from the extrusion to the 65161 clamp. ≈${Math.round(mt.adapterGrams)} g`, qty: '1', sek: [0, 0], status: 'print' },
      { id: 'filament', item: 'Filament PETG / ASA, 1 kg', spec: `≈${Math.round(printG)} g for the mast parts, plus the rudder trunk and test blades`, qty: '1', sek: [200, 300], status: 'buy' },
    ] },
    { title: 'Rudder steering', rows: [
      { id: 'servo', item: 'DS51150 servo, 12 V, 180°', spec: '150 kg·cm, IP66. One spare.', qty: '2', sek: [600, 900], status: 'buy', where: 'AliExpress' },
      { id: 'bec', item: 'Matek BEC12S-PRO + gland + wiring', spec: '12 V for the servo from the main pack', qty: '1', sek: [250, 400], status: 'buy' },
      { id: 'horn', item: '18T metal servo horn', spec: 'Spare / stronger arm', qty: '1', sek: [30, 80], status: 'buy', where: 'AliExpress', url: 'https://www.aliexpress.com/item/1005009558512309.html' },
      { id: 'rod-ends', item: 'TESCUBAL CFX5-M5 rod ends', spec: 'Stainless, M5 female', qty: '2', sek: [100, 200], status: 'buy', where: 'Kullagergrossisten', url: 'https://kullagergrossisten.se/sv/products/tescubal-cfx5-m5-ledhuvuden' },
      { id: 'pushrod', item: 'M5 A4 threaded rod + lock nuts', spec: 'Push rod servo → tiller', qty: '1', sek: [30, 60], status: 'buy', where: 'Rostfriskruv', url: 'https://rostfriskruv.se/maskinskruv/g%C3%A4ngst%C3%A5ng-mhgs-a4/m5' },
      { id: 'stock', item: `Rudder stock Ø${p.stockD} (Ti or 17-4PH)`, spec: `≈${stockLen} mm: blade ${p.rudderDepth} + hull + tiller`, qty: '1', sek: [100, 300], status: 'buy' },
      { id: 'bushings', item: `Flanged plastic bushings, ${p.stockD} mm bore`, spec: 'Top and bottom of the trunk (iglidur G or similar)', qty: '2', sek: [60, 150], status: 'buy', where: 'igus', url: 'https://www.igus.eu' },
      { id: 'seal', item: `FKM radial shaft seal, ${p.stockD} mm shaft`, spec: p.stockD === 15 || p.stockD === 16 || p.stockD === 10 ? 'In stock sizes: 10×22×7, 15×28×7, 16×24×4' : `No ${p.stockD} mm seal confirmed in stock (10, 15, 16, 20 are): check, or use a 15 mm stock`, qty: '1', sek: [60, 100], status: 'buy', where: 'Kullagret', url: 'https://www.kullagret.com/category/fpm-radialtatningar' },
      { id: 'tiller', item: 'Tiller arm, 8 mm 6082 aluminium', spec: `Clamp bore Ø${p.stockD}`, qty: '1', sek: [50, 150], status: 'make' },
      { id: 'fork', item: 'Welded blade fork on the stock', spec: 'Local welder / metal shop', qty: '1', sek: [200, 600], status: 'make' },
      { id: 'trunk', item: 'Rudder trunk (printed) + G10 doubler', spec: `Through both plates at X ${p.rudderX}, bedded in epoxy`, qty: '1', sek: [50, 150], status: 'print' },
      { id: 'blades', item: 'Test blades + Ø8 carbon rods + M6 A4', spec: `${p.rudderChord} × ${p.rudderDepth} mm, ${p.rudderBalance}% balance. Print 2–3 to test.`, qty: '2–3', sek: [150, 400], status: 'print' },
    ] },
    { title: 'Electronics & battery box', rows: [
      { id: 'vesc', item: 'Flipsky 75200 Pro V2', spec: '', qty: '1', sek: [0, 0], status: 'have' },
      { id: 'remote', item: 'BREmote V2 remote + receiver', spec: 'Servo channel for the rudder', qty: '1', sek: [0, 0], status: 'have' },
      { id: 'storm', item: 'Pelican Storm iM2300', spec: `${p.boxL} × ${p.boxW} × ${p.boxH} mm, front at X ${p.boxFront}`, qty: '1', sek: [0, 0], status: 'have' },
      { id: 'battery', item: 'Battery pack', spec: `${p.mBattery} kg modelled (full box). Reuse V1, or build new.`, qty: '1', sek: [0, 0], status: 'check' },
      { id: 'fuse', item: 'Maxi fuse + holder', spec: 'Check the voltage rating: standard Maxi fuses are 32 V DC, below a 12S pack (50.4 V)', qty: '1', sek: [0, 150], status: 'check' },
      { id: 'glands-box', item: 'IP68 cable glands for the Storm', spec: 'Main power out, servo/BEC lead, antenna', qty: '3–5', sek: [200, 400], status: 'buy' },
    ] },
    { title: 'Fittings & hardware', rows: [
      { id: 'tracks', item: 'Aluminium T-track (M6 / M8 slot)', spec: `${p.trackLen} mm each, ${p.trackSpacing} c-c, X ${p.trackFront - p.trackLen}–${p.trackFront} in the channel floor`, qty: '2', sek: [200, 400], status: 'buy' },
      { id: 'box-brackets', item: 'Storm brackets to the T-tracks', spec: `${p.bracket} mm under the box, slide fore-aft for trim`, qty: '4', sek: [50, 150], status: 'print' },
      { id: 'tow-strap', item: `Tow strap, A4 flat bar ${p.towW} × ${p.towT}`, spec: `≈${strapLen} mm: ${p.towMount} on the plate + ${p.towBar} behind the transom + eye`, qty: '1', sek: [100, 250], status: 'buy' },
      { id: 'tow-bolts', item: 'M8 A4 bolts + nyloc + large washers', spec: `Strap through the bottom plate at X ${towBolts(p).map((x) => Math.round(x)).join(', ')}`, qty: `${nTow}`, sek: [40, 80], status: 'buy', where: 'rostfriskruv.se', url: 'https://rostfriskruv.se' },
      { id: 'shackle', item: 'A4 shackle / tow ring', spec: 'Rope end to the strap eye', qty: '1', sek: [80, 200], status: 'buy' },
      { id: 'handles', item: 'Carry handles, Ø20 bar', spec: `≈${handleBar} mm per handle (grip ${p.handleGrip}, clearance ${p.handleClear}), feet ${Math.round(2 * hd.span)} apart. Bow at X ${p.bowHandleX} across, mid at X ${p.midHandleX} lengthwise.`, qty: '2', sek: [100, 250], status: 'make' },
      { id: 'inserts', item: 'M6 A4 inserts / T-nuts + bolts', spec: 'Handles, brackets, servo box. Over-drill, fill with epoxy, re-drill.', qty: '~20', sek: [150, 350], status: 'buy' },
      { id: 'sealant', item: 'Sikaflex 291i or 3M 4200', spec: 'Bedding the strap, glands, servo box and fittings', qty: '1', sek: [150, 250], status: 'buy' },
    ] },
  ];
}

// Key positions and sizes to transfer onto the foam and plates.
export function buildDims(p, m) {
  const mt = m.mast, f = mt.fairing;
  return [
    ['Hull', `${p.L} long, ${p.widest} wide at ${p.widestFromBow} from the bow, stern ${p.sternWidth}, ${p.thickness} thick at the bow, ${p.thickness - p.deckDrop} at the stern`],
    ['Rocker', `starts ${p.rockerFromBow} from the bow, ${Math.round(bottomZ(p, p.L))} high at the tip`],
    ['Channel', p.channelLen > 0 ? `${p.channelLen} long × ${p.channelW} wide from the transom, floor ${p.floor} above the bottom` : 'none'],
    ['Bottom plate', `${p.plateLen} × ${p.plateW} × ${p.plateT}, flush from the transom`],
    ['Prop / pod', `prop at X ${p.propX}, pod X ${p.propX + 20}–${p.propX + 20 + p.podLen}, shaft ${p.shaftDepth} below, tilted ${p.thrustDeg}°`],
    ['Mast', `${p.mastProfile} at X ${Math.round(mt.x)} (${p.mastOnPod}% along the pod), cut ${Math.ceil(mt.cut)}, socket ${Math.round(mt.socket)} deep`],
    ['Hull hole for the socket', `${Math.ceil(mt.sockA)} × ${Math.ceil(mt.sockB)} (X ${Math.round(mt.x + mt.pr.a / 2 + p.socketWall - mt.sockA)}–${Math.round(mt.x + mt.pr.a / 2 + p.socketWall)})`],
    ['Top ply recess', `${p.topPlateL} × ${p.topPlateW} × ${p.topPlateT} deep, X ${Math.round(mt.plate.x0)}–${Math.round(mt.plate.x1)}`],
    ['Fairing', `chord ${Math.round(f.c)}, ${Math.round(f.thick)} thick, X ${Math.round(f.te)}–${Math.round(f.le)}, ${Math.round(f.propClear)} clear of the prop`],
    ['Rudder stock', `Ø${p.stockD} at X ${p.rudderX}, blade ${p.rudderChord} × ${p.rudderDepth}`],
    ['T-tracks', `2 × ${p.trackLen} at ±${p.trackSpacing / 2}, X ${p.trackFront - p.trackLen}–${p.trackFront}`],
    ['Tow strap', `${p.towW} × ${p.towT}, to X ${p.towMount}, eye ${p.towBar} behind the transom`],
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
