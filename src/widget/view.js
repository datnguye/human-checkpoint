import { HEIGHT } from '../rules/court.js';

/** Fits the court into the window, centred: a scale, an offset, and the way back for pointer positions. */
export function createView(windowWidth, windowHeight, { width }) {
  const scale = Math.min(windowWidth / width, windowHeight / HEIGHT);
  const left = (windowWidth - width * scale) / 2;
  const top = (windowHeight - HEIGHT * scale) / 2;
  return { scale, left, top, toCourt: (x, y) => [(x - left) / scale, (y - top) / scale] };
}
