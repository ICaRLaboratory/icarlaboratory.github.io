const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const context = vm.createContext({ URL, URLSearchParams, location: { search: '', href: 'https://icarlaboratory.github.io/news.html', origin: 'https://icarlaboratory.github.io' }, window: new EventTarget(), document: { documentElement: {} } });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../data/news.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../data/gallery.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/site.js'), 'utf8'), context);

// Load the real renderer, not a copied date parser.
test('newsDay rejects impossible dates and malformed input', () => {
  for (const date of ['2026-02-31', '2026-02-29', '2026-13-01', '2026-00-01',
    '2026-01-00', '2026-04-31', '2026-1-01', '', null, undefined]) {
    assert.equal(context.newsDay(date), null, String(date));
  }
});

test('newsDay preserves valid calendar dates including leap days', () => {
  for (const [value, year, month, day] of [
    ['2026-09-09', 2026, 9, 9], ['2024-02-29', 2024, 2, 29],
    [' 2026-12-31 ', 2026, 12, 31],
  ]) {
    const parsed = context.newsDay(value);
    assert.ok(parsed);
    assert.deepEqual([parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate()],
      [year, month, day]);
  }
});

const shown = (dates, now = new Date(2026, 8, 9)) => JSON.parse(vm.runInContext(`
  NEWS.splice(0, NEWS.length, ...${JSON.stringify(dates)}.map(date => ({date, title: date})));
  JSON.stringify(currentNews(new Date(${now.getFullYear()}, ${now.getMonth()}, ${now.getDate()}))
    .map(n => n.date));
`, context));

test('a current item carries older ones onto the page, newest first', () => {
  // 09-09 is today, 08-11 is day 29, 08-10 is day 30: expired on its own,
  // but it rides along under a current item.
  assert.deepEqual(shown(['2026-08-10', '2026-09-09', '2026-08-11']),
    ['2026-09-09', '2026-08-11', '2026-08-10']);
});

test('future and invalid dates stay off the page', () => {
  assert.deepEqual(shown(['2026-09-10', '2026-08-40', '2026-09-09']), ['2026-09-09']);
});

test('the band shows at most NEWS_MAX_ITEMS', () => {
  assert.equal(vm.runInContext('NEWS_WINDOW_DAYS', context), 30);
  assert.equal(vm.runInContext('NEWS_MAX_ITEMS', context), 3);
  assert.deepEqual(shown(['2026-09-09', '2026-09-08', '2026-09-07', '2026-09-06']),
    ['2026-09-09', '2026-09-08', '2026-09-07']);
});

test('nothing current empties the home list without deleting history', () => {
  assert.deepEqual(shown(['2026-08-10', '2026-06-01']), []);
  assert.deepEqual(shown(['2026-09-10']), []);      // queued, not yet due
  assert.deepEqual(shown([]), []);
});


test('archive keeps all expired records while excluding future and invalid dates', () => {
  shown(['2026-09-07', '2025-01-02', '2024-06-25', '2023-12-20', '2026-12-28', 'bad'], new Date(2026, 11, 27));
  const dates = JSON.parse(vm.runInContext('JSON.stringify(publishedNews(new Date(2026, 11, 27)).map(n => n.date))', context));
  assert.deepEqual(dates, ['2026-09-07', '2025-01-02', '2024-06-25', '2023-12-20']);
  assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(currentNews(new Date(2026, 11, 27)))', context)), []);
});

test('news references reuse gallery photos and derive the event year, not the news date', () => {
  const link = context.newsGalleryLink({ date: '2026-12-27', gallery: { albumId: 'ebrc-home-2024', photoId: 'ebrc-home-2024-3' } });
  assert.equal(link.href, 'gallery.html?album=ebrc-home-2024&photo=ebrc-home-2024-3#2024');
  assert.equal(link.label.ko, '사진 3장');
  assert.equal(link.label.en, 'Photos · 3');
  for (const gallery of [undefined, {}, { albumId: 'missing' }, { albumId: 'ebrc-home-2024', photoId: 'missing' }])
    assert.equal(context.newsGalleryLink({ gallery }), null);
  assert.equal(context.newsGalleryLink({ gallery: { albumId: 'ebrc-home-2024' } }).href,
    'gallery.html?album=ebrc-home-2024#2024');
});

test('gallery target parsing rejects ambiguous albums and degrades an unknown photo to its album', () => {
  const target = context.galleryTarget('?album=ebrc-home-2024&photo=ebrc-home-2024-3&lang=ko');
  assert.equal(target.album.id, 'ebrc-home-2024');
  assert.equal(target.photo.id, 'ebrc-home-2024-3');
  assert.equal(target.year, 2024);
  assert.equal(context.galleryTarget('?album=ebrc-home-2024&photo=missing').photo, null);
  for (const search of ['', '?album=', '?photo=x', '?album=missing',
    '?album=ebrc-home-2024&album=cics-2022', '?album=ebrc-home-2024&photo=a&photo=b'])
    assert.equal(context.galleryTarget(search), null, search);
});

test('published gallery IDs, photo files and news references remain valid', () => {
  const data = vm.createContext({});
  for (const file of ['gallery', 'news']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../data/' + file + '.js'), 'utf8'), data);
  const { albums, news } = JSON.parse(vm.runInContext('JSON.stringify({albums:GALLERY,news:NEWS})', data));
  assert.equal(new Set(albums.map(a => a.id)).size, albums.length);
  for (const album of albums) {
    assert.match(album.id, /^[a-z0-9][a-z0-9-]*$/);
    assert.equal(new Set(album.photos.map(p => p.id)).size, album.photos.length);
    for (const photo of album.photos) {
      assert.match(photo.id, /^[a-z0-9][a-z0-9-]*$/);
      assert.ok(fs.existsSync(path.join(__dirname, '..', photo.src)), photo.src);
    }
  }
  for (const item of news) {
    assert.ok(context.newsDay(item.date), 'Valid news date');
    if (!item.gallery) continue;
    const album = albums.find(a => a.id === item.gallery.albumId);
    assert.ok(album && album.photos.length, 'Valid referenced album');
    if (item.gallery.photoId) assert.ok(album.photos.some(p => p.id === item.gallery.photoId), 'Valid referenced photo');
  }
});


test('news arrows consistently distinguish same-site and external destinations', () => {
  for (const href of ['gallery.html?album=a#2026', 'publications.html?q=paper', '#main',
    'https://icarlaboratory.github.io/news.html', '//icarlaboratory.github.io/news.html'])
    assert.equal(context.newsLinkArrow(href), '→', href);
  for (const href of ['https://www.sejong.ac.kr/news/people/faculty.do?mode=view&articleNo=892863',
    '//example.org/article']) assert.equal(context.newsLinkArrow(href), '↗', href);
  assert.equal(context.newsLinkArrow('https://['), '');
});
