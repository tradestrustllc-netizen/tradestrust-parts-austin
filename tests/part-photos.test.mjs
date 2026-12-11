import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {photoFor} from '../dist/part-photos.mjs';

const site = new URL('../dist/', import.meta.url);
const {parts} = JSON.parse(readFileSync(new URL('catalog.json', site)));

test('every catalog model has a bundled WebP photo and a supplier source', () => {
  for (const part of parts) {
    const photo = photoFor(part);
    assert.ok(photo, part.model);
    assert.equal(new URL(photo.source).protocol, 'https:');
    const bytes = readFileSync(new URL(photo.url, site));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
});

test('an unknown part or a model or manufacturer mismatch cannot reuse a photo', () => {
  const part = parts[0];
  assert.equal(photoFor({...part, slug:'not-in-catalog'}), null);
  assert.equal(photoFor({...part, part_number:part.part_number+'A'}), null);
  assert.equal(photoFor({...part, manufacturer:'different manufacturer'}), null);
});
