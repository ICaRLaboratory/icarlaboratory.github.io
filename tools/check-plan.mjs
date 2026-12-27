import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const groups = ['basic', 'news', 'members', 'publications', 'teaching', 'contact', 'gallery', 'research', 'simulator', 'layout'];

// Shared checks belong to pages even when more than one group selects them.
const dedicated = ['simulator', 'layout'];
export function browserWorkers(plan) {
  return ['pages', ...dedicated.filter(name => plan.includes(name))];
}

export function runsSuite(plan, worker, names) {
  const owner = names.length === 1 && dedicated.includes(names[0]) ? names[0] : 'pages';
  return (worker === 'all' || worker === owner) && names.some(name => plan.includes(name));
}

// Include consumers as well as the edited page. Unknown paths are never silently skipped.
const rules = [
  [/^(?:README\.md|docs\/.*\.md|robots\.txt|sitemap\.xml|404\.html)$/, []],
  [/^(?:index\.html|assets\/hero\.js)$/, ['news', 'gallery', 'publications', 'layout']],
  [/^(?:news\.html|data\/news\.js|assets\/news-archive\.js)$/, ['news']],
  [/^(?:members\.html|data\/members\.js)$/, ['members', 'publications', 'contact']],
  [/^assets\/cv\//, ['members']],
  [/^(?:publications\.html|data\/publications\.js|assets\/publications\.css)$/, ['publications', 'research', 'news']],
  [/^(?:lecture\.html|data\/courses\.js)$/, ['teaching']],
  [/^contact\.html$/, ['contact']],
  [/^data\/gallery\.js$/, ['gallery', 'news']],
  [/^(?:gallery\.html|assets\/img\/gallery\/.+)$/, ['gallery']],
  [/^assets\/img\/area-/, ['research', 'gallery']],
  [/^data\/projects\.js$/, ['research', 'teaching']],
  [/^(?:research\.html|assets\/(?:sim[^/]*\.js|research[^/]*\.(?:css|js)|three\/.+|vendor\/.+))$/, ['research', 'simulator']],
];

export function planFor(paths) {
  if (!paths.length) return groups;
  const selected = new Set(['basic']);
  for (const path of paths) {
    const match = rules.find(([pattern]) => pattern.test(path));
    if (!match) return groups;
    for (const group of match[1]) selected.add(group);
    if (path.endsWith('.css')) selected.add('layout');
  }
  return groups.filter(group => selected.has(group));
}

function changedSince(sha) {
  // Treat renames as deletion + addition so both sides select their dependants.
  const names = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', sha, 'HEAD', '--'], { encoding: 'utf8' });
  return names.split('\0').filter(Boolean);
}

export function githubPlan(event, payload, diff = changedSince) {
  const base = event === 'push' ? payload.before : event === 'pull_request' ? payload.pull_request?.base?.sha : null;
  if (!/^[a-f0-9]{40}$/.test(base) || /^0+$/.test(base)) return groups;
  try { return planFor(diff(base)); }
  catch { console.warn('Cannot compare revisions; running all checks.'); return groups; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const paths = process.argv.slice(2);
  const ci = paths.length === 1 && paths[0] === '--github';
  const plan = ci
    ? githubPlan(process.env.GITHUB_EVENT_NAME, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')))
    : planFor(paths);
  if (ci && process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `workers=${JSON.stringify(browserWorkers(plan))}\n`);
  }
  console.log(plan.join(','));
}
