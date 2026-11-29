import { detectImageMime, randomHex } from '../../system/library/crypto';
import type { ProjectStatus } from '../../system/types';

const MAX_IMAGE_BYTES = 1536 * 1024; // 1.5 MB (D1 BLOB-safe)

export interface ProjectInput {
  id: number;
  title: string;
  summary: string;
  description: string;
  repo_url: string | null;
  demo_url: string | null;
  tech_stack: string;
  base_hours: number;
  status: ProjectStatus;
  remove_image: boolean;
  stars_count?: number;
  forks_count?: number;
  is_fork?: boolean;
  is_featured?: boolean;
  emoji?: string | null;
  section_id?: number | null;
}

export async function fetchGitHubRepoData(repoUrl: string): Promise<{
  ok: boolean;
  title?: string;
  summary?: string;
  tech_stack?: string;
  stars?: number;
  forks?: number;
  is_fork?: boolean;
  error?: string;
}> {
  try {
    const clean = repoUrl.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    const parts = clean.split('/');
    if (parts.length < 2 || !parts[0] || !parts[1]) {
      return { ok: false, error: 'آدرس ریپازیتوری گیت‌هاب نامعتبر است (مثال: owner/repo)' };
    }
    const [owner, repo] = parts;
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        'User-Agent': 'SilentGalaxy-Cloudflare-App',
        'Accept': 'application/vnd.github.v3+json',
      },
    });
    if (!res.ok) {
      if (res.status === 404) return { ok: false, error: 'ریپازیتوری مورد نظر در گیت‌هاب یافت نشد یا خصوصی است.' };
      return { ok: false, error: `خطای گیت‌هاب (${res.status})` };
    }
    const data = (await res.json()) as {
      name?: string;
      description?: string;
      language?: string;
      topics?: string[];
      stargazers_count?: number;
      forks_count?: number;
      fork?: boolean;
    };
    const topics = Array.isArray(data.topics) ? data.topics : [];
    const techStack = [data.language, ...topics].filter(Boolean).join(', ');

    return {
      ok: true,
      title: data.name ?? '',
      summary: data.description ?? '',
      tech_stack: techStack,
      stars: Number(data.stargazers_count ?? 0),
      forks: Number(data.forks_count ?? 0),
      is_fork: Boolean(data.fork),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطا در ارتباط با سرور گیت‌هاب' };
  }
}

export async function processImageUpload(
  db: D1Database,
  file: File | string | null,
): Promise<{ ok: true; imageId: string | null } | { ok: false; error: string }> {
  if (!(file instanceof File) || file.size === 0) return { ok: true, imageId: null };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: 'حجم تصویر نباید بیشتر از ۱.۵ مگابایت باشد.' };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImageMime(bytes);
  if (!mime) return { ok: false, error: 'فقط تصاویر معتبر JPG، PNG یا WebP مجاز هستند.' };

  const id = `proj_${randomHex(12)}`;
  await db
    .prepare('INSERT INTO media (id, mime_type, data, size_bytes) VALUES (?, ?, ?, ?)')
    .bind(id, mime, bytes.slice().buffer, bytes.byteLength)
    .run();
  return { ok: true, imageId: id };
}

export async function saveProject(db: D1Database, input: ProjectInput, uploadedImageId: string | null): Promise<string> {
  if (input.id > 0) {
    const old = await db.prepare('SELECT image_id FROM projects WHERE id = ?').bind(input.id).first<{ image_id: string | null }>();
    const oldImg = old?.image_id ?? null;
    let nextImg = oldImg;

    if (uploadedImageId) {
      nextImg = uploadedImageId;
      if (oldImg) await db.prepare('DELETE FROM media WHERE id = ?').bind(oldImg).run();
    } else if (input.remove_image) {
      nextImg = null;
      if (oldImg) await db.prepare('DELETE FROM media WHERE id = ?').bind(oldImg).run();
    }

    const secId = input.section_id && input.section_id > 0 ? input.section_id : 1;
    await db
      .prepare(
        "UPDATE projects SET title=?, summary=?, description=?, image_id=?, repo_url=?, demo_url=?, tech_stack=?, base_hours=?, status=?, stars_count=?, forks_count=?, is_fork=?, is_featured=?, emoji=?, section_id=?, updated_at=datetime('now') WHERE id=?",
      )
      .bind(
        input.title, input.summary, input.description, nextImg, input.repo_url, input.demo_url,
        input.tech_stack, input.base_hours, input.status, Number(input.stars_count ?? 0),
        Number(input.forks_count ?? 0), input.is_fork ? 1 : 0, input.is_featured ? 1 : 0,
        input.emoji || null, secId, input.id,
      )
      .run();
    return 'پروژه با موفقیت ویرایش شد.';
  }

  const secId = input.section_id && input.section_id > 0 ? input.section_id : 1;
  await db
    .prepare(
      'INSERT INTO projects (title, summary, description, image_id, repo_url, demo_url, tech_stack, base_hours, status, stars_count, forks_count, is_fork, is_featured, emoji, section_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(
      input.title, input.summary, input.description, uploadedImageId, input.repo_url, input.demo_url,
      input.tech_stack, input.base_hours, input.status, Number(input.stars_count ?? 0),
      Number(input.forks_count ?? 0), input.is_fork ? 1 : 0, input.is_featured ? 1 : 0,
      input.emoji || null, secId,
    )
    .run();
  return 'پروژه جدید با موفقیت ثبت شد. اکنون مراحل آن را اضافه کنید.';
}

export async function deleteProject(db: D1Database, projectId: number): Promise<void> {
  if (projectId <= 0) return;
  const row = await db.prepare('SELECT image_id FROM projects WHERE id = ?').bind(projectId).first<{ image_id: string | null }>();
  await db.prepare('DELETE FROM projects WHERE id = ?').bind(projectId).run();
  if (row?.image_id) await db.prepare('DELETE FROM media WHERE id = ?').bind(row.image_id).run();
}