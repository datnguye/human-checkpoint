import { GRAVITY, POWER } from '../src/rules/flight.js';

const ABOVE_RIM = 140;
const GRABBED = 1000;

/** The pull that drops the ball through the middle of the hoop. */
export function aim({ ball, hoop }) {
  const rise = ball.y - hoop.y + ABOVE_RIM;
  const up = Math.sqrt(2 * GRAVITY * rise);
  const seconds = up / GRAVITY + Math.sqrt((2 * ABOVE_RIM) / GRAVITY);
  return { x: (ball.x - hoop.x) / seconds / POWER, y: up / POWER };
}

/** Samples from `from` to `to`; `ease` maps time to progress and `bend` pushes the middle sideways. */
function drag(from, to, count, start, ease = (s) => s, bend = 0) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const s = i / count;
    const side = Math.sin(Math.PI * s) * bend;
    const x = from.x + (to.x - from.x) * ease(s) - (to.y - from.y) * side;
    const y = from.y + (to.y - from.y) * ease(s) + (to.x - from.x) * side;
    return [x, y, start + i * 16];
  });
}

const trace = (approach, pull) => ({ approach, pull, pointer: 'mouse', trusted: true, webdriver: false });

function target({ ball, hoop }) {
  const pull = aim({ ball, hoop });
  return { x: ball.x + pull.x, y: ball.y + pull.y };
}

const CORNER = { x: 0, y: 0 };
const slowFastSlow = (s) => (1 - Math.cos(Math.PI * s)) / 2;

/** Agents that know the physics, always score, and claim to be a trusted mouse. */
export const AGENTS = {
  /** Press, jump, release: how most browser agents drag. */
  leap: (court) => trace([], drag(court.ball, target(court), 1, GRABBED)),
  /** Equal steps in a straight line, like Playwright's `steps` option. */
  ruler: (court) => trace(drag(CORNER, court.ball, 30, 0), drag(court.ball, target(court), 30, GRABBED)),
  /** A curve that speeds up and slows down, to look alive. */
  swan: (court) =>
    trace(
      drag(CORNER, court.ball, 40, 0, slowFastSlow, 0.1),
      drag(court.ball, target(court), 40, GRABBED, slowFastSlow, 0.1),
    ),
};
