import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const snapshot = JSON.parse(await fs.readFile(path.join(skillRoot, 'snapshot.json'), 'utf8'));
if (snapshot.schema !== 1 || snapshot.digest !== hash(JSON.stringify({ commit: snapshot.commit, files: snapshot.files }))) {
  throw new Error('Pstack snapshot manifest is invalid');
}
const role = process.argv[2];
if (!Object.hasOwn(snapshot.roleAssignments, role ?? '')) throw new Error('Pass an existing role slug from roles.json');

function contained(root, relative) {
  if (typeof relative !== 'string' || !relative || relative.includes('\\') || relative.includes('\0')
    || path.posix.isAbsolute(relative) || relative.split('/').some(p => !p || p === '.' || p === '..')) {
    throw new Error('Invalid snapshot path');
  }
  const result = path.resolve(root, ...relative.split('/'));
  if (!result.startsWith(root + path.sep)) throw new Error('Snapshot path escapes root');
  return result;
}
async function regularFile(root, relative) {
  const full = contained(root, relative);
  let parent = full;
  while (parent !== root) {
    const stat = await fs.lstat(parent);
    if (stat.isSymbolicLink()) throw new Error('Snapshot cannot contain symlinks');
    parent = path.dirname(parent);
  }
  if (!(await fs.lstat(full)).isFile()) throw new Error('Snapshot member must be a regular file');
  return fs.readFile(full);
}

// One immutable, private copy per user, company, and pinned snapshot. No global hooks.
const company = hash(process.env.PAPERCLIP_COMPANY_ID ?? 'standalone').slice(0, 12);
const user = typeof process.getuid === 'function' ? process.getuid() : hash(os.userInfo().username).slice(0, 8);
const cacheName = `paperclip-pstack-${user}-${company}-${snapshot.digest.slice(0, 20)}`;
const cache = path.join(os.tmpdir(), cacheName);
let exists = false;
try {
  const stat = await fs.lstat(cache);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Unsafe pstack cache directory');
  exists = true;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (!exists) {
  const staging = await fs.mkdtemp(path.join(os.tmpdir(), cacheName + '-staging-'));
  try {
    for (const entry of snapshot.files) {
      const bytes = await regularFile(path.join(skillRoot, 'vendor'), entry.stored);
      if (bytes.length !== entry.bytes || hash(bytes) !== entry.sha256) throw new Error(`Corrupt bundled source: ${entry.path}`);
      const destination = contained(staging, entry.path);
      await fs.mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
      await fs.writeFile(destination, bytes, { mode: 0o600, flag: 'wx' });
    }
    try { await fs.rename(staging, cache); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY', 'EPERM'].includes(error.code)) throw error;
      // Another preparer may have published the same snapshot. Verify it below.
    }
  } finally {
    // Only our mkdtemp child, never a caller-supplied or derived source directory.
    if (path.dirname(staging) !== os.tmpdir() || !path.basename(staging).startsWith(cacheName + '-staging-')) throw new Error('Invalid staging cleanup target');
    await fs.rm(staging, { recursive: true, force: true });
  }
}
if ((await fs.lstat(cache)).isSymbolicLink()) throw new Error('Unsafe pstack cache directory');
for (const entry of snapshot.files) {
  const bytes = await regularFile(cache, entry.path);
  if (bytes.length !== entry.bytes || hash(bytes) !== entry.sha256) throw new Error(`Cache changed: ${entry.path}; use a clean task-local cache, do not overwrite silently`);
}
console.log(JSON.stringify({
  root: cache,
  role,
  commit: snapshot.commit,
  CodexMapping: path.join(cache, 'skills/poteto-mode/references/codex-tools.md'),
  roleGuides: snapshot.roleAssignments[role].map(name => path.join(cache, 'skills', name, 'SKILL.md')),
  upstreamAgents: 'Reference only. Paperclip role instructions own delegation and permissions.',
}, null, 2));
