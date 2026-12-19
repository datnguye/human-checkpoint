/** Counts the uses of challenges and passes until they expire. */
// lazy: in-memory, so one server process; a shared store when a site needs several
export class Ledger {
  #entries = new Map();
  #lifetime;

  constructor(lifetime) {
    this.#lifetime = lifetime;
  }

  get size() {
    return this.#entries.size;
  }

  /** Use `id` once: how many uses are left, or null when there were none. */
  use(id, limit, now) {
    this.#forget(now);
    const entry = this.#entries.get(id) ?? { left: limit, expires: now + this.#lifetime };
    this.#entries.set(id, entry);
    if (entry.left === 0) return null;
    entry.left -= 1;
    return entry.left;
  }

  end(id) {
    this.#entries.get(id).left = 0;
  }

  #forget(now) {
    for (const [id, { expires }] of this.#entries) {
      if (expires > now) return;
      this.#entries.delete(id);
    }
  }
}
