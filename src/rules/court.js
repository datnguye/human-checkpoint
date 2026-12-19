export const HEIGHT = 1000;
export const BALL_RADIUS = 32;
export const RIM_RADIUS = 70;
export const GRAB_RADIUS = 60;
export const MIN_PULL = 20;
export const MAX_PULL = 240;

const MARGIN = 120;
const MAX_SIDEWAYS = 700;

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const between = (low, high, random) => low + (high - low) * random();

export function createCourt(aspect, random) {
  const width = clamp(HEIGHT * aspect, 450, 2400);
  const hoop = { x: between(MARGIN, width - MARGIN, random), y: between(160, 300, random) };
  const left = Math.max(MARGIN, hoop.x - MAX_SIDEWAYS);
  const right = Math.min(width - MARGIN, hoop.x + MAX_SIDEWAYS);
  return { width, hoop, ball: { x: between(left, right, random), y: between(700, 760, random) } };
}
