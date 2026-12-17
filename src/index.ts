import type { Core } from '@strapi/strapi';
import { editorialMiddleware } from './editorial/middleware';

export default {
  /**
   * Registers the editorial publication policy for every Document Service
   * call (admin panel, Content API, scripts, bulk publish, releases).
   * See src/editorial/middleware.ts.
   */
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.documents.use(editorialMiddleware(strapi));
  },

  bootstrap(/* { strapi }: { strapi: Core.Strapi } */) {},
};
