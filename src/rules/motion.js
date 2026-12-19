const AGENT_AT = 100;
const CLOCK_SLACK = 50;

const sum = (values) => values.reduce((total, value) => total + value, 0);
const mean = (values) => sum(values) / Math.max(values.length, 1);

function unevenness(lengths) {
  const average = mean(lengths);
  return Math.sqrt(mean(lengths.map((length) => (length - average) ** 2))) / average;
}

/** How much one step differs from its neighbours, compared to the average step. */
function tremor(steps, averageLength) {
  const changes = steps
    .slice(2)
    .map(([dx, dy], i) => Math.hypot(dx - 2 * steps[i + 1][0] + steps[i][0], dy - 2 * steps[i + 1][1] + steps[i][1]));
  return mean(changes) / averageLength;
}

function strayFromLine(points) {
  const [x0, y0] = points[0];
  const [x1, y1] = points.at(-1);
  const length = Math.hypot(x1 - x0, y1 - y0);
  return Math.max(...points.map(([x, y]) => Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / length));
}

function longestRetreat(points) {
  let farthest = 0;
  let retreat = 0;
  for (const [x, y] of points) {
    const distance = Math.hypot(x - points[0][0], y - points[0][1]);
    farthest = Math.max(farthest, distance);
    retreat = Math.max(retreat, farthest - distance);
  }
  return retreat;
}

function measure({ approach, pull, pointer, trusted, webdriver }, elapsed) {
  const steps = pull
    .slice(1)
    .map(([x, y], i) => [x - pull[i][0], y - pull[i][1]])
    .filter(([dx, dy]) => dx !== 0 || dy !== 0);
  const lengths = steps.map(([dx, dy]) => Math.hypot(dx, dy));
  const path = sum(lengths);
  const end = pull.at(-1)[2];
  return {
    trusted,
    webdriver,
    path,
    samples: pull.length,
    duration: end - pull[0][2],
    overrun: end - (approach[0] ?? pull[0])[2] - elapsed,
    travelled: pointer !== 'mouse' || approach.length >= 5,
    longestStep: Math.max(0, ...lengths),
    unevenness: unevenness(lengths),
    tremor: tremor(steps, mean(lengths)),
    stray: strayFromLine(pull),
    retreat: longestRetreat(pull),
  };
}

const SIGNALS = [
  ['untrusted', 100, (m) => !m.trusted],
  ['webdriver', 100, (m) => m.webdriver],
  ['clock', 100, (m) => m.overrun > CLOCK_SLACK],
  ['few', 100, (m) => m.samples < 8],
  ['rushed', 100, (m) => m.duration < 120],
  ['jump', 100, (m) => m.longestStep > m.path / 2],
  ['smooth', 60, (m) => m.tremor < 0.12],
  ['approach', 60, (m) => !m.travelled],
  ['straight', 50, (m) => m.stray < m.path * 0.012],
  ['even', 50, (m) => m.unevenness < 0.25],
  ['oneway', 40, (m) => m.retreat < 2],
];

/** Judge a well-formed trace; `elapsed` is the server's time since it gave the challenge, in ms. */
export function judge(trace, elapsed) {
  const measured = measure(trace, elapsed);
  const fired = SIGNALS.filter(([, , fires]) => fires(measured));
  return { agent: sum(fired.map(([, weight]) => weight)) >= AGENT_AT, signals: fired.map(([name]) => name) };
}
