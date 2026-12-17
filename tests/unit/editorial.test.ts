import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNED, populateFor } from '../../src/editorial/fields.ts';
import { canonicalize, revisionHash, stableStringify } from '../../src/editorial/canonical.ts';
import { afterWrite, canPublish, isOwner, stripClientReview } from '../../src/editorial/review-policy.ts';
import { passageSlug, searchTextFrom, blocksText, deriveFields } from '../../src/editorial/derive.ts';
import { targetCount, validateLoadedLinks } from '../../src/editorial/links.ts';

const PASSAGE = GOVERNED['api::quran-passage.quran-passage'];
const base = {
  id: 7, documentId: 'd1', surah: 2, ayahStart: 15, ayahEnd: 15, slug: '2-15', heading: 'عنوان تجريبي',
  arabicText: 'نص تجريبي', editorialNote: [{ type: 'paragraph', children: [{ type: 'text', text: 'ملاحظة' }] }],
  textEdition: { documentId: 'src-1', title: 'x' }, sources: [{ documentId: 'b' }, { documentId: 'a' }],
  links: [{ id: 99, relationType: 'recording', label: null, sectionId: null, targetAnchor: null, startSeconds: 20, audio: { documentId: 'au1' } }],
  seo: null, review: { status: 'approved', approvedRevisionHash: 'zzz' },
  createdAt: '2026-01-01', updatedAt: '2026-01-02', publishedAt: null, locale: null,
};

test('stableStringify sorts keys at every level', () => {
  assert.equal(stableStringify({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } }), '{"a":{"c":[3,{"e":0,"f":1}],"d":2},"b":1}');
});

test('revision hash ignores timestamps, ids, review and relation order', () => {
  const h1 = revisionHash(base, PASSAGE);
  const h2 = revisionHash({ ...base, id: 8, updatedAt: '2030-01-01', review: { status: 'draft' }, sources: [{ documentId: 'a' }, { documentId: 'b' }],
    links: [{ ...base.links[0], id: 1234 }] }, PASSAGE);
  assert.equal(h1, h2);
  assert.match(h1, /^[a-f0-9]{64}$/);
});

test('revision hash changes when verbatim text, a link target or a start time changes', () => {
  const h = revisionHash(base, PASSAGE);
  assert.notEqual(h, revisionHash({ ...base, arabicText: 'نص تجريبي آخر' }, PASSAGE));
  assert.notEqual(h, revisionHash({ ...base, links: [{ ...base.links[0], audio: { documentId: 'au2' } }] }, PASSAGE));
  assert.notEqual(h, revisionHash({ ...base, links: [{ ...base.links[0], startSeconds: 21 }] }, PASSAGE));
  assert.notEqual(h, revisionHash({ ...base, textEdition: { documentId: 'src-2' } }, PASSAGE));
});

test('canonical form has every governed field and no review/timestamps', () => {
  const c = canonicalize(base, PASSAGE);
  assert.ok(!('review' in c) && !('updatedAt' in c) && !('id' in c));
  assert.deepEqual(c.sources, ['a', 'b']);
  assert.equal(c.textEdition, 'src-1');
});

test('every governed type has a populate spec that includes review', () => {
  for (const [uid, spec] of Object.entries(GOVERNED)) {
    const p = populateFor(spec);
    assert.equal(p.review, true, uid);
    for (const r of Object.keys(spec.relations)) assert.ok(r in p, `${uid}.${r}`);
  }
});

test('owner check fails closed', () => {
  assert.equal(isOwner({ strategy: 'admin', email: 'Owner@Example.test ' }, ' owner@example.test'), true);
  assert.equal(isOwner({ strategy: 'admin', email: 'owner@example.test' }, undefined), false);
  assert.equal(isOwner({ strategy: 'admin', email: 'owner@example.test' }, ''), false);
  assert.equal(isOwner({ strategy: 'api-token', email: null }, 'owner@example.test'), false);
  assert.equal(isOwner({ strategy: 'admin', email: null }, 'owner@example.test'), false);
  assert.equal(isOwner({ strategy: null, email: 'owner@example.test' }, 'owner@example.test'), false);
  assert.equal(isOwner({ strategy: 'admin', email: 'editor@example.test' }, 'owner@example.test'), false);
});

test('client cannot set the approval hash, approver or time', () => {
  const data: Record<string, unknown> = { title: 't', review: { status: 'approved', approvedRevisionHash: 'forged', approvedBy: 'x', approvedAt: '2020-01-01' } };
  stripClientReview(data);
  assert.deepEqual(data.review, { status: 'approved' });
});

test('approval is bound to the revision; edits reset it; unchanged saves keep it', () => {
  const now = '2026-12-17T00:00:00.000Z';
  assert.deepEqual(afterWrite({ requestedApproval: true, actorIsOwner: true, actorEmail: 'O@x.test', stored: null, currentHash: 'h1', now }),
    { kind: 'approve', hash: 'h1', by: 'o@x.test', at: now });
  assert.deepEqual(afterWrite({ requestedApproval: false, actorIsOwner: false, actorEmail: null, stored: { status: 'approved', approvedRevisionHash: 'h1' }, currentHash: 'h2', now }), { kind: 'reset' });
  assert.deepEqual(afterWrite({ requestedApproval: false, actorIsOwner: true, actorEmail: 'o@x.test', stored: { status: 'approved', approvedRevisionHash: 'h1' }, currentHash: 'h2', now }), { kind: 'reset' });
  assert.deepEqual(afterWrite({ requestedApproval: false, actorIsOwner: false, actorEmail: null, stored: { status: 'approved', approvedRevisionHash: 'h1' }, currentHash: 'h1', now }), { kind: 'keep' });
  assert.deepEqual(afterWrite({ requestedApproval: true, actorIsOwner: false, actorEmail: 'e@x.test', stored: null, currentHash: 'h1', now }), { kind: 'keep' });
});

test('publish needs approval of the exact draft', () => {
  assert.equal(canPublish({ status: 'approved', approvedRevisionHash: 'h1' }, 'h1'), true);
  assert.equal(canPublish({ status: 'approved', approvedRevisionHash: 'h1' }, 'h2'), false);
  assert.equal(canPublish({ status: 'approved', approvedRevisionHash: null }, 'h1'), false);
  assert.equal(canPublish({ status: 'in_review', approvedRevisionHash: 'h1' }, 'h1'), false);
  assert.equal(canPublish(null, 'h1'), false);
});

test('passage slug is derived and validated', () => {
  assert.equal(passageSlug(2, 255, null), '2-255');
  assert.equal(passageSlug('2', '255', '257'), '2-255-257');
  assert.throws(() => passageSlug(115, 1, 1));
  assert.throws(() => passageSlug(2, 10, 9));
  assert.throws(() => passageSlug(2, 0, 1));
});

test('derived fields: YouTube id from input only; search text never from client', () => {
  const d: Record<string, unknown> = { youtubeInput: 'https://youtu.be/QAtest00001?t=4', searchText: 'forged' };
  deriveFields('api::video.video', d);
  assert.equal(d.youtubeId, 'QAtest00001');
  assert.ok(!('searchText' in d));
  const forged: Record<string, unknown> = { youtubeId: 'AAAAAAAAAAA' };
  deriveFields('api::video.video', forged);
  assert.ok(!('youtubeId' in forged));
  assert.throws(() => deriveFields('api::video.video', { youtubeInput: 'https://evil.test/watch?v=QAtest00001' }));
});

test('search text is normalised Arabic without marks', () => {
  assert.equal(searchTextFrom(['الْمَكْتَبَةُ', null, 'أمل']), 'المكتبه امل');
  assert.equal(blocksText([{ type: 'paragraph', children: [{ type: 'text', text: 'أ' }, { type: 'text', text: 'ب' }] }]), 'أ ب');
});

test('links: exactly one target; sections must exist; start time only for media', () => {
  assert.equal(targetCount({ passage: { connect: [{ documentId: 'x' }] }, audio: { connect: [] } }), 1);
  assert.equal(targetCount({ passage: 'x', audio: 'y' }), 2);
  const p = validateLoadedLinks([
    { passage: { documentId: 'p' }, sectionId: 'sec-1' },
    { passage: { documentId: 'p' }, audio: { documentId: 'a' } },
    { passage: { documentId: 'p' }, startSeconds: 4 },
    { passage: { documentId: 'p' }, sectionId: 'missing' },
    {},
  ], 'L', new Set(['sec-1']));
  assert.equal(p.length, 4);
});
