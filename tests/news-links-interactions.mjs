import assert from 'node:assert/strict';

export async function runNewsLinksChecks(browser, base) {
  const results = [];
  for (const lang of ['ko', 'en']) for (const width of [320, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const name = `News article and publication links (${lang}, ${width}px)`;
    try {
      // Keep this dated announcement visible independently of the test run date.
      await page.clock.setFixedTime(new Date('2026-09-15T12:00:00'));
      await page.goto(`${base}/index.html?lang=${lang}`);
      const item = page.locator('.news__item').filter({ hasText: /비동기|asynchronous/ });
      assert.equal(await item.count(), 1, 'Research news must be present');
      assert.equal(await item.locator('time').getAttribute('datetime'), '2026-09-07');
      const article = item.getByRole('link', { name: lang === 'ko' ? '기사 원문' : 'News article', exact: true });
      const paper = item.getByRole('link', { name: lang === 'ko' ? '해당 논문' : 'Publication', exact: true });
      assert.equal(await article.getAttribute('href'), 'https://www.sejong.ac.kr/news/people/faculty.do?mode=view&articleNo=892863');
      const target = new URL(await paper.getAttribute('href'), base);
      assert.equal(target.pathname, '/publications.html');
      assert.equal(target.searchParams.get('q'), '10.1016/j.matcom.2025.11.031');
      await page.evaluate(() => document.fonts.ready);
      const inline = await item.locator('.news__links').evaluate(el => {
        const text = el.parentElement.firstChild;
        const range = document.createRange();
        range.setStart(text, text.textContent.trimEnd().length - 1);
        range.setEnd(text, text.textContent.trimEnd().length);
        const end = range.getBoundingClientRect();
        const link = el.querySelector('a');
        const box = link.getBoundingClientRect();
        const style = getComputedStyle(link);
        return { display: getComputedStyle(el).display, sameLine: box.top <= end.bottom && box.bottom >= end.top,
          border: style.borderTopStyle, radius: parseFloat(style.borderTopLeftRadius) };
      });
      assert.equal(inline.display, 'inline', 'Badges must flow with the sentence');
      assert.equal(inline.border, 'solid');
      assert.ok(inline.radius > 0);
      if (width === 1280) assert.ok(inline.sameLine, 'First badge follows the last text line when space allows');
      for (const link of [article, paper]) {
        const box = await link.boundingBox();
        const lineHeight = await item.locator('.news__text').evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
        assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.height > 0 && box.height <= lineHeight, 'Inline badges fit within the article line height');
      }
      await article.focus();
      await page.keyboard.press('Tab');
      assert.equal(await paper.evaluate(el => el === document.activeElement), true);
      await page.keyboard.press('Enter');
      await page.waitForURL('**/publications.html?**');
      await page.locator('#publist .pub').first().waitFor();
      assert.equal(await page.locator('#publist .pub').count(), 1);
      assert.match(await page.locator('#publist .pub').innerText(), /integral looped functionals composed of bivariate functions/);
      assert.ok(await page.locator('#publist a[href="https://doi.org/10.1016/j.matcom.2025.11.031"]').count() >= 1);
      await page.reload();
      assert.equal(await page.locator('#publist .pub').count(), 1);
      await page.goBack();
      await item.waitFor();
      await page.locator(`[data-lang="${lang === 'ko' ? 'en' : 'ko'}"]`).click();
      assert.equal(await item.getByRole('link', { name: lang === 'ko' ? 'Publication' : '해당 논문', exact: true }).count(), 1);
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await page.close(); }
  }
  return results;
}


export async function runNewsBadgeChecks(browser, base, { widths = [320, 375, 768, 1100, 1280], rootFontSize = 16 } = {}) {
  const results = [];
  for (const file of ['index.html', 'news.html']) for (const lang of ['ko', 'en']) for (const width of widths) {
    const name = 'News badge rules ' + file + ' ' + lang + ' ' + width + 'px / root ' + rootFontSize + 'px';
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.clock.setFixedTime(new Date(2026, 11, 27, 12));
      await page.goto(base + '/' + file + '?lang=' + lang);
      await page.evaluate(size => { document.documentElement.style.fontSize = size + 'px'; }, rootFontSize);
      await page.waitForFunction(size => parseFloat(getComputedStyle(document.documentElement).fontSize) === size, rootFontSize);
      await page.evaluate(() => document.fonts.ready);
      const expectedHrefs = await page.evaluate(file => {
        // Home applies its freshness/item limit; the archive initially renders 12 records.
        const items = file === 'index.html' ? currentNews() : publishedNews().slice(0, 12);
        return items.flatMap(item => {
          const links = [...(item.links || [])];
          const gallery = newsGalleryLink(item);
          if (gallery && !links.some(link => link.href === gallery.href)) links.push(gallery);
          return links.map(link => new URL(link.href, location.href).href);
        });
      }, file);
      const badges = await page.locator('.news__links .news__link').evaluateAll(links => links.map(link => {
        const style = getComputedStyle(link), box = link.getBoundingClientRect();
        const arrow = link.querySelector('.news__arrow');
        const copy = link.cloneNode(true); copy.querySelector('.news__arrow')?.remove();
        const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT); let node, last;
        while (node = walker.nextNode()) if (!node.parentElement.closest('.news__arrow') && node.textContent.trim()) last = node;
        const range = document.createRange(); range.selectNodeContents(last);
        return { href: link.href, label: copy.textContent.trim(), arrow: arrow?.textContent,
          hidden: arrow?.getAttribute('aria-hidden'), x: box.x, right: box.right, height: box.height,
          arrowGap: arrow ? arrow.getBoundingClientRect().left - range.getBoundingClientRect().right : null,
          style: { fontSize: style.fontSize, fontWeight: style.fontWeight, padding: style.padding,
            border: style.border, radius: style.borderRadius, gap: style.gap, lineHeight: style.lineHeight } };
      }));
      const hrefs = badges.map(badge => badge.href);
      assert.ok(badges.length > 0, 'Production badge coverage must not be empty');
      assert.deepEqual(hrefs, expectedHrefs, 'All displayed production link badges are covered in order');
      for (const href of [
        'https://www.sejong.ac.kr/news/people/faculty.do?mode=view&articleNo=892863',
        'publications.html?q=10.1016%2Fj.matcom.2025.11.031',
        'gallery.html?album=ict4shealth-2026&photo=ict4shealth-2026-5#2026',
      ]) assert.ok(hrefs.includes(new URL(href, page.url()).href), 'Known article/publication/current award badge: ' + href);
      for (const [i, badge] of badges.entries()) {
        assert.equal(badge.arrow, new URL(badge.href).origin === new URL(base).origin ? '→' : '↗');
        assert.equal(badge.hidden, 'true', 'Arrows are decorative, not extra spoken labels');
        assert.deepEqual(badge.style, badges[0].style, 'Shared badge typography, shape and spacing');
        assert.ok(Math.abs(badge.height - badges[0].height) < 0.6, 'Shared badge height');
        assert.ok(Math.abs(badge.arrowGap - parseFloat(badge.style.gap)) < 0.6, 'Shared label-to-arrow gap');
        assert.ok(badge.x >= -1 && badge.right <= width + 1, 'No clipped badges');
        assert.ok(badge.label, 'Each badge has a nonempty label');
        const group = page.locator('.news__links .news__link').nth(i).locator('..');
        assert.equal(await group.getByRole('link', { name: badge.label, exact: true }).count(), 1,
          'Accessible labels identify badges within their news row, not globally');
      }
      const rows = await page.locator('.news__item').evaluateAll(items => items.flatMap(item => {
        const body = item.querySelector('.news__text'), links = item.querySelector('.news__links');
        if (!links) return [];
        const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT); let node, last;
        while (node = walker.nextNode()) if (!node.parentElement.closest('.news__links') && node.textContent.trim()) last = node;
        const end = last.textContent.trimEnd().length, range = document.createRange();
        range.setStart(last, end - 1); range.setEnd(last, end);
        const tail = range.getBoundingClientRect(), first = links.querySelector('a'), box = first.getBoundingClientRect();
        return [{ available: body.getBoundingClientRect().right - tail.right,
          needed: box.width + parseFloat(getComputedStyle(first).marginInlineStart),
          sameLine: box.top < tail.bottom && box.bottom > tail.top,
          article: !!links.querySelector('a[href*="articleNo=892863"]'), display: getComputedStyle(links).display,
          lineHeight: parseFloat(getComputedStyle(body).lineHeight) }];
      }));
      for (const row of rows) {
        assert.equal(row.display, 'inline', 'Do not create a separate actions row');
        if (row.available >= row.needed + 1) assert.ok(row.sameLine, 'A fitting first badge stays at the sentence end');
        assert.ok(badges[0].height <= row.lineHeight, 'Keep the approved compact inline badge height');
      }
      if (lang === 'ko' && width === 1100 && rootFontSize === 16) {
        const article = rows.find(row => row.article);
        assert.ok(article.available >= article.needed + 1, 'This viewport exercises the spare-space regression');
        assert.ok(article.sameLine, 'No pretty-wrap deferral of both article links');
      }
      await page.locator('.news__links .news__link').first().focus();
      for (let i = 1; i < badges.length; i++) {
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('.news__links .news__link').nth(i).evaluate(el => el === document.activeElement), true);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: error.message }); }
    finally { await page.close(); }
  }
  return results;
}
