/**
 * Exercises the Document Service middleware glue against an in-memory fake
 * of the parts of Strapi it uses (documents(), db.query(), requestContext).
 * The real-Strapi harness (tests/integration) covers the same cases once it
 * can run; see docs for why it is currently blocked locally.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { editorialMiddleware } from '../../src/editorial/middleware.ts';

type Doc = Record<string, any>;
function fakeStrapi() {
  const als = new AsyncLocalStorage<any>();
  const drafts = new Map<string, Map<string, Doc>>();
  const published = new Map<string, Map<string, Doc>>();
  let seq = 0;
  const table = (m: Map<string, Map<string, Doc>>, uid: string) => (m.get(uid) ?? m.set(uid, new Map()).get(uid)!);
  const clone = (d: Doc) => structuredClone(d);
  const strapi: any = {
    requestContext: { run: (s: any, fn: any) => als.run(s, fn), get: () => als.getStore() },
    db: {
      query: (uid: string) => ({
        update: async ({ where, data }: any) => {
          if (uid === 'editorial.review') {
            for (const t of drafts.values()) for (const d of t.values()) if (d.review?.id === where.id) Object.assign(d.review, data);
            return;
          }
          for (const d of table(drafts, uid).values()) if (d.id === where.id) Object.assign(d, data);
        },
      }),
    },
  };
  let mw: any;
  const raw = (uid: string) => ({
    findOne: async ({ documentId, status }: any) => {
      const d = table(status === 'published' ? published : drafts, uid).get(documentId);
      return d ? clone(d) : null;
    },
    findFirst: async ({ filters }: any) => {
      for (const d of table(drafts, uid).values()) {
        if (filters.slug && d.slug !== filters.slug) continue;
        if (filters.documentId?.$ne && d.documentId === filters.documentId.$ne) continue;
        return clone(d);
      }
      return null;
    },
    findMany: async () => [...table(drafts, uid).values()].map(clone),
    create: async ({ data }: any) => {
      const documentId = `doc${++seq}`;
      const doc = { id: ++seq, documentId, ...clone(data) };
      if (data.review) doc.review = { id: ++seq, ...data.review };
      table(drafts, uid).set(documentId, doc);
      return clone(doc);
    },
    update: async ({ documentId, data }: any) => {
      const d = table(drafts, uid).get(documentId)!;
      const { review, ...rest } = data;
      Object.assign(d, clone(rest));
      if (review) d.review = { ...(d.review ?? { id: ++seq }), ...review };
      return clone(d);
    },
    clone: async ({ documentId, data }: any) => {
      const src = table(drafts, uid).get(documentId)!;
      const nd = { ...clone(src), ...clone(data), documentId: `doc${++seq}`, id: ++seq, review: src.review ? { ...clone(src.review), id: ++seq } : undefined };
      table(drafts, uid).set(nd.documentId, nd);
      return { documentId: nd.documentId };
    },
    publish: async ({ documentId }: any) => {
      table(published, uid).set(documentId, clone(table(drafts, uid).get(documentId)!));
      return { documentId };
    },
  });
  strapi.documents = (uid: string) => {
    const r: any = raw(uid);
    const wrap = (action: string) => (params: any = {}) => mw({ uid, action, params }, () => r[action](params));
    return { findOne: r.findOne, findFirst: r.findFirst, findMany: r.findMany, create: wrap('create'), update: wrap('update'), clone: wrap('clone'), publish: wrap('publish') };
  };
  mw = editorialMiddleware(strapi);
  return { strapi, drafts, published, as: (ctx: any, fn: () => Promise<any>) => als.run(ctx, fn) };
}

const OWNER = { state: { auth: { strategy: { name: 'admin' } }, user: { email: 'owner@example.test' } } };
const EDITOR = { state: { auth: { strategy: { name: 'admin' } }, user: { email: 'editor@example.test' } } };
const TOKEN = { state: { auth: { strategy: { name: 'api-token' } } } };
const S = 'api::reference-source.reference-source';
const P = 'api::quran-passage.quran-passage';
const V = 'api::video.video';
process.env.EDITORIAL_OWNER_EMAIL = 'Owner@Example.test';

test('owner approval binds to the revision; forged fields stripped', async () => {
  const { strapi, as, drafts } = fakeStrapi();
  const d = await as(OWNER, () => strapi.documents(S).create({ data: { title: 'مصدر ٠١', review: { status: 'approved', approvedRevisionHash: 'forged', approvedBy: 'x' } } }));
  const r = drafts.get(S)!.get(d.documentId)!.review;
  assert.equal(r.status, 'approved');
  assert.match(r.approvedRevisionHash, /^[a-f0-9]{64}$/);
  assert.equal(r.approvedBy, 'owner@example.test');
});

test('editor, API token and scripts cannot approve', async () => {
  const { strapi, as } = fakeStrapi();
  await assert.rejects(as(EDITOR, () => strapi.documents(S).create({ data: { title: 'x', review: { status: 'approved' } } })), /صاحب الموقع/);
  await assert.rejects(as(TOKEN, () => strapi.documents(S).create({ data: { title: 'x', review: { status: 'approved' } } })), /API/);
  await assert.rejects(strapi.documents(S).create({ data: { title: 'x', review: { status: 'approved' } } }));
});

test('edit after approval resets and blocks publish; unchanged save keeps approval', async () => {
  const { strapi, as, drafts } = fakeStrapi();
  const d = await as(OWNER, () => strapi.documents(S).create({ data: { title: 'مصدر', review: { status: 'approved' } } }));
  await as(EDITOR, () => strapi.documents(S).update({ documentId: d.documentId, data: { title: 'مصدر', review: { status: 'approved' } } }));
  assert.equal(drafts.get(S)!.get(d.documentId)!.review.status, 'approved');
  await strapi.documents(S).publish({ documentId: d.documentId });
  await as(EDITOR, () => strapi.documents(S).update({ documentId: d.documentId, data: { title: 'مصدر معدّل', review: { status: 'approved' } } }));
  assert.equal(drafts.get(S)!.get(d.documentId)!.review.status, 'in_review');
  await assert.rejects(strapi.documents(S).publish({ documentId: d.documentId }), /اعتماد/);
});

test('status=published on write is saved as draft and gated', async () => {
  const { strapi, as, published } = fakeStrapi();
  await assert.rejects(as(EDITOR, () => strapi.documents(S).create({ data: { title: 'x' }, status: 'published' })), /اعتماد/);
  assert.equal(published.get(S)?.size ?? 0, 0);
  const ok = await as(OWNER, () => strapi.documents(S).create({ data: { title: 'y', review: { status: 'approved' } }, status: 'published' }));
  assert.ok(published.get(S)!.get(ok.documentId));
});

test('clone of approved content is reset', async () => {
  const { strapi, as, drafts } = fakeStrapi();
  const d = await as(OWNER, () => strapi.documents(S).create({ data: { title: 'مصدر', review: { status: 'approved' } } }));
  const c = await as(EDITOR, () => strapi.documents(S).clone({ documentId: d.documentId, data: { title: 'نسخة' } }));
  assert.equal(drafts.get(S)!.get(c.documentId)!.review.status, 'in_review');
});

test('passage: slug derived, duplicates refused, text needs an edition before approval', async () => {
  const { strapi, as, drafts } = fakeStrapi();
  const p = await as(EDITOR, () => strapi.documents(P).create({ data: { surah: 2, ayahStart: 15, slug: 'forged', searchText: 'forged', heading: 'مَقطع', review: { status: 'draft' } } }));
  const row = drafts.get(P)!.get(p.documentId)!;
  assert.equal(row.slug, '2-15');
  assert.equal(row.searchText, 'مقطع');
  await assert.rejects(as(EDITOR, () => strapi.documents(P).create({ data: { surah: 2, ayahStart: 15 } })), /الموضع نفسه/);
  await as(EDITOR, () => strapi.documents(P).update({ documentId: p.documentId, data: { arabicText: 'نص' } }));
  await assert.rejects(as(OWNER, () => strapi.documents(P).update({ documentId: p.documentId, data: { review: { status: 'approved' } } })), /طبعة/);
  assert.equal(drafts.get(P)!.get(p.documentId)!.review.status, 'in_review');
  await assert.rejects(as(EDITOR, () => strapi.documents(P).clone({ documentId: p.documentId, data: {} })), /لا يُنسخ/);
});

test('video: YouTube id derived from input only', async () => {
  const { strapi, as, drafts } = fakeStrapi();
  await assert.rejects(as(EDITOR, () => strapi.documents(V).create({ data: { title: 'v', youtubeInput: 'https://evil.test/watch?v=QAtest00001' } })), /يوتيوب/);
  const v = await as(EDITOR, () => strapi.documents(V).create({ data: { title: 'v', youtubeInput: 'https://youtu.be/QAtest00001', youtubeId: 'AAAAAAAAAAA' } }));
  assert.equal(drafts.get(V)!.get(v.documentId)!.youtubeId, 'QAtest00001');
  await as(EDITOR, () => strapi.documents(V).update({ documentId: v.documentId, data: { youtubeId: 'BBBBBBBBBBB' } }));
  assert.equal(drafts.get(V)!.get(v.documentId)!.youtubeId, 'QAtest00001');
});

test('owner email unset → fails closed', async () => {
  const { strapi, as } = fakeStrapi();
  const saved = process.env.EDITORIAL_OWNER_EMAIL;
  delete process.env.EDITORIAL_OWNER_EMAIL;
  try { await assert.rejects(as(OWNER, () => strapi.documents(S).create({ data: { title: 'x', review: { status: 'approved' } } })), /صاحب الموقع/); }
  finally { process.env.EDITORIAL_OWNER_EMAIL = saved; }
});

test('legacy Name written with status=published: draft is reset before publishing', async () => {
  const { strapi, as, published } = fakeStrapi();
  const N = 'api::divine-name.divine-name';
  const n = await as(OWNER, () => strapi.documents(N).create({ data: { arabic: 'اسم', slug: 'qa-n', review: { status: 'approved' } }, status: 'published' }));
  assert.equal(published.get(N)!.get(n.documentId)!.review.status, 'approved');
  await as(EDITOR, () => strapi.documents(N).update({ documentId: n.documentId, data: { arabic: 'اسم معدّل', review: { status: 'approved' } }, status: 'published' }));
  const pub = published.get(N)!.get(n.documentId)!;
  assert.equal(pub.arabic, 'اسم معدّل');
  assert.equal(pub.review.status, 'in_review');
  assert.equal(pub.review.approvedRevisionHash, null);
});

test('legacy Name: owner approval with a broken margin link is refused before publishing', async () => {
  const { strapi, as, published } = fakeStrapi();
  const N = 'api::divine-name.divine-name';
  await assert.rejects(as(OWNER, () => strapi.documents(N).create({ data: {
    arabic: 'اسم', slug: 'qa-n2', sections: [{ anchor: 'sec-1' }],
    marginLinks: [{ relationType: 'source', sectionId: 'missing', source: { documentId: 'x' } }],
    review: { status: 'approved' } }, status: 'published' })));
  assert.equal(published.get(N)?.size ?? 0, 0);
});
