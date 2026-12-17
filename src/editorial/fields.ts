/**
 * Which content types are governed by the approval workflow, and which
 * fields make up "the revision" that the owner approves (R3). Timestamps,
 * ids, locale, publication state and the review component itself are never
 * part of the hash, so re-saving unchanged content keeps the approval.
 */

export type RelationSpec = { kind: 'one' | 'many' };
export interface GovernedSpec {
  /** Scalar / JSON / blocks / media fields hashed as values (media → id). */
  fields: string[];
  /** Relation fields hashed as documentId (or sorted documentIds). */
  relations: Record<string, RelationSpec>;
  /** Component fields (single or repeatable) hashed with their own field list. */
  components: Record<string, { repeatable: boolean; fields: string[]; relations?: string[] }>;
  /** Legacy types keep their existing publish behaviour (approval only gates connections). */
  legacy: boolean;
}

const LINK_TARGETS = ['name', 'passage', 'article', 'video', 'audio', 'source', 'journey'];
const LINK = { fields: ['relationType', 'label', 'sectionId', 'targetAnchor', 'startSeconds'], relations: LINK_TARGETS };
const STEP = { fields: ['title', 'note', 'targetAnchor', 'startSeconds'], relations: LINK_TARGETS };
const CHAPTER = { fields: ['title', 'startSeconds', 'anchor'] };
const SECTION = { fields: ['anchor', 'heading', 'body'] };
const SEO = { fields: ['meta_title', 'meta_description', 'no_index', 'og_image'] };

const media = {
  fields: ['title', 'slug', 'durationSeconds', 'summary', 'transcript'],
  relations: { series: { kind: 'one' }, sources: { kind: 'many' } } as Record<string, RelationSpec>,
  components: {
    chapters: { repeatable: true, ...CHAPTER },
    links: { repeatable: true, ...LINK },
    seo: { repeatable: false, ...SEO },
  },
};

export const GOVERNED: Record<string, GovernedSpec> = {
  'api::divine-name.divine-name': {
    fields: ['number', 'arabic', 'transliteration', 'slug', 'rootLetters', 'quickAnswer', 'body', 'quranOccurrences', 'featuredImage', 'audio', 'lastReviewedAt'],
    relations: { mercyPair: { kind: 'many' }, oppositePair: { kind: 'many' }, quranicPair: { kind: 'many' } },
    components: {
      sections: { repeatable: true, ...SECTION },
      marginLinks: { repeatable: true, ...LINK },
      nextStep: { repeatable: false, ...LINK },
      faqs: { repeatable: true, fields: ['question', 'answer'] },
      sources: { repeatable: true, fields: ['label', 'url', 'kind', 'reference'] },
      seo: { repeatable: false, ...SEO },
    },
    legacy: true,
  },
  'api::article.article': {
    fields: ['title', 'slug', 'excerpt', 'quickAnswer', 'content', 'featured_image', 'author_name', 'published_date', 'lastReviewedAt'],
    relations: { category: { kind: 'one' } },
    components: {
      faqs: { repeatable: true, fields: ['question', 'answer'] },
      sources: { repeatable: true, fields: ['label', 'url', 'kind', 'reference'] },
      seo: { repeatable: false, ...SEO },
    },
    legacy: true,
  },
  'api::quran-passage.quran-passage': {
    fields: ['surah', 'ayahStart', 'ayahEnd', 'slug', 'heading', 'arabicText', 'editorialNote'],
    relations: { textEdition: { kind: 'one' }, sources: { kind: 'many' } },
    components: { links: { repeatable: true, ...LINK }, seo: { repeatable: false, ...SEO } },
    legacy: false,
  },
  'api::reference-source.reference-source': {
    fields: ['title', 'slug', 'author', 'edition', 'publisher', 'year', 'url', 'kind'],
    relations: {},
    components: {},
    legacy: false,
  },
  'api::video.video': {
    fields: [...media.fields, 'youtubeId', 'poster', 'originalDate', 'captions'],
    relations: media.relations,
    components: media.components,
    legacy: false,
  },
  'api::audio-recording.audio-recording': {
    fields: [...media.fields, 'file', 'recordedAt'],
    relations: media.relations,
    components: media.components,
    legacy: false,
  },
  'api::journey.journey': {
    fields: ['title', 'slug', 'intro', 'ending'],
    relations: {},
    components: { steps: { repeatable: true, ...STEP }, seo: { repeatable: false, ...SEO } },
    legacy: false,
  },
  'api::reading-home.reading-home': {
    fields: ['title', 'intro'],
    relations: { journey: { kind: 'one' } },
    components: {
      startingPoint: { repeatable: false, ...LINK },
      sequence: { repeatable: true, ...LINK },
      seo: { repeatable: false, ...SEO },
    },
    legacy: false,
  },
};

/** Populate object for loading exactly the hashed fields (plus review). */
export function populateFor(spec: GovernedSpec): Record<string, unknown> {
  const p: Record<string, unknown> = { review: true };
  for (const f of spec.fields) if (/image|audio|poster|captions|file/i.test(f)) p[f] = { fields: ['id'] };
  for (const r of Object.keys(spec.relations)) p[r] = { fields: ['documentId'] };
  for (const [c, def] of Object.entries(spec.components)) {
    const rel = def.relations ?? [];
    p[c] = rel.length ? { populate: Object.fromEntries(rel.map((r) => [r, { fields: ['documentId'] }])) } : true;
    if (c === 'seo') p[c] = { populate: { og_image: { fields: ['id'] } } };
  }
  return p;
}
