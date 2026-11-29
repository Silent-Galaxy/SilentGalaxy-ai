import { getAnalyticsStats, getLastAdminLogins } from '../model/analytics';
import { getProjectsWithStages, getResumeProfile } from '../../catalog/model/portfolio';
import type { AppContext } from '../../system/engine/router';
import { htmlRes, redirectRes, sanitizeHttpUrl } from '../../system/library/html';
import { popFlash, setFlash, verifySessionCsrf } from '../../system/library/session';
import type { ProjectStatus } from '../../system/types';
import { adminLang } from '../language/fa';
import { updateAdminProfile } from '../model/profile';
import { deleteProject, saveProject } from '../model/project';
import { getAllResources } from '../model/resource';
import { getAllSections } from '../model/section';
import { renderDashboardPage } from '../view/dashboard';

const EMPTY_STATS = {
  todayVisits: 0, monthVisits: 0, yearVisits: 0, totalVisits: 0,
  mobileVisits: 0, desktopVisits: 0, githubClicks: 0,
};

async function loadDashboardData(ctx: AppContext) {
  const [profile, projects, resources, sections, stats, logins] = await Promise.all([
    getResumeProfile(ctx.env.DB),
    getProjectsWithStages(ctx.env.DB),
    getAllResources(ctx.env.DB),
    getAllSections(ctx.env.DB),
    getAnalyticsStats(ctx.env.DB).catch(() => EMPTY_STATS),
    getLastAdminLogins(ctx.env.DB, ctx.session!.admin_id),
  ]);
  return { profile, projects, resources, sections, stats, logins };
}

const NO_STORE = { 'Cache-Control': 'no-store, private' };

async function renderError(ctx: AppContext, error: string): Promise<Response> {
  const d = await loadDashboardData(ctx);
  return htmlRes(renderDashboardPage(d.profile, d.projects, d.resources, d.sections, d.stats, d.logins, ctx.session!.csrf_token, null, '', error), 400, NO_STORE);
}

export async function dashboardGet(ctx: AppContext): Promise<Response> {
  if (!ctx.session) return redirectRes('/admin/login');
  const [flash, d] = await Promise.all([popFlash(ctx.env.DB, ctx.session), loadDashboardData(ctx)]);
  const editId = Number(ctx.url.searchParams.get('edit') ?? 0);
  const editProject = editId > 0 ? d.projects.find((p) => p.id === editId) ?? null : null;
  const activeTab = ctx.url.searchParams.get('tab') ?? '';
  return htmlRes(renderDashboardPage(d.profile, d.projects, d.resources, d.sections, d.stats, d.logins, ctx.session.csrf_token, editProject, flash, '', activeTab), 200, NO_STORE);
}

export async function dashboardPost(ctx: AppContext): Promise<Response> {
  if (!ctx.session) return redirectRes('/admin/login');
  const fd = await ctx.req.formData();
  if (!verifySessionCsrf(ctx.session, fd.get('csrf_token'))) {
    return renderError(ctx, 'نشست امنیتی نامعتبر است. لطفاً دوباره تلاش کنید.');
  }

  const action = String(fd.get('action') ?? '');
  const db = ctx.env.DB;

  const msg = adminLang.dashboard.messages;

  if (action === 'update_profile') {
    const fullName = String(fd.get('full_name') ?? '').trim();
    const jobTitle = String(fd.get('job_title') ?? '').trim();
    if (!fullName || !jobTitle) return renderError(ctx, msg.profileRequired);
    const emailRaw = String(fd.get('email') ?? '').trim();
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : null;

    await updateAdminProfile(db, ctx.session.admin_id, {
      full_name: fullName,
      job_title: jobTitle,
      bio: String(fd.get('bio') ?? '').trim(),
      skills: String(fd.get('skills') ?? '').trim(),
      github_url: sanitizeHttpUrl(fd.get('github_url')),
      email,
      social_links: String(fd.get('social_links') ?? '').trim() || null,
      donation_links: String(fd.get('donation_links') ?? '').trim() || null,
      site_icon: String(fd.get('site_icon') ?? '🌌').trim() || '🌌',
      site_name: String(fd.get('site_name') ?? '').trim() || 'SilentGalaxy',
    });
    await setFlash(db, ctx.session.id, msg.profileSaved);
    return redirectRes('/admin/dashboard?tab=tab-profile');
  }

  if (action === 'save_project') {
    const title = String(fd.get('title') ?? '').trim();
    const summary = String(fd.get('summary') ?? '').trim();
    if (!title || !summary) return renderError(ctx, msg.projectRequired);

    const statusRaw = String(fd.get('status') ?? '');
    const status: ProjectStatus = ['in_progress', 'completed', 'paused'].includes(statusRaw)
      ? (statusRaw as ProjectStatus)
      : 'in_progress';

    const resMsg = await saveProject(db, {
      id: Number(fd.get('project_id') ?? 0) || 0,
      title,
      summary,
      description: String(fd.get('description') ?? '').trim(),
      repo_url: sanitizeHttpUrl(fd.get('repo_url')),
      demo_url: sanitizeHttpUrl(fd.get('demo_url')),
      tech_stack: String(fd.get('tech_stack') ?? '').trim(),
      base_hours: Math.max(0, Math.round((Number(fd.get('base_hours') ?? 0) || 0) * 100) / 100),
      status,
      remove_image: false,
      stars_count: Number(fd.get('stars_count') ?? 0) || 0,
      forks_count: Number(fd.get('forks_count') ?? 0) || 0,
      is_fork: Boolean(fd.get('is_fork')),
      is_featured: Boolean(fd.get('is_featured')),
      emoji: String(fd.get('emoji') ?? '').trim() || null,
      section_id: Number(fd.get('section_id') ?? 1) || 1,
    }, null);
    await setFlash(db, ctx.session.id, resMsg);
    return redirectRes('/admin/dashboard');
  }

  if (action === 'delete_project') {
    await deleteProject(db, Number(fd.get('project_id') ?? 0) || 0);
    await setFlash(db, ctx.session.id, msg.projectDeleted);
    return redirectRes('/admin/dashboard');
  }

  return redirectRes('/admin/dashboard');
}