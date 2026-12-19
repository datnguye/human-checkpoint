import { Game } from './game.js';

const LABELS = { idle: "I'm human", verified: 'Verified', unreachable: "Couldn't connect. Try again" };
const TEMPLATE = `
<style>
  :host { display: inline-block; font: 16px/1.5 system-ui, sans-serif;
    --ink: light-dark(#1d2433, #eef1f7); --card: light-dark(#fff, #1c2331); --line: light-dark(#7d879b, #76829a);
    --good: light-dark(#14713a, #62cf8c); }
  :host([hidden]) { display: none; }
  button { font: inherit; cursor: pointer; }
  button:focus-visible { outline: 3px solid #3b82f6; outline-offset: 2px; }
  .open { display: flex; align-items: center; gap: 12px; min-width: 260px; padding: 14px 18px; color: var(--ink);
    background: var(--card); border: 1px solid var(--line); border-radius: 12px; }
  .open svg { width: 32px; flex: none; }
  .open:hover svg { rotate: 40deg; }
  .open.verified { color: var(--good); border-color: var(--good); cursor: default; }
  .open.verified span::before { content: "✓ " / ""; }
  dialog { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0;
    padding: 0; border: 0; overflow: hidden; background: none; color: #fff; }
  dialog::backdrop { background: rgb(10 15 28 / .78); }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: grab; }
  canvas[data-phase=pulling] { cursor: grabbing; }
  [role=status] { position: absolute; top: 12px; left: 50%; translate: -50%; margin: 0; padding: 8px 18px;
    width: max-content; max-width: calc(100vw - 150px); box-sizing: border-box; text-align: center;
    border-radius: 20px; background: #101725; pointer-events: none; }
  .close { position: absolute; top: 12px; right: 12px; width: 44px; height: 44px; border: 1px solid #a9b3c6;
    border-radius: 50%; background: #101725; color: #fff; }
  @media (prefers-reduced-motion: no-preference) { .open svg { transition: rotate .3s; } }
</style>
<button type="button" class="open">
  <svg viewBox="-34 -34 68 68" aria-hidden="true" stroke="#3a1d0b" stroke-width="3" fill="none"><circle r="32" fill="#f0852d"/>
    <path d="M0-32v64M-32 0h64M-22-23c14 13 14 33 0 46M22-23c-14 13-14 33 0 46"/></svg>
  <span></span>
</button>
<slot></slot>
<dialog aria-label="Score a basket">
  <canvas></canvas>
  <p role="status"></p>
  <button type="button" class="close" aria-label="Close">✕</button>
</dialog>`;

export class HumanCheckpoint extends HTMLElement {
  static formAssociated = true;
  static observedAttributes = ['required'];

  /** Replaces `fetch`, for pages that bring their own. */
  transport = (request) => fetch(request);

  #internals = this.attachInternals();
  #button;
  #dialog;
  #state;
  #expiry;
  #game;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open', delegatesFocus: true });
    root.innerHTML = TEMPLATE;
    this.#button = root.querySelector('.open');
    this.#dialog = root.querySelector('dialog');
    this.#button.addEventListener('click', () => this.#open());
    root.querySelector('.close').addEventListener('click', () => this.#dialog.close());
    this.#become('idle');
  }

  attributeChangedCallback() {
    this.#become(this.#state);
  }

  disconnectedCallback() {
    this.#dialog.close();
  }

  formResetCallback() {
    this.#become('idle');
  }

  #become(state, pass = null) {
    if (state !== 'verified') clearTimeout(this.#expiry);
    const wasVerified = this.#state === 'verified';
    this.#state = state;
    this.#button.className = `open ${state}`;
    this.#button.querySelector('span').textContent = LABELS[state];
    if (state !== 'verified' || !wasVerified) this.#internals.setFormValue(pass);
    const missing = this.hasAttribute('required') && state !== 'verified';
    this.#internals.setValidity({ valueMissing: missing }, missing ? 'Score a basket first' : '', this.#button);
  }

  #ask = async (route, body) => {
    const base = new URL(`${this.getAttribute('endpoint') ?? ''}/`, document.baseURI);
    const request = new Request(new URL(route, base), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const response = await this.transport(request);
    if (!response.ok) throw new Error(`human-checkpoint: ${route} answered ${response.status}`);
    return response.json();
  };

  #fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  async #open() {
    if (this.#state === 'verified' || this.#dialog.open) return;
    this.#game?.leave();
    this.#game = new Game({ dialog: this.#dialog, ask: this.#ask, onShot: (answer) => this.#fire('shot', answer) });
    try {
      const basket = await this.#game.play();
      if (!basket) return;
      this.#become('verified', basket.pass);
      this.#expiry = setTimeout(() => this.#become('idle'), basket.expires);
      this.#fire('verified', { pass: basket.pass });
    } catch (error) {
      console.warn(error);
      this.#become('unreachable');
    }
  }
}
