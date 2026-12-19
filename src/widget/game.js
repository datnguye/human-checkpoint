import { GRAB_RADIUS, MIN_PULL } from '../rules/court.js';
import { cutPull, fly, pullOf, STEPS_PER_SECOND } from '../rules/flight.js';
import { MAX_APPROACH, MAX_PULL_SAMPLES } from '../rules/trace.js';
import { drawScene } from './scene.js';
import { createView } from './view.js';

const SNAP_MS = 70;
const CHEER_MS = 1000;
const PREVIEW_EVERY = 9;
const TRAIL_EVERY = 7;
const STILL = { angle: 0, amount: 0 };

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
  #approach = [];
  #pull = [];
  #trusted = true;
  #flight = null;
  #cheering = null;
  #won = null;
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
    this.#phase = 'waiting';
    this.#dialog.showModal();
    const left = new Promise((resolve) => {
      signal.addEventListener('abort', () => resolve(this.#won));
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
      const answer = await this.#nextShot();
      if (this.#left) return;
      this.#onShot(answer);
      if (answer.outcome === 'basket') {
        this.#won = answer;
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

  async #nextShot() {
    const pointer = await new Promise((resolve) => {
      this.#shoot = resolve;
    });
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
    const [answer] = await Promise.all([this.#ask('shot', { challenge: this.#challenge, trace }), landed]);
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
    if (this.#phase !== 'ready' || !event.isPrimary) return;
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
  };

  #draw = (now) => {
    if (this.#left) return;
    const { scale, left, top } = this.#view;
    const sharpness = devicePixelRatio;
    this.#canvas.width = innerWidth * sharpness;
    this.#canvas.height = innerHeight * sharpness;
    const ctx = this.#canvas.getContext('2d');
    ctx.setTransform(scale * sharpness, 0, 0, scale * sharpness, left * sharpness, top * sharpness);
    drawScene(ctx, this.#flight ? this.#flying(now) : this.#aiming());
    requestAnimationFrame(this.#draw);
  };

  #frame(changes) {
    const rest = this.#court.ball;
    const still = { ball: rest, held: rest, dots: [], trail: [], spin: 0, stretch: STILL, inFront: false, sway: 0 };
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
    const dots = worthIt ? every(fly(ball, hoop, pull).path, PREVIEW_EVERY) : [];
    return this.#frame({ ball: hand, held: hand, dots });
  }

  #flying(now) {
    const { path, basket, start, landed } = this.#flight;
    const rest = this.#court.ball;
    const sinceRelease = Math.max(0, now - start);
    if (sinceRelease < SNAP_MS) {
      const hand = this.#hand();
      const s = sinceRelease / SNAP_MS;
      const snapping = { x: hand.x + (rest.x - hand.x) * s, y: hand.y + (rest.y - hand.y) * s };
      return this.#frame({ ball: snapping, held: snapping });
    }
    const index = Math.floor(((sinceRelease - SNAP_MS) / 1000) * STEPS_PER_SECOND);
    if (index >= path.length) landed();
    const at = Math.min(index, path.length - 1);
    const ball = path[at];
    const previous = path[Math.max(0, at - 1)];
    const speed = Math.hypot(ball.x - previous.x, ball.y - previous.y);
    const sinceBasket = (index - basket) / STEPS_PER_SECOND;
    const wobble = Math.exp(-sinceRelease / 120) * Math.sin(sinceRelease / 18) * 18;
    return this.#frame({
      ball,
      held: { x: rest.x, y: rest.y + wobble },
      spin: (ball.x - rest.x) / 60,
      inFront: ball.y <= previous.y,
      sway: basket > 0 && sinceBasket > 0 ? Math.exp(-3 * sinceBasket) * Math.sin(14 * sinceBasket) : 0,
      ...(this.#calm ? {} : this.#flourish(path.slice(0, at), ball, previous, speed, now)),
    });
  }

  #flourish(flown, ball, previous, speed, now) {
    return {
      trail: every(flown, TRAIL_EVERY),
      stretch: { angle: Math.atan2(ball.y - previous.y, ball.x - previous.x), amount: Math.min(0.18, speed / 90) },
      confetti: this.#cheering === null ? null : Math.max(0, now - this.#cheering) / 1000,
    };
  }
}
