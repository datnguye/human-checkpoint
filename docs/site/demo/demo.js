import { createCheckpoint } from '../src/server/checkpoint.js';
import '../src/widget/index.js';
import { AGENTS } from './agents.js';

const checkpoint = createCheckpoint({ secret: crypto.randomUUID(), explain: true });
const form = document.querySelector('#demo');
const result = document.querySelector('#result');
const rows = document.querySelector('#log tbody');

form.querySelector('human-checkpoint').transport = checkpoint.fetch;

function log(who, { outcome, signals }) {
  if (rows.querySelector('[colspan]')) rows.replaceChildren();
  const row = rows.insertRow(0);
  const seen = signals?.join(', ') || (signals ? 'none' : 'not judged');
  for (const text of [who, outcome, seen]) row.insertCell().textContent = text;
}

async function ask(route, body) {
  const request = new Request(new URL(route, location.href), { method: 'POST', body: JSON.stringify(body) });
  return (await checkpoint.fetch(request)).json();
}

async function send(button) {
  const name = button.dataset.agent;
  button.disabled = true;
  const { challenge, court } = await ask('challenge', { aspect: innerWidth / innerHeight });
  const trace = AGENTS[name](court);
  await new Promise((resolve) => {
    setTimeout(resolve, trace.pull.at(-1)[2]);
  });
  log(`Agent: ${name}`, await ask('shot', { challenge, trace }));
  button.disabled = false;
}

form.addEventListener('shot', ({ detail }) => log('You', detail));
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const accepted = await checkpoint.verify(new FormData(form).get('checkpoint'));
  result.textContent = accepted ? 'Signed up. Nice shot!' : 'That pass was already used. Shoot again.';
  form.querySelector('human-checkpoint').formResetCallback();
});
for (const button of document.querySelectorAll('[data-agent]')) button.addEventListener('click', () => send(button));
