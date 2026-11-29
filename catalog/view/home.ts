import { e, nl2br, parseLines, sanitizeHttpUrl, splitTags } from '../../system/library/html';
import { kpiGrid, pillBar, renderLayout, siteTopbar } from '../../system/library/layout';
import type { AdminProfile, AnalyticsStats, CuratedResource, ProjectView, SectionItem } from '../../system/types';
import { catalogLang } from '../language/fa';

const EMOJIS = ['🚀', '⚡', '🪐', '🛡️', '🌐', '💎', '🤖', '📦', '🧠', '🔮', '⚙️', '🎨', '📱', '🔥', '✨'];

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

function renderProjectCard(p: ProjectView): string {
  const t = catalogLang.projects;
  const techs = splitTags(p.tech_stack);
  const visibleTechs = techs.slice(0, 4);
  const extraTechs = techs.length - visibleTechs.length;
  const repo = sanitizeHttpUrl(p.repo_url);
  const demo = sanitizeHttpUrl(p.demo_url);
  const emoji = p.emoji || getProjectEmoji(p.title, p.tech_stack || '');

  let reacts: Record<string, number> = {};
  try { reacts = JSON.parse(p.reactions || '{}'); } catch {}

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
    <article class="card project-card project-item-card" data-status="${e(p.status)}" data-fork="${p.is_fork}" data-featured="${p.is_featured}" data-search="${e(`${p.title} ${p.tech_stack || ''} ${p.summary}`.toLowerCase())}">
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
          <div class="project-reactions-bar notranslate" data-project-id="${p.id}">
            ${(['❤️', '🚀', '🔥', '⭐'] as const).map((r) => `<button type="button" class="btn-reaction" data-reaction="${r}"><span>${r}</span><strong class="react-count">${reacts[r] || 0}</strong></button>`).join('')}
          </div>
        </div>
        <template class="project-full-desc">${nl2br(p.description || p.summary)}</template>
        <template class="project-full-tags">${techs.map((tag) => `<span class="tag tag-sm">${e(tag)}</span>`).join('')}</template>
        ${stagesTemplate}
      </div>
    </article>`;
}

function renderResourceCard(r: CuratedResource): string {
  const safeUrl = sanitizeHttpUrl(r.url) ?? '#';
  return `
    <article class="card project-card resource-card">
      <div class="project-banner">
        <div class="banner-icon-wrap notranslate" aria-hidden="true">${e(r.icon || '⚡')}</div>
        <div class="banner-meta"><span class="status-pill">${e(r.category)}</span></div>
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
        </div>
      </div>
    </article>`;
}

function renderProjectSection(sec: SectionItem, secProjects: ProjectView[]): string {
  const t = catalogLang.projects;
  const filterBtns = `
    <button type="button" class="pill-btn filter-btn active" data-filter="all" data-i18n="filterAll">${t.filterAll}</button>
    <button type="button" class="pill-btn filter-btn" data-filter="in_progress" data-i18n="status_in_progress">${t.status.in_progress}</button>
    <button type="button" class="pill-btn filter-btn" data-filter="completed" data-i18n="status_completed">${t.status.completed}</button>
    <button type="button" class="pill-btn filter-btn" data-filter="forks" data-i18n="filterForks">🍴 فورک‌ها</button>
    <button type="button" class="pill-btn filter-btn" data-filter="featured" data-i18n="filterFeatured">⭐ منتخب</button>`;

  return `
    <section class="section-block" data-section-id="${sec.id}">
      <div class="section-head">
        <div>
          <h2><span class="sec-icon notranslate">${e(sec.icon)}</span> ${e(sec.title)} <span class="tag tag-sm notranslate">${secProjects.length}</span></h2>
          ${sec.subtitle ? `<p class="muted sec-sub">${e(sec.subtitle)}</p>` : ''}
          ${secProjects.length ? `<div class="search-box-wrap"><input type="search" class="project-search-input" data-i18n-ph="searchPh" placeholder="🔍 جستجو در نام، تکنولوژی‌ها و توضیحات..."></div>` : ''}
        </div>
        ${secProjects.length ? pillBar(null, t.filterAria, filterBtns, 'filters') : ''}
      </div>
      ${secProjects.length
        ? `<div class="projects-grid">${secProjects.map(renderProjectCard).join('')}</div>
           <div class="card empty-state empty-filter-state hidden" data-i18n="emptyFiltered">${t.emptyFiltered}</div>`
        : `<div class="card empty-state" data-i18n="emptyAll">${t.emptyAll}</div>`}
    </section>`;
}

function renderResourceSection(sec: SectionItem, secResources: CuratedResource[]): string {
  if (!secResources.length) return '';
  const byCat = new Map<string, CuratedResource[]>();
  for (const r of secResources) {
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }

  return `
    <section class="section-block" data-section-id="${sec.id}">
      <div class="section-head">
        <div>
          <h2><span class="sec-icon notranslate">${e(sec.icon)}</span> ${e(sec.title)} <span class="tag tag-sm notranslate">${secResources.length}</span></h2>
          ${sec.subtitle ? `<p class="muted sec-sub">${e(sec.subtitle)}</p>` : ''}
        </div>
      </div>
      ${Array.from(byCat.entries()).map(([cat, items]) => {
        const top3 = items.slice(0, 3);
        const rest = items.slice(3);
        const showLabel = `دیدن همه (${items.length} مورد در این دسته) ▾`;
        return `
          <div class="resource-category-group">
            <h3 class="resource-category-head">✦ ${e(cat)} <span class="tag tag-sm notranslate">${items.length}</span></h3>
            <div class="projects-grid">
              ${top3.map(renderResourceCard).join('')}
              ${rest.length ? `<div class="resources-rest-wrap hidden">${rest.map(renderResourceCard).join('')}</div>` : ''}
            </div>
            ${rest.length ? `<button type="button" class="btn btn-tonal btn-sm btn-expand-resources" data-count="${items.length}" data-show="${e(showLabel)}" data-hide="بستن موارد اضافی ▴">${showLabel}</button>` : ''}
          </div>`;
      }).join('')}
    </section>`;
}

export function renderHomePage(
  profile: AdminProfile,
  projects: ProjectView[],
  resources: CuratedResource[],
  sections: SectionItem[],
  stats: AnalyticsStats,
  isLoggedIn: boolean,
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
        <div class="live-status-item"><span data-i18n="liveClock">🇮🇷 تهران</span><strong id="iranClock" class="tabular-clock notranslate">--:--:--</strong></div>
      </div>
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

  ${(socials.length || donations.length) ? `
  <section id="connectShowcase" class="container connect-showcase" aria-label="پل‌های ارتباطی و حمایت">
    <div class="card connect-shell">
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
          return `
          <a href="${e(s.link)}" target="_blank" rel="noopener noreferrer" class="connect-card connect-card-social">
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
          if (d.isUrl) {
            return `
            <a href="${e(d.link)}" target="_blank" rel="noopener noreferrer" class="connect-card connect-card-donate">
              <span class="connect-icon connect-icon-donate notranslate" aria-hidden="true">${e(d.emoji)}</span>
              <div class="connect-meta">
                <strong class="connect-title" dir="auto">${e(d.name)}</strong>
                ${sub ? `<span class="connect-sub" dir="auto">${e(sub)}</span>` : ''}
              </div>
              <span class="connect-cta connect-cta-donate" data-i18n="donateVisitBtn">حمایت ↗</span>
            </a>`;
          }
          return `
          <button type="button" class="connect-card connect-card-donate btn-copy-val" data-copy="${e(d.link)}">
            <span class="connect-icon connect-icon-donate notranslate" aria-hidden="true">${e(d.emoji)}</span>
            <div class="connect-meta">
              <strong class="connect-title" dir="auto">${e(d.name)}</strong>
              ${sub ? `<span class="connect-sub" dir="auto">${e(sub)}</span>` : ''}
            </div>
            <span class="connect-cta connect-cta-donate" data-i18n="copyBtn">📋 کپی</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  </section>` : ''}

  <footer class="container site-footer">
    <p class="muted"><span data-i18n="footerText">${t.footer}</span> • <span class="notranslate">${e(siteName)}</span></p>
  </footer>`;

  return renderLayout({ title: `${siteName} | ${t.siteTitleSuffix}`, siteIcon: brandIcon, content });
}