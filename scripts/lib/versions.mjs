// Tiny, dependency-free version helpers. Scripts must run BEFORE `pnpm install`,
// so they may not import any package.

/** @param {string} v @returns {[number, number, number] | null} */
export function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(v.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** @param {[number, number, number]} a @param {[number, number, number]} b */
export function compare(a, b) {
  for (let i = 0; i < 3; i += 1) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/**
 * Supports the only range shape this repository uses: space-separated comparators
 * using >=, >, <=, < or = with full versions or a bare major (for example ">=26.13.0 <27").
 * @param {string} version @param {string} range
 */
export function satisfies(version, range) {
  const v = parseVersion(version);
  if (!v) return false;
  for (const part of range.trim().split(/\s+/)) {
    const m = /^(>=|<=|>|<|=)?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(part);
    if (!m) throw new Error(`Unsupported version range part: "${part}"`);
    const op = m[1] ?? '=';
    const target = /** @type {[number, number, number]} */ ([
      Number(m[2]),
      Number(m[3] ?? 0),
      Number(m[4] ?? 0),
    ]);
    const c = compare(v, target);
    const ok =
      op === '>='
        ? c >= 0
        : op === '>'
          ? c > 0
          : op === '<='
            ? c <= 0
            : op === '<'
              ? c < 0
              : c === 0;
    if (!ok) return false;
  }
  return true;
}
