import { BALL_RADIUS, HEIGHT, MAX_PULL, NET_DEPTH, RIM_RADIUS } from './court.js';

export const STEPS_PER_SECOND = 120;
export const GRAVITY = 1100;
/** Launch speed per unit of pull. Also the swing rate of the bands, so the ball leaves them without a jump in speed. */
export const POWER = 7;
export const BOARD = { gap: 90, above: 150, below: 20, thickness: 8 };

const MAX_STEPS = 7 * STEPS_PER_SECOND;
const FLOOR_BOUNCES = 3;
const FAR_OUT = 2000;
const RIM_THICKNESS = 5;
const HOOP_BOUNCE = 0.6;
const FLOOR_BOUNCE = 0.7;
const GRIP = 0.9;
const BACKSPIN = -0.4;
const NET_DRAG = { across: 0.9, down: 0.95 };
const SQUASH = { most: 0.2, perSpeed: 1 / 5000, fade: 0.85 };

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export function pullOf(samples) {
  const [startX, startY] = samples[0];
  const [endX, endY] = samples.at(-1);
  return { x: endX - startX, y: endY - startY };
}

export function cutPull({ x, y }) {
  const length = Math.hypot(x, y);
  const scale = length > MAX_PULL ? MAX_PULL / length : 1;
  return { x: x * scale, y: y * scale };
}

/** Which way the backboard is from the rim: 1 for right, -1 for left. */
export const sideOf = (ball, hoop) => (hoop.x >= ball.x ? 1 : -1);

/** The hoop's solid parts as upright or level bars: near rim, bracket, backboard. */
export function solidsOf(ball, hoop) {
  const side = sideOf(ball, hoop);
  const near = hoop.x - side * RIM_RADIUS;
  const far = hoop.x + side * RIM_RADIUS;
  const board = hoop.x + side * BOARD.gap;
  const level = { y1: hoop.y, y2: hoop.y, thickness: RIM_THICKNESS };
  return [
    { x1: near, x2: near, ...level },
    { x1: Math.min(far, board), x2: Math.max(far, board), ...level },
    { x1: board, x2: board, y1: hoop.y - BOARD.above, y2: hoop.y + BOARD.below, thickness: BOARD.thickness },
  ];
}

/** Bounce off whatever touches the ball at (x, y); says whether it did. */
function bounceOff(ball, x, y, reach, bounce) {
  const dx = ball.x - x;
  const dy = ball.y - y;
  const distance = Math.hypot(dx, dy);
  if (distance >= reach || distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x = x + nx * reach;
  ball.y = y + ny * reach;
  const into = ball.vx * nx + ball.vy * ny;
  if (into >= 0) return false;
  const along = (ball.vy * nx - ball.vx * ny) * GRIP;
  ball.vx = -bounce * into * nx - along * ny;
  ball.vy = -bounce * into * ny + along * nx;
  ball.spin = along / BALL_RADIUS;
  ball.squash = Math.min(SQUASH.most, -into * SQUASH.perSpeed);
  ball.squashAngle = Math.atan2(ny, nx);
  return true;
}

function dragThroughNet(ball) {
  ball.vx *= NET_DRAG.across;
  ball.vy *= NET_DRAG.down;
}

/**
 * The ball's flight, one path point per step. `basket` is the step where it falls through the rim and `floor` the step
 * where it first hits the floor, or -1; `hits` lists every bounce.
 */
export function fly(start, hoop, pull) {
  const { x, y } = cutPull(pull);
  const vx = -x * POWER;
  const ball = { x: start.x, y: start.y, vx, vy: -y * POWER, spin: (BACKSPIN * vx) / BALL_RADIUS };
  Object.assign(ball, { turn: 0, squash: 0, squashAngle: 0 });
  const solids = solidsOf(start, hoop);
  const path = [];
  const hits = [];
  const record = () => {
    path.push({ x: ball.x, y: ball.y, turn: ball.turn, squash: ball.squash, squashAngle: ball.squashAngle });
  };
  let basket = -1;
  let floor = -1;
  let bounces = 0;
  record();
  while (path.length < MAX_STEPS && bounces < FLOOR_BOUNCES && Math.abs(ball.x - start.x) < FAR_OUT) {
    const before = ball.y;
    ball.squash *= SQUASH.fade;
    ball.vy += GRAVITY / STEPS_PER_SECOND;
    ball.x += ball.vx / STEPS_PER_SECOND;
    ball.y += ball.vy / STEPS_PER_SECOND;
    ball.turn += ball.spin / STEPS_PER_SECOND;
    for (const { x1, y1, x2, y2, thickness } of solids) {
      const nearestX = clamp(ball.x, x1, x2);
      const nearestY = clamp(ball.y, y1, y2);
      const hit = bounceOff(ball, nearestX, nearestY, BALL_RADIUS + thickness, HOOP_BOUNCE);
      if (hit) hits.push({ step: path.length, hoop: true });
    }
    if (bounceOff(ball, ball.x, HEIGHT, BALL_RADIUS, FLOOR_BOUNCE)) {
      hits.push({ step: path.length, hoop: false });
      bounces += 1;
      if (floor < 0) floor = path.length;
    }
    const isUnderRim = Math.abs(ball.x - hoop.x) < RIM_RADIUS;
    if (basket < 0 && isUnderRim && before < hoop.y && ball.y >= hoop.y) basket = path.length;
    if (basket > 0 && isUnderRim && ball.y > hoop.y && ball.y < hoop.y + NET_DEPTH) dragThroughNet(ball);
    record();
  }
  return { path, basket, floor, hits };
}
