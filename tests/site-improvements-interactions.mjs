import assert from 'node:assert/strict';

export async function runNewsNameSearchChecks(browser, base) {
  const results = [];
  for (const [alias, byline] of [['Jinwoong Lee', 'J. W. Lee'], ['Jaemin Roh', 'J. M. Rho']]) {
    const page = await browser.newPage();
    const name = `News name ${alias}: exact author, filters, language and reload`;
    try {
      await page.goto(`${base}/publications.html?lang=en`);
      const papers = await page.evaluate(author => [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS]
        .filter(p => p.authors.split(/, (?:and )?| and /).map(a => a.endsWith('*') ? a.slice(0, -1) : a).includes(author)), byline);
      assert.ok(papers.length, 'The existing byline must have publications');
      const input = page.locator('#pubsearch');
      await input.fill(alias);
      assert.deepEqual((await page.locator('#publist .pub__title').allTextContents()).sort(), papers.map(p => p.title).sort());
      const year = String(papers[0].year);
      await page.locator('#pubyear').selectOption(year);
      await page.locator('[data-lang=ko]').click();
      await page.waitForURL(url => url.searchParams.get('q') === alias && url.searchParams.get('year') === year);
      await page.reload();
      assert.equal(await input.inputValue(), alias);
      assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
      assert.equal(await page.locator('#pubyear').inputValue(), year);
      assert.deepEqual((await page.locator('#publist .pub__title').allTextContents()).sort(),
        papers.filter(p => String(p.year) === year).map(p => p.title).sort());
      assert.ok((await page.locator('#publist .pub__authors').allTextContents()).every(text => text.includes(byline)));
      await input.fill(`${alias} nonexistent-author-keyword`);
      assert.equal(await page.locator('#publist .pub').count(), 0, 'An alias must not discard other query terms');
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await page.close(); }
  }
  return results;
}

export async function runGalleryPreviewChecks(browser, base) {
  const results = [];
  for (const [width, dpr] of [[390, 1], [390, 3], [1280, 1]]) {
    for (const lang of ['ko', 'en']) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: dpr });
      const page = await context.newPage();
      const name = `Gallery previews ${lang}/${width}px/DPR${dpr}: responsive thumbnails and full-size viewer`;
      const originals = [];
      page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (path.includes('/assets/img/gallery/') && !path.includes('/thumbnails/') && path.endsWith('.jpg')) originals.push(request.url());
      });
      try {
        await page.goto(`${base}/gallery.html?lang=${lang}`);
        await page.waitForFunction(() => {
          const first = document.querySelector('.shot img');
          return first?.complete && first.naturalWidth > 0;
        });
        const previews = await page.locator('.shot').evaluateAll(shots => shots.map(shot => {
          const image = shot.querySelector('img');
          return { original: shot.dataset.src, src: image.getAttribute('src'), srcset: image.getAttribute('srcset'), sizes: image.sizes };
        }));
        assert.ok(previews.length);
        for (const preview of previews) {
          assert.ok(preview.src.includes('/thumbnails/'));
          assert.notEqual(preview.src, preview.original);
          assert.match(preview.srcset, /[0-9]+w/);
          assert.ok(preview.sizes);
        }
        assert.deepEqual(originals, [], 'Full-size photos must not be requested before opening the viewer');
        const selected = await page.locator('.shot img').first().evaluate(img => ({
          src: img.currentSrc, width: img.getBoundingClientRect().width, choices: GALLERY_THUMBNAILS[img.parentElement.dataset.src],
        }));
        assert.ok(selected.choices.some(p => new URL(p.src, `${base}/`).href === selected.src));
        const needed = selected.choices.find(p => p.width >= selected.width * dpr) || selected.choices.at(-1);
        assert.equal(selected.src, new URL(needed.src, `${base}/`).href, 'Responsive source must match device density');
        const first = page.locator('.shot').first();
        const original = await first.getAttribute('data-src');
        const caption = await first.getAttribute('data-alt');
        const albumSize = await first.evaluate(el => el.closest('.album').querySelectorAll('.shot').length);
        await first.click();
        await page.waitForFunction(src => {
          const box = document.querySelector('#lightbox'), image = box.querySelector('img');
          return box.open && image.getAttribute('src') === src && image.complete && image.naturalWidth > 0;
        }, original);
        const expectedCaption = albumSize > 1 ? `${caption}  ·  1 / ${albumSize}` : caption;
        assert.equal(await page.locator('#lightboxcap').textContent(), expectedCaption);
        assert.equal(await page.locator('#lightbox img').getAttribute('alt'), caption);
        assert.ok(originals.includes(new URL(original, `${base}/`).href));
        await page.keyboard.press('Escape');
        assert.equal(await first.evaluate(el => el === document.activeElement), true);
        const fallback = await page.evaluate(() => {
          const host = document.createElement('div');
          host.innerHTML = albumPhoto({ src: 'unlisted-fixture.jpg', alt: 'Fixture' });
          return [host.querySelector('img').getAttribute('src'), host.querySelector('img').hasAttribute('srcset')];
        });
        assert.deepEqual(fallback, ['unlisted-fixture.jpg', false]);
        results.push({ name, pass: true });
      } catch (error) { results.push({ name, pass: false, error: error.message }); }
      finally { await context.close(); }
    }
  }
  return results;
}

export async function runContactFallbackChecks(browser, base) {
  const results = [];
  const reference = await browser.newPage();
  let expected;
  try {
    await reference.goto(`${base}/contact.html?lang=en`);
    expected = await reference.evaluate(() => [SITE.labName, SITE.contact.studentOffice.en, SITE.contact.office.en,
      SITE.contact.address.en, SITE.contact.email, SITE.department.en]);
  } finally { await reference.close(); }
  for (const width of [390, 1280]) {
    for (const mode of ['no-js', 'common-failed', 'data-failed', 'common-delayed']) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, javaScriptEnabled: mode !== 'no-js' });
      const page = await context.newPage();
      const name = `Contact ${width}px/${mode}: visible current details and a working Home link`;
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      let release, intercepted = false;
      try {
        if (mode.endsWith('-failed')) {
          const path = mode === 'common-failed' ? 'assets/site.js' : 'data/site.js';
          await context.route(`**/${path}`, route => { intercepted = true; return route.abort(); });
        }
        if (mode === 'common-delayed') {
          const held = new Promise(resolve => { release = resolve; });
          await context.route('**/assets/site.js', async route => { intercepted = true; await held; await route.continue(); });
        }
        await page.goto(`${base}/contact.html?lang=en`, { waitUntil: mode === 'common-delayed' ? 'commit' : 'load' });
        await page.waitForFunction(() => document.querySelectorAll('.contact-row dd').length === 6 &&
          document.styleSheets.length > 0 && getComputedStyle(document.querySelector('h1')).opacity === '1');
        assert.deepEqual(await page.locator('.contact-row dd').allTextContents(), expected);
        assert.ok(await page.locator('.contact-list').evaluate(el => {
          for (let node = el; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (style.opacity === '0' || style.display === 'none' || style.visibility === 'hidden') return false;
          }
          return true;
        }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await page.locator('a').evaluateAll(links => links.filter(a => a.getAttribute('href')?.startsWith('mailto:')).length), 0);
        assert.deepEqual(errors, []);
        if (mode !== 'no-js') assert.equal(intercepted, true);
        const home = page.locator('#nav a').filter({ hasText: /^Home/ });
        assert.ok(await home.isVisible());
        if (release) {
          release();
          await page.waitForLoadState('domcontentloaded');
          await page.waitForFunction(() => document.querySelectorAll('#navlinks a').length === 7);
          assert.deepEqual(await page.locator('.contact-row dd').allTextContents(), expected);
          assert.equal(await page.locator('#contactlinks a').count(), 3);
        } else {
          await home.click();
          await page.waitForURL(url => url.pathname.endsWith('/index.html'));
        }
        results.push({ name, pass: true });
      } catch (error) { results.push({ name, pass: false, error: error.message }); }
      finally { release?.(); await context.close(); }
    }
  }
  return results;
}
