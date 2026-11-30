import { DEFAULT_SECTIONS } from '../../admin/model/section';
import { calcProjectMetrics } from '../../system/library/html';
import type { AdminProfile, ProjectStage, ProjectStatus, ProjectView, SectionItem } from '../../system/types';

export async function getResumeProfile(db: D1Database): Promise<AdminProfile> {
  try {
    const row = await db
      .prepare('SELECT * FROM admins ORDER BY id ASC LIMIT 1')
      .first<Record<string, unknown>>();

    if (row) {
      return {
        full_name: String(row.full_name ?? 'توسعه‌دهنده نرم‌افزار'),
        job_title: String(row.job_title ?? 'مهندس وب و بک‌اند'),
        bio: row.bio ? String(row.bio) : null,
        skills: row.skills ? String(row.skills) : null,
        github_url: row.github_url ? String(row.github_url) : null,
        email: row.email ? String(row.email) : null,
        social_links: row.social_links ? String(row.social_links) : null,
        donation_links: row.donation_links ? String(row.donation_links) : null,
        site_icon: row.site_icon ? String(row.site_icon) : '🌌',
        site_name: row.site_name ? String(row.site_name) : 'SilentGalaxy',
        projects_heading: 'پروژه‌ها و نقشه راه پیشرفت',
        resources_heading: 'ابزارها، ربات‌ها و منابع پیشنهادی',
      };
    }
  } catch (err) {
    console.error('getResumeProfile error:', err);
  }

  return {
    full_name: 'توسعه‌دهنده نرم‌افزار',
    job_title: 'مهندس وب و بک‌اند',
    bio: 'رزومه هوشمند و پیگیری شفاف مراحل توسعه پروژه‌ها.',
    skills: 'TypeScript, Cloudflare Workers, D1, HTML5, CSS3, Git',
    github_url: null,
    email: null,
    social_links: null,
    donation_links: null,
    site_icon: '🌌',
    site_name: 'SilentGalaxy',
    projects_heading: 'پروژه‌ها و نقشه راه پیشرفت',
    resources_heading: 'ابزارها، ربات‌ها و منابع پیشنهادی',
  };
}

export async function getVisibleSections(db: D1Database): Promise<SectionItem[]> {
  try {
    const { results } = await db
      .prepare('SELECT id, slug, title, subtitle, icon, kind, sort_order, is_visible FROM sections WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC')
      .all<SectionItem>();
    return results && results.length ? results : DEFAULT_SECTIONS;
  } catch {
    return DEFAULT_SECTIONS;
  }
}

export async function getProjectsWithStages(db: D1Database): Promise<ProjectView[]> {
  try {
    const [projRes, stageRes] = await db.batch([
      db.prepare('SELECT * FROM projects ORDER BY created_at DESC, id DESC'),
      db.prepare('SELECT * FROM project_stages ORDER BY sort_order ASC, id ASC'),
    ]);

    const projects = (projRes?.results ?? []) as unknown as Record<string, unknown>[];
    if (!projects.length) return [];

    const stagesRaw = (stageRes?.results ?? []) as unknown as ProjectStage[];

    const byProject = new Map<number, ProjectStage[]>();
    for (const st of stagesRaw ?? []) {
      const arr = byProject.get(st.project_id) ?? [];
      arr.push(st);
      byProject.set(st.project_id, arr);
    }

    return projects.map((p) => {
      const pid = Number(p.id);
      const stages = byProject.get(pid) ?? [];
      const status = (p.status as ProjectStatus) ?? 'in_progress';
      const baseHours = Number(p.base_hours ?? 0);
      const m = calcProjectMetrics(baseHours, status, stages);

      return {
        id: pid,
        section_id: p.section_id ? Number(p.section_id) : 1,
        title: String(p.title ?? ''),
        summary: String(p.summary ?? ''),
        description: p.description ? String(p.description) : null,
        image_id: p.image_id ? String(p.image_id) : null,
        repo_url: p.repo_url ? String(p.repo_url) : null,
        demo_url: p.demo_url ? String(p.demo_url) : null,
        tech_stack: p.tech_stack ? String(p.tech_stack) : null,
        base_hours: baseHours,
        status,
        stages,
        stages_total: m.total,
        stages_done: m.done,
        total_hours: m.total_hours,
        progress: m.progress,
        stars_count: Number(p.stars_count ?? 0),
        forks_count: Number(p.forks_count ?? 0),
        is_fork: Number(p.is_fork ?? 0),
        is_featured: Number(p.is_featured ?? 0),
        emoji: p.emoji ? String(p.emoji) : null,
        reactions: p.reactions ? String(p.reactions) : '{}',
        created_at: p.created_at ? String(p.created_at) : null,
      };
    });
  } catch (err) {
    console.error('getProjectsWithStages error:', err);
    return [];
  }
}

export async function getMediaById(db: D1Database, id: string): Promise<{ mime_type: string; bytes: Uint8Array } | null> {
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(id)) return null;
  const row = await db.prepare('SELECT mime_type, data FROM media WHERE id = ?').bind(id).first<{ mime_type: string; data: unknown }>();
  if (!row || !row.data) return null;

  let bytes: Uint8Array;
  if (row.data instanceof Uint8Array) {
    bytes = row.data;
  } else if (row.data instanceof ArrayBuffer) {
    bytes = new Uint8Array(row.data);
  } else if (ArrayBuffer.isView(row.data)) {
    const view = row.data as ArrayBufferView;
    bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  } else if (Array.isArray(row.data)) {
    bytes = Uint8Array.from(row.data as number[]);
  } else if (typeof row.data === 'string') {
    bytes = new TextEncoder().encode(row.data);
  } else {
    bytes = new Uint8Array(0);
  }
  if (bytes.length === 0) return null;
  return { mime_type: row.mime_type || 'image/jpeg', bytes };
}