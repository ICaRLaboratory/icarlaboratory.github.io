import assert from 'node:assert/strict';

export async function runChipConsistencyChecks(browser, base) {
  const results = [];
  for (const width of [320, 360, 768, 1280]) for (const lang of ['ko', 'en']) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      for (const file of ['research', 'members']) {
        await page.goto(`${base}/${file}.html?lang=${lang}`);
        const links = page.locator(file === 'research' ? '.research-nav--sections a' : '.members-nav a');
        assert.equal(await links.locator('svg').count(), 0, 'No downward arrows');
        for (const link of await links.all()) {
          const s = await link.evaluate(el => { const s = getComputedStyle(el); return [s.backgroundColor, s.borderRadius, s.fontSize]; });
          assert.deepEqual(s, ['rgba(0, 0, 0, 0)', '999px', '16px']);
        }
      }
      await page.goto(`${base}/gallery.html?lang=${lang}`);
      await page.evaluate(() => document.fonts.ready);
      const galleryChips = page.locator('#galfilters .chip');
      assert.ok(await galleryChips.count() > 1);
      for (const chip of await galleryChips.all()) {
        const style = await chip.evaluate(el => {
          const s = getComputedStyle(el);
          return { font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, spacing: s.letterSpacing, transform: s.textTransform, height: el.getBoundingClientRect().height };
        });
        assert.ok(style.font.includes('Pretendard'), 'Gallery chips use the body font');
        assert.equal(style.size, '16px');
        assert.equal(style.weight, '600');
        assert.equal(style.spacing, 'normal');
        assert.equal(style.transform, 'none');
        assert.equal(style.height, 44);
      }
      const year = page.locator('#galfilters [data-set]:not([data-set="all"])').first();
      await year.focus();
      await page.keyboard.press('Enter');
      assert.equal(await year.getAttribute('aria-pressed'), 'true');
      assert.equal(await year.evaluate(el => el === document.activeElement), true);
      await page.goto(`${base}/contact.html?lang=${lang}`);
      // The reveal moves the entire row. Aim only after the parent and fonts settle.
      await page.locator('#contactlinks').evaluate(async row => {
        row.scrollIntoView({ block: 'center', behavior: 'instant' });
        await document.fonts.ready;
      });
      await page.waitForFunction(() => {
        const parent = document.querySelector('#contactlinks').closest('[data-reveal]');
        return getComputedStyle(parent).transform === 'none' && getComputedStyle(parent).opacity === '1';
      }, null, { timeout: 5000 });
      const links = page.locator('#contactlinks a');
      // Geometry is checked alongside destinations in contact-map-links-interactions.mjs.
      for (const link of await links.all()) {
        const background = await link.evaluate(el => getComputedStyle(el).backgroundColor);
        const hover = async () => {
          await link.hover();
          return link.evaluate(async el => {
            await new Promise(resolve => requestAnimationFrame(resolve));
            await Promise.allSettled(el.getAnimations().map(a => a.finished));
            const s = getComputedStyle(el);
            return { active: el.matches(':hover'), opacity: s.opacity, transform: s.transform, background: s.backgroundColor };
          });
        };
        let state = await hover();
        // A late layout shift can move the target away from the stationary pointer.
        if (!state.active) state = await hover();
        assert.deepEqual(state, { active: true, opacity: '0.86', transform: 'matrix(1, 0, 0, 1, 0, -2)', background },
          `Hover on ${await link.innerText()}: ${JSON.stringify(state)}`);
        await page.mouse.move(0,0);
      }
      results.push({name:`Consistent navigation and Contact chips ${width}px ${lang}`,pass:true});
    } catch(error) {results.push({name:`Consistent navigation and Contact chips ${width}px ${lang}`,pass:false,error:String(error)});}
    finally {await page.close();}
  }
  for (const width of [320, 1280]) for (const lang of ['ko', 'en']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const name = `Readable shared tags ${width}px ${lang}`;
    try {
      for (const file of ['index', 'research', 'members', 'lecture']) {
        await page.goto(`${base}/${file}.html?lang=${lang}`);
        await page.evaluate(() => document.fonts.ready);
        const tags = await page.locator('.tag').evaluateAll(nodes => nodes.map(el => {
          const s = getComputedStyle(el), b = el.getBoundingClientRect();
          return { font: s.fontFamily, size: parseFloat(s.fontSize), weight: s.fontWeight,
            spacing: s.letterSpacing, color: s.color, left: b.left, right: b.right,
            scroll: el.scrollWidth, client: el.clientWidth };
        }));
        assert.ok(tags.length, `${file} has tags`);
        for (const tag of tags) {
          assert.ok(tag.font.includes('Pretendard') && !tag.font.includes('Mono'), 'Use the body font');
          assert.ok(tag.size >= 13.5, 'Readable text size');
          assert.equal(tag.weight, '500');
          assert.equal(tag.spacing, 'normal');
          assert.equal(tag.color, 'rgb(10, 10, 10)');
          assert.ok(tag.left >= 0 && tag.right <= width && tag.scroll <= tag.client + 1, 'No tag clipping');
        }
      }
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: String(error) }); }
    finally { await page.close(); }
  }
  for (const width of [320, 1280]) for (const lang of ['ko', 'en']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const name = `Readable photo metadata and publication totals ${width}px ${lang}`;
    try {
      async function readable(selector, minSize, color) {
        const elements = page.locator(selector);
        assert.ok(await elements.count(), selector);
        for (const el of await elements.all()) {
          const s = await el.evaluate(el => {
            const s = getComputedStyle(el), b = el.getBoundingClientRect();
            return { font: s.fontFamily, size: parseFloat(s.fontSize), weight: s.fontWeight,
              spacing: s.letterSpacing, transform: s.textTransform, color: s.color,
              left: b.left, right: b.right, bottom: b.bottom };
          });
          assert.ok(s.font.includes('Pretendard'), `${selector} uses body font`);
          assert.ok(s.size >= minSize, `${selector} readable size`);
          assert.equal(s.spacing, 'normal');
          assert.equal(s.transform, 'none');
          assert.equal(s.color, color);
          assert.ok(s.left >= 0 && s.right <= width && s.bottom <= (selector.includes('figcaption') ? 900 : Infinity));
        }
      }
      await page.goto(`${base}/gallery.html?lang=${lang}`);
      await page.evaluate(() => document.fonts.ready);
      await readable('.album__meta', 14.4, 'rgb(10, 10, 10)');
      await readable('.album__name', 16, 'rgb(10, 10, 10)');
      const brokenTitles = await page.locator('.album__title').evaluateAll(titles => titles.filter(el => {
        const line = parseFloat(getComputedStyle(el).lineHeight);
        return el.scrollWidth > el.clientWidth + 1 || (innerWidth >= 1280 && el.clientHeight > line + 1);
      }).map(el => el.innerText));
      assert.deepEqual(brokenTitles, [], 'Album titles fit one desktop line and reflow without clipping on phones');
      const splitCities = await page.locator('.album__meta').evaluateAll(rows => rows.flatMap(row => {
        const city = row.children[2];
        if (!city) return [];
        const range = document.createRange();
        range.selectNodeContents(city);
        const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top)));
        return lines.size > 1 ? [city.textContent] : [];
      }));
      assert.deepEqual(splitCities, [], 'A city name must not split across lines');
      await page.locator('.shot').first().click();
      await readable('.lightbox[open] figcaption', 16, 'rgb(250, 250, 250)');
      await page.keyboard.press('Escape');
      await page.goto(`${base}/publications.html?lang=${lang}`);
      await readable('#pubcounts', 16, 'rgb(10, 10, 10)');
      assert.equal(await page.locator('#pubcounts').evaluate(el => getComputedStyle(el).fontWeight), '500');
      results.push({ name, pass: true });
    } catch (error) { results.push({ name, pass: false, error: String(error) }); }
    finally { await page.close(); }
  }
  return results;
}
