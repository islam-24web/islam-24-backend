import { createHash } from 'node:crypto';
import type { GovernedSpec } from './fields';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Media → its id; relation → documentId; everything else as a plain value. */
function scalar(v: unknown): unknown {
  if (v === undefined || v === '') return null;
  if (isObj(v) && 'id' in v && !('documentId' in v) && ('url' in v || 'mime' in v || Object.keys(v).length === 1)) return v.id ?? null;
  return v ?? null;
}

function rel(v: unknown, kind: 'one' | 'many'): unknown {
  if (kind === 'many') {
    const list = Array.isArray(v) ? v : [];
    return list.map((x) => (isObj(x) ? String(x.documentId ?? '') : '')).filter(Boolean).sort();
  }
  return isObj(v) ? (v.documentId ?? null) : null;
}

function component(v: unknown, def: { fields: string[]; relations?: string[] }): unknown {
  if (!isObj(v)) return null;
  const out: Obj = {};
  for (const f of def.fields) out[f] = scalar(v[f]);
  for (const r of def.relations ?? []) out[r] = rel(v[r], 'one');
  return out;
}

/** Deterministic JSON: object keys sorted at every level. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

export function canonicalize(doc: Obj, spec: GovernedSpec): Obj {
  const out: Obj = {};
  for (const f of spec.fields) out[f] = scalar(doc[f]);
  for (const [r, def] of Object.entries(spec.relations)) out[r] = rel(doc[r], def.kind);
  for (const [c, def] of Object.entries(spec.components)) {
    out[c] = def.repeatable
      ? (Array.isArray(doc[c]) ? (doc[c] as unknown[]) : []).map((x) => component(x, def))
      : component(doc[c], def);
  }
  return out;
}

export function revisionHash(doc: Obj, spec: GovernedSpec): string {
  return createHash('sha256').update(stableStringify(canonicalize(doc, spec))).digest('hex');
}
