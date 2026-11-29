import type { AdminProfile } from '../../system/types';

export async function updateAdminProfile(
  db: D1Database,
  adminId: number,
  data: Omit<AdminProfile, 'id' | 'projects_heading' | 'resources_heading'>,
): Promise<void> {
  await db
    .prepare(
      'UPDATE admins SET full_name = ?, job_title = ?, bio = ?, skills = ?, github_url = ?, email = ?, social_links = ?, donation_links = ?, site_icon = ?, site_name = ? WHERE id = ?',
    )
    .bind(
      data.full_name,
      data.job_title,
      data.bio,
      data.skills,
      data.github_url,
      data.email,
      data.social_links ?? null,
      data.donation_links ?? null,
      data.site_icon || '🌌',
      data.site_name || 'SilentGalaxy',
      adminId,
    )
    .run();
}