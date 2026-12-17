/**
 * Approval decisions, kept pure so they can be tested without Strapi (R1/R2).
 */

export type ReviewStatus = 'draft' | 'in_review' | 'approved' | 'changes_requested';
export interface StoredReview {
  status?: ReviewStatus | null;
  approvedRevisionHash?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
}
export interface Actor {
  /** 'admin' for the admin panel, 'api-token', 'users-permissions', or null (no request / script). */
  strategy: string | null;
  email: string | null;
}

export const PRIVATE_REVIEW_FIELDS = ['approvedRevisionHash', 'approvedBy', 'approvedAt'] as const;

/** Owner check: admin session + email equals EDITORIAL_OWNER_EMAIL. Fails closed. */
export function isOwner(actor: Actor, ownerEmail: string | undefined): boolean {
  const owner = (ownerEmail ?? '').trim().toLowerCase();
  if (!owner) return false;
  if (actor.strategy !== 'admin') return false;
  return (actor.email ?? '').trim().toLowerCase() === owner;
}

/** Removes server-owned review fields from client input (create/update/clone). */
export function stripClientReview(data: Record<string, unknown> | undefined): void {
  if (!data || typeof data.review !== 'object' || data.review === null) return;
  const r = data.review as Record<string, unknown>;
  for (const k of PRIVATE_REVIEW_FIELDS) delete r[k];
}

export type AfterWrite =
  | { kind: 'approve'; hash: string; by: string; at: string }
  | { kind: 'reset' }
  | { kind: 'keep' };

/**
 * After a write: decide what the stored review becomes.
 * - owner asked for approval → bind approval to this exact revision
 * - content differs from the approved revision → back to in_review
 * - otherwise unchanged
 */
export function afterWrite(input: {
  requestedApproval: boolean;
  actorIsOwner: boolean;
  actorEmail: string | null;
  stored: StoredReview | null;
  currentHash: string;
  now: string;
}): AfterWrite {
  if (input.requestedApproval && input.actorIsOwner) {
    return { kind: 'approve', hash: input.currentHash, by: (input.actorEmail ?? '').toLowerCase(), at: input.now };
  }
  const s = input.stored;
  if (s?.status === 'approved' && s.approvedRevisionHash !== input.currentHash) return { kind: 'reset' };
  return { kind: 'keep' };
}

/** Publishing a governed (non-legacy) type requires approval of the exact draft revision. */
export function canPublish(stored: StoredReview | null, currentHash: string): boolean {
  return stored?.status === 'approved' && typeof stored.approvedRevisionHash === 'string' && stored.approvedRevisionHash === currentHash;
}

export const MESSAGES = {
  ownerOnly: 'اعتماد المحتوى مسموح لصاحب الموقع فقط (تحقق من EDITORIAL_OWNER_EMAIL).',
  notApproved: 'لا يمكن النشر قبل اعتماد هذه النسخة بعينها. احفظ، ثم اعتمد، ثم انشر.',
  tokenApproval: 'لا يمكن الاعتماد عبر مفاتيح API أو الحسابات العامة.',
} as const;
