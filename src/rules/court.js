export const HEIGHT = 1000;
export const BALL_RADIUS = 32;
export const RIM_RADIUS = 70;
export const NET_DEPTH = 90;
export const GRAB_RADIUS = 60;
export const MIN_PULL = 20;
export const MAX_PULL = 240;

const HOOP_MARGIN = 120;
const BALL_MARGIN = 70;
const MIN_APART = 200;
const MAX_APART = 700;

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const between = (low, high, random) => low + (high - low) * random();

export function createCourt(aspect, random) {
  const width = clamp(HEIGHT * aspect, 450, 2400);
  const room = width - HOOP_MARGIN - BALL_MARGIN;
  const apart = between(MIN_APART, Math.min(MAX_APART, room), random);
  const ballX = between(BALL_MARGIN, BALL_MARGIN + room - apart, random);
  const isMirrored = random() < 0.5;
  const place = (x) => (isMirrored ? width - x : x);
  return {
    width,
    hoop: { x: place(ballX + apart), y: between(160, 300, random) },
    ball: { x: place(ballX), y: between(700, 760, random) },
  };
}
