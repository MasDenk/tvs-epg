import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { inspectGuide, normalizeCountries } from '../scripts/build.mjs';

test('normalizeCountries membersihkan dan menolak nama aneh', () => {
  assert.deepEqual(normalizeCountries([' Indonesia ', 'indonesia', 'malaysia']), ['indonesia', 'malaysia']);
  assert.throws(() => normalizeCountries(['../indonesia']));
  assert.throws(() => normalizeCountries([]));
});

test('inspectGuide menghitung channel dan acara XMLTV', () => {
  const xml = '<?xml version="1.0"?><tv><channel id="ANTV.id"><display-name>ANTV</display-name></channel>'
    + '<programme channel="ANTV.id" start="20261224060000 +0700" stop="20261224070000 +0700"><title>Acara</title></programme></tv>';
  const info = inspectGuide(gzipSync(xml), 'indonesia');
  assert.equal(info.channels, 1);
  assert.equal(info.programmes, 1);
  assert.throws(() => inspectGuide(Buffer.from('<html>bukan gzip</html>'), 'indonesia'));
  assert.throws(() => inspectGuide(gzipSync('<html>bukan xmltv</html>'), 'indonesia'));
});
