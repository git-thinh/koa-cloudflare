const { KoaCloudflareWorkersAdapter } = require('koa-cloudflare-workers-adapter');

const Koa = require('koa');
const app = new Koa();

app.use(async ctx => {
  ctx.body = 'Hello World';
});

export default {
  fetch: new KoaCloudflareWorkersAdapter(app).fetch,
};