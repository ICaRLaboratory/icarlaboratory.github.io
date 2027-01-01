// Asset-only checks: Node stdlib, with no Pillow or browser dependency.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const thumbDir = 'assets/img/gallery/thumbnails';
function loadData(file, name) {
  return JSON.parse(vm.runInNewContext(
    readFileSync(join(root, file), 'utf8') + `\nJSON.stringify(${name});`,
    Object.create(null), { timeout: 1000 },
  ));
}
const gallery = loadData('data/gallery.js', 'GALLERY');
const thumbnails = loadData('data/gallery-thumbnails.js', 'GALLERY_THUMBNAILS');
const sources = [...new Set(gallery.flatMap(album => album.photos.map(photo => photo.src)))];

// Walk both JPEG headers and progressive scan boundaries. APP/COM segments
// after the first scan must not escape the metadata check. Pixel decoding is
// checked by Pillow in the generator; this independently checks on-disk framing.
function jpegInfo(data, name, preview = false) {
  assert.equal(data.readUInt16BE(0), 0xffd8, `${name}: JPEG SOI`);
  let offset = 2;
  let dimensions;
  let ended = false;
  let scans = 0;
  const sof = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
    0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  while (offset < data.length) {
    assert.equal(data[offset], 0xff, `${name}: marker at ${offset}`);
    while (data[offset] === 0xff) offset++;
    const marker = data[offset++];
    if (marker === 0xd9) {
      assert.equal(offset, data.length, `${name}: no trailing data`);
      ended = true;
      break;
    }
    assert.notEqual(marker, 0x00, `${name}: unexpected byte stuffing`);
    assert.notEqual(marker, 0xd8, `${name}: duplicate SOI`);
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    assert.ok(offset + 2 <= data.length, `${name}: segment length present`);
    const length = data.readUInt16BE(offset);
    assert.ok(length >= 2 && offset + length <= data.length, `${name}: complete segment`);
    const payload = data.subarray(offset + 2, offset + length);
    if (sof.has(marker)) {
      assert.equal(dimensions, undefined, `${name}: one image frame`);
      assert.ok(payload.length >= 6, `${name}: complete frame header`);
      dimensions = { width: payload.readUInt16BE(3), height: payload.readUInt16BE(1) };
      assert.ok(dimensions.width > 0 && dimensions.height > 0, `${name}: positive dimensions`);
    }
    if (preview && marker >= 0xe0 && marker <= 0xef) {
      assert.equal(marker, 0xe0, `${name}: no EXIF/GPS, ICC, XMP or IPTC APP segment`);
      assert.equal(payload.subarray(0, 5).toString('ascii'), 'JFIF\0', `${name}: only basic JFIF`);
      assert.equal(payload.length, 14, `${name}: no embedded JFIF thumbnail or extra data`);
    }
    if (preview) assert.notEqual(marker, 0xfe, `${name}: no JPEG comment`);
    offset += length;
    if (marker === 0xda) {
      scans++;
      while (offset < data.length) {
        if (data[offset++] !== 0xff) continue;
        const start = offset - 1;
        while (data[offset] === 0xff) offset++;
        const next = data[offset];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          offset++;
          continue;
        }
        offset = start;
        break;
      }
    }
  }
  assert.ok(ended && dimensions && scans, `${name}: complete JPEG frame and scan`);
  return { ...dimensions, bytes: data.length };
}

function photoInfo(src, preview = false) {
  assert.match(src, preview
    ? /^assets\/img\/gallery\/thumbnails\/[A-Za-z0-9][A-Za-z0-9._-]*\.jpg$/
    : /^assets\/img\/gallery\/[A-Za-z0-9][A-Za-z0-9._-]*\.jpg$/);
  let path = root;
  for (const part of src.split('/')) {
    path = join(path, part);
    assert.equal(lstatSync(path).isSymbolicLink(), false, `${src}: public files, not symlinks`);
  }
  return jpegInfo(readFileSync(path), src, preview);
}

test('thumbnail manifest covers only public GALLERY sources in gallery order', () => {
  assert.ok(sources.length > 0);
  assert.deepEqual(Object.keys(thumbnails), sources);
});

test('preview widths are ordered, distinct, capped and preserve the full aspect ratio', () => {
  for (const src of sources) {
    const original = photoInfo(src);
    const variants = thumbnails[src];
    const widths = [...new Set([480, 960].map(width => Math.min(width, original.width)))];
    assert.deepEqual(variants.map(variant => variant.width), widths, src);
    for (const variant of variants) {
      assert.deepEqual(Object.keys(variant).sort(), ['height', 'src', 'width'], src);
      assert.equal(variant.src, `${thumbDir}/${basename(src, '.jpg')}-${variant.width}.jpg`);
      const actual = photoInfo(variant.src, true);
      assert.equal(actual.width, variant.width, variant.src);
      assert.equal(actual.height, variant.height, variant.src);
      assert.equal(actual.height, Math.max(1, Math.round(original.height * actual.width / original.width)),
        `${variant.src}: aspect ratio rounded to the nearest pixel`);
      assert.ok(actual.width <= original.width && actual.height <= original.height,
        `${variant.src}: no upscaling`);
    }
  }
});

test('every thumbnail is declared and there are no missing or stale output files', () => {
  const declared = Object.values(thumbnails).flat().map(variant => basename(variant.src));
  assert.equal(new Set(declared).size, declared.length);
  assert.deepEqual(readdirSync(join(root, thumbDir)).sort(), declared.sort());
});

test('small and large candidate sets reduce the full-size photo payload', (t) => {
  const totals = { fullSize: 0, smallest: 0, largest: 0, allPreviews: 0 };
  for (const src of sources) {
    totals.fullSize += photoInfo(src).bytes;
    const sizes = thumbnails[src].map(variant => photoInfo(variant.src, true).bytes);
    totals.smallest += sizes[0];
    totals.largest += sizes.at(-1);
    totals.allPreviews += sizes.reduce((sum, bytes) => sum + bytes, 0);
  }
  assert.ok(totals.smallest < totals.fullSize / 2, 'small previews save at least half the photo bytes');
  assert.ok(totals.largest < totals.fullSize, 'large previews remain smaller than full-size photos');
  t.diagnostic(`Static JPEG byte totals (not a browser transfer measurement): ${JSON.stringify(totals)}`);
});
