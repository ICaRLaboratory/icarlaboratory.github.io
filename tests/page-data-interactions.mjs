import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// Keep these independent of the pages: a missing dataset can leave an empty but well-sized section.
const pages = {
  index: ['#recent .pub', 'members', 'publications', 'projects', 'news', 'gallery'],
  news: ['#newsarchive .news__item', 'news', 'gallery'],
  research: ['#projects > *', 'publications', 'projects'],
  members: ['#advisor > *', 'members'],
  publications: ['#publist .pub', 'members', 'publications'],
  lecture: ['#spring > *', 'courses'],
  gallery: ['#gallery .album', 'gallery', 'gallery-thumbnails'],
  contact: ['#contactlinks a'],
  '404': ['[data-site="notFound"]'],
};

export async function runPageDataChecks(browser, base) {
  const results = [];
  for (const [file, [content, ...required]] of Object.entries(pages)) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(base + '/') && response.status() >= 400 &&
          !(file === '404' && response.request().isNavigationRequest() && response.status() === 404)) {
        errors.push(`HTTP ${response.status()}: ${response.url()}`);
      }
    });
    const name = `${file}: data dependencies, content and language`;
    try {
      const path = file === '404' ? '/old/missing.html?lang=ko' : `/${file}.html?lang=ko`;
      if (file === '404') {
        await page.route('**/old/missing.html*', route => route.fulfill({
          status: 404, contentType: 'text/html', path: fileURLToPath(new URL('../404.html', import.meta.url)),
        }));
      }
      const response = await page.goto(base + path, { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), file === '404' ? 404 : 200);
      if (file === '404') {
        assert.equal(await page.locator('.skip').evaluate(a => a.href), base + path + '#main');
        await page.keyboard.press('Tab');
        assert.ok(await page.locator('.skip').evaluate(el => document.activeElement === el));
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement.id === 'main', null, { timeout: 2000 });
        assert.equal(await page.evaluate(() => location.href), base + path + '#main');
        assert.equal(await page.locator('#navlinks a').first().evaluate(a => a.href), base + '/index.html');
        await page.locator('[data-lang="en"]').click();
        assert.equal(await page.locator('.skip').evaluate(a => a.href), base + '/old/missing.html?lang=en#main');
        await page.locator('.skip').focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement.id === 'main', null, { timeout: 2000 });
        assert.equal(await page.evaluate(() => location.href), base + '/old/missing.html?lang=en#main');
        await page.locator('[data-lang="ko"]').click();
      }
      const actual = await page.locator('script[src]').evaluateAll(nodes => nodes.map(s => new URL(s.src).pathname)
        .filter(path => path.startsWith('/data/')).sort());
      assert.deepEqual(actual, ['site', ...required].map(key => `/data/${key}.js`).sort());
      for (const lang of ['ko', 'en']) {
        if (lang === 'en') await page.locator('[data-lang="en"]').click({ timeout: 3000 });
        assert.equal(await page.locator('html').getAttribute('lang'), lang);
        await page.evaluate(() => document.fonts.ready);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `mobile overflow (${lang})`);
        assert.ok(await page.locator(content).first().isVisible(), content);
        assert.ok(await page.locator('#footer a').count());
      }
      assert.deepEqual(errors, []);
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await page.close(); }
  }
  return results;
}
