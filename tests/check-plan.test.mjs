import test from 'node:test';
import assert from 'node:assert/strict';
import { planFor, githubPlan, browserWorkers, runsSuite } from '../tools/check-plan.mjs';

test('browser workers cover each selected suite once; routine edits use one worker', () => {
  assert.deepEqual(browserWorkers(planFor(['data/publications.js'])), ['pages']);
  assert.deepEqual(browserWorkers(planFor(['assets/sim.js'])), ['pages', 'simulator']);
  assert.deepEqual(browserWorkers(planFor(['assets/publications.css'])), ['pages', 'layout']);
  for (const files of [[], ['data/gallery.js'], ['assets/research.css'], ['README.md']]) {
    const selected = planFor(files);
    const workers = browserWorkers(selected);
    for (const names of [['basic'], ['layout', 'gallery'], ['layout'], ['simulator'], ['members', 'contact']]) {
      const expected = names.some(name => selected.includes(name));
      assert.equal(workers.filter(worker => runsSuite(selected, worker, names)).length, Number(expected));
      assert.equal(runsSuite(selected, 'all', names), expected);
    }
  }
});

test('normal publication sync includes CV, citations and aliases but no GPU or physics', () => {
  const plan = planFor(['data/publications.js', 'assets/cv/CV_Seok_Young_Lee.pdf']);
  for (const group of ['basic', 'publications', 'members', 'research', 'news']) assert.ok(plan.includes(group), group);
  for (const group of ['simulator', 'layout', 'gallery']) assert.ok(!plan.includes(group), group);
  assert.ok(planFor(['data/members.js']).includes('publications'));
});

test('routes accumulate, shared or unknown changes and empty diffs default to full', () => {
  const plan = planFor(['assets/img/gallery/photo.jpg', 'data/news.js', 'lecture.html']);
  for (const group of ['basic', 'gallery', 'news', 'teaching']) assert.equal(plan.filter(x => x === group).length, 1);
  assert.deepEqual(planFor(['README.md']), ['basic']);
  for (const path of ['news.html', 'data/news.js', 'assets/news-archive.js'])
    assert.deepEqual(planFor([path]), ['basic', 'news']);
  assert.ok(planFor(['data/gallery.js']).includes('news'));
  for (const path of ['assets/sim.js', 'assets/three/camera.js', 'assets/vendor/three.js', 'research.html']) {
    assert.ok(planFor([path]).includes('simulator'), path);
  }
  for (const path of ['assets/site.js', 'assets/style.css', 'data/site.js', '.github/workflows/checks.yml',
    'unclassified.js', 'gallery.html.old', 'data/gallery.json', 'research.html.old', 'assets/sim.json', 'assets/research.js.map']) {
    assert.deepEqual(planFor([path]), planFor([]), path);
  }
});

test('CI compares the whole push or PR merge, never just the last parent; manual and missing bases run full', () => {
  const before = 'a'.repeat(40), base = 'b'.repeat(40);
  const changes = sha => { assert.equal(sha, before); return ['data/gallery.js']; };
  assert.deepEqual(githubPlan('push', { before }, changes), planFor(['data/gallery.js']));
  assert.deepEqual(githubPlan('pull_request', { pull_request: { base: { sha: base } } }, sha => {
    assert.equal(sha, base); return ['data/members.js'];
  }), planFor(['data/members.js']));
  let calls = 0;
  for (const event of ['workflow_dispatch', 'push', 'pull_request']) {
    assert.deepEqual(githubPlan(event, { before: '0'.repeat(40) }, () => { calls++; return []; }), planFor([]));
  }
  assert.equal(calls, 0, 'Do not request a diff without a valid comparison base');
  assert.deepEqual(githubPlan('push', { before }, () => { throw new Error('unknown revision'); }), planFor([]));
});
