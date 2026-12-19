import { BALL_RADIUS, HEIGHT, MAX_PULL, RIM_RADIUS } from './court.js';

export const STEPS_PER_SECOND = 120;
export const GRAVITY = 1800;
export const POWER = 9;

const MAX_STEPS = 5 * STEPS_PER_SECOND;
const RIM_THICKNESS = 5;
const BOUNCE = 0.55;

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

function bounceOff(rimX, rimY, ball) {
  const dx = ball.x - rimX;
  const dy = ball.y - rimY;
  const distance = Math.hypot(dx, dy);
  const reach = BALL_RADIUS + RIM_THICKNESS;
  const approaching = (ball.vx * dx + ball.vy * dy) / distance;
  if (distance >= reach || !(approaching < 0)) return;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x = rimX + nx * reach;
  ball.y = rimY + ny * reach;
  ball.vx -= (1 + BOUNCE) * approaching * nx;
  ball.vy -= (1 + BOUNCE) * approaching * ny;
}

/** The ball's path, one point per step, and the index where it falls through the rim (-1 for a miss). */
export function fly(start, hoop, pull) {
  const { x, y } = cutPull(pull);
  const ball = { x: start.x, y: start.y, vx: -x * POWER, vy: -y * POWER };
  const path = [{ x: ball.x, y: ball.y }];
  let basket = -1;
  while (path.length < MAX_STEPS && !(ball.vy > 0 && ball.y > HEIGHT + BALL_RADIUS)) {
    const before = ball.y;
    ball.vy += GRAVITY / STEPS_PER_SECOND;
    ball.x += ball.vx / STEPS_PER_SECOND;
    ball.y += ball.vy / STEPS_PER_SECOND;
    if (basket < 0 && ball.vy > 0) {
      bounceOff(hoop.x - RIM_RADIUS, hoop.y, ball);
      bounceOff(hoop.x + RIM_RADIUS, hoop.y, ball);
      if (before < hoop.y && ball.y >= hoop.y && Math.abs(ball.x - hoop.x) < RIM_RADIUS) {
        basket = path.length;
        ball.vx *= 0.15;
        ball.vy *= 0.5;
      }
    }
    path.push({ x: ball.x, y: ball.y });
  }
  return { path, basket };
}
