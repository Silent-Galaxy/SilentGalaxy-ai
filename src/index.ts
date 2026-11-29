import { apiPost } from '../admin/controller/api';
import { loginGet, loginPost, logoutPost, setupGet, setupPost } from '../admin/controller/auth';
import { dashboardGet, dashboardPost } from '../admin/controller/dashboard';
import { getAnalyticsStats, recordOutboundClick } from '../admin/model/analytics';
import { homeIndex, homeMedia } from '../catalog/controller/home';
import { Router } from '../system/engine/router';
import { jsonRes, redirectRes } from '../system/library/html';
import { getSession } from '../system/library/session';
import type { Env } from '../system/types';

const router = new Router()
  .get('/', homeIndex)
  .get('/media/:id', homeMedia)
  .get('/api/live-stats', async (ctx) => {
    return jsonRes({ ok: true, stats: await getAnalyticsStats(ctx.env.DB) });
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
      const matched = router.match(req.method, url.pathname);
      if (!matched) return new Response('Not Found', { status: 404 });

      const needsSession = url.pathname === '/' || url.pathname.startsWith('/admin');
      const session = needsSession ? await getSession(env.DB, req) : null;
      return await matched.handler({ env, req, url, session, params: matched.params });
    } catch (err) {
      console.error('Worker fetch error:', err);
      return new Response(err instanceof Error ? err.message : 'Internal Server Error', {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  },
} satisfies ExportedHandler<Env>;