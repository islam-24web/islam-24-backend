/**
 * Upload hardening (R6): every upload/replace goes through checkUpload()
 * before reaching the provider (Cloudinary in production). Refused files
 * never leave the server.
 */
import { openSync, readSync, closeSync } from 'node:fs';
import { errors } from '@strapi/utils';
import { checkUpload } from '../../editorial/upload-policy';

type AnyFile = { filepath?: string; path?: string; originalFilename?: string; name?: string; mimetype?: string; type?: string; size?: number };

function head(path: string): Uint8Array {
  const fd = openSync(path, 'r');
  try {
    const buf = Buffer.alloc(64);
    const n = readSync(fd, buf, 0, 64, 0);
    return new Uint8Array(buf.subarray(0, n));
  } finally {
    closeSync(fd);
  }
}

function validate(files: AnyFile | AnyFile[] | undefined) {
  const list = Array.isArray(files) ? files : files ? [files] : [];
  for (const f of list) {
    const path = f.filepath ?? f.path;
    const verdict = checkUpload({
      name: f.originalFilename ?? f.name ?? '',
      mime: f.mimetype ?? f.type,
      size: Number(f.size),
      head: path ? head(path) : new Uint8Array(),
    });
    if ('reason' in verdict) throw new errors.ApplicationError(verdict.reason);
    if ('originalFilename' in f) f.originalFilename = verdict.name; else f.name = verdict.name;
  }
}

export default (plugin: any) => {
  const factory = plugin.services.upload;
  plugin.services.upload = ({ strapi }: { strapi: any }) => {
    const service = typeof factory === 'function' ? factory({ strapi }) : factory;
    return {
      ...service,
      async upload(opts: { data?: unknown; files?: AnyFile | AnyFile[] }, ...rest: unknown[]) {
        validate(opts?.files);
        return service.upload.call(this, opts, ...rest);
      },
      async replace(id: unknown, opts: { data?: unknown; file?: AnyFile }, ...rest: unknown[]) {
        validate(opts?.file);
        return service.replace.call(this, id, opts, ...rest);
      },
    };
  };
  return plugin;
};
