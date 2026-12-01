import { apiPost } from '../admin/controller/api';
import { loginGet, loginPost, logoutPost, setupGet, setupPost } from '../admin/controller/auth';
import { dashboardGet, dashboardPost } from '../admin/controller/dashboard';
import { getAnalyticsStats, recordOutboundClick } from '../admin/model/analytics';
import { reactToResource } from '../admin/model/resource';
import { homeIndex, homeMedia } from '../catalog/controller/home';
import { getMarketHistory, getMarketRates } from '../system/library/market-rates';
import { Router } from '../system/engine/router';
import { jsonRes, redirectRes } from '../system/library/html';
import { getSession } from '../system/library/session';
import type { Env } from '../system/types';

const router = new Router()
  .get('/', homeIndex)
  .get('/media/:id', homeMedia)
  .get('/robots.txt', () => new Response('User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  }))
  .get('/favicon.ico', () => new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'public, max-age=86400' },
  }))
  .get('/api/time', (ctx) => {
    const cf = (ctx.req as Request & { cf?: { timezone?: string; city?: string; country?: string } }).cf;
    return jsonRes({
      ok: true,
      nowMs: Date.now(),
      iso: new Date().toISOString(),
      visitorTimezone: typeof cf?.timezone === 'string' ? cf.timezone : null,
      visitorCity: typeof cf?.city === 'string' ? cf.city : null,
      visitorCountry: typeof cf?.country === 'string' ? cf.country : null,
    });
  })
  .get('/api/live-stats', async (ctx) => {
    return jsonRes({ ok: true, nowMs: Date.now(), stats: await getAnalyticsStats(ctx.env.DB, ctx.req) });
  })
  .get('/api/market-rates', async (ctx) => {
    const refresh = ctx.url.searchParams.get('refresh') === '1';
    const { snapshot, cacheHit } = await getMarketRates(ctx.env.DB, refresh);
    return new Response(JSON.stringify({ ok: true, cacheHit, data: snapshot }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  })
  .get('/api/market-history', async (ctx) => {
    const asset = ctx.url.searchParams.get('asset') || 'btc';
    const range = ctx.url.searchParams.get('range') || '7d';
    const data = await getMarketHistory(ctx.env.DB, asset, range);
    return new Response(JSON.stringify({ ok: true, data }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  })
  .post('/api/track-click', async (ctx) => {
    try {
      const body = (await ctx.req.json()) as { target?: string; url?: string };
      if (body.url) await recordOutboundClick(ctx.env.DB, body.target ?? 'github', body.url);
      return jsonRes({ ok: true });
    } catch {
      return jsonRes({ ok: false }, 400);
    }
  })
  .post('/api/react-project', async (ctx) => {
    try {
      const allowed = new Set(['❤️', '🚀', '🔥', '⭐']);
      const body = (await ctx.req.json()) as { project_id?: number; reaction?: string };
      const pid = Number(body.project_id || 0);
      const reactType = String(body.reaction || '').trim();
      if (pid <= 0 || !allowed.has(reactType)) return jsonRes({ ok: false }, 400);

      const row = await ctx.env.DB.prepare('SELECT reactions FROM projects WHERE id = ?').bind(pid).first<{ reactions: string | null }>();
      if (!row) return jsonRes({ ok: false }, 404);
      let reacts: Record<string, number> = {};
      try { reacts = JSON.parse(row.reactions || '{}'); } catch {}
      reacts[reactType] = (reacts[reactType] || 0) + 1;

      await ctx.env.DB.prepare('UPDATE projects SET reactions = ? WHERE id = ?').bind(JSON.stringify(reacts), pid).run();
      return jsonRes({ ok: true, reactions: reacts });
    } catch {
      return jsonRes({ ok: false }, 400);
    }
  })
  .post('/api/react-resource', async (ctx) => {
    try {
      const allowed = new Set(['❤️', '🚀', '🔥', '⭐']);
      const body = (await ctx.req.json()) as { resource_id?: number; reaction?: string };
      const rid = Number(body.resource_id || 0);
      const reactType = String(body.reaction || '').trim();
      if (rid <= 0 || !allowed.has(reactType)) return jsonRes({ ok: false }, 400);
      const reactions = await reactToResource(ctx.env.DB, rid, reactType);
      if (!reactions) return jsonRes({ ok: false }, 404);
      return jsonRes({ ok: true, reactions });
    } catch {
      return jsonRes({ ok: false }, 400);
    }
  })
  .get('/admin', (ctx) => redirectRes(ctx.session ? '/admin/dashboard' : '/admin/login'))
  .get('/admin/setup', setupGet)
  .post('/admin/setup', setupPost)
  .get('/admin/login', loginGet)
  .post('/admin/login', loginPost)
  .post('/admin/logout', logoutPost)
  .get('/admin/dashboard', dashboardGet)
  .post('/admin/dashboard', dashboardPost)
  .post('/admin/api', apiPost);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(req.url);
      if (url.hostname === 'www.silentgalaxy.ir') {
        return Response.redirect(`https://silentgalaxy.ir${url.pathname}${url.search}`, 301);
      }
      const matched = router.match(req.method, url.pathname);
      if (!matched) return new Response(req.method === 'HEAD' ? null : 'Not Found', { status: 404 });

      const needsSession = url.pathname === '/' || url.pathname.startsWith('/admin');
      const session = needsSession ? await getSession(env.DB, req) : null;
      const res = await matched.handler({ env, req, url, session, params: matched.params });
      return req.method === 'HEAD'
        ? new Response(null, { status: res.status, statusText: res.statusText, headers: res.headers })
        : res;
    } catch (err) {
      console.error('Worker fetch error:', err);
      return new Response(err instanceof Error ? err.message : 'Internal Server Error', {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  },
} satisfies ExportedHandler<Env>;