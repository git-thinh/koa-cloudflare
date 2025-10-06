import { KoaCloudflareWorkersAdapter } from 'koa-cloudflare-workers-adapter';
import app from './app.js';

export default {
  fetch: new KoaCloudflareWorkersAdapter(app).fetch,
};