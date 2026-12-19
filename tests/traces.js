import { aim } from '../docs/site/demo/agents.js';

export function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export const COURT = { width: 1600, hoop: { x: 1000, y: 220 }, ball: { x: 700, y: 730 } };

const STEP = 16;
const PIXEL = 0.9;
const snap = (value) => Math.round(value / PIXEL) * PIXEL;

/** One hand movement: slow, fast, slow, bent sideways, with tremor, on whole pixels. */
function reach(from, to, duration, start, random) {
  const bend = (random() - 0.5) * 0.3;
  const count = Math.ceil(duration / STEP);
  return Array.from({ length: count }, (_, i) => {
    const s = (i + 1) / count;
    const progress = s ** 3 * (10 - 15 * s + 6 * s * s);
    const side = Math.sin(Math.PI * s) * bend;
    const tremor = i + 1 === count ? 0 : 1.5;
    const x = from.x + (to.x - from.x) * progress - (to.y - from.y) * side + (random() - 0.5) * tremor;
    const y = from.y + (to.y - from.y) * progress + (to.x - from.x) * side + (random() - 0.5) * tremor;
    return [snap(x), snap(y), start + (i + 1) * STEP];
  });
}

/** A simulated person: travels to the ball, pulls too far, sees the dots, corrects. */
export function humanTrace(court, random) {
  const { ball } = court;
  const pull = aim(court);
  const grab = { x: ball.x + (random() - 0.5) * 30, y: ball.y + (random() - 0.5) * 30 };
  const target = { x: grab.x + pull.x, y: grab.y + pull.y };
  const over = { x: target.x + (random() - 0.5) * 30, y: target.y + 8 + random() * 25 };
  const origin = { x: random() * court.width, y: 300 + random() * 300 };
  const approach = reach(origin, grab, 300 + random() * 400, 0, random);
  const grabbed = approach.at(-1)[2] + 80;
  const out = reach(grab, over, 250 + random() * 500, grabbed, random);
  const back = reach(over, target, 150 + random() * 300, out.at(-1)[2] + 100, random);
  return {
    approach,
    pull: [[snap(grab.x), snap(grab.y), grabbed], ...out, ...back],
    pointer: 'mouse',
    trusted: true,
    webdriver: false,
  };
}
