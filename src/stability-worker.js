import { compareLab, labRun, scenarios, shortlist, summarizeLab } from './stability-lab.js';
import { driveTrial } from './drive-trial.js';
import { optimize, sensitivity } from './optimizer.js';

self.onmessage = ({ data: { base, task, tape, designs, vary } }) => {
  if (task?.family) {
    const report = update => postMessage(update);
    postMessage({ result: vary ? sensitivity(base, task, vary, report) : optimize(base, task, report) });
    return;
  }
  if (tape) {
    for (const design of [null, ...designs]) postMessage({ trial: driveTrial(tape, design) });
    return;
  }
  const progress = (phase, done, total) => postMessage({ phase, done, total });
  const plan = shortlist(base, task, (done, total) => progress('Checking fit and righting', done, total));
  const total = plan.designs.filter(d => !d.issue).length * scenarios.length;
  let done = 0;
  for (const design of plan.designs) {
    if (design.issue) continue;
    const runs = [];
    for (const scenario of scenarios) {
      progress(`${design.label} · ${scenario.name}`, done++, total);
      runs.push(labRun(base, task, design, scenario));
    }
    design.runs = runs;
    design.summary = summarizeLab(runs);
  }
  compareLab(plan.designs);
  postMessage({ plan });
};
