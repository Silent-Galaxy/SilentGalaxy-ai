import { calcProjectMetrics } from '../../system/library/html';
import type { ProjectMetrics, ProjectStatus } from '../../system/types';

export async function computeProjectMetrics(db: D1Database, projectId: number): Promise<ProjectMetrics> {
  const proj = await db.prepare('SELECT base_hours, status FROM projects WHERE id = ?')
    .bind(projectId)
    .first<{ base_hours: number; status: ProjectStatus }>();
  if (!proj) return { progress: 0, done: 0, total: 0, total_hours: 0, status: 'in_progress' };

  const { results } = await db
    .prepare('SELECT is_completed, hours_spent FROM project_stages WHERE project_id = ?')
    .bind(projectId)
    .all<{ is_completed: number; hours_spent: number }>();

  let status: ProjectStatus = proj.status;
  if (results.length > 0 && status !== 'paused') {
    const done = results.filter((r) => r.is_completed === 1).length;
    status = done === results.length ? 'completed' : 'in_progress';
    await db.prepare("UPDATE projects SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(status, projectId).run();
  }

  return calcProjectMetrics(proj.base_hours, status, results);
}

export async function toggleStage(db: D1Database, stageId: number, done: boolean) {
  const row = await db.prepare('SELECT project_id FROM project_stages WHERE id = ?').bind(stageId).first<{ project_id: number }>();
  if (!row) throw new Error('مرحله یافت نشد.');
  const completedAt = done ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;
  await db.prepare('UPDATE project_stages SET is_completed = ?, completed_at = ? WHERE id = ?').bind(done ? 1 : 0, completedAt, stageId).run();
  return { completed_at: completedAt, metrics: await computeProjectMetrics(db, row.project_id) };
}

export async function addStage(db: D1Database, projectId: number, title: string, details: string, hours: number) {
  const ord = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_ord FROM project_stages WHERE project_id = ?')
    .bind(projectId).first<{ next_ord: number }>();
  const nextOrder = Number(ord?.next_ord ?? 1);
  const res = await db
    .prepare('INSERT INTO project_stages (project_id, title, details, hours_spent, sort_order) VALUES (?, ?, ?, ?, ?)')
    .bind(projectId, title, details || null, hours, nextOrder)
    .run();
  const id = Number(res.meta.last_row_id);
  return {
    stage: { id, title, details, hours_spent: hours, is_completed: 0 },
    metrics: await computeProjectMetrics(db, projectId),
  };
}

export async function deleteStage(db: D1Database, stageId: number) {
  const row = await db.prepare('SELECT project_id FROM project_stages WHERE id = ?').bind(stageId).first<{ project_id: number }>();
  if (!row) throw new Error('مرحله یافت نشد.');
  await db.prepare('DELETE FROM project_stages WHERE id = ?').bind(stageId).run();
  return computeProjectMetrics(db, row.project_id);
}