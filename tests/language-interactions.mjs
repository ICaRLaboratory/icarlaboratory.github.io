import assert from 'node:assert/strict';

export async function runLanguageChecks(browser, base) {
  const results = [];
  async function check(name, run) {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await run(page, context);
      assert.deepEqual(errors, [], 'No uncaught browser errors');
      results.push({ name, pass: true });
    } catch (error) {
      results.push({ name, pass: false, error: error.message });
    } finally {
      await context.close();
    }
  }
  for (const width of [320, 1280]) {
    await check(`Teaching labels and course names follow the language policy at ${width}px`, async page => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${base}/lecture.html?lang=en`);
      async function courses(expected) {
        const names = await page.evaluate(lang => Object.fromEntries(
          Object.entries(COURSES).map(([semester, list]) => [semester, list.map(c => lang === 'ko' ? c.nameKo : c.nameEn)])
        ), expected);
        for (const semester of ['spring', 'fall']) {
          assert.deepEqual(await page.locator(`#${semester} .course__name`).allTextContents(), names[semester]);
          const details = await page.evaluate(({ semester, lang }) => COURSES[semester].map(c => ({
            level: lang === 'ko' ? (c.level === LEVEL.grad ? '대학원' : '학부') : c.level,
            years: c.years || '',
          })), { semester, lang: expected });
          assert.deepEqual(await page.locator(`#${semester} .course__level`).allTextContents(), details.map(c => c.level));
          assert.deepEqual(await page.locator(`#${semester} .course__years`).allTextContents(), details.map(c => c.years));
          assert.equal(await page.locator(`#${semester} .course__ko`).count(), 0, 'No second-language subtitle');
        }
        assert.deepEqual(await page.locator('#past .tag').allTextContents(), names.past);
        assert.equal(await page.locator('h1').textContent(), 'Courses taught.');
        assert.equal(await page.title(), 'Teaching · ICaR Lab');
        assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), 'Teaching · ICaR Lab');
        assert.equal(await page.locator('.pagehead .eyebrow').textContent(), 'Teaching');
        assert.deepEqual(await page.locator('#navlinks a[href="lecture.html"], #footer a[href="lecture.html"]').allTextContents(), ['Teaching', 'Teaching']);
        await language(page, expected);
      }
      await courses('en');
      for (const lang of ['ko', 'en']) {
        await page.locator(`[data-lang="${lang}"]`).click();
        await courses(lang);
        await page.reload();
        await courses(lang);
      }
      await page.goto(`${base}/lecture.html?lang=ko`);
      await courses('ko');
      await page.goto(`${base}/contact.html`);
      await page.goBack();
      await courses('ko');
    });
  }

  const home = suffix => new URL(`index.html${suffix}`, `${base.replace(/\/$/, '')}/`).href;
  async function language(page, expected) {
    assert.equal(await page.locator(`[data-lang="${expected}"]`).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator(`[data-lang="${expected === 'ko' ? 'en' : 'ko'}"]`).getAttribute('aria-pressed'), 'false');
    // The document declaration follows the selection so translators and
    // search engines detect the page language correctly.
    assert.equal(await page.locator('html').getAttribute('lang'), expected);
  }

  await check('Explicit KO replaces forced EN without adding history; survives reload, navigation and Back', async page => {
    await page.goto(home('?lang=en&campaign=a%26b&tag=one&tag=two#main'));
    await language(page, 'en');
    const heading = await page.locator('h1').textContent();
    const historyLength = await page.evaluate(() => {
      history.replaceState({ marker: 'keep' }, '');
      return history.length;
    });
    await page.locator('[data-lang="ko"]').click();
    await language(page, 'ko');
    assert.equal(await page.locator('[data-site="tagline"]').getAttribute('lang'), 'ko');
    assert.equal(await page.locator('h1').textContent(), heading);
    assert.equal(await page.evaluate(() => history.length), historyLength);
    assert.deepEqual(await page.evaluate(() => history.state), { marker: 'keep' });
    await page.reload();
    await language(page, 'ko');
    const url = new URL(page.url());
    assert.equal(url.searchParams.get('lang'), 'ko');
    assert.equal(url.searchParams.get('campaign'), 'a&b');
    assert.deepEqual(url.searchParams.getAll('tag'), ['one', 'two']);
    assert.equal(url.hash, '#main');
    assert.equal(await page.evaluate(() => localStorage.getItem('icar-lang')), 'ko');
    await page.locator('#navlinks a[href="research.html"]').click();
    await language(page, 'ko');
    await page.goBack();
    await language(page, 'ko');
  });

  await check('Clicking active EN explicitly saves the preference for internal navigation', async page => {
    await page.goto(home('?lang=en'));
    await language(page, 'en');
    await page.evaluate(() => localStorage.removeItem('icar-lang'));
    const historyLength = await page.evaluate(() => history.length);
    await page.locator('[data-lang="en"]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('icar-lang')), 'en');
    assert.equal(await page.evaluate(() => history.length), historyLength);
    await page.locator('#navlinks a[href="research.html"]').click();
    await language(page, 'en');
    await page.reload();
    await language(page, 'en');
  });

  await check('An explicit English entry URL persists on internal navigation without a toggle', async page => {
    await page.goto(home('?lang=en'));
    await language(page, 'en');
    await page.locator('#navlinks a[href="research.html"]').click();
    await language(page, 'en');
    assert.equal(await page.evaluate(() => localStorage.getItem('icar-lang')), 'en');
  });

  await check('Default Korean, stored preferences and valid URL precedence remain intact', async page => {
    await page.goto(home(''));
    await language(page, 'ko');
    assert.equal(new URL(page.url()).search, '');
    await page.evaluate(() => localStorage.setItem('icar-lang', 'en'));
    await page.reload();
    await language(page, 'en');
    await page.goto(home('?lang=invalid'));
    await language(page, 'en');
    await page.goto(home('?lang=ko'));
    await language(page, 'ko');
    assert.equal(await page.evaluate(() => localStorage.getItem('icar-lang')), 'ko');
    await page.goto(home(''));
    await language(page, 'ko');
    await page.evaluate(() => localStorage.setItem('icar-lang', 'invalid'));
    await page.reload();
    await language(page, 'ko');
    await page.locator('[data-lang="en"]').click();
    await language(page, 'en');
    assert.equal(await page.locator('[data-site="tagline"]').getAttribute('lang'), null);
    await page.reload();
    await language(page, 'en');
  });

  for (const blocked of ['getter', 'methods']) {
    await check(`Unavailable storage (${blocked}) allows toggles and URL-backed reload without errors`, async (page, context) => {
      await context.addInitScript(mode => {
        const deny = () => { throw new DOMException('Storage blocked', 'SecurityError'); };
        if (mode === 'getter') Object.defineProperty(window, 'localStorage', { get: deny });
        else {
          Storage.prototype.getItem = deny;
          Storage.prototype.setItem = deny;
        }
      }, blocked);
      await page.goto(home(''));
      await language(page, 'ko');
      await page.goto(home('?lang=en&keep=yes#main'));
      await language(page, 'en');
      await page.locator('[data-lang="en"]').click();
      await page.locator('[data-lang="ko"]').click();
      await language(page, 'ko');
      await page.reload();
      await language(page, 'ko');
      assert.equal(new URL(page.url()).searchParams.get('keep'), 'yes');
      assert.equal(new URL(page.url()).hash, '#main');
      await page.locator('#navlinks a[href="research.html"]').click();
      await language(page, 'ko');
    });
  }

  for (const blocked of [null, 'getter', 'methods']) {
    await check(`Research native anchor Back restores URL language, URL/state and simulator state (storage: ${blocked || 'available'})`, async (page, context) => {
      if (blocked) await context.addInitScript(mode => {
        const deny = () => { throw new DOMException('Storage blocked', 'SecurityError'); };
        if (mode === 'getter') Object.defineProperty(window, 'localStorage', { get: deny });
        else { Storage.prototype.getItem = deny; Storage.prototype.setItem = deny; }
      }, blocked);
      // Count real model resets without replacing simulator behavior or its clock.
      await page.route('**/assets/sim.js', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: await response.text() + `
          ;window.__languageResets = 0;
          const originalRegister = SIM.register;
          SIM.register = def => {
            const reset = def.reset;
            def.reset = function (...args) { window.__languageResets++; return reset.apply(this, args); };
            originalRegister(def);
          };` });
      });
      await page.goto(new URL('research.html?lang=ko&keep=a&keep=b', home('')).href);
      await page.evaluate(() => history.replaceState({ marker: 'research' }, ''));
      const original = page.url();
      await page.locator('.research-nav a[href="#interactive"]').click();
      assert.equal(new URL(page.url()).hash, '#interactive');
      const slider = page.locator('#simpanel-track input[type="range"]').first();
      await slider.focus();
      await slider.press('ArrowRight');
      const value = await slider.inputValue();
      const resets = await page.evaluate(() => window.__languageResets);
      await page.locator('[data-lang="en"]').click();
      const english = page.url();
      await page.goBack();
      assert.equal(page.url(), original);
      await language(page, 'ko');
      assert.deepEqual(await page.evaluate(() => history.state), { marker: 'research' });
      await page.goForward();
      assert.equal(page.url(), english);
      await language(page, 'en');
      assert.equal(await slider.inputValue(), value);
      assert.equal(await page.evaluate(() => window.__languageResets), resets, 'Language history must not reset simulator models');
      await page.reload();
      await language(page, 'en');
    });
  }

  await check('Native Skip anchor restores language on Back and Forward', async page => {
    await page.goto(home('?lang=ko&keep=a&keep=b'));
    const original = page.url();
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.skip').evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Enter');
    assert.equal(new URL(page.url()).hash, '#main');
    await page.locator('[data-lang="en"]').click();
    const english = page.url();
    await page.goBack();
    assert.equal(page.url(), original);
    await language(page, 'ko');
    await page.goForward();
    assert.equal(page.url(), english);
    await language(page, 'en');
  });

  await check('Gallery headings show the event acronym, year and only the selected domestic name', async page => {
    await page.goto(`${base}/gallery.html?lang=ko#2022`);
    const album = page.locator('#gallery .album').filter({ has: page.locator('[data-src$="cics-2022-1.jpg"]') });
    const heading = album.locator('h2');
    const original = await heading.elementHandle();
    const names = { ko: '정보 및 제어 학술대회', en: 'Conference on Information and Control Systems' };
    for (const lang of ['ko', 'en', 'ko']) {
      await page.locator(`[data-lang="${lang}"]`).click();
      const other = lang === 'en' ? 'ko' : 'en';
      assert.equal((await heading.innerText()).replace(/\s+/g, ' '), `CICS 2022 ${names[lang]}`);
      assert.ok(!(await album.locator('.album__head').innerText()).includes(names[other]));
      assert.ok(await original.evaluate(el => el.isConnected));
      assert.equal(new URL(page.url()).hash, '#2022');
      const controls = album.locator('.album__grid, .album__page');
      assert.equal(await controls.count(), 3);
      for (const label of await controls.evaluateAll(els => els.map(el => el.getAttribute('aria-label')))) {
        assert.ok(label.includes('CICS 2022') && label.includes(names[lang]) && !label.includes(names[other]));
      }
    }
    await page.locator('[data-lang="en"]').click();
    await page.reload();
    assert.equal((await heading.innerText()).replace(/\s+/g, ' '), `CICS 2022 ${names.en}`);
  });

  await check('Conference albums include edition, date range, country, city and venue in both languages', async page => {
    await page.goto(`${base}/gallery.html?lang=en`);
    // Include the older albums even when they fall beyond the first lazy chunk.
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    for (const lang of ['en', 'ko']) {
      await page.locator(`[data-lang="${lang}"]`).click();
      const rows = await page.locator('#gallery .album__head').evaluateAll(els => els.map(el => ({
        title: el.querySelector('h2').innerText.split('\n')[0],
        meta: el.querySelector('.album__meta').innerText.replace(/\s+/g, ' '),
      })));
      const expected = lang === 'ko' ? {
        'ICT4sHealth 2026': '2026년 12월 20일~23일 · 일본 · 교토 · 호텔 엘시엔트 교토 하치조구치',
        'IFAC 2026': '2026년 8월 23일~28일 · 대한민국 · 부산 · 벡스코',
        'EBRC&HOME 2024': '2024년 6월 24일~28일 · 일본 · 도쿄 · 호텔 마이스테이스 오차노미즈 컨퍼런스 센터',
        'ICT4sHealth&Home 2023': '2023년 12월 18일~22일 · 베트남 · 다낭 · 그랜드 투란 호텔',
        'CICS 2022': '2022년 10월 19일~22일 · 대한민국 · 평창 · 알펜시아 컨벤션센터',
      } : {
        'ICT4sHealth 2026': 'December 20–23, 2026 · Japan · Kyoto · Hotel Elcient Kyoto Hachijoguchi',
        'IFAC 2026': 'August 23–28, 2026 · Republic of Korea · Busan · BEXCO',
        'EBRC&HOME 2024': 'June 24–28, 2024 · Japan · Tokyo · Hotel Mystays Ochanomizu Conference Center',
        'ICT4sHealth&Home 2023': 'December 18–22, 2023 · Vietnam · Da Nang · Grand Tourane Hotel',
        'CICS 2022': 'October 19–22, 2022 · Republic of Korea · Pyeongchang · Alpensia Convention Center',
      };
      for (const [title, details] of Object.entries(expected)) {
        assert.ok(rows.find(row => row.title === title)?.meta.startsWith(details), `${title}: ${details}`);
      }
    }
  });

  await check('Gallery metadata, thumbnail descriptions and viewer captions switch together', async page => {
    await page.goto(`${base}/gallery.html?lang=ko#2026`);
    const album = page.locator('#gallery .album').filter({ hasText: 'The 23rd IFAC World Congress' });
    const shots = album.locator('.shot');
    const n = await shots.count();
    assert.ok(n > 1);
    const first = await shots.first().elementHandle();
    const en = 'Lab members at the IFAC 2026 World Congress sign in Busan';
    const ko = '부산 IFAC 2026 조형물 앞에 선 연구실 구성원들';
    async function viewer(text) {
      await page.locator('#lightbox[open] figure[aria-busy="false"] img[src]').waitFor();
      assert.equal(await page.locator('#lightbox img').getAttribute('alt'), text);
      assert.equal(await page.locator('#lightboxcap').innerText(), `${text} · 1 / ${n}`);
    }
    for (const lang of ['ko', 'en', 'ko']) {
      await page.locator(`[data-lang="${lang}"]`).click();
      await language(page, lang);
      assert.equal(new URL(page.url()).hash, '#2026');
      assert.ok(await first.evaluate(el => el.isConnected), 'The strip must not be rebuilt');
      const text = lang === 'ko' ? ko : en;
      const count = lang === 'ko' ? `사진 ${n}장` : `${n} photos`;
      assert.equal(await album.locator('.album__name').innerText(), 'The 23rd IFAC World Congress');
      assert.ok((await album.locator('.album__meta').innerText()).replace(/\s+/g, ' ').endsWith(` · ${count}`));
      assert.ok((await album.locator('.album__grid').getAttribute('aria-label')).endsWith(count));
      assert.equal(await shots.first().locator('img').getAttribute('alt'), text);
      await first.click();
      await viewer(text);
      await page.keyboard.press('Escape');
      await page.locator('#lightbox img[src]').waitFor({ state: 'detached' });
    }
    // History can change the language even while the dialog has focus.
    await page.evaluate(() => {
      document.querySelector('.shot[data-src$="ifac-2026-1.jpg"]').click();
      setLang('en');
    });
    await viewer(en);
    await page.evaluate(() => setLang('ko'));
    await viewer(ko);
  });

  await check('Gallery year-hash entry restores language through Skip history without rebuilding selected albums', async page => {
    await page.goto(new URL('gallery.html?lang=ko&keep=a&keep=b#2024', home('')).href);
    await page.evaluate(() => {
      history.replaceState({ marker: 'gallery' }, '');
      window.__album = document.querySelector('#gallery .album');
    });
    const original = page.url();
    await page.locator('.skip').focus();
    await page.keyboard.press('Enter');
    assert.equal(new URL(page.url()).hash, '#main');
    await page.locator('[data-lang="en"]').click();
    await page.goBack();
    await language(page, 'ko');
    assert.equal(page.url(), original);
    assert.deepEqual(await page.evaluate(() => history.state), { marker: 'gallery' });
    await page.goForward();
    await language(page, 'en');
    assert.equal(new URL(page.url()).hash, '#main');
    assert.equal(await page.evaluate(() => window.__album === document.querySelector('#gallery .album')), true);
    assert.equal(await page.locator('#galfilters [data-set="2024"]').getAttribute('aria-pressed'), 'true');
  });

  for (const suffix of ['?lang=en&lang=ko', '', '?lang=invalid']) {
    await check(`Unchanged language history preserves Research focus regions and uses existing preference (${suffix || 'no lang'})`, async page => {
      await page.goto(new URL(`research.html${suffix}`, home('')).href);
      if (!suffix.startsWith('?lang=en')) {
        await page.evaluate(() => localStorage.setItem('icar-lang', 'en'));
        await page.reload();
      }
      const original = page.url();
      await page.locator('.research-nav a[href="#interactive"]').click();
      await page.evaluate(() => {
        window.__area = document.querySelector('#areas-full .card');
        window.__langEvents = 0;
        document.addEventListener('icar:lang', () => window.__langEvents++);
      });
      await page.locator('#areas-full .card__zoom').first().focus();
      await page.goBack();
      assert.equal(page.url(), original);
      await language(page, 'en');
      assert.equal(await page.evaluate(() => window.__area === document.querySelector('#areas-full .card')), true);
      assert.equal(await page.locator('#areas-full .card__zoom').first().evaluate(el => el === document.activeElement), true);
      assert.equal(await page.evaluate(() => window.__langEvents), 0, 'Unchanged preference must not rerender translated regions');
    });
  }

  return results;
}
