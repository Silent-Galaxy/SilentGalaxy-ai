import type { AppContext } from '../../system/engine/router';
import { htmlRes } from '../../system/library/html';
import { getAnalyticsStats, recordVisit } from '../../admin/model/analytics';
import { getAllResources } from '../../admin/model/resource';
import { createEmptySnapshot, getCachedMarketSnapshot } from '../../system/library/market-rates';
import { getMediaById, getProjectsWithStages, getResumeProfile, getVisibleSections } from '../model/portfolio';
import { renderHomePage } from '../view/home';

export async function homeIndex(ctx: AppContext): Promise<Response> {
  const [{ visitCookie, stats }, profile, projects, resources, sections, cachedMarket] = await Promise.all([
    recordVisit(ctx.env.DB, ctx.req)
      .catch(() => null)
      .then(async (cookie) => ({ visitCookie: cookie, stats: await getAnalyticsStats(ctx.env.DB, ctx.req) })),
    getResumeProfile(ctx.env.DB),
    getProjectsWithStages(ctx.env.DB),
    getAllResources(ctx.env.DB),
    getVisibleSections(ctx.env.DB),
    getCachedMarketSnapshot(ctx.env.DB).catch(() => null),
  ]);

  const headers: Record<string, string> = { 'Cache-Control': 'private, no-store' };
  if (visitCookie) headers['Set-Cookie'] = visitCookie;

  return htmlRes(renderHomePage(profile, projects, resources, sections, stats, ctx.session !== null, cachedMarket?.snapshot ?? createEmptySnapshot()), 200, headers);
}

export async function homeMedia(ctx: AppContext): Promise<Response> {
  try {
    const media = await getMediaById(ctx.env.DB, ctx.params.id ?? '');
    if (!media) return new Response('Not Found', { status: 404 });
    return new Response(media.bytes.slice().buffer, {
      headers: {
        'Content-Type': media.mime_type,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('homeMedia error:', err);
    return new Response('Error loading image', { status: 500 });
  }
}