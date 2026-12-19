import { BALL_RADIUS, RIM_RADIUS } from '../rules/court.js';

const ORANGE = '#f0852d';
const DARK = '#3a1d0b';
const RED = '#e2502c';
const WOOD = '#a8692f';
const BAND = '#4a2412';
const CONFETTI = ['#f0852d', '#ffd166', '#62cf8c', '#6db3ff', '#ff8fa3'];
const FORK = 50;
const NET_DEPTH = 90;

function line(ctx, points, width, colour) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

function dot(ctx, x, y, radius, colour) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = colour;
  ctx.fill();
}

/** A white dot that also shows on the white backboard. */
function outlinedDot(ctx, x, y, radius) {
  dot(ctx, x, y, radius + 2, 'rgb(16 23 37 / .6)');
  dot(ctx, x, y, radius, '#fff');
}

function drawBackboard(ctx, { x, y }) {
  ctx.lineWidth = 6;
  ctx.fillStyle = '#f7f9fc';
  ctx.strokeStyle = '#c9d1de';
  ctx.beginPath();
  ctx.roundRect(x - 105, y - 130, 210, 140, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = RED;
  ctx.strokeRect(x - 42, y - 72, 84, 60);
}

/** `sway` pushes the bottom of the net sideways and down while a ball passes through. */
function drawNet(ctx, { x, y }, sway) {
  const at = (across, down) => [
    x + across * RIM_RADIUS * (1 - 0.4 * down) + sway * 14 * down,
    y + NET_DEPTH * down * (1 + Math.abs(sway) * 0.25),
  ];
  for (const across of [-1, -0.5, 0, 0.5, 1]) line(ctx, [at(across, 0), at(across, 0.5), at(across, 1)], 3, '#fff');
  for (const down of [0.3, 0.6, 0.9]) line(ctx, [at(-1, down), at(0, down + 0.06), at(1, down)], 3, '#fff');
  line(
    ctx,
    [
      [x - RIM_RADIUS, y],
      [x + RIM_RADIUS, y],
    ],
    10,
    RED,
  );
}

function drawBall(ctx, { x, y }, spin, { angle, amount }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1 + amount, 1 - amount);
  ctx.rotate(spin - angle);
  dot(ctx, 0, 0, BALL_RADIUS, ORANGE);
  ctx.lineWidth = 3;
  ctx.strokeStyle = DARK;
  ctx.stroke();
  line(
    ctx,
    [
      [0, -BALL_RADIUS],
      [0, BALL_RADIUS],
    ],
    3,
    DARK,
  );
  line(
    ctx,
    [
      [-BALL_RADIUS, 0],
      [BALL_RADIUS, 0],
    ],
    3,
    DARK,
  );
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, -23);
    ctx.quadraticCurveTo(side * 4, 0, side * 22, 23);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFork(ctx, { x, y }) {
  line(
    ctx,
    [
      [x, y + 240],
      [x, y + 80],
    ],
    20,
    WOOD,
  );
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y + 84);
    ctx.quadraticCurveTo(x + side * FORK, y + 60, x + side * FORK, y - 10);
    ctx.stroke();
  }
}

const drawBand = (ctx, { x, y }, side, held) =>
  line(
    ctx,
    [
      [x + side * FORK, y - 6],
      [held.x, held.y],
    ],
    12,
    BAND,
  );

function drawConfetti(ctx, { x, y }, seconds) {
  ctx.globalAlpha = Math.max(0, 1 - seconds);
  for (let i = 0; i < 60; i += 1) {
    const angle = i * 2.4;
    const speed = 200 + ((i * 97) % 400);
    const px = x + Math.cos(angle) * speed * seconds;
    const py = y + 40 + Math.sin(angle) * speed * seconds + 500 * seconds * seconds;
    ctx.fillStyle = CONFETTI[i % CONFETTI.length];
    ctx.fillRect(px, py, 12, 7);
  }
  ctx.globalAlpha = 1;
}

/** Draw one frame. Everything that moves is in `frame`; nothing is remembered between frames. */
export function drawScene(ctx, { court, ball, held, dots, trail, spin, stretch, inFront, sway, confetti }) {
  const { hoop, ball: rest } = court;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawBackboard(ctx, hoop);
  if (inFront) drawNet(ctx, hoop, sway);
  for (const [i, { x, y }] of trail.entries()) outlinedDot(ctx, x, y, [6, 10, 4][i % 3]);
  for (const [i, { x, y }] of dots.entries()) outlinedDot(ctx, x, y, Math.max(3, 8 - i * 0.3));
  drawFork(ctx, rest);
  drawBand(ctx, rest, 1, held);
  drawBall(ctx, ball, spin, stretch);
  drawBand(ctx, rest, -1, held);
  if (!inFront) drawNet(ctx, hoop, sway);
  if (confetti !== null) drawConfetti(ctx, hoop, confetti);
}
