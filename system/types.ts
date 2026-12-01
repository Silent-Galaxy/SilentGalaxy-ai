export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export type ProjectStatus = 'in_progress' | 'completed' | 'paused';

export interface AdminProfile {
  id?: number;
  full_name: string;
  job_title: string;
  bio: string | null;
  skills: string | null;
  github_url: string | null;
  email: string | null;
  social_links: string | null;
  donation_links: string | null;
  site_icon: string;
  site_name: string | null;
  projects_heading: string;
  resources_heading: string;
}

export interface ProjectCategory {
  id: number;
  name: string;
  icon: string;
  description: string | null;
  sort_order: number;
}

export type SectionKind = 'projects' | 'resources';

export interface SectionItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  icon: string;
  kind: SectionKind;
  sort_order: number;
  is_visible: number;
}

export interface CuratedResource {
  id: number;
  section_id: number | null;
  title: string;
  url: string;
  description: string | null;
  category: string;
  icon: string | null;
  sort_order: number;
  is_featured?: number;
  reactions?: string | null;
  created_at: string;
}

export interface AnalyticsStats {
  todayVisits: number;
  monthVisits: number;
  yearVisits: number;
  totalVisits: number;
  mobileVisits: number;
  desktopVisits: number;
  githubClicks: number;
  onlineCount?: number;
}

export interface AdminLoginRecord {
  id: number;
  ip: string;
  location: string | null;
  user_agent: string | null;
  logged_in_at: string;
}

export interface ProjectStage {
  id: number;
  project_id: number;
  title: string;
  details: string | null;
  hours_spent: number;
  is_completed: number;
  sort_order: number;
  completed_at: string | null;
}

export interface ProjectView {
  id: number;
  title: string;
  summary: string;
  description: string | null;
  image_id: string | null;
  repo_url: string | null;
  demo_url: string | null;
  tech_stack: string | null;
  base_hours: number;
  status: ProjectStatus;
  stages: ProjectStage[];
  stages_total: number;
  stages_done: number;
  total_hours: number;
  progress: number;
  stars_count: number;
  forks_count: number;
  is_fork: number;
  is_featured: number;
  emoji: string | null;
  reactions: string | null;
  section_id: number | null;
  created_at?: string | null;
}

export interface ProjectMetrics {
  progress: number;
  done: number;
  total: number;
  total_hours: number;
  status: ProjectStatus;
}

export interface SessionData {
  id: string;
  admin_id: number;
  csrf_token: string;
  flash: string | null;
  expires_at: number;
}