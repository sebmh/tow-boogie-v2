import { createTank, stepTank } from './tank.js';
import { designFields, fitIssue } from './screening.js';

// Change only one comparison factor relative to a neutral, calm reference.
export function railCases(p, settings) {
  const common = { helm: 0, eyeOffset: 0, heel: 0, windSpeed: 0, currentSpeed: 0, waveHeight: 0,
    turnStart: 11, turnDuration: 6, riderTurn: 0, hardCarve: false, podYaw: 0, wedge: false, fins: true, dip: false, releaseAt: 0 };
  const cases = [];
  for (const ramp of [6, 1]) {
    const add = (name, overrides) => cases.push({ name, config: { ...common, ramp, ...overrides } });
    add('Straight', {});
    if (settings.withRider) {
      add('Rider right', { riderTurn: 15 });
      add('Rider left', { riderTurn: -15 });
    }
    if (p.beater) {
      add('Plain fins', { lipSpan: 0 });
      add('No fins', { fins: false });
    }
    else add('Wedge', { wedge: true });
    add('Thrust −2°', { podYaw: -2 });
    add('Thrust +2°', { podYaw: 2 });
  }
  return cases;
}

export function launchCases(p, shift) {
  const key = p.beater ? 'boxX' : 'boxFront';
  return [0, -shift, shift].flatMap(delta => [false, true].map(dip => ({
    name: dip ? 'Dip' : 'Steady', hull: { ...p, [key]: p[key] + delta }, config: { dip },
  })));
}

export function railRun(p, settings, config) {
  let tank;
  try {
    const [key, label, min, max] = p.beater ? designFields.boxX : designFields.boxFront;
    if (p[key] < min || p[key] > max) throw new RangeError(`${label} outside ${min}–${max} mm.`);
    tank = createTank(p, 'handling', { ...settings, ...config });
    const issue = fitIssue(p, tank.model);
    if (issue) return { error: issue };
    while (tank.state.time < tank.settings.duration) stepTank(tank);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { error: error.message, time: tank?.state.time, handling: tank?.handling };
  }
  return { time: tank.state.time, handling: tank.handling };
}
