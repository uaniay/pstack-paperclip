import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function packageFiles() {
  const files = {};
  async function walk(relative) {
    for (const entry of await fs.readdir(path.join(packageRoot, relative), { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error('Company package cannot contain symlinks');
      const name = path.posix.join(relative, entry.name);
      if (entry.isDirectory()) await walk(name);
      else files[name] = await fs.readFile(path.join(packageRoot, name), 'utf8');
    }
  }
  for (const directory of ['agents', 'skills', 'teams']) await walk(directory);
  for (const name of ['COMPANY.md', '.paperclip.yaml']) files[name] = await fs.readFile(path.join(packageRoot, name), 'utf8');
  return files;
}
export async function previewPayload(companyId) {
  if (!/^[0-9a-f-]{36}$/i.test(companyId)) throw new Error('Pass the target company UUID');
  const files = await packageFiles();
  return {
    source: { type: 'inline', files, expectedFileCount: Object.keys(files).length },
    target: { mode: 'existing_company', companyId },
    include: { company: false, agents: true, skills: true, projects: false, issues: false },
    agents: 'all', collisionStrategy: 'skip',
  };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const payload = await previewPayload(process.argv[2]);
  const out = path.join(packageRoot, '.artifacts');
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, 'import-preview.json'), JSON.stringify(payload));
  console.log('Wrote .artifacts/import-preview.json; preview only, nothing sent to a server.');
}
