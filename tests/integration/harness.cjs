/* eslint-disable */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const WORK = process.env.HARNESS_WORK;
const ROOT = process.env.HARNESS_ROOT;
if (!WORK || !WORK.includes('tmp') && !WORK.includes('scratch')) throw new Error('refusing: HARNESS_WORK must be a temp dir');
if (process.env.DATABASE_URL) throw new Error('refusing: DATABASE_URL is set');

// Test-only config lives in the compiled temp copy, never in the repo.
const envDir = path.join(WORK, 'dist/config/env/test');
fs.mkdirSync(envDir, { recursive: true });
fs.writeFileSync(path.join(envDir, 'database.js'), `module.exports = () => ({ connection: { client: 'sqlite', connection: { filename: ${JSON.stringify(path.join(WORK, 'test.db'))} }, useNullAsDefault: true } });`);
fs.writeFileSync(path.join(envDir, 'plugins.js'), `module.exports = () => ({ upload: { config: { provider: 'local' } }, ckeditor5: { enabled: true } });`);

const OWNER = { state: { auth: { strategy: { name: 'admin' } }, user: { email: 'Owner@Example.test' } } };
const EDITOR = { state: { auth: { strategy: { name: 'admin' } }, user: { email: 'editor@example.test' } } };
const TOKEN = { state: { auth: { strategy: { name: 'api-token' } } } };

const results = [];
async function check(name, fn) {
  console.error('» ' + name);
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name, String(e && e.message || e).split('\n')[0]]); }
}
async function rejects(p, re) {
  let err = null;
  try { await p; } catch (e) { err = e; }
  assert.ok(err, 'expected an error');
  if (re) assert.match(String(err.message), re);
}

// Test-only shim: better-sqlite3 12.9 on Node 24 can crash when a Database
// object is garbage-collected before its prepared statements (dangling
// pointer in Statement::~Statement). Keeping the throwaway test databases
// referenced for the life of this short process avoids that ordering.
// Production uses Postgres; this shim is never loaded there.
{
  const bsPath = require.resolve('better-sqlite3', { paths: [ROOT] });
  const Orig = require(bsPath);
  const KEEP = [];
  function Pinned(...args) { const db = new Orig(...args); KEEP.push(db); return db; }
  Object.setPrototypeOf(Pinned, Orig);
  Pinned.prototype = Orig.prototype;
  require.cache[bsPath].exports = Pinned;
}

(async () => {
  const { createStrapi } = require(path.join(ROOT, 'node_modules/@strapi/strapi'));
  console.error('» loading strapi');
  const strapi = await createStrapi({ appDir: ROOT, distDir: path.join(WORK, 'dist') }).load();
  console.error('» loaded');
  const as = (ctx, fn) => strapi.requestContext.run(ctx, fn);
  const P = 'api::quran-passage.quran-passage';
  const S = 'api::reference-source.reference-source';
  const V = 'api::video.video';
  const N = 'api::divine-name.divine-name';
  const review = async (uid, documentId) =>
    (await strapi.documents(uid).findOne({ documentId, status: 'draft', populate: { review: true } })).review;

  let edition, passage;

  await check('owner approves a source; hash, approver and time are server-set', async () => {
    edition = await as(OWNER, () => strapi.documents(S).create({ data: { title: 'مصدر تجريبي ٠١', kind: 'mushaf_edition', review: { status: 'approved', approvedRevisionHash: 'forged', approvedBy: 'x' } } }));
    const r = await review(S, edition.documentId);
    assert.equal(r.status, 'approved');
    assert.match(r.approvedRevisionHash, /^[a-f0-9]{64}$/);
    assert.equal(r.approvedBy, 'owner@example.test');
    assert.ok(r.approvedAt);
  });

  await check('public API output hides private review fields', async () => {
    const doc = await strapi.documents(S).findOne({ documentId: edition.documentId, status: 'draft', populate: { review: true } });
    const out = await strapi.contentAPI.sanitize.output(doc, strapi.getModel(S), {});
    assert.deepEqual(Object.keys(out.review).filter((k) => k !== 'id').sort(), ['status']);
  });

  await check('editor cannot approve (owner only)', async () => {
    await rejects(as(EDITOR, () => strapi.documents(S).create({ data: { title: 'مصدر تجريبي ٠٢', review: { status: 'approved' } } })), /صاحب الموقع/);
  });

  await check('API token cannot approve', async () => {
    await rejects(as(TOKEN, () => strapi.documents(S).create({ data: { title: 'مصدر تجريبي ٠٣', review: { status: 'approved' } } })), /API/);
  });

  await check('no request context (script) cannot approve', async () => {
    await rejects(strapi.documents(S).create({ data: { title: 'مصدر تجريبي ٠٤', review: { status: 'approved' } } }));
  });

  await check('verbatim text without an edition cannot be approved', async () => {
    const d = await as(EDITOR, () => strapi.documents(P).create({ data: { surah: 3, ayahStart: 4, arabicText: 'نص تجريبي', review: { status: 'draft' } } }));
    await rejects(as(OWNER, () => strapi.documents(P).update({ documentId: d.documentId, data: { review: { status: 'approved' } } })), /طبعة/);
    assert.equal((await review(P, d.documentId)).status, 'in_review');
  });

  await check('passage slug derived; search text normalised', async () => {
    passage = await as(OWNER, () => strapi.documents(P).create({ data: {
      surah: 2, ayahStart: 15, slug: 'forged', heading: 'مَقطع تجريبي', arabicText: 'نَصٌّ تَجْرِيبِيٌّ', searchText: 'forged',
      textEdition: { connect: [{ documentId: edition.documentId }] }, review: { status: 'approved' } } }));
    const d = await strapi.documents(P).findOne({ documentId: passage.documentId, status: 'draft' });
    assert.equal(d.slug, '2-15');
    assert.ok(d.searchText.includes('نص تجريبي'));
    assert.equal((await review(P, passage.documentId)).status, 'approved');
  });

  await check('duplicate passage reference is refused', async () => {
    await rejects(as(EDITOR, () => strapi.documents(P).create({ data: { surah: 2, ayahStart: 15 } })), /الموضع نفسه/);
  });

  await check('approved revision publishes', async () => {
    await strapi.documents(P).publish({ documentId: passage.documentId });
    const pub = await strapi.documents(P).findOne({ documentId: passage.documentId, status: 'published' });
    assert.ok(pub && pub.publishedAt);
  });

  await check('editing after approval resets to in_review and blocks publish', async () => {
    await as(EDITOR, () => strapi.documents(P).update({ documentId: passage.documentId, data: { arabicText: 'نص تجريبي معدّل', review: { status: 'approved' } } }));
    const r = await review(P, passage.documentId);
    assert.equal(r.status, 'in_review');
    assert.equal(r.approvedRevisionHash, null);
    await rejects(strapi.documents(P).publish({ documentId: passage.documentId }), /اعتماد/);
  });

  await check('content-manager bulk publish goes through the same gate', async () => {
    const dm = strapi.plugin('content-manager').service('document-manager');
    await rejects(dm.publishMany(P, [passage.documentId]), /اعتماد/);
  });

  await check('discardDraft restores the approved published revision', async () => {
    await strapi.documents(P).discardDraft({ documentId: passage.documentId });
    const r = await review(P, passage.documentId);
    assert.equal(r.status, 'approved');
    await strapi.documents(P).publish({ documentId: passage.documentId }); // hash matches again
  });

  await check('create with status=published but unapproved stays draft-only', async () => {
    await rejects(as(EDITOR, () => strapi.documents(S).create({ data: { title: 'مصدر تجريبي ٠٥' }, status: 'published' })), /اعتماد/);
    const list = await strapi.documents(S).findMany({ filters: { title: 'مصدر تجريبي ٠٥' }, status: 'published' });
    assert.equal(list.length, 0);
  });

  await check('clone of an approved source is reset to in_review', async () => {
    const c = await as(EDITOR, () => strapi.documents(S).clone({ documentId: edition.documentId, data: { title: 'مصدر تجريبي ٠١ نسخة' } }));
    const id = c.documentId ?? c.entries?.[0]?.documentId;
    assert.equal((await review(S, id)).status, 'in_review');
  });

  await check('YouTube: invalid host refused, valid URL → id', async () => {
    await rejects(as(EDITOR, () => strapi.documents(V).create({ data: { title: 'فيديو تجريبي', youtubeInput: 'https://youtube.com.evil.test/watch?v=QAtest00001' } })), /يوتيوب/);
    const v = await as(EDITOR, () => strapi.documents(V).create({ data: { title: 'فيديو تجريبي', youtubeInput: 'https://youtu.be/QAtest00001', youtubeId: 'AAAAAAAAAAA' } }));
    const d = await strapi.documents(V).findOne({ documentId: v.documentId, status: 'draft' });
    assert.equal(d.youtubeId, 'QAtest00001');
  });

  await check('legacy Name: publish allowed without approval; bad margin section blocks approval', async () => {
    const n = await as(EDITOR, () => strapi.documents(N).create({ data: {
      number: 1, arabic: 'اسم تجريبي ٠١', transliteration: 'qa-01', slug: 'qa-name-01',
      sections: [{ anchor: 'sec-1', heading: 'قسم تجريبي' }],
      marginLinks: [{ relationType: 'direct_occurrence', sectionId: 'missing', passage: { connect: [{ documentId: passage.documentId }] } }],
    } }));
    await strapi.documents(N).publish({ documentId: n.documentId });
    await rejects(as(OWNER, () => strapi.documents(N).update({ documentId: n.documentId, data: { review: { status: 'approved' } } })), /غير موجود/);
  });

  await check('owner email unset → approval refused (fails closed)', async () => {
    const saved = process.env.EDITORIAL_OWNER_EMAIL;
    delete process.env.EDITORIAL_OWNER_EMAIL;
    try {
      await rejects(as(OWNER, () => strapi.documents(S).create({ data: { title: 'مصدر تجريبي ٠٦', review: { status: 'approved' } } })), /صاحب الموقع/);
    } finally { process.env.EDITORIAL_OWNER_EMAIL = saved; }
  });

  await check('upload: SVG and disguised HTML refused before the provider', async () => {
    const up = strapi.plugin('upload').service('upload');
    const svg = path.join(WORK, 'logo.svg');
    fs.writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    await rejects(up.upload({ data: {}, files: { filepath: svg, originalFilename: 'logo.svg', mimetype: 'image/svg+xml', size: 45 } }), /غير مسموح/);
    const fake = path.join(WORK, 'fake.png');
    fs.writeFileSync(fake, '<!doctype html><script>alert(1)</script>');
    await rejects(up.upload({ data: {}, files: { filepath: fake, originalFilename: 'fake.png', mimetype: 'image/png', size: 40 } }), /لا يطابق/);
  });

  await strapi.destroy();
  for (const r of results) console.log(r.join(' | '));
  const failed = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('HARNESS ERROR', e && e.stack || e); process.exit(2); });
