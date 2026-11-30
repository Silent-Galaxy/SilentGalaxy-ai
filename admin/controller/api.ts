import type { AppContext } from '../../system/engine/router';
import { jsonRes } from '../../system/library/html';
import { verifySessionCsrf } from '../../system/library/session';
import { addStage, deleteStage, toggleStage } from '../model/stage';
import { fetchGitHubRepoData } from '../model/project';
import { deleteResource, saveResource } from '../model/resource';
import { deleteSection, saveSection } from '../model/section';

export async function apiPost(ctx: AppContext): Promise<Response> {
  if (!ctx.session) return jsonRes({ ok: false, error: 'دسترسی غیرمجاز' }, 401);

  let body: Record<string, unknown>;
  try {
    body = (await ctx.req.json()) as Record<string, unknown>;
  } catch {
    return jsonRes({ ok: false, error: 'درخواست نامعتبر' }, 400);
  }

  if (!verifySessionCsrf(ctx.session, body.csrf_token)) {
    return jsonRes({ ok: false, error: 'توکن امنیتی نامعتبر است' }, 403);
  }

  const action = String(body.action ?? '');
  try {
    if (action === 'fetch_github') {
      const repoUrl = String(body.repo_url ?? '').trim();
      const res = await fetchGitHubRepoData(repoUrl);
      return jsonRes(res);
    }
    if (action === 'save_resource') {
      const title = String(body.title ?? '').trim();
      const rawUrl = String(body.url ?? '').trim();
      const url = rawUrl && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl) && /^[^\s/]+\.[^\s]{2,}/.test(rawUrl)
        ? `https://${rawUrl}`
        : rawUrl;
      if (!title || !url) throw new Error('عنوان و لینک ابزار/منبع الزامی است.');
      const resource = await saveResource(ctx.env.DB, {
        id: Number(body.id ?? 0) || 0,
        section_id: Number(body.section_id ?? 2) || 2,
        title,
        url,
        description: String(body.description ?? '').trim(),
        category: String(body.category ?? 'هوش مصنوعی و ابزارها').trim() || 'هوش مصنوعی و ابزارها',
        icon: String(body.icon ?? '⚡').trim() || '⚡',
        sort_order: Number(body.sort_order ?? 0) || 0,
        is_featured: body.is_featured === true || body.is_featured === 1 || body.is_featured === '1' ? 1 : 0,
      });
      return jsonRes({ ok: true, resource });
    }
    if (action === 'delete_resource') {
      await deleteResource(ctx.env.DB, Number(body.id ?? 0));
      return jsonRes({ ok: true });
    }
    if (action === 'save_section') {
      const title = String(body.title ?? '').trim();
      if (!title) throw new Error('عنوان دسته‌بندی یا بخش الزامی است.');
      const section = await saveSection(ctx.env.DB, {
        id: Number(body.id ?? 0) || 0,
        title,
        subtitle: String(body.subtitle ?? '').trim(),
        icon: String(body.icon ?? '').trim(),
        kind: body.kind === 'resources' ? 'resources' : 'projects',
        sort_order: Number(body.sort_order ?? 0) || 0,
        is_visible: body.is_visible === false || body.is_visible === 0 ? 0 : 1,
      });
      return jsonRes({ ok: true, section });
    }
    if (action === 'delete_section') {
      await deleteSection(ctx.env.DB, Number(body.id ?? 0));
      return jsonRes({ ok: true });
    }
    if (action === 'toggle_stage') {
      const res = await toggleStage(ctx.env.DB, Number(body.stage_id ?? 0), Boolean(body.is_completed));
      return jsonRes({ ok: true, ...res });
    }
    if (action === 'add_stage') {
      const projectId = Number(body.project_id ?? 0);
      const title = String(body.title ?? '').trim();
      const details = String(body.details ?? '').trim();
      const hours = Math.max(0, Math.round((Number(body.hours_spent ?? 0) || 0) * 100) / 100);
      if (projectId <= 0 || !title) throw new Error('عنوان مرحله الزامی است.');
      const res = await addStage(ctx.env.DB, projectId, title, details, hours);
      return jsonRes({ ok: true, ...res });
    }
    if (action === 'delete_stage') {
      const metrics = await deleteStage(ctx.env.DB, Number(body.stage_id ?? 0));
      return jsonRes({ ok: true, metrics });
    }
    return jsonRes({ ok: false, error: 'عملیات نامعتبر' }, 400);
  } catch (err) {
    return jsonRes({ ok: false, error: err instanceof Error ? err.message : 'خطای سرور' }, 400);
  }
}