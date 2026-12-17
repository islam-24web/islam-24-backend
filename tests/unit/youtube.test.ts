import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseYouTubeInput } from '../../src/editorial/youtube.ts';

test('backend YouTube parser: exact host allowlist and ID validation', () => {
  assert.equal(parseYouTubeInput('https://www.youtube.com/watch?v=QAtest00001'), 'QAtest00001');
  assert.equal(parseYouTubeInput('https://youtu.be/QAtest00001'), 'QAtest00001');
  assert.equal(parseYouTubeInput('QAtest00001'), 'QAtest00001');
  assert.equal(parseYouTubeInput('https://youtube.com.evil.test/watch?v=QAtest00001'), null);
  assert.equal(parseYouTubeInput('https://user:pw@youtube.com/watch?v=QAtest00001'), null);
  assert.equal(parseYouTubeInput('https://www.youtube.com/watch?v=short'), null);
  assert.equal(parseYouTubeInput('javascript:alert(1)'), null);
});
