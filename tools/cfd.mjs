import { generate } from './cfd/cases.mjs';
import { compare, sensitivity } from './cfd/compare.mjs';

const [command, ...args] = process.argv.slice(2);
if (command === 'generate' && args.length === 4) {
  const [root, hull, speed, grid] = args;
  const { fast, triangles, volumeM3, inputHash } = generate(root, hull, Number(speed), grid);
  console.log(JSON.stringify({ root, hull, speedMps: Number(speed), grid, triangles, volumeM3, inputHash,
    status: 'Inputs generated only. No CFD result.', bareHullFastModel: fast.centre }, null, 2));
} else if (command === 'compare' && args.length) {
  const runs = args.map(compare);
  console.log(JSON.stringify({ runs, sensitivity: sensitivity(runs) }, null, 2));
  if (runs.some(run => Object.values(run.results).some(result => !result.steady))) process.exitCode = 2;
} else {
  console.error('Usage: node tools/cfd.mjs generate NEW_DIR v1|v2 SPEED_MPS coarse|medium|fine|halfCo\n' +
    '       node tools/cfd.mjs compare CASE_DIR [MATCHED_CASE_DIR ...]');
  process.exitCode = 1;
}
