// Secret scan of the exact content held in the Git INDEX (what a commit would contain),
// not of the working directory.
//
//   node scripts/scan-secrets.mjs --staged   files added/changed in the index (pre-commit hook)
//   node scripts/scan-secrets.mjs            every file in the index (used by `pnpm verify`)
//
// Test/diagnostic options: --repo <dir> (scan that Git repository instead of this one),
// --secretlint-bin <path> (use a different scanner executable), --batch-chars <n> (smaller batches).
//
// Exit codes: 0 clean, 1 secret found, 2 scanner or Git error. Every error path fails closed:
// if anything cannot be read, validated or understood, the commit is refused.
//
// Design rules (each one answers a way a staged secret could slip through):
//  * Content comes from Git objects (`git cat-file blob <full hash>`), never from the working tree.
//  * Scanner configuration and ignore rules are constants in THIS file, not read from the scanned
//    working directory, so editing a working-tree config file cannot weaken a staged scan. The
//    scanner runs with its working directory set to a private temp folder, so it cannot discover
//    any repository-controlled configuration or ignore file.
//  * Names are read NUL-delimited and printed only as JSON strings (no control characters).
//  * Object hashes are requested in full (--no-abbrev) and validated before use.
//  * Nothing here calls process.exit(): errors are thrown, the temp folder is removed in a
//    `finally`, and the exit code is set once at the end.
//  * Secret values are never printed: findings show only path, line and rule id.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Scanner rules. Changing them is a reviewed code change to this file. */
const SECRETLINT_CONFIG = JSON.stringify({
  rules: [{ id: '@secretlint/secretlint-rule-preset-recommend' }],
});

/** Repository-relative paths that are not scanned. Deliberately empty: nothing is ignored. */
const IGNORED_PATHS = /** @type {string[]} */ ([]);

const HASH = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const KNOWN_MODES = new Set(['100644', '100755', '120000']);
const MAX_BYTES = 256 * 1024 * 1024;
/** Characters of file arguments per scanner run (Windows limit is ~32,000 for the whole command). */
const MAX_ARGV_CHARS = 8000;
const MAX_FILES_PER_BATCH = 200;

class ScanError extends Error {}

/** @param {string} message @returns {never} */
function fail(message) {
  throw new ScanError(message);
}

/** Printed names are JSON strings, so control characters cannot reach the terminal. */
const show = (/** @type {string} */ p) => JSON.stringify(p);

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const staged = args.includes('--staged');
/** @param {string} flag */
function flagValue(flag) {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  const v = args[i + 1];
  if (v === undefined || v.startsWith('--')) fail(`${flag} needs a value`);
  return v;
}

/** @param {string} repo @param {string[]} gitArgs @returns {Buffer} */
function git(repo, gitArgs) {
  const r = spawnSync('git', gitArgs, { cwd: repo, maxBuffer: MAX_BYTES });
  if (r.error) fail(`could not run git: ${r.error.message}`);
  if (r.status !== 0) {
    fail(
      `git ${String(gitArgs[0])} failed (exit ${String(r.status)}): ${r.stderr.toString().trim()}`,
    );
  }
  return r.stdout;
}

/**
 * Index entries as validated { path, hash }. Names are NUL-delimited; hashes are full length.
 * @param {string} repo
 */
function indexEntries(repo) {
  /** @type {{ path: string, hash: string }[]} */
  const entries = [];
  /** @param {string} mode @param {string} hash @param {string} path */
  const accept = (mode, hash, path) => {
    if (mode === '160000') return; // submodule pointer: no content to scan here
    if (!KNOWN_MODES.has(mode)) fail(`unexpected file mode ${show(mode)} for ${show(path)}`);
    if (!HASH.test(hash)) fail(`invalid object hash ${show(hash)} for ${show(path)}`);
    if (path === '' || path.includes('\0')) fail('empty or invalid path in Git output');
    entries.push({ path, hash });
  };

  if (staged) {
    // ":<srcmode> <dstmode> <srcsha> <dstsha> <status>\0<path>\0"
    const fields = git(repo, [
      'diff',
      '--cached',
      '--raw',
      '-z',
      '--no-abbrev',
      '--no-renames',
      '--no-ext-diff',
      '--diff-filter=ACMR',
    ])
      .toString('utf8')
      .split('\0');
    if (fields.at(-1) !== '') fail('git diff output was not NUL-terminated');
    fields.pop();
    if (fields.length % 2 !== 0) fail('git diff output had an odd number of fields');
    for (let i = 0; i < fields.length; i += 2) {
      const meta = /^:(\d{6}) (\d{6}) ([0-9a-f]+) ([0-9a-f]+) ([ACMR])$/.exec(fields[i] ?? '');
      if (!meta) fail(`unexpected git diff record ${show(fields[i] ?? '')}`);
      accept(String(meta[2]), String(meta[4]), String(fields[i + 1]));
    }
  } else {
    // "<mode> <sha> <stage>\t<path>\0"
    const records = git(repo, ['ls-files', '-s', '-z']).toString('utf8').split('\0');
    if (records.at(-1) !== '') fail('git ls-files output was not NUL-terminated');
    records.pop();
    for (const record of records) {
      const m = /^(\d{6}) ([0-9a-f]+) (\d)\t([\s\S]+)$/.exec(record);
      if (!m) fail(`unexpected git ls-files record ${show(record)}`);
      if (m[3] !== '0')
        fail(`unmerged index entry for ${show(String(m[4]))}; resolve conflicts first`);
      accept(String(m[1]), String(m[2]), String(m[4]));
    }
  }
  return entries;
}

/**
 * Splits arguments into batches no larger than `maxChars` (counting a few extra characters per
 * argument for quoting and separators) or `maxFiles`; an oversized single argument gets its own.
 * @param {string[]} items @param {number} maxChars @param {number} maxFiles
 */
function makeBatches(items, maxChars, maxFiles) {
  /** @type {string[][]} */
  const batches = [];
  /** @type {string[]} */
  let current = [];
  let size = 0;
  for (const item of items) {
    const cost = item.length + 3;
    if (current.length > 0 && (size + cost > maxChars || current.length >= maxFiles)) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(item);
    size += cost;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

/** @returns {number} exit code; throws ScanError on any error */
function scan() {
  const repo = flagValue('--repo') ?? here;
  const bin =
    flagValue('--secretlint-bin') ??
    join(here, 'node_modules', 'secretlint', 'bin', 'secretlint.js');

  const entries = indexEntries(repo).filter((e) => !IGNORED_PATHS.includes(e.path));
  if (entries.length === 0) {
    console.log('Secret scan: nothing to scan.');
    return 0;
  }
  if (!existsSync(bin))
    fail(`scanner not found at ${show(bin)}. Run "pnpm install --frozen-lockfile".`);

  // Private (mode 0700) temp folder; also the scanner's working directory.
  const work = mkdtempSync(join(tmpdir(), 'dimts-secrets-'));
  try {
    /** @type {Map<string, string>} temp file -> repository path */
    const names = new Map();
    entries.forEach((entry, i) => {
      const content = git(repo, ['cat-file', 'blob', entry.hash]); // errors unless it is a blob
      const safe = basename(entry.path).replace(/[^A-Za-z0-9._-]/g, '_');
      const file = join(work, `${String(i).padStart(6, '0')}__${safe}`);
      writeFileSync(file, content, { mode: 0o600 });
      names.set(file, entry.path);
    });

    // Files are passed to the scanner in bounded batches so the command line can never exceed an
    // operating-system limit (Windows allows about 32,000 characters). A single oversized path
    // still forms a batch of its own. Every batch is validated exactly like a single run.
    const budget = Number(flagValue('--batch-chars') ?? MAX_ARGV_CHARS);
    if (!Number.isInteger(budget) || budget < 1) fail('--batch-chars must be a positive integer');
    const batches = makeBatches([...names.keys()], budget, MAX_FILES_PER_BATCH);

    let findings = 0;
    for (const batch of batches) {
      const batchNames = new Set(batch);
      const r = spawnSync(
        process.execPath,
        [
          bin,
          '--secretlintrcJSON',
          SECRETLINT_CONFIG,
          '--format',
          'json',
          '--no-color',
          '--no-glob',
          '--no-gitignore',
          ...batch,
        ],
        { cwd: work, encoding: 'utf8', maxBuffer: MAX_BYTES, timeout: 300_000 },
      );
      if (r.error) fail(`could not run the scanner: ${r.error.message}`);
      if (r.status !== 0 && r.status !== 1) {
        fail(`scanner exited with ${String(r.status)}${r.signal ? ` (${r.signal})` : ''}`);
      }

      /** @type {unknown} */
      let report;
      try {
        report = JSON.parse(r.stdout);
      } catch {
        fail('scanner output was not valid JSON');
      }
      if (!Array.isArray(report)) fail('scanner output had an unexpected shape');
      if (report.length !== batchNames.size)
        fail(`scanner reported ${report.length} of ${batchNames.size} files`);

      let batchFindings = 0;
      const seen = new Set();
      for (const item of report) {
        const key = String(item?.filePath);
        const original = batchNames.has(key) ? names.get(key) : undefined;
        if (original === undefined || !Array.isArray(item.messages))
          fail('scanner output had an unexpected shape');
        seen.add(key);
        for (const msg of item.messages) {
          batchFindings += 1;
          const line = String(msg?.loc?.start?.line ?? '?');
          console.error(
            `SECRET: ${show(original)} line ${line} (${String(msg?.messageId ?? msg?.ruleId ?? 'rule')})`,
          );
        }
      }
      if (seen.size !== batchNames.size) fail('scanner did not report on every file');
      if ((r.status === 1) !== batchFindings > 0) fail('scanner exit status and report disagree');
      findings += batchFindings;
    }

    if (findings > 0) {
      console.error(
        `\nSecret scan FAILED: ${findings} possible secret(s) in ${staged ? 'the staged content' : 'the index'}. ` +
          'Remove them (and rotate any real credential) before committing. Values are not printed.',
      );
      return 1;
    }
    console.log(
      `Secret scan passed (${entries.length} files, ${staged ? 'staged' : 'index'} content).`,
    );
    return 0;
  } finally {
    rmSync(work, { recursive: true, force: true }); // our own mkdtemp folder only
  }
}

try {
  process.exitCode = scan();
} catch (error) {
  const message = error instanceof ScanError ? error.message : 'unexpected internal error';
  console.error(`Secret scan ERROR (failing closed): ${message}`);
  process.exitCode = 2;
}
