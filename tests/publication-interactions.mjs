import assert from 'node:assert/strict';

// pushState can finish before Playwright receives its navigation event.
async function filterURL(page, expected) {
  await page.waitForURL(url => Object.entries(expected).every(([key, value]) =>
    url.searchParams.get(key) === value), { timeout: 2500 });
  return new URL(page.url());
}

export async function runPublicationChecks(browser, base) {
  const results = [];
  const check = async (name, test) => {
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    try { await page.goto(`${base}/publications.html?lang=en`); await test(page); assert.deepEqual(pageErrors, []); results.push({ name, pass: true }); }
    catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await page.close(); }
  };
  await check('Publication defaults to All and respects explicit type', async page => {
    const data = await page.evaluate(() => ({ journals: JOURNAL_PAPERS.length, total: JOURNAL_PAPERS.length + CONFERENCE_PAPERS.length, paper: CONFERENCE_PAPERS[0] }));
    assert.equal(await page.locator('#publist .pub').count(), data.total);
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#pubfilters [aria-pressed="true"]').count(), 1);
    await page.reload();
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    await search.fill(data.paper.title);
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('#publist').innerText().then(s => s.includes(data.paper.title)));
    assert.equal(await search.evaluate(el => el === document.activeElement), true);
    await page.getByRole('button', { name: 'Journal', exact: true }).click();
    await search.fill('S. Y. Lee');
    assert.equal(await page.locator('[data-set="journal"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#publist .pub').count(), data.journals);
  });
  await check('Advisor names find the same citations and respect additional filters', async page => {
    await page.route('**/data/publications.js', async route => {
      const response = await route.fetch();
      const fixture = { title: 'Other researcher', authors: 'S. Y. Leeds', venue: 'Test journal', year: 2026, detail: '2026' };
      await route.fulfill({ response, body: `${await response.text()}\nJOURNAL_PAPERS.push(${JSON.stringify(fixture)});` });
    });
    await page.reload();
    const search = page.locator('#pubsearch');
    const titles = page.locator('#publist .pub__title');
    const citations = page.locator('#publist .pub__authors');
    const expected = await page.evaluate(() => [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS]
      .filter(p => /\bS\. Y\. Lee\b/.test(p.authors)).map(p => p.title).sort());
    for (const name of ['Seok Young Lee', '이석영', 'S. Y. Lee']) {
      await search.fill(name);
      assert.deepEqual((await titles.allTextContents()).sort(), expected, name);
      assert.ok((await citations.allTextContents()).every(text => text.includes('S. Y. Lee')));
      await filterURL(page, { q: name });
    }
    const paper = await page.evaluate(() => CONFERENCE_PAPERS.find(p => p.authors.includes('S. Y. Lee')));
    await search.fill(`이석영 ${paper.title}`);
    await page.locator('[data-set="conference"]').click();
    await page.locator('#pubyear').selectOption(String(paper.year));
    await page.reload();
    assert.deepEqual(await titles.allTextContents(), [paper.title]);
    assert.equal(await search.inputValue(), `이석영 ${paper.title}`);
  });
  await check('Members and alumni match a single byline entry, not fragments from the DOI or another author', async page => {
    const cases = [
      ['이진웅', 'Jin Woong Lee', 'J. W. Lee', 'Jinwoong Lee'], ['노재민', 'Jae Min Rho', 'J. M. Rho', 'Jaemin Roh'],
      ['박순진', 'Sun Gene Park', 'S. G. Park'], ['서동희', 'Dong Hee Seo', 'D. H. Seo'],
      ['안혁모', 'Hyuk Mo An', 'H. M. An'],
    ];
    const [journals, conferences] = await page.evaluate(() => [JOURNAL_PAPERS, CONFERENCE_PAPERS]);
    const papers = [...journals, ...conferences];
    const hasAuthor = (paper, name) => paper.authors.replaceAll('*', '').split(/, | and /)
      .some(part => part.replace(/^and /, '') === name);
    const search = page.locator('#pubsearch');
    const titles = page.locator('#publist .pub__title');
    for (const names of cases) {
      const expected = papers.filter(p => hasAuthor(p, names[2])).map(p => p.title).sort();
      assert.ok(expected.length);
      for (const name of names) {
        await search.fill(name);
        assert.deepEqual((await titles.allTextContents()).sort(), expected, name);
        assert.deepEqual(await page.locator('#publist .pub__authors mark').allTextContents(), expected.map(() => names[2]));
      }
    }
    await search.fill('이진웅 Hyuk Mo An sliding');
    await page.locator('[data-set="journal"]').click();
    await page.locator('#pubyear').selectOption('2024');
    await page.locator('[data-lang="ko"]').click();
    await page.reload();
    assert.equal(await search.inputValue(), '이진웅 Hyuk Mo An sliding');
    assert.deepEqual((await titles.allTextContents()).sort(), journals.filter(p => p.year === 2024 &&
      hasAuthor(p, 'J. W. Lee') && hasAuthor(p, 'H. M. An') &&
      /sliding/i.test([p.title, p.authors, p.venue, p.doi].join(' '))).map(p => p.title).sort());
  });
  await check('H-infinity aliases highlight original titles and preserve input, URL and filters', async page => {
    const search = page.locator('#pubsearch');
    const titles = page.locator('#publist .pub__title');
    await search.fill('H∞');
    const expected = await titles.allTextContents();
    assert.ok(expected.length);
    for (const word of ['Hinf', 'H-INFINITY', 'hinf']) {
      await search.fill(word);
      assert.deepEqual(await titles.allTextContents(), expected);
      assert.equal(await titles.locator('mark').first().innerText(), 'H∞');
      await page.reload();
      assert.equal(await search.inputValue(), word);
      assert.deepEqual(await titles.allTextContents(), expected);
    }
    await search.fill('이석영 hinf Markovian');
    await page.locator('#pubyear').selectOption('2026');
    await page.reload();
    assert.deepEqual(await titles.allTextContents(), expected.filter(t => /Markovian/.test(t)));
    await search.fill('Hinfxyz');
    assert.equal(await titles.count(), 0);
  });
  await check('Publication year intersects type and venue search; empty results and reset retain focus', async page => {
    const paper = await page.evaluate(() => [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS].find(p => p.domestic));
    await page.getByRole('button', { name: 'Domestic', exact: true }).click();
    const year = page.getByLabel('Year', { exact: true });
    await year.selectOption(String(paper.year));
    await year.focus();
    await year.press('Enter');
    assert.equal(await year.evaluate(el => el === document.activeElement), true);
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    await search.fill(paper.venue.toUpperCase());
    const expected = await page.evaluate(p => [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS].filter(x => x.domestic && x.year === p.year && [x.title,x.authors,x.venue].some(s => s.toLowerCase().includes(p.venue.toLowerCase()))).length, paper);
    assert.equal(await page.locator('#publist .pub').count(), expected);
    assert.equal(await page.getByRole('status').innerText(), `${expected} ${expected === 1 ? 'publication' : 'publications'}`);
    await search.fill('<img src=x onerror="window.pubInjected=1">');
    assert.equal(await page.locator('#publist .pub').count(), 0);
    assert.equal(await page.getByRole('status').innerText(), '0 publications');
    assert.equal(await page.locator('#pubempty').isVisible(), true);
    assert.equal(await page.evaluate(() => !!window.pubInjected), false);
    const reset = page.getByRole('button', { name: 'Reset filters' });
    await reset.click();
    assert.equal(await reset.evaluate(el => el === document.activeElement), true);
    assert.equal(await search.inputValue(), '');
    assert.equal(await year.inputValue(), '');
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#pubempty').isVisible(), false);
  });
  await check('Publication URL restores combined filters, preserves unrelated state and supports history', async page => {
    const paper = await page.evaluate(() => CONFERENCE_PAPERS[0]);
    await page.goto(`${base}/publications.html?lang=en&campaign=lab#main`);
    await page.evaluate(() => history.replaceState({ external: { kept: true } }, '', location.href));
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    await search.fill(paper.title);
    let url = await filterURL(page, { q: paper.title });
    assert.equal(url.searchParams.get('q'), paper.title);
    assert.equal(url.searchParams.get('type'), null);
    await page.getByLabel('Year', { exact: true }).selectOption(String(paper.year));
    await page.getByRole('button', { name: 'Conference', exact: true }).click();
    url = await filterURL(page, { type: 'conference', year: String(paper.year) });
    assert.equal(url.searchParams.get('year'), String(paper.year));
    assert.equal(url.searchParams.get('lang'), 'en');
    assert.equal(url.searchParams.get('campaign'), 'lab');
    assert.equal(url.hash, '#main');
    assert.deepEqual(await page.evaluate(() => history.state), { external: { kept: true } });
    await page.reload();
    assert.equal(await search.inputValue(), paper.title);
    assert.equal(await page.locator('[data-set="conference"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#publist .pub').count(), 1);
    await page.goBack();
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    await page.goForward();
    assert.equal(await page.locator('[data-set="conference"]').getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Reset filters' }).click();
    url = await filterURL(page, { q: null, type: null, year: null });
    for (const key of ['q', 'year', 'type']) assert.equal(url.searchParams.has(key), false);
    assert.equal(url.searchParams.get('campaign'), 'lab');
    assert.equal(url.hash, '#main');
    await page.goto(`${base}/publications.html?q=${encodeURIComponent(paper.title)}&lang=en`);
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#publist .pub').count(), 1);
    await page.goto(`${base}/publications.html?type=__proto__&year=2026oops&lang=en#main`);
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByLabel('Year', { exact: true }).inputValue(), '');
    assert.ok(await page.locator('#publist .pub').count() > 0);
    await page.goto(`${base}/publications.html?type=conference&type=journal&q=${encodeURIComponent(paper.title)}&q=ignored&year=${paper.year}&year=invalid&lang=en#main`);
    assert.equal(await search.inputValue(), paper.title);
    assert.equal(await page.locator('[data-set="conference"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByLabel('Year', { exact: true }).inputValue(), String(paper.year));
    await page.locator('[data-lang="ko"]').click();
    url = await filterURL(page, { lang: 'ko' });
    assert.equal(url.searchParams.get('q'), paper.title);
    assert.equal(url.searchParams.get('type'), 'conference');
    assert.equal(url.searchParams.get('lang'), 'ko');
    assert.equal(url.hash, '#main');
    await page.getByRole('button', { name: 'All', exact: true }).click();
    assert.equal((await filterURL(page, { type: 'all' })).searchParams.getAll('type').length, 1);
  });
  await check('Publication helper prose follows language while accessible controls fit mobile', async page => {
    await page.setViewportSize({ width: 320, height: 800 });
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    const box = await search.boundingBox();
    assert.ok(box.height >= 44, `Search height ${box.height} is below touch size`);
    assert.ok(box.width >= 240, `Search width ${box.width} is too narrow`);
    await page.locator('[data-lang="ko"]').click();
    assert.equal(await page.locator('#pubsearch-hint').getAttribute('lang'), 'ko');
    assert.match(await page.locator('#pubsearch-hint').innerText(), /전체/);
    assert.equal(await search.count(), 1);
    await search.fill('unmatched-publication-query');
    assert.equal(await page.locator('#pubempty').getAttribute('lang'), 'ko');
    await page.locator('[data-lang="en"]').click();
    assert.equal(await page.locator('#pubsearch-hint').getAttribute('lang'), null);
    assert.match(await page.locator('#pubsearch-hint').innerText(), /All/);
    assert.equal(await search.inputValue(), 'unmatched-publication-query');
    const overflow = await page.locator('.publication-tools, .publication-refine, #pubfilters').evaluateAll(els => els.some(el => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }));
    assert.equal(overflow, false);
  });
  await check('Publication keyboard filters and coalesced typing history keep selection and focus', async page => {
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    const before = await page.evaluate(() => history.length);
    await search.pressSequentially('control');
    assert.equal(await page.evaluate(() => history.length), before + 1);
    await page.goBack();
    assert.equal(await search.inputValue(), '');
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    await page.goForward();
    assert.equal(await search.inputValue(), 'control');
    const conference = page.getByRole('button', { name: 'Conference', exact: true });
    await conference.focus();
    await conference.press('Space');
    assert.equal(await conference.evaluate(el => el === document.activeElement), true);
    assert.equal(await conference.getAttribute('aria-pressed'), 'true');
    await search.fill('');
    assert.equal(await page.locator('#publist .pub').count(), await page.evaluate(() => CONFERENCE_PAPERS.length));
    const journal = page.getByRole('button', { name: 'Journal', exact: true });
    await journal.click();
    await page.reload();
    await search.fill('control');
    assert.equal(await journal.getAttribute('aria-pressed'), 'true');
  });
  await check('Publication Back and Forward restore URL language together with filters', async page => {
    await page.goto(`${base}/publications.html?lang=ko`);
    await page.getByRole('searchbox', { name: 'Search publications' }).fill('robot');
    await page.locator('[data-lang="en"]').click();
    await page.goBack();
    assert.equal(new URL(page.url()).searchParams.get('lang'), 'ko');
    assert.equal(await page.locator('[data-lang="ko"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#pubsearch-hint').getAttribute('lang'), 'ko');
    await page.goForward();
    assert.equal(await page.locator('[data-lang="en"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#pubsearch-hint').getAttribute('lang'), null);
    assert.equal(await page.getByRole('searchbox', { name: 'Search publications' }).inputValue(), 'robot');
    await page.reload();
    assert.equal(await page.locator('[data-lang="en"]').getAttribute('aria-pressed'), 'true');
  });
  await check('Publication Back and Forward restore explicit URL language without rewriting it', async page => {
    await page.goto(`${base}/publications.html?lang=ko&keep=a&keep=b#main`);
    const original = page.url();
    await page.getByRole('searchbox', { name: 'Search publications' }).fill('robot');
    await page.locator('[data-lang="en"]').click();
    const english = (await filterURL(page, { lang: 'en', q: 'robot' })).href;
    await page.goBack();
    assert.equal(page.url(), original);
    assert.equal(await page.locator('[data-lang="ko"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#pubsearch-hint').getAttribute('lang'), 'ko');
    await page.reload();
    assert.equal(await page.locator('[data-lang="ko"]').getAttribute('aria-pressed'), 'true');
    await page.goForward();
    assert.equal(page.url(), english);
    assert.equal(await page.locator('[data-lang="en"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#pubsearch-hint').getAttribute('lang'), null);
    assert.equal(await page.getByRole('searchbox', { name: 'Search publications' }).inputValue(), 'robot');
  });
  await check('Publication search uses case-insensitive token AND across title, authors and venue (not phrase matching)', async page => {
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    for (const query of ['  ADAPTIVE   TRACKING  ', 'CONTACTLESS   JO   ELECTRONICS', '  contactless\tjo   electronics  ']) {
      await search.fill(query);
      const expected = await page.evaluate(q => {
        const tokens = q.trim().toLowerCase().split(/\s+/);
        return [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS]
          .filter(p => tokens.every(token => `${p.title} ${p.authors} ${p.venue}`.toLowerCase().includes(token)))
          .map(p => p.title).sort();
      }, query);
      assert.ok(expected.length > 0, 'Query exercises known matching real publication data');
      assert.deepEqual((await page.locator('#publist .pub__title').allTextContents()).map(s => s.trim()).sort(), expected);
      assert.equal(await search.evaluate(el => el === document.activeElement), true);
      await filterURL(page, { q: query });
    }
    await search.fill('contactless jo electronics no-such-token');
    assert.equal(await page.locator('#publist .pub').count(), 0, 'Every token must match, not any token');
    await search.fill('   ');
    assert.equal(await page.locator('#publist .pub').count(), await page.evaluate(() => JOURNAL_PAPERS.length + CONFERENCE_PAPERS.length));
  });
  await check('Token AND search intersects explicit type/year and survives coalesced history, language changes and reset', async page => {
    const search = page.getByRole('searchbox', { name: 'Search publications' });
    const year = page.getByLabel('Year', { exact: true });
    await page.goto(`${base}/publications.html?lang=ko&keep=a&keep=b#main`);
    await page.evaluate(() => history.replaceState({ marker: 'tokens' }, ''));
    const initial = page.url();
    const count = await page.evaluate(() => history.length);
    await search.pressSequentially('contactless jo electronics');
    assert.equal(await page.evaluate(() => history.length), count + 1);
    assert.equal(await page.locator('#publist .pub').count(), 1);
    await year.selectOption('2026');
    await page.locator('[data-set="journal"]').click();
    await page.locator('[data-lang="en"]').click();
    assert.equal(await page.locator('#publist .pub').count(), 1);
    await page.reload();
    assert.equal(await search.inputValue(), 'contactless jo electronics');
    assert.equal(await year.inputValue(), '2026');
    assert.equal(await page.locator('[data-set="journal"]').getAttribute('aria-pressed'), 'true');
    await search.focus();
    await page.goBack();
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-lang="ko"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await search.evaluate(el => el === document.activeElement), true);
    await page.goBack();
    assert.equal(await year.inputValue(), '');
    await page.goBack();
    assert.equal(page.url(), initial);
    assert.deepEqual(await page.evaluate(() => history.state), { marker: 'tokens' });
    assert.equal(await search.inputValue(), '');
    await page.goForward();
    assert.equal(await search.inputValue(), 'contactless jo electronics');
    assert.equal(await page.locator('#publist .pub').count(), 1);
    await page.locator('[data-set="conference"]').click();
    assert.equal(await page.locator('#publist .pub').count(), 0);
    await page.locator('[data-set="all"]').click();
    await year.selectOption('2025');
    assert.equal(await page.locator('#publist .pub').count(), 0);
    await page.locator('#pubreset').click();
    assert.equal(await search.inputValue(), '');
    assert.equal(await year.inputValue(), '');
    assert.equal(await page.locator('[data-set="all"]').getAttribute('aria-pressed'), 'true');
    const url = await filterURL(page, { q: null, type: null, year: null });
    assert.deepEqual(url.searchParams.getAll('keep'), ['a', 'b']);
    assert.equal(url.hash, '#main');
    assert.deepEqual(await page.evaluate(() => history.state), { marker: 'tokens' });
  });
  await check('Publication highlights literal matches without changing citation text or links', async page => {
    const search = page.locator('#pubsearch');
    await search.fill('CONTACTLESS JO ELECTRONICS');
    for (const field of ['.pub__title', '.pub__authors', '.pub__venue em']) {
      assert.ok(await page.locator(`#publist ${field} mark`).count() > 0);
    }
    const snapshot = await page.locator('#publist').innerText();
    const href = await page.locator('#publist .pub__link').first().getAttribute('href');
    await page.reload();
    assert.equal(await page.locator('#publist').innerText(), snapshot);
    assert.equal(await page.locator('#publist .pub__link').first().getAttribute('href'), href);
    await page.locator('[data-lang="ko"]').click();
    assert.ok(await page.locator('#publist mark').count() > 0);
    await search.fill('S. Y. Lee');
    assert.ok(await page.locator('#publist .pub__authors b mark').count() > 0);
    await search.fill('');
    assert.equal(await page.locator('#publist mark').count(), 0);
    const literal = await page.evaluate(() => {
      const host = document.createElement('div');
      const field = document.createElement('span');
      field.className = 'pub__title';
      const text = '<img src=x onerror=alert(1)> & [a+b] control controller';
      field.textContent = text;
      host.append(field);
      highlightPublicationMatches(host, ['<img', '&', '[a+b]', 'control', 'controller']);
      return { text: host.textContent, expected: text, images: host.querySelectorAll('img').length, marks: [...host.querySelectorAll('mark')].map(m => m.textContent) };
    });
    assert.equal(literal.text, literal.expected);
    assert.equal(literal.images, 0);
    assert.deepEqual(literal.marks, ['<img', '&', '[a+b]', 'control', 'controller']);
  });
  await check('Publication filter order and Domestic explanation agree in both languages', async page => {
    assert.deepEqual(await page.locator('#pubfilters button').evaluateAll(bs => bs.map(b => b.dataset.set)), ['all', 'journal', 'conference', 'domestic']);
    const domestic = page.locator('[data-set="domestic"]');
    assert.equal(await domestic.getAttribute('aria-describedby'), 'pubdomestic-hint');
    assert.match(await page.locator('#pubdomestic-hint').innerText(), /Korean journals and conferences/);
    await page.locator('[data-lang="ko"]').click();
    assert.match(await page.locator('#pubdomestic-hint').innerText(), /국내 학술지·학술대회/);
    await domestic.click();
    assert.equal(await domestic.getAttribute('aria-pressed'), 'true');
  });
  await check('Publication live results remain immediately visible with normal motion', async page => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const visible = await page.evaluate(() => {
      const input = document.querySelector('#pubsearch');
      input.value = 'robot';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return [...document.querySelectorAll('#publist .pub')].every(e => getComputedStyle(e).opacity === '1');
    });
    assert.equal(visible, true, 'Search redraw must not restart reveal');
  });
  await check('Publication author highlights cross bold boundaries without changing text', async page => {
    await page.locator('#pubsearch').fill('Lee*,');
    // Derive the expected rows from data: every paper whose author string crosses the bold boundary.
    const expected = await page.evaluate(() => [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS].filter(p => p.authors.includes('Lee*,')).length);
    assert.ok(expected >= 2, 'fixture needs at least two papers matching across the bold boundary');
    assert.equal(await page.locator('#publist .pub').count(), expected);
    for (const row of await page.locator('#publist .pub__authors').all()) {
      assert.equal((await row.locator('mark').allTextContents()).join(''), 'Lee*,');
      assert.equal(await row.locator('b').innerText(), 'S. Y. Lee*');
      assert.ok((await row.innerText()).includes('S. Y. Lee*, and N. K. Kwon*'));
    }
  });
  await check('Publication print keeps filter context and hides navigation', async page => {
    await page.goto(`${base}/publications.html?lang=en&q=robot&type=journal&year=2024`);
    assert.equal(await page.locator('#pubprint-summary').isVisible(), false);
    await page.emulateMedia({ media: 'print' });
    const summary = page.locator('#pubprint-summary');
    assert.equal(await summary.isVisible(), true);
    assert.match(await summary.innerText(), /robot/);
    assert.match(await summary.innerText(), /Journal/);
    assert.match(await summary.innerText(), /2024/);
    assert.equal(await page.locator('#nav').isVisible(), false);
    await page.emulateMedia({ media: 'screen' });
    await page.locator('[data-lang="ko"]').click();
    await page.emulateMedia({ media: 'print' });
    assert.equal(await summary.getAttribute('lang'), 'ko');
    assert.match(await summary.innerText(), /검색어/);
    await page.emulateMedia({ media: 'screen' });
    await page.locator('#pubreset').click();
    await page.emulateMedia({ media: 'print' });
    assert.ok(!(await summary.innerText()).includes('robot'));
    assert.match(await summary.innerText(), /All/);
  });
  await check('Publication DOI search accepts identifiers and DOI links', async page => {
    const doi = await page.evaluate(() => JOURNAL_PAPERS[0].doi);
    for (const query of [doi, `doi:${doi}`, `DOI: ${doi}`, `https://doi.org/${doi}`, `http://dx.doi.org/${doi.toUpperCase()}`]) {
      await page.locator('#pubsearch').fill(query);
      assert.equal(await page.locator('#publist .pub').count(), 1, query);
      assert.ok(await page.locator('#publist .pub__doi mark').count() > 0);
      await filterURL(page, { q: query });
      await page.reload();
      assert.equal(await page.locator('#publist .pub').count(), 1);
    }
    await page.locator('[data-set="conference"]').click();
    assert.equal(await page.locator('#publist .pub').count(), 0);
    await page.locator('#pubreset').click();
    assert.equal(await page.locator('#publist mark').count(), 0);
  });
  await check('Publication editing sessions and Back branching preserve query history', async page => {
    const search = page.locator('#pubsearch');
    await search.fill('robot');
    await page.locator('#pubyear').focus();
    await search.fill('control');
    await filterURL(page, { q: 'control' });
    await page.goBack();
    await filterURL(page, { q: 'robot' });
    assert.equal(await search.inputValue(), 'robot');
    await search.fill('adaptive');
    const branch = (await filterURL(page, { q: 'adaptive' })).href;
    await page.goForward();
    assert.equal(page.url(), branch, 'New editing discards the old Forward branch');
    const entries = await page.evaluate(() => history.length);
    await search.press('Enter');
    await search.fill('tracking');
    await filterURL(page, { q: 'tracking' });
    assert.equal(await page.evaluate(() => history.length), entries + 1, 'Enter starts a new search history entry');
    await page.goBack();
    await filterURL(page, { q: 'adaptive' });
    assert.equal(await search.inputValue(), 'adaptive');
    await page.goForward();
    await filterURL(page, { q: 'tracking' });
    await search.fill('');
    await filterURL(page, { q: null });
    assert.equal(await page.locator('#publist .pub').count(), await page.evaluate(() => JOURNAL_PAPERS.length + CONFERENCE_PAPERS.length));
    await page.reload();
    assert.equal(await search.inputValue(), '');
  });
  return results;
}
