//import crypto from "crypto"
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { basicAuth } from 'hono/basic-auth'
/////////////////////////////////////////////////////
const TOKEN_STATIC = `token=1cfd7d2bcd5d4da2ad156b013543a39d`;
const __langId = 'en';
const __langCode = 'en';

global.__version = 0;
global.__scopes = ['config', 'asset', 'text', 'kv', 'product'];
global.__config = {};
global.__asset = {};
global.__text = {};
global.__kv = {};
global.__product = {};

/////////////////////////////////////////////////////

const okToken = (c) => {
    const t = c.env.TOKEN || '';
    const t1 = c.req.header('token') || '';
    const t2 = c.req.param('token') || '';
    return t.length > 0 && (t === t1 || t === t2);
}

async function getProxy(c, key, type) {
    const proxy = c.env.PROXY || '';
    if (proxy.length > 0) {
        const uuid = crypto.randomUUID();
        const url = `${proxy}/${key}?_=${uuid}&${TOKEN_STATIC}`;
        try {
            let r;
            if (type == 'text') r = await fetch(url).then(x => x.text());
            else r = await fetch(url).then(x => x.json());
            return { ok: true, data: r };
        } catch (err) {
            return {
                ok: false,
                code: 'ERROR_PROXY_FAIL',
                url: url,
                message: err.message,
            };
        }
    }
    return {
        ok: false,
        code: 'ERROR_PROXY_EMPTY',
    };
}

async function getHome(c) {
    const key = `1.${__langCode}`;
    let s = global.__text[key] || '';
    const noCache = c.req.query('cache') === '0';
    if (noCache || s.length == 0) {
        const r = await getProxy(c, `${key}.txt`, 'text');
        if (!r.ok) return c.json(r);
        s = r.data;
        global.__text[key] = s;
    }
    return c.html(s);
}

async function postAsset(c) {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });
    const key = (c.req.param('key') || '').toLowerCase().trim();
    const s = await c.req.text() || '';
    const r = { ok: false };
    if (key && s) {
        global.__asset[key] = s;
        r.ok = true;
    }
    return c.json(r);
}

/////////////////////////////////////////////////////

const app = new Hono();
app.use('*', cors());
app.use('/api/*', basicAuth({
    verifyUser: (username, password, c) => {
        console.log('user =', c.env.USERNAME, c.env.PASSWORD);
        return username === c.env.USERNAME
            && password === c.env.PASSWORD;
    }
}));
app.get('/api/system', async (c) => c.json({
    username: c.env.USERNAME,
    password: c.env.PASSWORD,
    token: c.env.TOKEN,
    proxy: c.env.PROXY,
}));

/////////////////////////////////////////////////////

app.get('/', async (c) => await getHome(c));
app.get('/favicon.ico', async (c) => c.text(''));
app.get('/info', async (c) => c.json({
    version: global.__version,
    scopes: global.__scopes,
    proxy: c.env.PROXY,
    config: global.__config,
    assets: Object.keys(global.__asset),
    texts: Object.keys(global.__text),
    kvs: Object.keys(global.__kv),
    products: Object.keys(global.__product),
}));
app.get('/keys/:scope', async (c) => {
    const scope = (c.req.param('scope') || '').toLowerCase().trim();
    if (scope) {
        const kv = global[`__${scope}`];
        if (kv) return c.json(Object.keys(kv));
    }
    return c.json([]);
});
app.get('/fonts/:name', async (c) => {
    const proxy = c.env.PROXY;
    const isDev = c.env.ENV_MODE == 'dev';
    const name = (c.req.param('name') || '').trim();
    const r = await fetch(`${proxy}/static/fonts/${name}?${TOKEN_STATIC}`);
    // r = await env.ASSETS.fetch(`/fonts/${name}`);
    return r;
})

/////////////////////////////////////////////////////

app.get(`/js/:name`, async (c) => {
    let s = '';
    const name = (c.req.param('name') || '').toLowerCase().trim();
    if (name) {
        s = global.__asset[name] || '';
        if (s.length == 0) {
            const r = await getProxy(c, `js/${name}`, 'text');
            if (!r.ok) return c.json(r);
            s = r.data;
            global.__asset[name] = s;
        }
    }
    c.header('Content-Type', 'application/javascript; charset=utf-8');
    return c.body(s)
});
app.get(`/css/:name`, async (c) => {
    let s = '';
    const name = (c.req.param('name') || '').toLowerCase().trim();
    if (name) {
        s = global.__asset[name] || '';
        if (s.length == 0) {
            const r = await getProxy(c, `css/${name}`, 'text');
            if (!r.ok) return c.json(r);
            s = r.data;
            global.__asset[name] = s;
        }
    }
    c.header('Content-Type', 'text/css; charset=utf-8');
    return c.body(s)
});
app.post('/js/:key', async (c) => await postAsset(c));
app.post('/css/:key', async (c) => await postAsset(c));

/////////////////////////////////////////////////////

app.get(`/${__langCode}`, async (c) => await getHome(c));
app.get(`/${__langCode}/:name`, async (c) => {
    let s = '';
    const noCache = c.req.query('cache') === '0';
    const name = (c.req.param('name') || '').toLowerCase().trim();
    if (name.length > 0) {
        const key = `1.${__langId}.${name}`.toLowerCase();
        s = global.__text[key] || '';
        if (noCache || s.length == 0) {
            const r = await getProxy(c, `${key}.txt`, 'text');
            if (!r.ok) return c.json(r);
            s = r.data;
            global.__text[key] = s;
        }
    }
    return c.html(s);
});

app.get('/config', async (c) => {
    return c.json(global.__config);
});
app.post('/config', async (c) => {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });
    const body = await c.req.json();
    if (body) {
        const ks = Object.keys(body);
        if (ks.length > 0)
            global.__config = Object.assign(global.__config, body);
    }
    return c.json(global.__config);
});

app.get('/text/:key', async (c) => {
    const key = c.req.param('key') || '';
    let s = '';
    if (key) s = global.__text[key] || '';
    return c.text(s);
});
app.post('/text/:key', async (c) => {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });
    const key = (c.req.param('key') || '').toLowerCase().trim();
    const s = await c.req.text() || '';
    const r = { ok: false };
    if (key && s) {
        global.__text[key] = s;
        r.ok = true;
    }
    return c.json(r);
});

app.get('/json/:scope/:key', async (c) => {
    const key = (c.req.param('key') || '').toLowerCase().trim();
    const scope = (c.req.param('scope') || '').toLowerCase().trim();
    let version, proxy = c.env.PROXY || '';
    if (key && scope) {
        const kv = global[`__${scope}`];
        if (kv) {
            let r = kv[key];
            version = Number(c.req.header('version') || 0);
            const isUpdate = !r || (proxy.length > 0 && version !== global.__version);
            console.log(key, isUpdate);
            if (isUpdate) {
                const v = await getProxy(c, `${key}.txt`, 'json');                
                v.version = global.__version;
                v.reqVersion = version;
                if (!v.ok) return c.json(v);

                r = v.data;
                kv[key] = r;
                if (global.__version == 0) global.__version = r.version || 0;
            }
            if (r) return c.json(r);
        }
    }
    return c.json({
        ok: false,
        messase: 'KEY_NOT_FOUND',
        version: global.__version,
        reqVersion: version,
        proxy: proxy,
    });
});
app.post('/json/:scope/:key', async (c) => {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });
    const key = (c.req.param('key') || '').toLowerCase().trim();
    const scope = (c.req.param('scope') || '').toLowerCase().trim();
    const r = { ok: false };
    if (key && scope) {
        const kv = global[`__${scope}`];
        if (kv) {
            const body = await c.req.json();
            kv[key] = body;
            r.ok = true;
        }
    }
    return c.json(r);
});

app.get('/proxy/:scope/:key/:token', async (c) => {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });

    const url = c.req.query('url') || '';
    if (url.length == 0) return c.json({ ok: false, messase: `ERROR_PROXY_EMPTY` });

    const key = (c.req.param('key') || '').toLowerCase().trim();
    const scope = (c.req.param('scope') || '').toLowerCase().trim();

    const r = { ok: false };
    if (key && scope) {
        const kv = global[`__${scope}`];
        if (kv) {
            try {
                let body;
                if (scope == 'text') body = await fetch(url).then(x => x.text());
                else body = await fetch(url).then(x => x.json());
                kv[key] = body;
                r.ok = true;
            } catch (err) {
                r.messase = err.messase;
            }
        }
    }
    return c.json(r);
});

app.get('/clean/:scope/:token', async (c) => {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });
    const scope = (c.req.param('scope') || '').toLowerCase().trim();
    const r = { ok: false };
    if (scope) {
        const kv = global[`__${scope}`];
        if (kv) {
            global[`__${scope}`] = {};
            r.ok = true;
        }
    }
    return c.json(r);
});
app.get('/delete/:scope/:key/:token', async (c) => {
    if (!okToken(c))
        return c.json({ ok: false, messase: `ERROR_TOKEN_FAIL = ${token}` });

    const key = (c.req.param('key') || '').toLowerCase().trim();
    const scope = (c.req.param('scope') || '').toLowerCase().trim();

    const r = { ok: false };
    if (key && scope) {
        const kv = global[`__${scope}`];
        if (kv) {
            delete kv[key];
            r.ok = true;
        }
    }

    return c.json(r);
});

export default app;