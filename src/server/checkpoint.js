import { createCourt } from '../rules/court.js';
import { fly, pullOf } from '../rules/flight.js';
import { judge } from '../rules/motion.js';
import { isTrace } from '../rules/trace.js';
import { Ledger } from './ledger.js';
import { createSeal } from './seal.js';

const LIFETIME = 5 * 60 * 1000;
const SHOTS = 5;
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST',
};
const EXPIRED = { outcome: 'expired', shots: 0 };

const refuse = (status, error) => Response.json({ error }, { status });

async function readJson(request) {
  try {
    return Object(await request.json());
  } catch (error) {
    if (error instanceof SyntaxError) return {};
    throw error;
  }
}

export function createCheckpoint({ secret, explain = false, now = Date.now, random = Math.random }) {
  const { seal, open, isSecret } = createSeal(secret);
  const ledger = new Ledger(LIFETIME);
  const issue = (kind, more) => seal({ kind, id: crypto.randomUUID(), issued: now(), ...more });

  async function verify(pass) {
    const opened = await open(pass);
    if (opened?.kind !== 'pass' || now() - opened.issued >= LIFETIME) return false;
    return ledger.use(opened.id, 1, now()) !== null;
  }

  async function giveChallenge({ aspect }) {
    if (!Number.isFinite(aspect) || aspect <= 0) return refuse(400, 'aspect must be a positive number');
    const court = createCourt(aspect, random);
    return Response.json({ challenge: await issue('challenge', { court }), court, shots: SHOTS });
  }

  async function takeShot({ challenge, trace }) {
    const opened = await open(challenge);
    if (opened?.kind !== 'challenge') return refuse(400, 'unknown challenge');
    const { id, issued, court } = opened;
    if (!isTrace(trace, court.ball)) return refuse(400, 'malformed trace');
    const elapsed = now() - issued;
    const shots = elapsed < LIFETIME ? ledger.use(id, SHOTS, now()) : null;
    if (shots === null) return Response.json(EXPIRED);

    if (fly(court.ball, court.hoop, pullOf(trace.pull)).basket < 0) return Response.json({ outcome: 'miss', shots });
    ledger.end(id);
    const { agent, signals } = judge(trace, elapsed);
    const reasons = explain ? { signals } : {};
    if (agent) return Response.json({ outcome: 'agent', shots: 0, ...reasons });
    return Response.json({ outcome: 'basket', shots: 0, pass: await issue('pass'), expires: LIFETIME, ...reasons });
  }

  async function checkPass({ pass }, request) {
    const [, bearer = ''] = (request.headers.get('authorization') ?? '').split('Bearer ');
    if (!(await isSecret(bearer))) return refuse(401, 'wrong secret');
    return Response.json({ success: await verify(pass) });
  }

  const widgetRoutes = new Map([
    ['challenge', giveChallenge],
    ['shot', takeShot],
  ]);

  return {
    verify,
    async fetch(request) {
      const route = new URL(request.url).pathname.split('/').at(-1);
      const forWidget = widgetRoutes.has(route);
      if (request.method === 'OPTIONS' && forWidget) return new Response(null, { status: 204, headers: CORS });
      const handle = widgetRoutes.get(route) ?? (route === 'verify' ? checkPass : null);
      if (request.method !== 'POST' || !handle) return refuse(404, 'not found');
      const response = await handle(await readJson(request), request);
      response.headers.set('cache-control', 'no-store');
      if (forWidget) response.headers.set('access-control-allow-origin', '*');
      return response;
    },
  };
}
