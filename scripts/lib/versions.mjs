// Tiny, dependency-free, STRICT version helpers. Scripts must run BEFORE `pnpm install`,
// so they may not import any package.
//
// Policy: a version is accepted only if it is a plain release "MAJOR.MINOR.PATCH" (an optional
// leading "v" is allowed). Prereleases ("-rc.1", "-nightly..."), build metadata ("+build"),
// leading zeros and any trailing text are rejected, never silently truncated.

const RELEASE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const PRERELEASE_OR_BUILD = /^v?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)[-+]/;

/** @param {string} v @returns {[number, number, number] | null} null unless a plain release */
export function parseVersion(v) {
  const m = RELEASE.exec(v.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** @param {string} v @returns {'release' | 'prerelease' | 'malformed'} */
export function classifyVersion(v) {
  const t = v.trim();
  if (RELEASE.test(t)) return 'release';
  return PRERELEASE_OR_BUILD.test(t) ? 'prerelease' : 'malformed';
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
 * Supports the only range shape this repository uses: space-separated comparators using
 * >=, >, <=, < or = with a full version or a bare major (for example ">=26.13.1 <27").
 * Returns false for any version that is not a plain release. Throws on an unsupported range.
 * @param {string} version @param {string} range
 */
export function satisfies(version, range) {
  const v = parseVersion(version);
  const parts = range.trim().split(/\s+/);
  const parsed = parts.map((part) => {
    const m = /^(>=|<=|>|<|=)?(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?$/.exec(part);
    if (!m) throw new Error(`Unsupported version range part: "${part}"`);
    const target = /** @type {[number, number, number]} */ ([
      Number(m[2]),
      Number(m[3] ?? 0),
      Number(m[4] ?? 0),
    ]);
    return { op: m[1] ?? '=', target };
  });
  if (!v) return false;
  return parsed.every(({ op, target }) => {
    const c = compare(v, target);
    return op === '>='
      ? c >= 0
      : op === '>'
        ? c > 0
        : op === '<='
          ? c <= 0
          : op === '<'
            ? c < 0
            : c === 0;
  });
}

/**
 * Checks that the exact toolchain pin and the supported range agree: the pin is a plain
 * release, it satisfies the range, and it is the range's lower bound (so the documented pin and
 * the minimum permitted runtime cannot drift apart).
 * @param {string} pin @param {string} range @returns {string[]} problems (empty when consistent)
 */
export function pinProblems(pin, range) {
  const problems = [];
  const p = parseVersion(pin);
  if (!p)
    return [`pin "${pin}" is not a plain MAJOR.MINOR.PATCH release (${classifyVersion(pin)})`];
  const lower = /^>=(\S+)\s+<(\d+)$/.exec(range.trim());
  if (!lower) return [`range "${range}" must have the form ">=X.Y.Z <N"`];
  if (lower[1] !== pin) problems.push(`range lower bound ${lower[1]} differs from pin ${pin}`);
  if (!satisfies(pin, range)) problems.push(`pin ${pin} does not satisfy range "${range}"`);
  return problems;
}
