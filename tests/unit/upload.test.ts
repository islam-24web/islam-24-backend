import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkUpload, cleanFileName, sniff } from '../../src/editorial/upload-policy.ts';

const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'latin1')] : p)));
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 0]);
const MP3 = bytes('ID3', [3, 0, 0, 0]);
const WAV = bytes('RIFF', [0, 0, 0, 0], 'WAVEfmt ');
const M4A = bytes([0, 0, 0, 0x20], 'ftypM4A ', [0, 0, 0, 0]);
const PDF = bytes('%PDF-1.7\n');
const VTT = bytes('WEBVTT\n\n');
const SVG = bytes('<svg xmlns="http://www.w3.org/2000/svg">');
const HTML = bytes('<!doctype html><script>');

test('accepts allowlisted files whose bytes, extension and MIME agree', () => {
  for (const [name, mime, head] of [
    ['a.png', 'image/png', PNG], ['b.mp3', 'audio/mpeg', MP3], ['c.wav', 'audio/wav', WAV],
    ['d.m4a', 'audio/mp4', M4A], ['e.pdf', 'application/pdf', PDF], ['f.vtt', 'text/vtt', VTT],
  ] as const) assert.equal(checkUpload({ name, mime, size: 100, head }).ok, true, name);
});

test('rejects SVG, HTML, polyglots, double extensions and mismatches', () => {
  const bad: [string, string, Uint8Array][] = [
    ['logo.svg', 'image/svg+xml', SVG],
    ['page.html', 'text/html', HTML],
    ['fake.png', 'image/png', HTML],          // bytes say HTML
    ['x.html.png', 'image/png', PNG],         // dangerous inner extension
    ['x.php.mp3', 'audio/mpeg', MP3],
    ['a.png', 'image/jpeg', PNG],             // MIME mismatch
    ['a.mp3', 'audio/mpeg', PNG],             // bytes mismatch
    ['noext', 'image/png', PNG],
    ['a.exe', 'application/octet-stream', bytes('MZ')],
  ];
  for (const [name, mime, head] of bad) assert.equal(checkUpload({ name, mime, size: 100, head }).ok, false, name);
});

test('enforces size caps and non-empty files', () => {
  assert.equal(checkUpload({ name: 'a.png', mime: 'image/png', size: 0, head: PNG }).ok, false);
  assert.equal(checkUpload({ name: 'a.png', mime: 'image/png', size: 16 * 1024 * 1024, head: PNG }).ok, false);
  assert.equal(checkUpload({ name: 'a.mp3', mime: 'audio/mpeg', size: 200 * 1024 * 1024, head: MP3 }).ok, true);
});

test('cleans control and bidi characters from file names', () => {
  assert.equal(cleanFileName('تسجيل‮3pm.png'), 'تسجيل3pm.png');
  assert.equal(cleanFileName('../../etc/passwd.png'), '..-..-etc-passwd.png');
  assert.equal(sniff(SVG), null);
});
