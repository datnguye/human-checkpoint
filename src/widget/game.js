import { GRAB_RADIUS, MIN_PULL } from '../rules/court.js';
import { cutPull, fly, POWER, pullOf, STEPS_PER_SECOND } from '../rules/flight.js';
import { MAX_APPROACH, MAX_PULL_SAMPLES } from '../rules/trace.js';
import { drawScene } from './scene.js';
import { createView } from './view.js';

/** A quarter swing of the bands: from the hand back to rest, where the ball leaves them at launch speed. */
const SWING_MS = (1000 * Math.PI) / 2 / POWER;
const AFTER_FLOOR = 0.35 * STEPS_PER_SECOND;
const FADE = 0.15 * STEPS_PER_SECOND;
const CHEER_MS = 1000;
const PREVIEW_EVERY = 11;
const TRAIL_EVERY = 8;
const ROUND = { angle: 0, amount: 0 };

const isWide = () => innerWidth > innerHeight;
const lerp = (from, to, s) => from + (to - from) * s;
const every = (points, count) => points.filter((_, i) => i > 0 && i % count === 0);

/** One visit to the court: from opening the dialog to closing it. */
export class Game {
  #dialog;
  #canvas;
  #status;
  #ask;
  #onShot;
  #leaving = new AbortController();
  #calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  #challenge;
  #court;
  #wide;
  #approach = [];
  #pull = [];
  #trusted = true;
  #flight = null;
  #cheering = null;
  #won = null;
  #unseen = null;
  #shoot;

  constructor({ dialog, ask, onShot }) {
    this.#dialog = dialog;
    this.#canvas = dialog.querySelector('canvas');
    this.#status = dialog.querySelector('[role=status]');
    this.#ask = ask;
    this.#onShot = onShot;
  }

  get #left() {
    return this.#leaving.signal.aborted;
  }

  /** Resolves to the basket's answer, or to null when the visitor leaves. Rejects when the checkpoint can't be reached. */
  async play() {
    const { signal } = this.#leaving;
    this.#dialog.addEventListener('close', this.#closed, { signal });
    for (const [type, listener] of [
      ['pointerdown', this.#grab],
      ['pointermove', this.#move],
      ['pointerup', this.#release],
      ['pointercancel', this.#putBack],
    ]) {
      this.#canvas.addEventListener(type, listener, { signal });
    }
    addEventListener('resize', this.#replaceTurnedCourt, { signal });
    this.#canvas.width = 0;
    this.#dialog.showModal();
    const left = new Promise((resolve) => {
      signal.addEventListener('abort', () => {
        if (this.#unseen) this.#onShot(this.#unseen);
        resolve(this.#won);
      });
    });
    try {
      return await Promise.race([this.#playUntilBasket(), left]);
    } finally {
      if (!this.#left) {
        this.leave();
        this.#dialog.close();
      }
    }
  }

  leave() {
    this.#leaving.abort();
  }

  /** The browser sends `close` late: by then the dialog can be open again, for the next game. */
  #closed = () => {
    if (!this.#dialog.open) this.leave();
  };

  set #phase(phase) {
    this.#canvas.dataset.phase = phase;
  }

  get #phase() {
    return this.#canvas.dataset.phase;
  }

  async #playUntilBasket() {
    await this.#newChallenge('Pull back, aim, let go');
    requestAnimationFrame(this.#draw);
    while (!this.#left) {
      const pointer = await this.#nextPull();
      if (pointer === null) {
        await this.#newChallenge('The window turned. Here is a new court');
        continue;
      }
      const answer = await this.#nextShot(pointer);
      if (this.#left) return;
      this.#unseen = null;
      this.#onShot(answer);
      if (answer.outcome === 'basket') {
        await this.#cheer();
        return answer;
      }
      if (answer.outcome === 'miss' && answer.shots > 0) {
        this.#ready(`Missed. ${answer.shots} ${answer.shots === 1 ? 'shot' : 'shots'} left`);
      } else {
        await this.#newChallenge(
          { miss: 'Missed. Here is a new court', agent: 'That shot looked automated. Try a new court' }[
            answer.outcome
          ] ?? 'Out of time. Here is a new court',
        );
      }
    }
  }

  async #newChallenge(message) {
    this.#phase = 'waiting';
    this.#status.textContent = 'Setting up the court…';
    this.#wide = isWide();
    const { challenge, court } = await this.#ask('challenge', { aspect: innerWidth / innerHeight });
    if (this.#left) return;
    this.#challenge = challenge;
    this.#court = court;
    this.#approach = [];
    this.#trusted = true;
    this.#ready(message);
  }

  #ready(message) {
    this.#flight = null;
    this.#pull = [];
    this.#status.textContent = message;
    this.#phase = 'ready';
  }

  /** Resolves to the pointer's type, or to null when the window turned and the court no longer fits it. */
  #nextPull() {
    return new Promise((resolve) => {
      this.#shoot = resolve;
      this.#replaceTurnedCourt();
    });
  }

  #replaceTurnedCourt = () => {
    if (this.#phase === 'ready' && isWide() !== this.#wide) this.#shoot(null);
  };

  async #askForVerdict(trace) {
    const answer = await this.#ask('shot', { challenge: this.#challenge, trace });
    if (this.#left) return answer;
    this.#unseen = answer;
    if (answer.outcome === 'basket') this.#won = answer;
    return answer;
  }

  async #nextShot(pointer) {
    const trace = {
      approach: this.#approach,
      pull: this.#pull,
      pointer,
      trusted: this.#trusted,
      webdriver: navigator.webdriver === true,
    };
    this.#approach = [];
    const pull = pullOf(this.#pull);
    const landed = new Promise((resolve) => {
      this.#flight = { ...fly(this.#court.ball, this.#court.hoop, pull), start: performance.now(), landed: resolve };
    });
    this.#phase = 'flying';
    const [answer] = await Promise.all([this.#askForVerdict(trace), landed]);
    return answer;
  }

  #cheer() {
    this.#status.textContent = 'Basket! You are verified';
    this.#cheering = performance.now();
    return new Promise((resolve) => {
      setTimeout(resolve, CHEER_MS);
    });
  }

  get #view() {
    return createView(innerWidth, innerHeight, this.#court);
  }

  #sample(event) {
    this.#trusted &&= event.isTrusted;
    return [...this.#view.toCourt(event.clientX, event.clientY), event.timeStamp];
  }

  #travel(...samples) {
    this.#approach = [...this.#approach, ...samples].slice(-MAX_APPROACH);
  }

  #grab = (event) => {
    if (this.#phase !== 'ready' || !event.isPrimary || event.button !== 0) return;
    const sample = this.#sample(event);
    const { x, y } = this.#court.ball;
    if (Math.hypot(sample[0] - x, sample[1] - y) > GRAB_RADIUS) return;
    this.#canvas.setPointerCapture(event.pointerId);
    this.#pull = [sample];
    this.#phase = 'pulling';
  };

  #move = (event) => {
    if (this.#phase === 'waiting' || !event.isPrimary) return;
    const sample = this.#sample(event);
    if (this.#phase === 'pulling') this.#extendPull(sample);
    else this.#travel(sample);
  };

  #extendPull(sample) {
    if (this.#pull.length === MAX_PULL_SAMPLES) this.#pull.pop();
    this.#pull.push(sample);
  }

  #release = (event) => {
    if (this.#phase !== 'pulling' || !event.isPrimary) return;
    this.#extendPull(this.#sample(event));
    const { x, y } = pullOf(this.#pull);
    if (Math.hypot(x, y) < MIN_PULL) this.#putBack();
    else this.#shoot(event.pointerType);
  };

  #putBack = () => {
    if (this.#phase !== 'pulling') return;
    this.#travel(...this.#pull);
    this.#pull = [];
    this.#phase = 'ready';
    this.#replaceTurnedCourt();
  };

  #draw = (now) => {
    if (this.#left) return;
    const { scale, left, top } = this.#view;
    const sharpness = devicePixelRatio;
    this.#canvas.width = innerWidth * sharpness;
    this.#canvas.height = innerHeight * sharpness;
    if (this.#phase !== 'waiting') {
      const ctx = this.#canvas.getContext('2d');
      ctx.setTransform(scale * sharpness, 0, 0, scale * sharpness, left * sharpness, top * sharpness);
      drawScene(ctx, this.#flight ? this.#flying(now) : this.#aiming());
    }
    requestAnimationFrame(this.#draw);
  };

  #frame(changes) {
    const rest = this.#court.ball;
    const still = { ball: rest, held: rest, dots: [], trail: [], turn: 0, squash: ROUND, sway: 0, shake: 0, fade: 1 };
    return { court: this.#court, ...still, confetti: null, ...changes };
  }

  #hand() {
    const { x, y } = cutPull(pullOf(this.#pull));
    return { x: this.#court.ball.x + x, y: this.#court.ball.y + y };
  }

  #aiming() {
    if (!this.#pull.length) return this.#frame({});
    const { ball, hoop } = this.#court;
    const hand = this.#hand();
    const pull = pullOf(this.#pull);
    const worthIt = Math.hypot(pull.x, pull.y) >= MIN_PULL;
    const dots = worthIt ? this.#preview(fly(ball, hoop, pull)) : [];
    return this.#frame({ ball: hand, held: hand, dots });
  }

  #preview({ path, hits }) {
    return every(path.slice(0, hits[0]?.step), PREVIEW_EVERY);
  }

  #flying(now) {
    const { path, basket, floor, hits, start, landed } = this.#flight;
    const rest = this.#court.ball;
    const sinceRelease = Math.max(0, now - start);
    if (sinceRelease < SWING_MS) {
      const hand = this.#hand();
      const s = 1 - Math.cos((POWER * sinceRelease) / 1000);
      const swinging = { x: lerp(hand.x, rest.x, s), y: lerp(hand.y, rest.y, s) };
      return this.#frame({ ball: swinging, held: swinging });
    }
    const seconds = (sinceRelease - SWING_MS) / 1000;
    const step = Math.min(seconds * STEPS_PER_SECOND, path.length - 1);
    const done = floor < 0 ? path.length - 1 : Math.min(floor + AFTER_FLOOR, path.length - 1);
    if (step >= done) landed();
    const at = Math.floor(step);
    const from = path[at];
    const to = path[Math.min(at + 1, path.length - 1)];
    const ball = { x: lerp(from.x, to.x, step - at), y: lerp(from.y, to.y, step - at) };
    const sinceBasket = (step - basket) / STEPS_PER_SECOND;
    return this.#frame({
      ball,
      held: { x: rest.x, y: rest.y - Math.exp(-8 * seconds) * Math.sin(50 * seconds) * 22 },
      turn: from.turn,
      sway: basket > 0 && sinceBasket > 0 ? Math.exp(-3 * sinceBasket) * Math.sin(14 * sinceBasket) : 0,
      fade: basket > 0 ? 1 : Math.min(1, Math.max(0, (done - step) / FADE)),
      ...(this.#calm ? {} : this.#flourish({ path, hits, floor }, step, now)),
    });
  }

  #flourish({ path, hits, floor }, step, now) {
    const at = Math.floor(step);
    const { squash, squashAngle } = path[at];
    const knock = hits.findLast((hit) => hit.hoop && hit.step <= step);
    const sinceKnock = knock ? (step - knock.step) / STEPS_PER_SECOND : 0;
    return {
      trail: every(path.slice(0, floor < 0 ? at : Math.min(at, floor)), TRAIL_EVERY),
      squash: { angle: squashAngle, amount: squash },
      shake: Math.exp(-7 * sinceKnock) * Math.sin(45 * sinceKnock),
      confetti: this.#cheering === null ? null : Math.max(0, now - this.#cheering) / 1000,
    };
  }
}
