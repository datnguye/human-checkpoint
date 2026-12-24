import { Game } from './game.js';

const LABELS = { idle: "I'm human", verified: 'Verified', unreachable: "Couldn't connect. Try again" };
const STYLE = `
  :host { display: inline-block; min-width: min(260px, 100%); max-width: 100%; font: 16px/1.5 system-ui, sans-serif;
    --ink: light-dark(#1d2433, #eef1f7); --card: light-dark(#fff, #1c2331); --line: light-dark(#7d879b, #76829a);
    --good: light-dark(#14713a, #62cf8c); }
  :host([hidden]) { display: none; }
  button { font: inherit; cursor: pointer; }
  button:focus-visible { outline: 3px solid #3b82f6; outline-offset: 2px; }
  .close:focus-visible { outline-color: #93c5fd; }
  .open { display: flex; align-items: center; gap: 12px; min-width: min(260px, 100%); padding: 14px 18px; color: var(--ink);
    background: var(--card); border: 1px solid var(--line); border-radius: 12px; }
  .open svg { width: 32px; flex: none; }
  .open:hover svg { rotate: 40deg; }
  .open.verified { color: var(--good); border-color: var(--good); cursor: default; }
  .open.verified span::before { content: "✓ " / ""; }
  dialog, dialog::backdrop { forced-color-adjust: none; }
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
`;
const SVG = 'http://www.w3.org/2000/svg';
const SEAMS = 'M0-32v64M-32 0h64M-22-23c14 13 14 33 0 46M22-23c-14 13-14 33 0 46';

function fill(element, attributes, ...children) {
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

const html = (tag, attributes, ...children) => fill(document.createElement(tag), attributes, ...children);
const svg = (tag, attributes, ...children) => fill(document.createElementNS(SVG, tag), attributes, ...children);

const createIcon = () =>
  svg(
    'svg',
    { viewBox: '-34 -34 68 68', 'aria-hidden': 'true', stroke: '#3a1d0b', 'stroke-width': 3, fill: 'none' },
    svg('circle', { r: 32, fill: '#f0852d' }),
    svg('path', { d: SEAMS }),
  );

const createDialog = () =>
  html(
    'dialog',
    { 'aria-label': 'Score a basket' },
    html('canvas', {}),
    html('p', { role: 'status' }),
    html('button', { type: 'button', class: 'close', 'aria-label': 'Close' }, '✕'),
  );

export class HumanCheckpoint extends HTMLElement {
  static formAssociated = true;
  static observedAttributes = ['required'];

  /** Replaces `fetch`, for pages that bring their own, even from before this element was defined. */
  transport = this.transport ?? ((request) => fetch(request));

  #internals = this.attachInternals();
  #button;
  #dialog;
  #state;
  #expiry;
  #answeredAt;
  #game;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open', delegatesFocus: true });
    this.#button = html('button', { type: 'button', class: 'open' }, createIcon(), html('span', {}));
    this.#dialog = createDialog();
    root.append(this.#button, html('slot', {}), this.#dialog);
    this.#dress();
    this.#button.addEventListener('click', () => this.#open());
    this.#dialog.querySelector('.close').addEventListener('click', () => this.#dialog.close());
    this.#become('idle');
  }

  attributeChangedCallback() {
    this.#become(this.#state);
  }

  adoptedCallback() {
    this.#dress();
  }

  disconnectedCallback() {
    this.#dialog.close();
  }

  formResetCallback() {
    this.#become('idle');
  }

  /** A constructed stylesheet belongs to one document. One without a window, like a template's, shows nothing. */
  #dress() {
    const { defaultView } = this.ownerDocument;
    if (!defaultView) return;
    const sheet = new defaultView.CSSStyleSheet();
    sheet.replaceSync(STYLE);
    this.shadowRoot.adoptedStyleSheets = [sheet];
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
    const answer = await response.json();
    this.#answeredAt = performance.now();
    return answer;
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
      const sinceAnswer = performance.now() - this.#answeredAt;
      this.#expiry = setTimeout(() => this.#become('idle'), basket.expires - sinceAnswer);
      this.#fire('verified', { pass: basket.pass });
    } catch (error) {
      console.warn(error);
      this.#become('unreachable');
    }
  }
}
