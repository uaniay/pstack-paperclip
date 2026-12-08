import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { packageFiles, packageRoot } from './build-payload.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const files = await packageFiles();
const roles = JSON.parse(await fs.readFile(path.join(packageRoot, 'roles.json'), 'utf8'));
const lock = JSON.parse(await fs.readFile(path.join(packageRoot, 'upstream.lock.json'), 'utf8'));
const snapshot = JSON.parse(files['skills/pstack-codex-runtime/snapshot.json']);
assert.equal(snapshot.digest, hash(JSON.stringify({ commit: snapshot.commit, files: snapshot.files })));
assert.equal(lock.snapshotDigest, snapshot.digest);
assert.equal(roles.length, 7);
const agentFiles = Object.keys(files).filter(p => p.endsWith('/AGENTS.md'));
const skillFiles = Object.keys(files).filter(p => p.endsWith('/SKILL.md'));
assert.equal(agentFiles.length, roles.length, 'Vendored support must not register extra agents');
assert.equal(skillFiles.length, lock.skillCount + 2, 'Vendored support must not register nested skills');
const names = new Set(roles.map(r => r.slug));
const skillNames = new Set(skillFiles.map(p => p.split('/')[1]));
for (const role of roles) {
  assert(!role.manager || names.has(role.manager));
  const visited = new Set([role.slug]);
  let parent = role.manager;
  while (parent) {
    assert(!visited.has(parent), 'Org reporting cycle');
    visited.add(parent);
    parent = roles.find(r => r.slug === parent).manager;
  }
  const content = files[`agents/${role.slug}/AGENTS.md`];
  assert(content.includes('pstack-codex-runtime'));
  assert(content.includes('paperclip-pstack-flow'));
  for (const skill of role.skills) assert(skillNames.has(skill), `Missing ${skill}`);
}
for (const member of snapshot.files) {
  assert(!member.path.includes('..'));
  const actual = await fs.readFile(path.join(packageRoot, 'skills/pstack-codex-runtime/vendor', member.stored));
  assert.equal(actual.length, member.bytes, member.path);
  assert.equal(hash(actual), member.sha256, member.path);
  assert(!actual.includes(0), `Binary file requires a portable encoding: ${member.path}`);
}
// Real reconstruction proves all siblings/references are restored, not just markdown presence.
const prepare = path.join(packageRoot, 'skills/pstack-codex-runtime/scripts/prepare.mjs');
const materialized = JSON.parse(execFileSync(process.execPath, [prepare, 'engineering-orchestrator'], { encoding: 'utf8' }));
assert.equal(materialized.commit, lock.commit);
for (const member of snapshot.files) assert.equal(hash(await fs.readFile(path.join(materialized.root, member.path))), member.sha256);
for (const role of roles) {
  for (const skill of role.skills) await fs.access(path.join(materialized.root, 'skills', skill, 'SKILL.md'));
}
const invalid = (() => { try { execFileSync(process.execPath, [prepare, '../outside'], { stdio: 'pipe' }); return false; } catch { return true; } })();
assert(invalid, 'Unknown roles must fail closed');
const sourceTexts = Object.entries(files).filter(([name]) => !name.includes('/vendor/')).map(([, value]) => value).join('\n');
assert(!/pcp_board_[a-zA-Z0-9]+|github_pat_[a-zA-Z0-9]+/.test(sourceTexts), 'Credential material must not be packaged');
assert(!/596fc00c-0cdd-44e6-b124-ffc793088e7b|172\.16\.0\.7/.test(sourceTexts), 'Instance identity must not be packaged');
assert(files['.paperclip.yaml'].includes('codex_local'));
assert(!files['.paperclip.yaml'].includes('claude_local'));
console.log(JSON.stringify({ status: 'pass', agents: agentFiles.length, skills: skillFiles.length, upstreamFiles: snapshot.files.length, reconstructedSourceHashes: 'all match', files: Object.keys(files).length, platform: `${os.platform()}-${os.arch()}`, modelCalls: 0 }, null, 2));
