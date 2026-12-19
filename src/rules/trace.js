import { GRAB_RADIUS } from './court.js';

export const MAX_APPROACH = 300;
export const MAX_PULL_SAMPLES = 4000;

const FARTHEST = 1e5;
const POINTERS = ['mouse', 'touch', 'pen'];

function isSample(sample) {
  if (!Array.isArray(sample) || sample.length !== 3 || !sample.every(Number.isFinite)) return false;
  return Math.abs(sample[0]) < FARTHEST && Math.abs(sample[1]) < FARTHEST;
}

/** Whether `trace` is well formed and its pull starts on the ball. Says nothing about who made it. */
export function isTrace(trace, ball) {
  const { approach, pull, pointer, trusted, webdriver } = Object(trace);
  if (!Array.isArray(approach) || approach.length > MAX_APPROACH) return false;
  if (!Array.isArray(pull) || pull.length < 2 || pull.length > MAX_PULL_SAMPLES) return false;
  if (!POINTERS.includes(pointer) || typeof trusted !== 'boolean' || typeof webdriver !== 'boolean') return false;
  const samples = [...approach, ...pull];
  if (!samples.every(isSample)) return false;
  if (samples.some((sample, i) => i > 0 && sample[2] < samples[i - 1][2])) return false;
  return Math.hypot(pull[0][0] - ball.x, pull[0][1] - ball.y) <= GRAB_RADIUS;
}
