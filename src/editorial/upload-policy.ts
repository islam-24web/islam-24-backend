/**
 * Server-side upload allowlist (R6): extension + declared MIME + magic bytes
 * must all agree. SVG, HTML, scripts, archives, executables and anything
 * with a double "dangerous" extension are refused. Filenames are cleaned.
 */

export type Kind = 'image' | 'audio' | 'pdf' | 'vtt';
interface Rule { kind: Kind; mimes: string[]; maxBytes: number }

const MB = 1024 * 1024;
const RULES: Record<string, Rule> = {
  jpg: { kind: 'image', mimes: ['image/jpeg'], maxBytes: 15 * MB },
  jpeg: { kind: 'image', mimes: ['image/jpeg'], maxBytes: 15 * MB },
  png: { kind: 'image', mimes: ['image/png'], maxBytes: 15 * MB },
  webp: { kind: 'image', mimes: ['image/webp'], maxBytes: 15 * MB },
  gif: { kind: 'image', mimes: ['image/gif'], maxBytes: 15 * MB },
  avif: { kind: 'image', mimes: ['image/avif'], maxBytes: 15 * MB },
  mp3: { kind: 'audio', mimes: ['audio/mpeg', 'audio/mp3'], maxBytes: 300 * MB },
  m4a: { kind: 'audio', mimes: ['audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac'], maxBytes: 300 * MB },
  ogg: { kind: 'audio', mimes: ['audio/ogg'], maxBytes: 300 * MB },
  opus: { kind: 'audio', mimes: ['audio/ogg', 'audio/opus'], maxBytes: 300 * MB },
  wav: { kind: 'audio', mimes: ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'], maxBytes: 300 * MB },
  pdf: { kind: 'pdf', mimes: ['application/pdf'], maxBytes: 40 * MB },
  vtt: { kind: 'vtt', mimes: ['text/vtt'], maxBytes: 2 * MB },
};

const DANGEROUS = /\.(svg|svgz|html?|xhtml|xml|js|mjs|cjs|php\d?|phtml|aspx?|jsp|sh|bash|exe|dll|bat|cmd|com|scr|msi|jar|py|rb|pl|cgi|htaccess|swf|zip|rar|7z|gz|tar)(\.|$)/i;

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
const ascii = (b: Uint8Array, from: number, len: number) => String.fromCharCode(...b.slice(from, from + len));

/** What the first bytes say the file is (null = unknown / not allowed). */
export function sniff(head: Uint8Array): { ext: string[] } | null {
  if (startsWith(head, [0xff, 0xd8, 0xff])) return { ext: ['jpg', 'jpeg'] };
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { ext: ['png'] };
  if (ascii(head, 0, 6) === 'GIF87a' || ascii(head, 0, 6) === 'GIF89a') return { ext: ['gif'] };
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return { ext: ['webp'] };
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WAVE') return { ext: ['wav'] };
  if (ascii(head, 4, 4) === 'ftyp') {
    const brand = ascii(head, 8, 4);
    if (/^avi[fs]$/.test(brand)) return { ext: ['avif'] };
    if (/^(M4A |M4B |mp42|isom|dash)$/.test(brand)) return { ext: ['m4a'] };
    return null;
  }
  if (ascii(head, 0, 3) === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) return { ext: ['mp3'] };
  if (ascii(head, 0, 4) === 'OggS') return { ext: ['ogg', 'opus'] };
  if (ascii(head, 0, 5) === '%PDF-') return { ext: ['pdf'] };
  const text = ascii(head.slice(head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf ? 3 : 0), 0, 6);
  if (text === 'WEBVTT') return { ext: ['vtt'] };
  return null;
}

export function cleanFileName(name: string): string {
  const base = name.normalize('NFC').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
    .replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
  return (base || 'file').slice(0, 120);
}

export type Verdict = { ok: true; name: string } | { ok: false; reason: string };

export function checkUpload(input: { name: string; mime: string | null | undefined; size: number; head: Uint8Array }): Verdict {
  const name = cleanFileName(input.name);
  const lower = name.toLowerCase();
  const m = /\.([a-z0-9]{2,5})$/.exec(lower);
  if (!m) return { ok: false, reason: 'الملف بلا امتداد معروف.' };
  const ext = m[1];
  const stem = lower.slice(0, -ext.length - 1);
  if (DANGEROUS.test(stem + '.') || DANGEROUS.test(lower)) return { ok: false, reason: 'نوع الملف غير مسموح.' };
  const rule = RULES[ext];
  if (!rule) return { ok: false, reason: `الامتداد .${ext} غير مسموح.` };
  const mime = (input.mime ?? '').toLowerCase().split(';')[0].trim();
  if (!rule.mimes.includes(mime)) return { ok: false, reason: 'نوع الملف المعلن لا يطابق امتداده.' };
  if (!Number.isFinite(input.size) || input.size <= 0) return { ok: false, reason: 'الملف فارغ.' };
  if (input.size > rule.maxBytes) return { ok: false, reason: `الملف أكبر من الحد (${Math.round(rule.maxBytes / MB)} ميغابايت).` };
  const sniffed = sniff(input.head);
  if (!sniffed || !sniffed.ext.includes(ext)) return { ok: false, reason: 'محتوى الملف لا يطابق امتداده.' };
  return { ok: true, name };
}
