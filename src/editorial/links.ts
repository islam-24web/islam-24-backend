/**
 * Link validation (R1 side rule): every editorial link / journey step has
 * exactly one target; a margin link's sectionId must exist on the Name; a
 * start time only makes sense for audio/video.
 */
import { EditorialValidationError } from './derive';

type Obj = Record<string, unknown>;
export const LINK_TARGETS = ['name', 'passage', 'article', 'video', 'audio', 'source', 'journey'] as const;

function hasTarget(v: unknown): boolean {
  if (v === null || v === undefined || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') {
    const o = v as Obj;
    // Admin relation payloads: { connect: [...], disconnect: [...], set: [...] }
    if ('connect' in o || 'set' in o || 'disconnect' in o) {
      const c = Array.isArray(o.connect) ? o.connect.length : 0;
      const s = Array.isArray(o.set) ? o.set.length : 0;
      return c + s > 0;
    }
    return Object.keys(o).length > 0;
  }
  return true; // documentId string or numeric id
}

export function targetCount(link: Obj): number {
  return LINK_TARGETS.filter((t) => hasTarget(link[t])).length;
}

/** Validates loaded (populated) link components after the write. */
export function validateLoadedLinks(links: unknown[], where: string, sectionAnchors?: Set<string>): string[] {
  const problems: string[] = [];
  links.forEach((raw, i) => {
    if (!raw || typeof raw !== 'object') return;
    const l = raw as Obj;
    const n = LINK_TARGETS.filter((t) => l[t] && typeof l[t] === 'object').length;
    const label = `${where} #${i + 1}`;
    if (n !== 1) problems.push(`${label}: يجب اختيار هدف واحد فقط (المختار ${n}).`);
    const media = (l.audio && typeof l.audio === 'object') || (l.video && typeof l.video === 'object');
    if (l.startSeconds !== null && l.startSeconds !== undefined && !media) problems.push(`${label}: وقت البداية خاص بالتسجيلات والفيديو.`);
    if (sectionAnchors && typeof l.sectionId === 'string' && l.sectionId && !sectionAnchors.has(l.sectionId)) {
      problems.push(`${label}: القسم «${l.sectionId}» غير موجود في هذه الصفحة.`);
    }
  });
  return problems;
}

export function assertNoProblems(problems: string[]): void {
  if (problems.length) throw new EditorialValidationError(problems.join('\n'));
}
