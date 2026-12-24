import { createCheckpoint } from '../src/server/checkpoint.js';
import '../src/widget/index.js';
import { AGENTS } from './agents.js';

const checkpoint = createCheckpoint({ secret: crypto.randomUUID(), explain: true });
const form = document.querySelector('#demo');
const result = document.querySelector('#result');
const rows = document.querySelector('#log tbody');
const latest = document.querySelector('#latest');

form.querySelector('human-checkpoint').transport = checkpoint.fetch;

const CLUES = {
  untrusted: 'made by a script',
  webdriver: 'an automated browser',
  clock: 'longer than the time that passed',
  few: 'hardly any samples',
  rushed: 'too quick',
  jump: 'one giant step',
  smooth: 'no tremor',
  approach: 'appeared on the ball',
  straight: 'a perfectly straight pull',
  even: 'steps all the same length',
  oneway: 'never corrected the aim',
};
const SHOWN = 3;

function cluesOf(signals) {
  if (!signals) return 'not judged';
  if (!signals.length) return 'nothing';
  const more = signals.length > SHOWN ? `, and ${signals.length - SHOWN} more` : '';
  const clues = signals.slice(0, SHOWN).map((signal) => CLUES[signal]);
  return clues.join(', ') + more;
}

function log(who, { outcome, signals }) {
  const clues = cluesOf(signals);
  const row = rows.insertRow(0);
  for (const text of [who, outcome, clues]) row.insertCell().textContent = text;
  rows.parentElement.hidden = false;
  latest.textContent = `${who}: ${outcome}.${signals?.length ? ` What gave it away: ${clues}.` : ''}`;
}

async function ask(route, body) {
  const request = new Request(new URL(route, location.href), { method: 'POST', body: JSON.stringify(body) });
  return (await checkpoint.fetch(request)).json();
}

async function send(button) {
  if (button.ariaDisabled === 'true') return;
  const [who] = button.textContent.split(':');
  button.ariaDisabled = 'true';
  latest.textContent = `${who} is shooting…`;
  const { challenge, court } = await ask('challenge', { aspect: innerWidth / innerHeight });
  const trace = AGENTS[button.dataset.agent](court);
  await new Promise((resolve) => {
    setTimeout(resolve, trace.pull.at(-1)[2]);
  });
  log(who, await ask('shot', { challenge, trace }));
  button.ariaDisabled = 'false';
}

form.addEventListener('shot', ({ detail }) => log('You', detail));
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const accepted = await checkpoint.verify(new FormData(form).get('checkpoint'));
  result.textContent = accepted ? 'Signed up. Nice shot!' : 'That pass was already used. Shoot again.';
  form.querySelector('human-checkpoint').formResetCallback();
});
for (const button of document.querySelectorAll('[data-agent]')) button.addEventListener('click', () => send(button));
