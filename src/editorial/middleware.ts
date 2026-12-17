/**
 * Document Service middleware: one server-side publication policy for every
 * write path (admin panel, Content API, scripts, bulk actions, releases).
 *
 * create / update / clone:
 *   - client-supplied review hash/approver/time are stripped
 *   - derived fields are recomputed (passage slug, YouTube id, search text)
 *   - a transition to "approved" is allowed only for the owner (R2) and is
 *     bound to the exact revision hash (R1/R3); later edits reset it
 *   - a write that asks to publish directly (status: 'published') is turned
 *     into "save draft, then publish through the same gate"
 * publish (new types only): requires approval of the exact draft revision.
 */
import { errors } from '@strapi/utils';
import { GOVERNED, populateFor, type GovernedSpec } from './fields';
import { revisionHash } from './canonical';
import { afterWrite, canPublish, isOwner, MESSAGES, stripClientReview, type Actor, type StoredReview } from './review-policy';
import { EditorialValidationError, passageSlug, searchTextForDoc } from './derive';
import { parseYouTubeInput } from './youtube';
import { assertNoProblems, validateLoadedLinks } from './links';

type Obj = Record<string, any>;
type Ctx = { uid: string; action: string; params: Obj };

const PASSAGE = 'api::quran-passage.quran-passage';
const VIDEO = 'api::video.video';
const NAME = 'api::divine-name.divine-name';

function actorFrom(strapi: any): Actor {
  const ctx = strapi.requestContext?.get?.();
  const strategy: string | null = ctx?.state?.auth?.strategy?.name ?? null;
  const email: string | null = strategy === 'admin' ? (ctx?.state?.user?.email ?? null) : null;
  return { strategy, email };
}

function appError(_strapi: any, message: string): Error {
  // ApplicationError → 400 with this message in the admin panel / API.
  return new errors.ApplicationError(message);
}

async function loadDraft(strapi: any, uid: string, documentId: string, spec: GovernedSpec): Promise<Obj | null> {
  return strapi.documents(uid).findOne({ documentId, status: 'draft', populate: populateFor(spec) });
}

async function writeReview(strapi: any, reviewId: number | undefined, data: Obj) {
  if (!reviewId) return;
  await strapi.db.query('editorial.review').update({ where: { id: reviewId }, data });
}

async function writeDerivedOnDraft(strapi: any, uid: string, draft: Obj) {
  const data: Obj = {};
  const search = searchTextForDoc(uid, draft);
  if (search !== null && search !== draft.searchText) data.searchText = search;
  if (Object.keys(data).length) await strapi.db.query(uid).update({ where: { id: draft.id }, data });
}

function linkProblems(uid: string, draft: Obj): string[] {
  const problems: string[] = [];
  if (uid === NAME) {
    const anchors = new Set<string>((draft.sections ?? []).map((s: Obj) => s.anchor).filter(Boolean));
    if (anchors.size !== (draft.sections ?? []).length) problems.push('معرّفات الأقسام يجب أن تكون فريدة وغير فارغة.');
    problems.push(...validateLoadedLinks(draft.marginLinks ?? [], 'رابط الهامش', anchors));
    if (draft.nextStep) problems.push(...validateLoadedLinks([draft.nextStep], 'الخطوة التالية'));
  }
  if (Array.isArray(draft.links)) problems.push(...validateLoadedLinks(draft.links, 'رابط'));
  if (Array.isArray(draft.steps)) problems.push(...validateLoadedLinks(draft.steps, 'خطوة'));
  if (Array.isArray(draft.sequence)) problems.push(...validateLoadedLinks(draft.sequence, 'التسلسل'));
  if (draft.startingPoint) problems.push(...validateLoadedLinks([draft.startingPoint], 'نقطة البداية'));
  if (uid === PASSAGE && draft.arabicText && !draft.textEdition) problems.push('النص القرآني يحتاج طبعة نص (textEdition) قبل الاعتماد.');
  return problems;
}

/** Pre-write: strip, derive, validate cheap invariants. Returns the stored review (if any). */
async function beforeWrite(strapi: any, c: Ctx, spec: GovernedSpec, actor: Actor): Promise<{ requestedApproval: boolean }> {
  const data: Obj = (c.params.data ??= {});
  stripClientReview(data);
  delete data.searchText;

  let stored: StoredReview | null = null;
  const docId = typeof c.params.documentId === 'string' ? c.params.documentId : null;
  let existing: Obj | null = null;
  if (docId && (c.action === 'update' || c.action === 'clone')) {
    existing = await strapi.documents(c.uid).findOne({ documentId: docId, status: 'draft', populate: { review: true } });
    stored = existing?.review ?? null;
  }

  const incoming = data.review && typeof data.review === 'object' ? data.review.status : undefined;
  const requestedApproval = incoming === 'approved' && (c.action === 'clone' || stored?.status !== 'approved');
  if (requestedApproval && !isOwner(actor, process.env.EDITORIAL_OWNER_EMAIL)) {
    throw appError(strapi, actor.strategy === 'admin' ? MESSAGES.ownerOnly : MESSAGES.tokenApproval);
  }

  if (c.uid === VIDEO) {
    if ('youtubeInput' in data) {
      const id = parseYouTubeInput(data.youtubeInput);
      if (!id) throw appError(strapi, 'رابط يوتيوب غير مقبول. الصق رابط الفيديو من youtube.com أو youtu.be.');
      data.youtubeId = id;
    } else {
      delete data.youtubeId;
    }
  }

  if (c.uid === PASSAGE) {
    delete data.slug;
    if (c.action === 'clone' && !('surah' in data || 'ayahStart' in data || 'ayahEnd' in data)) {
      throw appError(strapi, 'لا يُنسخ مقطع قرآني كما هو؛ أنشئ مقطعًا جديدًا بموضعه.');
    }
    const prev = existing ?? (docId ? await strapi.documents(c.uid).findOne({ documentId: docId, status: 'draft' }) : null);
    const surah = data.surah ?? prev?.surah;
    const start = data.ayahStart ?? prev?.ayahStart;
    const end = 'ayahEnd' in data ? data.ayahEnd : prev?.ayahEnd;
    if (surah !== undefined && start !== undefined) {
      let slug: string;
      try { slug = passageSlug(surah, start, end); } catch (e) { throw appError(strapi, (e as Error).message); }
      const clash = await strapi.documents(c.uid).findFirst({ filters: { slug, ...(docId && c.action !== 'clone' ? { documentId: { $ne: docId } } : {}) }, status: 'draft' });
      if (clash) throw appError(strapi, `يوجد مقطع آخر بالموضع نفسه (${slug}).`);
      data.slug = slug;
    }
  }
  return { requestedApproval };
}

async function afterWriteStep(strapi: any, c: Ctx, spec: GovernedSpec, actor: Actor, documentId: string, requestedApproval: boolean) {
  const draft = await loadDraft(strapi, c.uid, documentId, spec);
  if (!draft) return;
  await writeDerivedOnDraft(strapi, c.uid, draft);
  const hash = revisionHash(draft, spec);
  const stored: StoredReview | null = draft.review ?? null;
  const owner = isOwner(actor, process.env.EDITORIAL_OWNER_EMAIL);

  if (requestedApproval && owner) {
    const problems = linkProblems(c.uid, draft);
    if (problems.length) {
      await writeReview(strapi, draft.review?.id, { status: 'in_review', approvedRevisionHash: null, approvedBy: null, approvedAt: null });
      throw appError(strapi, `لم يُعتمد المحتوى:\n${problems.join('\n')}`);
    }
  }
  const decision = c.action === 'clone' && !requestedApproval && stored?.status === 'approved'
    ? { kind: 'reset' as const }
    : afterWrite({ requestedApproval, actorIsOwner: owner, actorEmail: actor.email, stored, currentHash: hash, now: new Date().toISOString() });
  if (decision.kind === 'approve') {
    await writeReview(strapi, draft.review?.id, { status: 'approved', approvedRevisionHash: decision.hash, approvedBy: decision.by, approvedAt: decision.at });
  } else if (decision.kind === 'reset') {
    await writeReview(strapi, draft.review?.id, { status: 'in_review', approvedRevisionHash: null, approvedBy: null, approvedAt: null });
  }
}

async function assertPublishable(strapi: any, uid: string, spec: GovernedSpec, params: Obj) {
  const ids: string[] = typeof params.documentId === 'string'
    ? [params.documentId]
    : (await strapi.documents(uid).findMany({ filters: params.filters ?? (params.documentId ? { documentId: params.documentId } : {}), status: 'draft', fields: ['documentId'] }))
        .map((d: Obj) => d.documentId);
  for (const id of ids) {
    const draft = await loadDraft(strapi, uid, id, spec);
    if (!draft) continue;
    if (!canPublish(draft.review ?? null, revisionHash(draft, spec))) throw appError(strapi, MESSAGES.notApproved);
    assertNoProblemsAsApp(strapi, linkProblems(uid, draft));
  }
}

function assertNoProblemsAsApp(strapi: any, problems: string[]) {
  try { assertNoProblems(problems); } catch (e) {
    if (e instanceof EditorialValidationError) throw appError(strapi, e.message);
    throw e;
  }
}

export function editorialMiddleware(strapi: any) {
  return async (context: Ctx, next: () => Promise<any>) => {
    const spec = GOVERNED[context.uid];
    if (!spec) return next();
    const { action } = context;

    if (action === 'publish') {
      if (!spec.legacy) await assertPublishable(strapi, context.uid, spec, context.params ?? {});
      return next();
    }
    if (action !== 'create' && action !== 'update' && action !== 'clone') return next();

    const actor = actorFrom(strapi);
    // Every governed type saves the draft first, so derivation, review reset and
    // link checks finish before anything is published (legacy types included).
    const wantsPublish = context.params?.status === 'published';
    if (wantsPublish) delete context.params.status;
    const { requestedApproval } = await beforeWrite(strapi, context, spec, actor);

    const result = await next();
    const documentId: string | undefined = result?.documentId ?? (typeof context.params.documentId === 'string' ? context.params.documentId : undefined);
    if (documentId) await afterWriteStep(strapi, context, spec, actor, documentId, requestedApproval);

    if (wantsPublish && documentId) {
      // Same gate as the Publish button (which skips approval for legacy types).
      const locale = context.params?.locale;
      await strapi.documents(context.uid).publish({ documentId, ...(locale ? { locale } : {}) });
      return strapi.documents(context.uid).findOne({
        documentId, status: 'published',
        ...(context.params?.populate ? { populate: context.params.populate } : {}),
        ...(context.params?.fields ? { fields: context.params.fields } : {}),
        ...(locale ? { locale } : {}),
      });
    }
    return result;
  };
}
