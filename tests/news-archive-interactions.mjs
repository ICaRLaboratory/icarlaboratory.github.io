import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const data = vm.createContext({});
for (const name of ['gallery', 'news']) vm.runInContext(readFileSync(new URL('../data/' + name + '.js', import.meta.url), 'utf8'), data);
const production = JSON.parse(vm.runInContext('JSON.stringify({albums:GALLERY,news:NEWS})', data));
const award = production.albums.find(a => a.id === 'ebrc-home-2024');
const photoId = 'ebrc-home-2024-3';
const targetId = 'photo-' + award.id + '-' + photoId;
const now = new Date(2026, 11, 27, 12);
const newsRoute = (page, news) => page.route('**/data/news.js', route => route.fulfill({
  contentType: 'text/javascript', body: 'const NEWS_WINDOW_DAYS=30; const NEWS_MAX_ITEMS=3; const NEWS=' + JSON.stringify(news) + ';',
}));
const galleryRoute = (page, albums) => page.route('**/data/gallery.js', route => route.fulfill({
  contentType: 'text/javascript', body: 'const GALLERY=' + JSON.stringify(albums) + ';',
}));
const fixtureNews = (date, title, gallery) => ({ date, title: { en: title, ko: '소식 ' + title }, ...(gallery ? { gallery } : {}) });

export async function runNewsArchiveChecks(browser, base) {
  const results = [];
  async function check(name, run, width = 1280) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    page.setDefaultNavigationTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(base + '/') && response.status() >= 400) errors.push(response.status() + ': ' + response.url());
    });
    try {
      await page.clock.setFixedTime(now);
      await run(page);
      assert.deepEqual(errors, []);
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await context.close(); }
  }
  for (const width of [320, 1280]) for (const lang of ['ko', 'en']) {
    await check('Expired Home news remains reachable in archive ' + width + '/' + lang, async page => {
      // Test expiry even when production gains a current announcement.
      const historical = production.news.filter(n => n.date <= '2026-12-27');
      await newsRoute(page, historical);
      const expired = new Date(Math.max(now.getTime(), ...historical.map(n => new Date(n.date + 'T12:00:00').getTime())));
      expired.setDate(expired.getDate() + 31);
      await page.clock.setFixedTime(expired);
      await page.goto(base + '/index.html?lang=' + lang);
      assert.equal(await page.locator('#news').isVisible(), true);
      assert.equal(await page.locator('#newslist').isVisible(), false);
      const link = page.locator('#news a[href="news.html"]');
      assert.equal(await link.isVisible(), true);
      await link.focus(); await page.keyboard.press('Enter');
      await page.waitForURL('**/news.html');
      assert.equal(await page.locator('html').getAttribute('lang'), lang);
      assert.equal(await page.locator('#navlinks a[href="news.html"]').count(), 0);
      const dates = production.news.filter(n => n.date <= '2026-12-27').map(n => n.date).sort().reverse();
      assert.deepEqual(await page.locator('#newsarchive time').evaluateAll(nodes => nodes.map(n => n.dateTime)), dates);
      assert.equal(await page.locator('#newsarchive .news__item').count(), dates.length);
      assert.equal(await page.locator('#newsmore').isVisible(), false);
      assert.equal(await page.locator('#newsarchive a[href*="articleNo=892863"]').count(), 1);
      assert.equal(await page.locator('#newsarchive a[href*="publications.html?q="]').count(), 1);
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-lang="' + (lang === 'ko' ? 'en' : 'ko') + '"]').click();
      assert.equal(await page.locator('#newsarchive .news__item').count(), dates.length);
      assert.ok((await page.locator('#newsarchive').innerText()).includes(historical[0].title[lang === 'ko' ? 'en' : 'ko']));
    }, width);
    await check('Published ICT4sHealth award links from Home and archive ' + width + '/' + lang, async page => {
      const album = production.albums.find(a => a.id === 'ict4shealth-2026');
      const photo = album.photos.find(p => p.id === 'ict4shealth-2026-5');
      const target = 'photo-' + album.id + '-' + photo.id;
      const announcement = production.news.find(n => n.gallery?.photoId === photo.id);
      assert.ok(announcement);
      for (const file of ['index.html', 'news.html']) {
        await page.goto(base + '/' + file + '?lang=' + lang);
        const item = page.locator('.news__item').filter({ has: page.locator('a[data-news-gallery][href*="photo=ict4shealth-2026-5"]') });
        assert.equal(await item.count(), 1);
        assert.equal(await item.locator('time').getAttribute('datetime'), '2026-12-27');
        assert.ok((await item.innerText()).includes(announcement.title[lang]));
        assert.doesNotMatch(await item.innerText(), /An Improved Sliding Mode|Seok Young Lee|이석영/);
        for (const name of lang === "ko" ? ["노재민", "박순진", "이진웅"] : ["Jaemin Roh", "Sun Gene Park", "Jinwoong Lee"])
          assert.ok((await item.innerText()).includes(name));
        const link = item.locator('a[data-news-gallery]');
        assert.equal(await link.getAttribute('href'), 'gallery.html?album=ict4shealth-2026&photo=ict4shealth-2026-5#2026');
        assert.equal((await link.innerText()).replace('→', '').trim(), lang === 'ko' ? '사진' : 'Photos');
        await page.evaluate(() => document.fonts.ready);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await link.focus(); await page.keyboard.press('Enter');
        await page.waitForURL('**/gallery.html?**');
        assert.equal(await page.evaluate(() => document.activeElement.id), target);
        assert.equal(await page.locator('#galfilters [data-set="2026"]').getAttribute('aria-pressed'), 'true');
        assert.ok((await page.locator('#album-' + album.id + ' .album__meta').innerText()).includes(
          lang === 'ko' ? `사진 ${album.photos.length}장` : `${album.photos.length} photos`));
        await page.waitForFunction(id => { const img = document.querySelector('#' + id + ' img'); return img.complete && img.naturalWidth > 0; }, target);
        const box = await page.locator('#' + target).boundingBox();
        assert.ok(box.x >= -1 && box.x + box.width <= width + 1 && box.y >= 0 && box.y < 900);
        assert.equal(await page.locator('#lightbox').evaluate(el => el.open), false);
        await page.keyboard.press('Enter');
        await page.waitForFunction(src => { const img = document.querySelector('#lightbox img'); return img?.getAttribute('src') === src && img.complete && img.naturalWidth > 0 && document.querySelector('#lightbox figure').getAttribute('aria-busy') !== 'true'; }, photo.src);
        assert.ok((await page.locator('#lightboxcap').innerText()).includes(photo.alt[lang]));
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => document.activeElement.id), target);
      }
    }, width);
    await check('News links to an old-year award and preserves gallery navigation ' + width + '/' + lang, async page => {
      await newsRoute(page, [fixtureNews('2026-12-27', 'Award news', { albumId: award.id, photoId })]);
      await page.goto(base + '/index.html?lang=' + lang);
      const link = page.locator('#news a[data-news-gallery]');
      assert.equal((await link.textContent()).replace('→', '').trim(), lang === 'ko' ? '사진' : 'Photos');
      await link.focus(); await page.keyboard.press('Enter');
      await page.waitForURL('**/gallery.html?**');
      assert.equal(new URL(page.url()).hash, '#2024');
      assert.equal(await page.locator('#gallery .album').count(), 1);
      assert.equal(await page.evaluate(() => document.activeElement.id), targetId);
      await page.keyboard.press('Enter');
      await page.waitForFunction(src => {
        const img = document.querySelector('#lightbox img');
        return img?.getAttribute('src') === src && img.complete && img.naturalWidth > 0 && document.querySelector('#lightbox figure').getAttribute('aria-busy') !== 'true';
      }, award.photos.find(p => p.id === photoId).src);
      assert.ok((await page.locator('#lightboxcap').innerText()).includes(award.photos.find(p => p.id === photoId).alt[lang]));
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement.id), targetId);
      await page.reload();
      assert.equal(await page.evaluate(() => document.activeElement.id), targetId);
      await page.locator('[data-lang="' + (lang === 'ko' ? 'en' : 'ko') + '"]').click();
      assert.equal(await page.locator('#' + targetId + ' img').getAttribute('alt'), award.photos.find(p => p.id === photoId).alt[lang === 'ko' ? 'en' : 'ko']);
      await page.locator('#galfilters [data-set="2022"]').click();
      assert.equal(new URL(page.url()).searchParams.has('album'), false);
      assert.equal(new URL(page.url()).searchParams.has('photo'), false);
      await page.reload();
      assert.equal(new URL(page.url()).hash, '#2022');
      await page.locator('.skip').focus(); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
      assert.equal(await page.locator('#album-cics-2022').count(), 1);
    }, width);
  }
  await check('Archive pagination appends year groups and preserves nodes and language', async page => {
    const items = Array.from({ length: 12 }, (_, i) => fixtureNews('2026-12-' + String(i + 1).padStart(2, '0'), 'Entry ' + i));
    items.push(...Array.from({ length: 3 }, (_, i) => fixtureNews('2025-02-0' + (i + 1), 'Old ' + i)));
    items.push(fixtureNews('2026-12-28', 'Future'), fixtureNews('bad', 'Invalid'));
    await newsRoute(page, items); await page.goto(base + '/news.html?lang=ko');
    assert.equal(await page.locator('.news-archive__item').count(), 12);
    await page.evaluate(() => { window.firstNews = document.querySelector('.news-archive__item'); });
    await page.locator('#newsmore').focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('.news-archive__item').count(), 15);
    assert.equal(await page.locator('.news-year').count(), 2);
    assert.equal(await page.locator('#newsmore').isVisible(), false);
    assert.equal(await page.locator('.news-archive__item').nth(12).evaluate(el => el === document.activeElement), true);
    await page.locator('[data-lang="en"]').click();
    assert.equal(await page.locator('.news-archive__item').count(), 15);
    assert.equal(await page.evaluate(() => window.firstNews === document.querySelector('.news-archive__item')), true);
    assert.match(await page.locator('#newscount').innerText(), /15 of 15/);
    assert.equal(await page.locator('#newsarchive').getByText('Future', { exact: true }).count(), 0);
  }, 320);
  await check('Empty and future-only news have no archive rows or stale controls', async page => {
    await newsRoute(page, [fixtureNews('2026-12-28', 'Future'), fixtureNews('bad', 'Invalid')]);
    await page.goto(base + '/index.html'); assert.equal(await page.locator('#news').isVisible(), false);
    await page.goto(base + '/news.html'); assert.equal(await page.locator('#newsempty').isVisible(), true);
    assert.equal(await page.locator('.news-archive__item').count(), 0);
    assert.equal(await page.locator('#newsmore').isVisible(), false);
  });
  await check('Missing news references are omitted without losing the news text', async page => {
    const refs = [{ albumId: award.id }, { albumId: 'missing' }, { albumId: award.id, photoId: 'missing' }, {}];
    await newsRoute(page, refs.map((gallery, i) => fixtureNews('2026-09-07', 'Record ' + i, gallery)));
    await page.goto(base + '/news.html');
    assert.equal(await page.locator('.news-archive__item').count(), refs.length);
    assert.equal(await page.locator('a[data-news-gallery]').count(), 1);
  });
  for (const mode of ['single', 'multiple', 'no-observer']) {
    await check('Late gallery target beyond the first chunk: ' + mode, async page => {
      const year = mode === 'multiple' ? 2020 : 2024;
      const albums = Array.from({ length: 9 }, (_, i) => ({ ...award, id: 'fixture-' + i, title: 'Fixture "album" ' + i,
        date: { en: 'June 24–28, ' + year, ko: year + '년 6월 24일~28일' } }));
      if (mode === 'multiple') albums.unshift(...[2026, 2025, 2024, 2023, 2022, 2021].map(y => ({ ...award, id: 'year-' + y, date: String(y) })));
      if (mode === 'no-observer') await page.addInitScript(() => { window.IntersectionObserver = undefined; });
      await galleryRoute(page, albums);
      await page.goto(base + '/gallery.html?lang=en&album=fixture-8&photo=' + photoId + '#2022');
      assert.equal(new URL(page.url()).hash, '#' + year);
      assert.equal(await page.locator('#gallery .album').count(), 9);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'photo-fixture-8-' + photoId);
      assert.equal(await page.locator('#album-fixture-8').isVisible(), true);
      if (mode === 'multiple') assert.equal(await page.locator('#galfilters [data-set="2020"]').getAttribute('aria-pressed'), 'true');
      else assert.equal(await page.locator('#galfilters').count(), 0);
    });
  }
  await check('Query-only history restores photo focus and preserves unrelated state', async page => {
    await page.goto(base + '/gallery.html?lang=ko&keep=1&keep=2&album=' + award.id + '&photo=' + photoId + '#2024');
    const second = award.photos[0].id;
    await page.evaluate(id => {
      const url = new URL(location.href); url.searchParams.set('photo', id); url.searchParams.set('lang', 'en');
      history.pushState({ marker: 'preserved' }, '', url); dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    }, second);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'photo-' + award.id + '-' + second);
    await page.goBack();
    await page.waitForFunction(id => document.activeElement.id === id, targetId);
    assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
    await page.goForward();
    await page.waitForFunction(id => document.activeElement.id === id, 'photo-' + award.id + '-' + second);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.locator('#galfilters [data-set="2026"]').click();
    assert.deepEqual(new URL(page.url()).searchParams.getAll('keep'), ['1', '2']);
    assert.equal(await page.evaluate(() => history.state.marker), 'preserved');
    assert.equal(new URL(page.url()).searchParams.has('album'), false);
  });
  await check('Unknown target falls back safely; unknown photo retains its album', async page => {
    await page.goto(base + '/gallery.html?album=missing#2022');
    assert.equal(await page.locator('#album-cics-2022').count(), 1);
    await page.goto(base + '/gallery.html?album=' + award.id + '&photo=missing#2026');
    assert.equal(new URL(page.url()).hash, '#2024');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'album-' + award.id);
    assert.equal(await page.locator('#lightbox').evaluate(el => el.open), false);
  });
  results.push(...await runHistoricalNewsChecks(browser, base));
  return results;
}

export async function runHistoricalNewsChecks(browser, base) {
  const results = [];
  const awards = [
    { date: '2024-06-25', albumId: 'ebrc-home-2024', photoId: 'ebrc-home-2024-3' },
    { date: '2022-10-20', albumId: 'cics-2022', photoId: 'cics-2022-3' },
  ];
  for (const width of [320, 1280]) for (const lang of ['ko', 'en']) for (const record of awards) {
    const name = 'Published historical award ' + record.albumId + ' ' + width + '/' + lang;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    page.setDefaultNavigationTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(base + '/') && response.status() >= 400) errors.push(response.status() + ': ' + response.url());
    });
    try {
      const album = production.albums.find(a => a.id === record.albumId);
      const photo = album.photos.find(p => p.id === record.photoId);
      const announcement = production.news.find(n => n.gallery?.photoId === record.photoId);
      assert.ok(announcement, 'Historical award must be a real production record, not a fixture');
      assert.equal(announcement.date, record.date);
      const year = record.date.slice(0, 4);
      const target = 'photo-' + album.id + '-' + photo.id;
      const href = 'gallery.html?album=' + album.id + '&photo=' + photo.id + '#' + year;
      await page.clock.setFixedTime(now);
      await page.goto(base + '/index.html?lang=' + lang);
      assert.equal(await page.locator('#newslist .news__item').count(), 3, 'History does not expand the recent Home list');
      assert.equal(await page.locator('#newslist a[href="' + href + '"]').count(), 0);
      await page.locator('#news a[href="news.html"]').focus(); await page.keyboard.press('Enter');
      await page.waitForURL('**/news.html');
      assert.equal(await page.locator('html').getAttribute('lang'), lang);
      const item = page.locator('#news-year-' + year + ' .news__item').filter({ has: page.locator('a[href="' + href + '"]') });
      assert.equal(await item.count(), 1);
      assert.equal(await item.locator('time').getAttribute('datetime'), record.date);
      assert.ok((await item.innerText()).includes(announcement.title[lang]));
      if (lang === 'ko') assert.ok(announcement.title.ko.endsWith('했습니다.'));
      if (year === '2024') assert.doesNotMatch(await item.innerText(), /Quasi Convex|Seok Young Lee|이석영/);
      const link = item.locator('a[data-news-gallery]');
      assert.equal((await link.innerText()).replace('→', '').trim(), lang === 'ko' ? '사진' : 'Photos');
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await link.focus(); await page.keyboard.press('Enter');
      await page.waitForURL('**/gallery.html?**');
      assert.equal(new URL(page.url()).hash, '#' + year);
      assert.equal(await page.locator('#galfilters [data-set="' + year + '"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement.id), target);
      await page.waitForFunction(id => { const img = document.querySelector('#' + id + ' img'); return img?.complete && img.naturalWidth > 0; }, target);
      const box = await page.locator('#' + target).boundingBox();
      assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1 && box.y >= 0 && box.y < 900);
      assert.equal(await page.locator('#lightbox').evaluate(el => el.open), false);
      await page.keyboard.press('Enter');
      await page.waitForFunction(src => { const img = document.querySelector('#lightbox img'); return img?.getAttribute('src') === src && img.complete && img.naturalWidth > 0 && document.querySelector('#lightbox figure').getAttribute('aria-busy') !== 'true'; }, photo.src);
      assert.ok((await page.locator('#lightboxcap').innerText()).includes(photo.alt[lang]));
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement.id), target);
      assert.deepEqual(errors, []);
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await context.close(); }
  }
  return results;
}
