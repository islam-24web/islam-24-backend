/**
 * Server-derived fields. Clients never set these: they are recomputed from
 * the owner's input on every write.
 */
import { normalizeArabic } from './arabic';
import { parseYouTubeInput } from './youtube';

type Obj = Record<string, unknown>;

export class EditorialValidationError extends Error {
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.name = 'EditorialValidationError';
    this.field = field;
  }
}

/** "2-255" or "2-255-257"; also validates 1–114 and start ≤ end. */
export function passageSlug(surah: unknown, start: unknown, end: unknown): string {
  const s = Number(surah), a = Number(start), b = end === null || end === undefined || end === '' ? a : Number(end);
  if (![s, a, b].every(Number.isInteger) || s < 1 || s > 114 || a < 1 || b < 1) {
    throw new EditorialValidationError('رقم السورة أو الآية غير صالح.', 'surah');
  }
  if (b < a) throw new EditorialValidationError('آية النهاية قبل آية البداية.', 'ayahEnd');
  return a === b ? `${s}-${a}` : `${s}-${a}-${b}`;
}

/** Text for `$containsi` search: normalised Arabic, marks removed, length-capped. */
export function searchTextFrom(parts: unknown[]): string {
  return normalizeArabic(parts.filter((p): p is string => typeof p === 'string' && p.trim() !== '').join(' ')).slice(0, 20000);
}

/** Plain text of a Strapi blocks value (for search only). */
export function blocksText(v: unknown): string {
  const out: string[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === 'object') {
      const o = n as Obj;
      if (typeof o.text === 'string') out.push(o.text);
      if (o.children) walk(o.children);
    }
  };
  walk(v);
  return out.join(' ');
}

/**
 * Applies derived fields to incoming write data for a given type. Only
 * touches fields present in `data` (partial updates stay partial) except
 * where a derived value depends on them.
 */
export function deriveFields(uid: string, data: Obj): void {
  if (uid === 'api::video.video' && 'youtubeInput' in data) {
    const id = parseYouTubeInput(data.youtubeInput);
    if (!id) throw new EditorialValidationError('رابط يوتيوب غير مقبول. الصق رابط الفيديو من youtube.com أو youtu.be.', 'youtubeInput');
    data.youtubeId = id;
  }
  if ('youtubeId' in data && uid === 'api::video.video' && !('youtubeInput' in data)) {
    delete data.youtubeId; // only derivable from youtubeInput
  }
  if (uid === 'api::quran-passage.quran-passage') {
    delete data.slug;
    if ('surah' in data || 'ayahStart' in data || 'ayahEnd' in data) {
      // Full triple is required to recompute; partial updates are completed by the caller.
      if (data.surah !== undefined && data.ayahStart !== undefined) {
        data.slug = passageSlug(data.surah, data.ayahStart, data.ayahEnd);
      }
    }
  }
  delete data.searchText;
}

/** Search text from a full (merged) document. */
export function searchTextForDoc(uid: string, doc: Obj): string | null {
  switch (uid) {
    case 'api::quran-passage.quran-passage':
      return searchTextFrom([doc.heading, doc.arabicText, blocksText(doc.editorialNote)]);
    case 'api::video.video':
    case 'api::audio-recording.audio-recording':
      return searchTextFrom([doc.title, doc.summary, blocksText(doc.transcript)]);
    case 'api::article.article':
      return searchTextFrom([doc.title, doc.excerpt, doc.quickAnswer]);
    default:
      return null;
  }
}
