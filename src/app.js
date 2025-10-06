import koa from 'koa';
import Router from '@koa/router';
import { bodyParser } from '@koa/bodyparser';

const app = new koa();
const parser = bodyParser();
const router = new Router();

app.use(parser);

// Define your Koa routes here (example routes below)

router.get('/', async (ctx) => {
    ctx.body = 'Default';
});

router.get('/test', async (ctx) => {
    ctx.body = 'Test handler';
});

router.post('/handlepost', async (ctx) => {
    ctx.body = ctx.request.body;
});

app.use(router.routes());

//export { app };
export default app;