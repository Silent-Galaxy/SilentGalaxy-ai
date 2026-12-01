import { e, nl2br, parseLines, sanitizeHttpUrl, splitTags } from '../../system/library/html';
import { kpiGrid, pillBar, renderLayout, siteTopbar } from '../../system/library/layout';
import { createEmptySnapshot, type MarketSnapshot } from '../../system/library/market-rates';
import { renderMarketDialogs, renderMarketSection } from './market-dock';
import type { AdminProfile, AnalyticsStats, CuratedResource, ProjectView, SectionItem } from '../../system/types';
import { catalogLang } from '../language/fa';

/** Centralized Material Design 3 progressive disclosure limits per section type */
const SHOWCASE_CONFIG = {
  projects: { initialVisible: 3, stepCount: 3 },
  resources: { initialVisible: 3, stepCount: 3, initialCategories: 2, categoryStep: 2 },
  connect: { initialVisible: 6, stepCount: 6 },
} as const;

function renderShowcaseControls(opts: {
  total: number;
  initial: number;
  step: number;
  unitFa: string;
  unitKey: string;
}): string {
  if (opts.total <= opts.initial) return '';
  const shown = Math.min(opts.initial, opts.total);
  const remaining = Math.max(0, opts.total - shown);
  const nextStep = Math.min(opts.step, remaining);
  const pct = Math.round((shown / opts.total) * 100);
  return `
    <div class="showcase-bar" data-total="${opts.total}">
      <div class="showcase-progress-meta">
        <span class="showcase-count-label" data-unit-key="${e(opts.unitKey)}" data-unit-fa="${e(opts.unitFa)}">نمایش <strong class="notranslate">${shown}</strong> از <strong class="notranslate">${opts.total}</strong> ${e(opts.unitFa)}</span>
        <div class="showcase-mini-track" aria-hidden="true"><div class="showcase-mini-fill" style="width: ${pct}%"></div></div>
      </div>
      <div class="showcase-actions">
        <button type="button" class="btn btn-tonal btn-sm btn-showcase-more">دیدن بیشتر (+${nextStep}) ▾</button>
        ${remaining > opts.step ? `<button type="button" class="btn btn-outline btn-sm btn-showcase-all">دیدن همه (${opts.total}) ▾</button>` : ''}
        <button type="button" class="btn btn-ghost btn-sm btn-showcase-less hidden" data-i18n="showcaseCollapse">نمایش کمتر ▴</button>
      </div>
    </div>`;
}


const EMOJIS = ['🚀', '⚡', '🪐', '🛡️', '🌐', '💎', '🤖', '📦', '🧠', '🔮', '⚙️', '🎨', '📱', '🔥', '✨'];

const REACTION_EMOJIS = ['❤️', '🚀', '🔥', '⭐'] as const;

function parseReactionsMeta(raw: string | null | undefined): { reacts: Record<string, number>; totalLikes: number } {
  let reacts: Record<string, number> = {};
  try { reacts = JSON.parse(raw || '{}'); } catch {}
  const totalLikes = REACTION_EMOJIS.reduce((sum, key) => sum + Math.max(0, Number(reacts[key] || 0)), 0);
  return { reacts, totalLikes };
}

function renderReactionsBar(kind: 'project' | 'resource', id: number, reacts: Record<string, number>): string {
  const attr = kind === 'resource' ? `data-resource-id="${id}"` : `data-project-id="${id}"`;
  return `
    <div class="project-reactions-bar notranslate" ${attr}>
      ${REACTION_EMOJIS.map((r) => `<button type="button" class="btn-reaction" data-reaction="${r}"><span>${r}</span><strong class="react-count">${reacts[r] || 0}</strong></button>`).join('')}
    </div>`;
}

function renderSortPillBar(kind: 'proj' | 'res', includeFeatured: boolean): string {
  const cls = kind === 'res' ? 'res-sort-btn' : 'proj-sort-btn';
  const attr = kind === 'res' ? 'data-res-sort' : 'data-proj-sort';
  const btns = `
    <button type="button" class="pill-btn ${cls} active" ${attr}="default" data-i18n="sortDefault">پیش‌فرض</button>
    <button type="button" class="pill-btn ${cls}" ${attr}="most_liked" data-i18n="sortMostLiked">❤️ بیشترین لایک</button>
    <button type="button" class="pill-btn ${cls}" ${attr}="newest" data-i18n="sortNewest">🕒 جدیدترین</button>
    ${includeFeatured ? `<button type="button" class="pill-btn ${cls}" ${attr}="featured" data-i18n="sortFeatured">⭐ منتخب</button>` : ''}`;
  return pillBar(null, 'مرتب‌سازی نمایش', btns, `tonal sort-pill-bar ${kind}-sort-bar`);
}

function getProjectEmoji(title: string, tech: string): string {
  const s = `${title} ${tech}`.toLowerCase();
  if (s.includes('قرآن') || s.includes('quran') || s.includes('کتاب')) return '📖';
  if (s.includes('bot') || s.includes('ai') || s.includes('هوش') || s.includes('ربات')) return '🤖';
  if (s.includes('shop') || s.includes('store') || s.includes('فروش')) return '🛍️';
  if (s.includes('cloud') || s.includes('server')) return '☁️';
  if (s.includes('web') || s.includes('site') || s.includes('سایت')) return '🌐';
  if (s.includes('sec') || s.includes('auth') || s.includes('امنیت')) return '🛡️';
  if (s.includes('app') || s.includes('mobile') || s.includes('موبایل')) return '📱';
  if (s.includes('game') || s.includes('بازی')) return '🎮';
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  return EMOJIS[hash % EMOJIS.length] ?? '📦';
}

function renderProjectCard(p: ProjectView, collapsed = false): string {
  const t = catalogLang.projects;
  const techs = splitTags(p.tech_stack);
  const visibleTechs = techs.slice(0, 4);
  const extraTechs = techs.length - visibleTechs.length;
  const repo = sanitizeHttpUrl(p.repo_url);
  const demo = sanitizeHttpUrl(p.demo_url);
  const emoji = p.emoji || getProjectEmoji(p.title, p.tech_stack || '');

  const { reacts, totalLikes } = parseReactionsMeta(p.reactions);

  const previewStages = p.stages.slice(0, 2);
  const roadmapPreview = p.stages.length
    ? `<ul class="mini-stages">${previewStages.map((st) => `
        <li class="mini-stage ${st.is_completed === 1 ? 'done' : ''}">
          <span class="mini-check notranslate">${st.is_completed === 1 ? '✓' : '○'}</span>
          <span class="mini-title" dir="auto">${e(st.title)}</span>
          <span class="mini-hours"><span class="notranslate">${Number(st.hours_spent).toFixed(1)}</span> <span data-i18n="hourShort">${t.hourUnit}</span></span>
        </li>`).join('')}</ul>`
    : `<div class="mini-stages-empty" data-i18n="roadmapEmpty">${t.roadmapEmpty}</div>`;

  const stagesTemplate = p.stages.length ? `
    <template class="project-full-stages">
      <div class="roadmap modal-roadmap">
        <div class="progress-head"><span data-i18n="roadmapTitle">${t.roadmapTitle}</span><strong><span class="notranslate">${p.stages_done}/${p.stages_total}</span> <span data-i18n="stageUnit">${t.stageUnit}</span> (<span class="notranslate">${p.progress}%</span>)</strong></div>
        <ul class="stage-list">${p.stages.map((st) => `
          <li class="stage-item ${st.is_completed === 1 ? 'done' : ''}">
            <span class="stage-check notranslate">${st.is_completed === 1 ? '✓' : '○'}</span>
            <div class="stage-info" dir="auto"><strong>${e(st.title)}</strong>${st.details ? `<small class="muted">${e(st.details)}</small>` : ''}</div>
            <span class="stage-hours"><span class="notranslate">${Number(st.hours_spent).toFixed(1)}</span> <span data-i18n="hourShort">${t.hourUnit}</span></span>
          </li>`).join('')}</ul>
      </div>
    </template>` : '';

  return `
    <article class="card project-card project-item-card${collapsed ? ' showcase-collapsed' : ''}" data-id="${p.id}" data-status="${e(p.status)}" data-fork="${p.is_fork}" data-featured="${p.is_featured}" data-likes="${totalLikes}" data-created="${e(p.created_at || '')}" data-search="${e(`${p.title} ${p.tech_stack || ''} ${p.summary}`.toLowerCase())}">
      <div class="project-banner">
        <div class="banner-icon-wrap notranslate" aria-hidden="true">${e(emoji)}</div>
        <div class="banner-meta">
          <div class="banner-pills">
            ${p.stars_count > 0 ? `<span class="time-pill notranslate">⭐ ${p.stars_count}</span>` : ''}
            ${p.forks_count > 0 ? `<span class="time-pill notranslate">🍴 ${p.forks_count}</span>` : ''}
            ${p.is_fork ? `<span class="status-pill status-paused" data-i18n="forkBadge">فورک</span>` : ''}
            <span class="status-pill status-${e(p.status)}" data-i18n="status_${e(p.status)}">${e(t.status[p.status] ?? p.status)}</span>
          </div>
          <span class="time-pill"><span class="notranslate">⏱ ${Number(p.total_hours).toFixed(1)}</span> <span data-i18n="hourUnit">${t.hourUnit}</span></span>
        </div>
      </div>
      <div class="project-body">
        <h3 dir="auto">${e(p.title)}</h3>
        <p class="project-summary" dir="auto">${e(p.summary)}</p>
        <p class="project-desc clamped" dir="auto">${p.description ? nl2br(p.description) : `<span class="muted" data-i18n="noDesc">${t.noDesc}</span>`}</p>
        <div class="tags project-tags-row notranslate">
          ${visibleTechs.map((tag) => `<span class="tag tag-sm">${e(tag)}</span>`).join('')}
          ${extraTechs > 0 ? `<span class="tag tag-sm tag-more">+${extraTechs}</span>` : ''}
        </div>
        <div class="project-footer">
          <div class="progress-wrap">
            <div class="progress-head"><span><span data-i18n="progressLabel">${t.progressLabel}</span> (<span class="notranslate">${p.stages_done}/${p.stages_total}</span> <span data-i18n="stageUnit">${t.stageUnit}</span>)</span><strong class="notranslate">${p.progress}%</strong></div>
            <div class="progress-bar"><div class="progress-fill" style="width: ${p.progress}%"></div></div>
          </div>
          <div class="roadmap-box">${roadmapPreview}</div>
          <div class="project-links">
            ${repo ? `<a href="${e(repo)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" data-i18n="githubBtn">${t.githubBtn}</a>` : ''}
            ${demo ? `<a href="${e(demo)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" data-i18n="demoBtn">${t.demoBtn}</a>` : ''}
            <button type="button" class="btn btn-ghost btn-sm project-read-more" data-i18n="detailsBtn">${t.detailsBtn} ↙</button>
          </div>
          ${renderReactionsBar('project', p.id, reacts)}
        </div>
        <template class="project-full-desc">${nl2br(p.description || p.summary)}</template>
        <template class="project-full-tags">${techs.map((tag) => `<span class="tag tag-sm">${e(tag)}</span>`).join('')}</template>
        ${stagesTemplate}
      </div>
    </article>`;
}

function renderResourceCard(r: CuratedResource, collapsed = false): string {
  const safeUrl = sanitizeHttpUrl(r.url) ?? '#';
  const searchMeta = `${r.title} ${r.category} ${r.description || ''}`.toLowerCase();
  const { reacts, totalLikes } = parseReactionsMeta(r.reactions);
  const isFeatured = Number(r.is_featured || 0) === 1 ? 1 : 0;
  return `
    <article class="card project-card resource-card${collapsed ? ' showcase-collapsed' : ''}" data-id="${r.id}" data-category="${e(r.category)}" data-featured="${isFeatured}" data-likes="${totalLikes}" data-order="${r.sort_order}" data-created="${e(r.created_at || '')}" data-search="${e(searchMeta)}">
      <div class="project-banner">
        <div class="banner-icon-wrap notranslate" aria-hidden="true">${e(r.icon || '⚡')}</div>
        <div class="banner-meta">
          <div class="banner-pills">
            ${isFeatured ? '<span class="status-pill status-completed" data-i18n="featuredBadge">⭐ منتخب</span>' : ''}
            <span class="status-pill">${e(r.category)}</span>
          </div>
        </div>
      </div>
      <div class="project-body">
        <h3 dir="auto">${e(r.title)}</h3>
        <p class="project-summary" dir="auto" ${r.description ? '' : 'data-i18n="resDefaultDesc"'}>${e(r.description || 'منبع و ابزار منتخب کاربردی')}</p>
        <div class="project-footer">
          <div class="project-links">
            <a href="${e(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" data-i18n="resVisit">ورود و مشاهده ↗</a>
            <button type="button" class="btn btn-ghost btn-sm resource-info-btn" data-i18n="resDetails"
              data-title="${e(r.title)}" data-url="${e(safeUrl)}" data-desc="${e(r.description || '')}"
              data-cat="${e(r.category)}" data-icon="${e(r.icon || '⚡')}">جزئیات و راهنما ↙</button>
          </div>
          ${renderReactionsBar('resource', r.id, reacts)}
        </div>
      </div>
    </article>`;
}

function renderProjectSection(sec: SectionItem, secProjects: ProjectView[]): string {
  const t = catalogLang.projects;
  const { initialVisible, stepCount } = SHOWCASE_CONFIG.projects;
  const totalCount = secProjects.length;
  const cardsHtml = secProjects.map((project, idx) => renderProjectCard(project, idx >= initialVisible)).join('');
  const filterBtns = `
    <button type="button" class="pill-btn filter-btn active" data-filter="all" data-i18n="filterAll">${t.filterAll}</button>
    <button type="button" class="pill-btn filter-btn" data-filter="in_progress" data-i18n="status_in_progress">${t.status.in_progress}</button>
    <button type="button" class="pill-btn filter-btn" data-filter="completed" data-i18n="status_completed">${t.status.completed}</button>
    <button type="button" class="pill-btn filter-btn" data-filter="forks" data-i18n="filterForks">🍴 فورک‌ها</button>
    <button type="button" class="pill-btn filter-btn" data-filter="featured" data-i18n="filterFeatured">⭐ منتخب</button>`;

  return `
    <section class="section-block project-section" data-section-id="${sec.id}" data-showcase-group data-showcase-item=".project-item-card" data-initial-visible="${initialVisible}" data-step-count="${stepCount}" data-visible-limit="${initialVisible}" data-expanded-all="0" data-unit-key="unitProjects" data-unit-fa="پروژه">
      <div class="section-head">
        <div>
          <h2><span class="sec-icon notranslate">${e(sec.icon)}</span> ${e(sec.title)} <span class="tag tag-sm notranslate">${totalCount}</span></h2>
          ${sec.subtitle ? `<p class="muted sec-sub">${e(sec.subtitle)}</p>` : ''}
        </div>
      </div>
      ${totalCount ? `
      <div class="section-toolbar">
        <div class="section-toolbar-pills">
          ${pillBar(null, t.filterAria, filterBtns, 'filters')}
          ${renderSortPillBar('proj', false)}
        </div>
        <div class="search-box-wrap"><input type="search" class="project-search-input section-search-input" data-i18n-ph="searchPh" placeholder="🔍 جستجو در نام، تکنولوژی‌ها و توضیحات..."></div>
      </div>
      <div class="projects-grid">${cardsHtml}</div>
      ${renderShowcaseControls({ total: totalCount, initial: initialVisible, step: stepCount, unitFa: 'پروژه', unitKey: 'unitProjects' })}
      <div class="card empty-state empty-filter-state hidden" data-i18n="emptyFiltered">${t.emptyFiltered}</div>`
        : `<div class="card empty-state" data-i18n="emptyAll">${t.emptyAll}</div>`}
    </section>`;
}

function renderResourceSection(sec: SectionItem, secResources: CuratedResource[]): string {
  if (!secResources.length) return '';
  const { initialVisible, stepCount, initialCategories, categoryStep } = SHOWCASE_CONFIG.resources;
  const byCat = new Map<string, CuratedResource[]>();
  for (const r of secResources) {
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }
  const categories = Array.from(byCat.keys());
  const catFilterBtns = categories.length > 1
    ? `<button type="button" class="pill-btn res-filter-btn active" data-res-filter="all" data-i18n="filterAll">همه</button>` +
      categories.map((cat) => `<button type="button" class="pill-btn res-filter-btn" data-res-filter="${e(cat)}">${e(cat)}</button>`).join('')
    : '';

  return `
    <section class="section-block resource-section" data-section-id="${sec.id}">
      <div class="section-head">
        <div>
          <h2><span class="sec-icon notranslate">${e(sec.icon)}</span> ${e(sec.title)} <span class="tag tag-sm notranslate">${secResources.length}</span></h2>
          ${sec.subtitle ? `<p class="muted sec-sub">${e(sec.subtitle)}</p>` : ''}
        </div>
      </div>
      <div class="section-toolbar">
        <div class="section-toolbar-pills">
          ${catFilterBtns ? pillBar(null, 'فیلتر دسته‌بندی منابع', catFilterBtns, 'filters res-filters') : ''}
          ${renderSortPillBar('res', true)}
        </div>
        <div class="search-box-wrap"><input type="search" class="res-search-input section-search-input" data-i18n-ph="resSearchPh" placeholder="🔍 جستجو در ابزارها، ربات‌ها و توضیحات..."></div>
      </div>
      <div class="resource-categories-container" data-showcase-group data-showcase-item=".resource-category-group" data-initial-visible="${initialCategories}" data-step-count="${categoryStep}" data-visible-limit="${initialCategories}" data-expanded-all="0" data-unit-key="unitCategories" data-unit-fa="دسته‌بندی">
        ${Array.from(byCat.entries()).map(([cat, items], catIdx) => `
          <div class="resource-category-group${catIdx >= initialCategories ? ' showcase-collapsed' : ''}" data-category="${e(cat)}" data-showcase-group data-showcase-item=".resource-card" data-initial-visible="${initialVisible}" data-step-count="${stepCount}" data-visible-limit="${initialVisible}" data-expanded-all="0" data-unit-key="unitResources" data-unit-fa="مورد">
            <h3 class="resource-category-head">✦ ${e(cat)} <span class="tag tag-sm notranslate">${items.length}</span></h3>
            <div class="projects-grid">${items.map((item, idx) => renderResourceCard(item, idx >= initialVisible)).join('')}</div>
            ${renderShowcaseControls({ total: items.length, initial: initialVisible, step: stepCount, unitFa: 'مورد', unitKey: 'unitResources' })}
          </div>`).join('')}
        ${renderShowcaseControls({ total: categories.length, initial: initialCategories, step: categoryStep, unitFa: 'دسته‌بندی', unitKey: 'unitCategories' })}
      </div>
      <div class="resource-flat-showcase hidden" data-showcase-group data-showcase-item=".resource-card" data-initial-visible="${initialVisible}" data-step-count="${stepCount}" data-visible-limit="${initialVisible}" data-expanded-all="0" data-unit-key="unitResources" data-unit-fa="مورد">
        <div class="projects-grid resource-flat-grid"></div>
        ${renderShowcaseControls({ total: secResources.length, initial: initialVisible, step: stepCount, unitFa: 'مورد', unitKey: 'unitResources' })}
      </div>
      <div class="card empty-state empty-filter-state hidden" data-i18n="emptyResourcesFiltered">موردی مطابق با جستجو یا فیلتر شما یافت نشد.</div>
    </section>`;
}

export function renderHomePage(
  profile: AdminProfile,
  projects: ProjectView[],
  resources: CuratedResource[],
  sections: SectionItem[],
  stats: AnalyticsStats,
  isLoggedIn: boolean,
  market: MarketSnapshot = createEmptySnapshot(),
): string {
  const t = catalogLang;
  const skills = splitTags(profile.skills);
  const visibleSkills = skills.slice(0, 6);
  const extraSkills = skills.slice(6);
  const completed = projects.filter((p) => p.status === 'completed').length;
  const totalHours = projects.reduce((s, p) => s + Number(p.total_hours), 0);
  const gh = sanitizeHttpUrl(profile.github_url);
  const socials = parseLines(profile.social_links, true);
  const donations = parseLines(profile.donation_links, false);

  const totalDev = stats.mobileVisits + stats.desktopVisits;
  const mobilePct = totalDev > 0 ? Math.round((stats.mobileVisits / totalDev) * 100) : 0;
  const desktopPct = totalDev > 0 ? 100 - mobilePct : 0;

  const brandIcon = profile.site_icon || '🌌';
  const siteName = profile.site_name || profile.full_name;
  const firstProjSecId = sections.find((s) => s.kind === 'projects')?.id ?? 1;
  const firstResSecId = sections.find((s) => s.kind === 'resources')?.id ?? 2;
  const secIdSet = new Set(sections.map((s) => s.id));
  const now = new Date();
  const ssrParts = (locale: string, opts: Intl.DateTimeFormatOptions): Record<string, string> => {
    try {
      const f = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tehran', ...opts });
      return Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
    } catch { return {}; }
  };
  const cp = ssrParts('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const padFa = (v?: string) => String(v || '').padStart(2, '۰').slice(-2);
  const initClock = { hh: padFa(cp.hour), mm: padFa(cp.minute), ss: padFa(cp.second) };
  const jp = ssrParts('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const jn = ssrParts('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const initJalali = { weekday: jp.weekday || '', mainDate: `${jp.day || '--'} ${jp.month || ''} ${jp.year || ''}`.trim(), numericDate: `${jn.year || ''}/${jn.month || ''}/${jn.day || ''}` };
  const gp = ssrParts('fa-IR-u-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const gn = ssrParts('fa-IR-u-ca-gregory', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const initGreg = { weekday: gp.weekday || '', mainDate: `${gp.day || '--'} ${gp.month || ''} ${gp.year || ''}`.trim(), numericDate: `${gn.year || ''}/${gn.month || ''}/${gn.day || ''}` };
  const flipDigit = (id: string, ch: string) => `<span class="flip-digit" id="${id}" data-val="${e(ch)}"><span class="flip-top">${e(ch)}</span><span class="flip-bottom">${e(ch)}</span><span class="flip-leaf-top">${e(ch)}</span><span class="flip-leaf-bottom">${e(ch)}</span></span>`;

  const topbarActions = `
    <button type="button" id="openDisplayPrefs" class="btn btn-ghost btn-sm" data-i18n="navSettings" aria-label="${t.nav.settings}">⚙ ${t.nav.settings}</button>
    <button type="button" id="themeToggle" class="btn btn-ghost btn-sm" data-i18n="navTheme" aria-label="${t.nav.theme}">🌓 ${t.nav.theme}</button>
    <a href="${isLoggedIn ? '/admin/dashboard' : '/admin/login'}" class="btn btn-tonal btn-sm" data-i18n="${isLoggedIn ? 'navDashboard' : 'navLogin'}">${isLoggedIn ? t.nav.dashboard : t.nav.login}</a>`;

  const skillsHtml = skills.length ? `
    <div class="tags skills-wrap">
      ${visibleSkills.map((s) => `<span class="tag skill-tag notranslate">${e(s)}</span>`).join('')}
      ${extraSkills.length ? `<span class="extra-skills hidden">${extraSkills.map((s) => `<span class="tag skill-tag notranslate">${e(s)}</span>`).join('')}</span>
        <button type="button" class="btn-skills-more" data-count="${extraSkills.length}" data-more="+${extraSkills.length} ${t.hero.skillsMore}" data-less="${t.hero.skillsLess}">+${extraSkills.length} ${t.hero.skillsMore}</button>` : ''}
    </div>` : '';

  const content = `
  ${siteTopbar({ icon: brandIcon, brand: siteName, actions: topbarActions })}
  <main class="container">
    <section class="hero card">
      <div class="hero-content">
        <span class="badge-accent">${e(profile.job_title)}</span>
        <h1>${e(profile.full_name)}</h1>
        <p class="hero-bio">${nl2br(profile.bio)}</p>
        ${skillsHtml}
        <div class="hero-links">
          ${gh ? `<a href="${e(gh)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" data-i18n="githubProfile">${t.hero.githubProfile}</a>` : ''}
          ${profile.email ? `<a href="mailto:${e(profile.email)}" class="btn btn-outline"><span data-i18n="contactPrefix">${t.hero.contactPrefix}</span> <span class="notranslate">${e(profile.email)}</span></a>` : ''}
          ${socials.map((s) => `<a href="${e(s.link)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm"><span class="notranslate">${e(s.emoji)}</span> ${e(s.name)}</a>`).join('')}
          ${donations.length ? `<button type="button" class="btn btn-tonal btn-sm" data-open-dialog="donationModal" data-i18n="donateBtn">☕ حمایت مالی</button>` : ''}
        </div>
      </div>
      ${kpiGrid([
        { value: projects.length, label: t.hero.kpiTotal, i18n: 'kpiTotal' },
        { value: completed, label: t.hero.kpiCompleted, i18n: 'kpiCompleted' },
        { value: totalHours.toFixed(1), label: t.hero.kpiHours, i18n: 'kpiHours' },
      ])}
      <div class="live-status-bar full-span" role="status" aria-label="وضعیت زنده سایت">
        <div class="live-status-item live-online-pill"><span class="pulse-dot"></span><strong id="liveOnlineLabel" data-i18n="liveOnline">آنلاین</strong></div>
        <div class="live-status-item"><span data-i18n="liveToday">امروز</span><strong id="liveToday" class="notranslate">${stats.todayVisits}</strong></div>
        <div class="live-status-item"><span data-i18n="liveMonth">این ماه</span><strong id="liveMonth" class="notranslate">${stats.monthVisits}</strong></div>
        <div class="live-status-item"><span data-i18n="liveYear">امسال</span><strong id="liveYear" class="notranslate">${stats.yearVisits}</strong></div>
        <div class="live-status-item"><span data-i18n="liveTotal">کل</span><strong id="liveTotal" class="notranslate">${stats.totalVisits}</strong></div>
        <div class="live-status-item"><span data-i18n="liveDevices">دستگاه</span><strong id="liveDevices" class="notranslate">📱 ${mobilePct}% · 💻 ${desktopPct}%</strong></div>
        <div class="live-status-item"><span data-i18n="liveGithub">گیت‌هاب</span><strong id="liveGhClicks" class="notranslate">${stats.githubClicks}</strong></div>
        <div class="live-status-item"><span data-i18n="liveDwell">⏳ حضور</span><strong id="userDwellTimer" class="tabular-timer notranslate">00:00</strong></div>
      </div>
      <div class="m3-time-dock full-span" aria-label="ساعت و تقویم زنده">
        <button type="button" id="liveClockCard" class="m3-clock-card" title="تغییر منطقه زمانی و تنظیمات ساعت">
          <div class="m3-clock-meta">
            <span class="m3-clock-zone"><span id="liveSyncIndicator" class="sync-dot"></span><span id="liveClockLabel">🕒 تهران</span></span>
            <span class="m3-clock-action" data-i18n="timeSettingsBtn">تغییر</span>
          </div>
          <div class="m3-flip-clock notranslate" dir="ltr">
            ${flipDigit('flipH1', initClock.hh[0] ?? '۰')}${flipDigit('flipH2', initClock.hh[1] ?? '۰')}
            <span class="flip-colon" aria-hidden="true">:</span>
            ${flipDigit('flipM1', initClock.mm[0] ?? '۰')}${flipDigit('flipM2', initClock.mm[1] ?? '۰')}
            <span class="flip-colon" aria-hidden="true">:</span>
            ${flipDigit('flipS1', initClock.ss[0] ?? '۰')}${flipDigit('flipS2', initClock.ss[1] ?? '۰')}
            <span id="flipAmPm" class="flip-ampm hidden"></span>
          </div>
        </button>
        <div class="m3-cal-pair">
          <button type="button" id="liveDateJalaliBtn" class="m3-cal-card" data-copy-value="${e(`${initJalali.weekday} ${initJalali.mainDate} (${initJalali.numericDate})`)}" title="کپی تاریخ شمسی">
            <div class="m3-cal-head"><span class="m3-cal-badge" data-i18n="calBadgeJalali">تقویم شمسی</span><span class="cal-weekday m3-cal-wk">${e(initJalali.weekday)}</span></div>
            <strong class="cal-main m3-cal-main notranslate">${e(initJalali.mainDate)}</strong>
            <span class="cal-num m3-cal-num notranslate" dir="ltr">${e(initJalali.numericDate)}</span>
          </button>
          <button type="button" id="liveDateGregorianBtn" class="m3-cal-card" data-copy-value="${e(`${initGreg.weekday} ${initGreg.mainDate} (${initGreg.numericDate})`)}" title="کپی تاریخ میلادی">
            <div class="m3-cal-head"><span class="m3-cal-badge" data-i18n="calBadgeGregorian">تقویم میلادی</span><span class="cal-weekday m3-cal-wk">${e(initGreg.weekday)}</span></div>
            <strong class="cal-main m3-cal-main notranslate">${e(initGreg.mainDate)}</strong>
            <span class="cal-num m3-cal-num notranslate" dir="ltr">${e(initGreg.numericDate)}</span>
          </button>
        </div>
      </div>
      ${renderMarketSection(market)}
    </section>

    ${sections.map((sec) => {
      if (sec.kind === 'projects') {
        const list = projects.filter((p) => {
          const sid = p.section_id && secIdSet.has(p.section_id) ? p.section_id : firstProjSecId;
          return sid === sec.id;
        });
        return renderProjectSection(sec, list);
      }
      const list = resources.filter((r) => {
        const sid = r.section_id && secIdSet.has(r.section_id) ? r.section_id : firstResSecId;
        return sid === sec.id;
      });
      return renderResourceSection(sec, list);
    }).join('')}

  </main>

    <dialog id="projectModal" class="m3-dialog" aria-labelledby="pmTitle">
      <div class="m3-dialog-head">
        <h3 id="pmTitle"></h3>
        <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="projectModal" aria-label="${t.projects.closeModal}">✕</button>
      </div>
      <div class="m3-dialog-body stack">
        <div id="pmTags" class="tags notranslate"></div>
        <div id="pmDesc" class="project-desc"></div>
        <div id="pmStages"></div>
        <div id="pmLinks" class="project-links"></div>
      </div>
    </dialog>

    <dialog id="donationModal" class="m3-dialog" aria-labelledby="donTitle">
      <div class="m3-dialog-head">
        <h3 id="donTitle" data-i18n="donTitle">☕ حمایت مالی و دونیت</h3>
        <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="donationModal">✕</button>
      </div>
      <div class="m3-dialog-body stack">
        <p class="muted" data-i18n="donSubtitle">با حمایت مالی، به توسعه و نگهداری پروژه‌ها و زیرساخت‌ها کمک می‌کنید:</p>
        <div class="stack">
          ${donations.map((d) => `
            <div class="stage-row donate-modal-row">
              <div class="stage-info">
                <strong><span class="notranslate">${e(d.emoji)}</span> ${e(d.name)}${d.note ? ` <span class="muted" style="font-weight:500;">— ${e(d.note)}</span>` : ''}</strong>
                ${d.isUrl
                  ? `<a href="${e(d.link)}" target="_blank" rel="noopener noreferrer" dir="ltr" class="donate-modal-link notranslate">${e(d.source || d.link)} ↗</a>`
                  : `<code dir="ltr" class="notranslate" style="user-select:all;word-break:break-all;">${e(d.link)}</code>`}
              </div>
              <div class="stage-meta">
                ${d.isUrl
                  ? `<a href="${e(d.link)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" data-i18n="donateVisitBtn">حمایت ↗</a>`
                  : `<button type="button" class="btn btn-tonal btn-sm btn-copy-val" data-copy="${e(d.link)}" data-i18n="copyBtn">📋 کپی</button>`}
              </div>
            </div>`).join('')}
        </div>
      </div>
    </dialog>

    <dialog id="resourceModal" class="m3-dialog" aria-labelledby="resModalTitle">
      <div class="m3-dialog-head">
        <div style="display:flex;align-items:center;gap:0.6rem;">
          <span id="resModalIcon" class="notranslate" style="font-size:1.6rem;">⚡</span>
          <h3 id="resModalTitle"></h3>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="resourceModal" aria-label="بستن">✕</button>
      </div>
      <div class="m3-dialog-body stack">
        <div><span class="field-label" data-i18n="resModalCatLbl">دسته‌بندی:</span> <span id="resModalCat" class="status-pill"></span></div>
        <div class="modal-desc-box"><p id="resModalDesc" dir="auto"></p></div>
        <div class="project-links" style="margin-top:0.5rem;">
          <a id="resModalLink" href="#" target="_blank" rel="noopener noreferrer" class="btn btn-primary" data-i18n="resModalVisit">ورود به وبسایت / ربات ↗</a>
          <button type="button" class="btn btn-outline" data-close-dialog="resourceModal" data-i18n="closeBtn">بستن</button>
        </div>
      </div>
    </dialog>
    ${renderMarketDialogs()}

  ${(socials.length || donations.length) ? (() => {
    const connectTotal = socials.length + donations.length;
    const { initialVisible: connInit, stepCount: connStep } = SHOWCASE_CONFIG.connect;
    let connectIdx = 0;
    return `
  <section id="connectShowcase" class="container connect-showcase" aria-label="پل‌های ارتباطی و حمایت">
    <div class="card connect-shell" data-showcase-group data-showcase-item=".connect-card" data-initial-visible="${connInit}" data-step-count="${connStep}" data-visible-limit="${connInit}" data-expanded-all="0" data-unit-key="unitLinks" data-unit-fa="مسیر">
      <div class="connect-head">
        <div>
          <span class="badge-accent" data-i18n="connectBadge">✨ ارتباط و حمایت</span>
          <h2 data-i18n="connectTitle">پل‌های ارتباطی، شبکه‌ها و حمایت مالی</h2>
          <p class="muted" data-i18n="connectSub">برای مشاهده فضاها، دنبال‌کردن فعالیت‌ها یا حمایت از توسعه پروژه‌ها کلیک کنید:</p>
        </div>
        ${donations.length ? `<button type="button" class="btn btn-tonal btn-sm" data-open-dialog="donationModal" data-i18n="donateAllBtn">☕ راه‌های حمایت مالی</button>` : ''}
      </div>
      <div class="connect-grid">
        ${socials.map((s) => {
          const sub = [s.note, s.source].filter(Boolean).join(' • ');
          const collapsed = connectIdx++ >= connInit ? ' showcase-collapsed' : '';
          return `
          <a href="${e(s.link)}" target="_blank" rel="noopener noreferrer" class="connect-card connect-card-social${collapsed}">
            <span class="connect-icon notranslate" aria-hidden="true">${e(s.emoji)}</span>
            <div class="connect-meta">
              <strong class="connect-title" dir="auto">${e(s.name)}</strong>
              ${sub ? `<span class="connect-sub" dir="auto">${e(sub)}</span>` : ''}
            </div>
            <span class="connect-cta" data-i18n="visitShort">مشاهده ↗</span>
          </a>`;
        }).join('')}
        ${donations.map((d) => {
          const sub = d.isUrl ? [d.note, d.source].filter(Boolean).join(' • ') : [d.note, d.link].filter(Boolean).join(' • ');
          const collapsed = connectIdx++ >= connInit ? ' showcase-collapsed' : '';
          if (d.isUrl) {
            return `
            <a href="${e(d.link)}" target="_blank" rel="noopener noreferrer" class="connect-card connect-card-donate${collapsed}">
              <span class="connect-icon connect-icon-donate notranslate" aria-hidden="true">${e(d.emoji)}</span>
              <div class="connect-meta">
                <strong class="connect-title" dir="auto">${e(d.name)}</strong>
                ${sub ? `<span class="connect-sub" dir="auto">${e(sub)}</span>` : ''}
              </div>
              <span class="connect-cta connect-cta-donate" data-i18n="donateVisitBtn">حمایت ↗</span>
            </a>`;
          }
          return `
          <button type="button" class="connect-card connect-card-donate btn-copy-val${collapsed}" data-copy="${e(d.link)}">
            <span class="connect-icon connect-icon-donate notranslate" aria-hidden="true">${e(d.emoji)}</span>
            <div class="connect-meta">
              <strong class="connect-title" dir="auto">${e(d.name)}</strong>
              ${sub ? `<span class="connect-sub" dir="auto">${e(sub)}</span>` : ''}
            </div>
            <span class="connect-cta connect-cta-donate" data-i18n="copyBtn">📋 کپی</span>
          </button>`;
        }).join('')}
      </div>
      ${renderShowcaseControls({ total: connectTotal, initial: connInit, step: connStep, unitFa: 'مسیر', unitKey: 'unitLinks' })}
    </div>
  </section>`;
  })() : ''}

  <footer class="container site-footer">
    <p class="muted"><span data-i18n="footerText">${t.footer}</span> • <span class="notranslate">${e(siteName)}</span></p>
  </footer>`;

  return renderLayout({ title: `${siteName} | ${t.siteTitleSuffix}`, siteIcon: brandIcon, content });
}