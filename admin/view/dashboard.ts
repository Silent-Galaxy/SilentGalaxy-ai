import { e, parseLines, sanitizeHttpUrl } from '../../system/library/html';
import { kpiGrid, pillBar, renderLayout, siteTopbar } from '../../system/library/layout';
import type { AdminLoginRecord, AdminProfile, AnalyticsStats, CuratedResource, ProjectView, SectionItem } from '../../system/types';
import { adminLang } from '../language/fa';

function renderAdminProject(p: ProjectView, csrf: string, sectionTitle?: string): string {
  const t = adminLang.dashboard.list;
  return `
  <article class="card admin-project" data-project-id="${p.id}">
    <div class="admin-proj-head">
      <div>
        <h3>${e(p.emoji || '🚀')} ${e(p.title)} ${sectionTitle ? `<span class="tag tag-sm">${e(sectionTitle)}</span>` : ''}</h3>
        <span class="muted">
          ${t.totalHours} <strong data-total-hours>${Number(p.total_hours).toFixed(1)}</strong> ${t.hoursUnit} |
          ${t.stagesLabel} <strong data-stage-count>${p.stages_done}/${p.stages_total}</strong> |
          ${t.progressLabel} <strong data-progress-text>${p.progress}%</strong>
        </span>
      </div>
      <div class="form-actions">
        <a href="?edit=${p.id}" class="btn btn-outline btn-sm">${t.editBtn}</a>
        <form method="post" action="/admin/dashboard" onsubmit="return confirm('${t.deleteConfirm}');">
          <input type="hidden" name="csrf_token" value="${e(csrf)}">
          <input type="hidden" name="action" value="delete_project">
          <input type="hidden" name="project_id" value="${p.id}">
          <button type="submit" class="btn btn-danger btn-sm">${t.deleteBtn}</button>
        </form>
      </div>
    </div>
    <div class="progress-bar"><div class="progress-fill" data-progress-fill style="width: ${p.progress}%"></div></div>
    <ul class="admin-stage-list">
      ${p.stages.map((st) => `
        <li class="stage-row ${st.is_completed === 1 ? 'done' : ''}" data-stage-id="${st.id}">
          <label class="stage-label">
            <input type="checkbox" class="stage-toggle" ${st.is_completed === 1 ? 'checked' : ''}>
            <span><strong>${e(st.title)}</strong>${st.details ? ` — ${e(st.details)}` : ''}</span>
          </label>
          <div class="stage-meta">
            <span class="time-pill">${Number(st.hours_spent).toFixed(1)} ${t.hoursUnit}</span>
            <button type="button" class="btn btn-ghost btn-sm stage-delete" title="${t.deleteStageTitle}">✕</button>
          </div>
        </li>`).join('')}
    </ul>
    <form class="add-stage-form" data-project-id="${p.id}">
      <input type="text" name="title" required placeholder="${t.stageTitlePh}">
      <input type="text" name="details" placeholder="${t.stageDetailsPh}">
      <input type="number" name="hours_spent" step="0.5" min="0" value="1" placeholder="${t.stageHoursPh}">
      <button type="submit" class="btn btn-primary btn-sm">${t.addStageBtn}</button>
    </form>
  </article>`;
}

function renderLinkBuilder(
  name: string,
  title: string,
  rawVal: string | null,
  kind: 'social' | 'donation',
): string {
  const items = parseLines(rawVal, kind === 'social');
  const presets = kind === 'social'
    ? [['📺', 'یوتیوب', 'ویدیوها و آموزش‌ها'], ['✈️', 'تلگرام', 'کانال و ارتباط سریع'], ['📸', 'اینستاگرام', 'استوری و پست‌ها'], ['🐙', 'گیت‌هاب', 'کدها و مخازن'], ['💼', 'لینکدین', 'پروفایل حرفه‌ای'], ['𝕏', 'ایکس', 'توییت‌ها'], ['🌐', 'وبسایت', 'صفحه رسمی']]
    : [['☕', 'دونیت', 'حمایت از پروژه‌ها'], ['⚡', 'زرین‌پال', 'پرداخت آنلاین ریالی'], ['🌟', 'حامی‌باش', 'حمایت مالی'], ['💎', 'تتر (TRC20)', 'شبکه ترون'], ['💳', 'کارت بانکی', 'شماره کارت']];
  const linkPh = kind === 'social' ? 'https://youtube.com/@username' : 'https://zarinp.al/... یا شماره کارت / ولت';
  const rowsHtml = (items.length ? items : [{ emoji: kind === 'social' ? '📺' : '☕', name: '', note: '', link: '' }]).map((it) => `
    <div class="link-builder-row">
      <input type="text" class="lb-emoji" maxlength="8" placeholder="${kind === 'social' ? '📺' : '☕'}" value="${e(it.emoji)}" aria-label="ایموجی">
      <input type="text" class="lb-name" placeholder="${kind === 'social' ? 'نام (مثلاً یوتیوب)' : 'نام (مثلاً دونیت)'}" value="${e(it.name)}" aria-label="نام">
      <input type="text" class="lb-note" placeholder="توضیح کوتاه کناری (اختیاری)" value="${e(it.note)}" aria-label="متن کوتاه">
      <input type="text" class="lb-link" dir="ltr" placeholder="${linkPh}" value="${e(it.link)}" aria-label="لینک یا آدرس">
      <button type="button" class="btn btn-ghost btn-sm lb-del" title="حذف ردیف">✕</button>
    </div>`).join('');

  return `
    <div class="field-group link-builder" data-kind="${kind}">
      <span class="field-label">${title}</span>
      <textarea name="${e(name)}" class="hidden link-builder-value">${e(rawVal ?? '')}</textarea>
      <div class="chip-suggestions">
        ${presets.map(([em, nm, nt]) => `<button type="button" class="chip-suggest lb-preset" data-emoji="${em}" data-name="${e(nm)}" data-note="${e(nt)}">${em} + ${e(nm)}</button>`).join('')}
      </div>
      <div class="link-builder-rows stack">${rowsHtml}</div>
      <div><button type="button" class="btn btn-tonal btn-sm lb-add">+ افزودن مورد جدید</button></div>
    </div>`;
}

export function renderDashboardPage(
  profile: AdminProfile,
  projects: ProjectView[],
  resources: CuratedResource[],
  sections: SectionItem[],
  stats: AnalyticsStats,
  logins: AdminLoginRecord[],
  csrf: string,
  editProject: ProjectView | null,
  flash = '',
  error = '',
  activeTab = '',
): string {
  const d = adminLang.dashboard;
  const isEditing = editProject !== null;
  const validTabs = new Set(['tab-projects', 'tab-editor', 'tab-sections', 'tab-resources', 'tab-analytics', 'tab-profile']);
  const currentTab = isEditing ? 'tab-editor' : (validTabs.has(activeTab) ? activeTab : 'tab-projects');
  const stVal = editProject?.status ?? 'in_progress';
  const totalHours = projects.reduce((s, p) => s + Number(p.total_hours), 0);
  const totalStagesDone = projects.reduce((s, p) => s + p.stages_done, 0);

  const totalDev = stats.mobileVisits + stats.desktopVisits || 1;
  const mobilePct = Math.round((stats.mobileVisits / totalDev) * 100);
  const desktopPct = stats.totalVisits > 0 ? 100 - mobilePct : 0;

  const secMap = new Map(sections.map((s) => [s.id, s]));
  const projectSections = sections.filter((s) => s.kind === 'projects');
  const resourceSections = sections.filter((s) => s.kind === 'resources');
  const siteIcon = profile.site_icon || '🌌';
  const siteName = profile.site_name || 'SilentGalaxy';
  const emojis = ['🌌', '🚀', '⚡', '🪐', '🛡️', '💎', '🤖', '📖', '🛍️', '🎮', '☁️', '📱', '🔮', '🧠'];

  const tabBtns = [
    ['tab-projects', `${d.tabs.projects} (${projects.length})`],
    ['tab-editor', isEditing ? d.tabs.editorEdit : d.tabs.editorNew],
    ['tab-sections', `${d.tabs.sections} (${sections.length})`],
    ['tab-resources', `ابزارها و منابع (${resources.length})`],
    ['tab-analytics', '📊 آمار و امنیت'],
    ['tab-profile', d.tabs.profile],
  ].map(([id, label]) => `<button type="button" class="pill-btn ${currentTab === id ? 'active' : ''}" data-tab-target="${id}" role="tab">${label}</button>`).join('');

  const topbarActions = `
    <button type="button" id="openDisplayPrefs" class="btn btn-ghost btn-sm" aria-label="${d.displayBtn}">⚙ ${d.displayBtn}</button>
    <button type="button" id="themeToggle" class="btn btn-ghost btn-sm" aria-label="${d.themeBtn}">🌓 ${d.themeBtn}</button>
    <a href="/" class="btn btn-outline btn-sm">${d.viewSite}</a>
    <form method="post" action="/admin/logout" style="display:inline">
      <input type="hidden" name="csrf_token" value="${e(csrf)}">
      <button type="submit" class="btn btn-danger btn-sm">${d.logout}</button>
    </form>`;

  const content = `
  ${siteTopbar({ icon: siteIcon, brand: `${siteName} — ${d.brand}`, actions: topbarActions })}
  <main class="container admin-main">
    ${flash ? `<div class="alert alert-success">${e(flash)}</div>` : ''}
    ${error ? `<div class="alert alert-error">${e(error)}</div>` : ''}
    <div class="admin-toolbar">${pillBar('adminTabs', 'مدیریت', tabBtns, 'tonal', 'tablist')}</div>

    <section id="tab-projects" class="admin-panel ${currentTab === 'tab-projects' ? 'active' : ''}" role="tabpanel">
      ${kpiGrid([
        { value: projects.length, label: d.kpi.projects },
        { value: totalStagesDone, label: d.kpi.stagesDone },
        { value: totalHours.toFixed(1), label: d.kpi.totalHours },
      ], 'admin-kpi')}
      <div class="stack">
        ${projects.length ? projects.map((p) => renderAdminProject(p, csrf, secMap.get(p.section_id ?? 1)?.title)).join('') : `<div class="card empty-state">${d.list.empty}</div>`}
      </div>
    </section>

    <section id="tab-editor" class="admin-panel ${currentTab === 'tab-editor' ? 'active' : ''}" role="tabpanel">
      <div class="card">
        <h2>${isEditing ? d.project.editHeading : d.project.addHeading}</h2>
        <form method="post" action="/admin/dashboard" class="stack">
          <input type="hidden" name="csrf_token" value="${e(csrf)}">
          <input type="hidden" name="action" value="save_project">
          <input type="hidden" name="project_id" value="${editProject?.id ?? 0}">
          <div class="form-row">
            <label>${d.project.title} <input type="text" name="title" required value="${e(editProject?.title ?? '')}"></label>
            <label>دسته‌بندی / بخش نمایش
              <select name="section_id">
                ${(projectSections.length ? projectSections : sections).map((s) => `<option value="${s.id}" ${(editProject?.section_id ?? 1) === s.id ? 'selected' : ''}>${e(s.icon)} ${e(s.title)}</option>`).join('')}
              </select>
            </label>
          </div>
          <label>${d.project.summary} <input type="text" name="summary" required maxlength="300" value="${e(editProject?.summary ?? '')}"></label>
          <label>${d.project.description} <textarea name="description" rows="4">${e(editProject?.description ?? '')}</textarea></label>
          <div class="form-row">
            <label>${d.project.repoUrl}
              <div class="input-with-action">
                <input type="url" name="repo_url" id="projectRepoUrl" dir="ltr" placeholder="https://github.com/owner/repo" value="${e(editProject?.repo_url ?? '')}">
                <button type="button" id="btnFetchGitHub" class="btn btn-tonal btn-sm">⚡ واکشی گیت‌هاب</button>
              </div>
            </label>
            <label>${d.project.demoUrl} <input type="url" name="demo_url" dir="ltr" value="${e(editProject?.demo_url ?? '')}"></label>
          </div>
          <div class="form-row">
            <label class="checkbox-inline"><input type="checkbox" name="is_fork" id="projectIsFork" value="1" ${editProject?.is_fork ? 'checked' : ''}><span>پروژه فورک‌شده است (Fork)</span></label>
            <label class="checkbox-inline"><input type="checkbox" name="is_featured" value="1" ${editProject?.is_featured ? 'checked' : ''}><span>پروژه ویژه و منتخب (Featured ⭐)</span></label>
          </div>
          <div class="form-row">
            <label>ایموجی کارت پروژه
              <input type="text" name="emoji" id="projectEmojiInput" value="${e(editProject?.emoji ?? '')}" placeholder="مثلاً 🚀 یا ⚡">
              <div class="chip-suggestions" style="margin-top:0.35rem;">
                ${emojis.map((em) => `<button type="button" class="chip-suggest btn-quick-emoji" data-target="projectEmojiInput" data-emoji="${em}">${em}</button>`).join('')}
              </div>
            </label>
            <div class="form-row">
              <label>ستاره‌های گیت‌هاب ⭐ <input type="number" min="0" name="stars_count" id="projectStars" value="${e(editProject?.stars_count ?? 0)}"></label>
              <label>فورک‌های گیت‌هاب 🍴 <input type="number" min="0" name="forks_count" id="projectForks" value="${e(editProject?.forks_count ?? 0)}"></label>
            </div>
          </div>
          <div class="field-group">
            <span class="field-label">${d.project.techStack}</span>
            <div class="chip-field" data-suggestions="TypeScript,Cloudflare Workers,D1 Database,HTML5,CSS3,JavaScript,React,Python,Docker,Git">
              <input type="hidden" name="tech_stack" value="${e(editProject?.tech_stack ?? '')}">
              <div class="chip-box" dir="ltr"><input type="text" class="chip-typer" placeholder="${d.project.techPh}"></div>
              <div class="chip-suggestions" dir="ltr"></div>
            </div>
          </div>
          <div class="form-row">
            <label>${d.project.baseHours} <input type="number" step="0.5" min="0" name="base_hours" value="${e(editProject?.base_hours ?? 0)}"></label>
            <label>${d.project.status}
              <select name="status">
                <option value="in_progress" ${stVal === 'in_progress' ? 'selected' : ''}>${d.project.statusInProgress}</option>
                <option value="completed" ${stVal === 'completed' ? 'selected' : ''}>${d.project.statusCompleted}</option>
                <option value="paused" ${stVal === 'paused' ? 'selected' : ''}>${d.project.statusPaused}</option>
              </select>
            </label>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">${isEditing ? d.project.submitEdit : d.project.submitNew}</button>
            ${isEditing ? `<a href="/admin/dashboard" class="btn btn-ghost">${d.project.cancelEdit}</a>` : ''}
          </div>
        </form>
      </div>
    </section>

    <section id="tab-sections" class="admin-panel ${currentTab === 'tab-sections' ? 'active' : ''}" role="tabpanel">
      <div class="card stack">
        <h2>🗂️ مدیریت بخش‌ها و دسته‌بندی‌های صفحه اصلی</h2>
        <p class="muted">نام عناوین اصلی مثل «پروژه‌ها و نقشه راه پیشرفت» یا «ابزارها، ربات‌ها و منابع پیشنهادی» را تغییر دهید یا دسته‌بندی‌های جدید بسازید و زیرمجموعه آن آیتم اضافه کنید.</p>
        <form id="sectionForm" class="stack">
          <input type="hidden" name="id" value="0">
          <div class="form-row">
            <label>عنوان بخش / دسته‌بندی <input type="text" name="title" required placeholder="مثلاً پروژه‌های هوش مصنوعی یا ربات‌های تلگرام"></label>
            <label>توضیح زیرعنوان (اختیاری) <input type="text" name="subtitle" placeholder="توضیح کوتاه زیر تیتر بخش..."></label>
          </div>
          <div class="form-row">
            <label>نوع محتوای زیرمجموعه
              <select name="kind">
                <option value="projects">پروژه‌محور (همراه با مراحل، ساعت و نقشه راه)</option>
                <option value="resources">منابع، ربات‌ها، ابزارها و لینک‌های سریع</option>
              </select>
            </label>
            <div class="form-row">
              <label>آیکون (ایموجی) <input type="text" name="icon" value="🚀"></label>
              <label>ترتیب نمایش <input type="number" name="sort_order" value="${sections.length + 1}"></label>
            </div>
          </div>
          <label class="checkbox-inline"><input type="checkbox" name="is_visible" value="1" checked><span>نمایش این بخش در صفحه اصلی سایت</span></label>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary btn-sm" id="btnSaveSection">+ ثبت / ذخیره بخش</button>
            <button type="button" class="btn btn-ghost btn-sm hidden" id="btnCancelSectionEdit">انصراف از ویرایش</button>
          </div>
        </form>
        <div class="stack" style="margin-top:0.5rem;">
          ${sections.map((s) => `
            <div class="stage-row" data-sec-id="${s.id}">
              <div class="stage-info">
                <strong>${e(s.icon)} ${e(s.title)} <span class="tag tag-sm">${s.kind === 'projects' ? 'پروژه‌ها' : 'منابع/ابزارها'}</span> ${s.is_visible ? '' : '<span class="tag tag-sm">مخفی</span>'}</strong>
                ${s.subtitle ? `<small class="muted">${e(s.subtitle)}</small>` : ''}
              </div>
              <div class="stage-meta">
                <span class="time-pill">#${s.sort_order}</span>
                <button type="button" class="btn btn-outline btn-sm btn-edit-section"
                  data-id="${s.id}" data-title="${e(s.title)}" data-subtitle="${e(s.subtitle ?? '')}"
                  data-icon="${e(s.icon)}" data-kind="${e(s.kind)}" data-order="${s.sort_order}" data-visible="${s.is_visible}">ویرایش</button>
                ${s.id > 2 ? `<button type="button" class="btn btn-ghost btn-sm btn-del-section" data-id="${s.id}" title="حذف بخش">✕</button>` : ''}
              </div>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <section id="tab-resources" class="admin-panel ${currentTab === 'tab-resources' ? 'active' : ''}" role="tabpanel">
      <div class="card stack">
        <h2>مدیریت ابزارها، ربات‌ها و منابع پیشنهادی</h2>
        <form id="resourceForm" class="stack">
          <input type="hidden" name="id" value="0">
          <div class="form-row">
            <label>عنوان منبع/ابزار <input type="text" name="title" required placeholder="مثلاً Claude AI یا ربات تلگرام"></label>
            <label>لینک وبسایت یا بات <input type="url" name="url" required dir="ltr" placeholder="https://..."></label>
          </div>
          <div class="form-row">
            <label>بخش نمایش در سایت
              <select name="section_id">
                ${(resourceSections.length ? resourceSections : sections).map((s) => `<option value="${s.id}">${e(s.icon)} ${e(s.title)}</option>`).join('')}
              </select>
            </label>
            <label>برچسب دسته‌بندی
              <input type="text" name="category" required list="categoryList" placeholder="هوش مصنوعی، کریپتو، ربات تلگرام...">
              <datalist id="categoryList">
                <option value="هوش مصنوعی و ابزارها"><option value="ربات‌های کاربردی"><option value="ارز دیجیتال و گیمینگ"><option value="منابع برنامه‌نویسی و دانلود">
              </datalist>
            </label>
          </div>
          <div class="form-row">
            <label>آیکون یا ایموجی <input type="text" name="icon" value="⚡"></label>
            <label>ترتیب نمایش <input type="number" name="sort_order" value="0"></label>
          </div>
          <label>توضیح کوتاه <textarea name="description" rows="2" placeholder="معرفی کوتاه از این ابزار..."></textarea></label>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary btn-sm">+ ثبت / به‌روزرسانی منبع</button>
            <button type="button" class="btn btn-ghost btn-sm hidden" id="btnCancelResourceEdit">انصراف از ویرایش</button>
          </div>
        </form>
        <div class="resource-admin-list stack" style="margin-top: 0.75rem;">
          ${resources.map((r) => {
            const safeUrl = sanitizeHttpUrl(r.url) ?? '#';
            return `
            <div class="stage-row" data-res-id="${r.id}">
              <div class="stage-info">
                <strong>${e(r.icon || '🔗')} ${e(r.title)} <span class="tag tag-sm">${e(r.category)}</span></strong>
                <small class="muted"><a href="${e(safeUrl)}" target="_blank" rel="noopener noreferrer" dir="ltr">${e(r.url)}</a>${r.description ? ` — ${e(r.description)}` : ''}</small>
              </div>
              <div class="stage-meta">
                <button type="button" class="btn btn-outline btn-sm btn-edit-resource"
                  data-id="${r.id}" data-section-id="${r.section_id ?? 2}" data-title="${e(r.title)}"
                  data-url="${e(r.url)}" data-category="${e(r.category)}" data-icon="${e(r.icon || '⚡')}"
                  data-order="${r.sort_order}" data-desc="${e(r.description || '')}">ویرایش</button>
                <button type="button" class="btn btn-ghost btn-sm btn-del-resource" data-id="${r.id}" title="حذف منبع">✕</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>

    <section id="tab-analytics" class="admin-panel ${currentTab === 'tab-analytics' ? 'active' : ''}" role="tabpanel">
      <div class="card stack">
        <h2>📊 آمار ترافیک یکتا و امنیت سیستم</h2>
        ${kpiGrid([
          { value: stats.todayVisits, label: 'بازدید امروز' },
          { value: stats.monthVisits, label: 'بازدید این ماه' },
          { value: stats.yearVisits, label: 'بازدید امسال' },
        ])}
        ${kpiGrid([
          { value: stats.totalVisits, label: 'کل بازدیدهای یکتا' },
          { value: stats.githubClicks, label: 'ورودی به گیت‌هاب' },
          { value: `${mobilePct}% / ${desktopPct}%`, label: 'موبایل / کامپیوتر' },
        ])}
        <h3 style="margin-top: 0.5rem;">🛡️ آخرین ورودهای موفق مدیر (Audit Log)</h3>
        <div class="stack">
          ${logins.map((l) => `
            <div class="stage-row">
              <div class="stage-info">
                <strong>آی‌پی: <code dir="ltr">${e(l.ip)}</code> — موقعیت: ${e(l.location || 'نامشخص')}</strong>
                <small class="muted" dir="ltr">${e(l.user_agent || '')}</small>
              </div>
              <span class="time-pill">${e(l.logged_in_at)}</span>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <section id="tab-profile" class="admin-panel ${currentTab === 'tab-profile' ? 'active' : ''}" role="tabpanel">
      <div class="card">
        <h2>${d.profile.heading}</h2>
        <form method="post" action="/admin/dashboard" class="stack">
          <input type="hidden" name="csrf_token" value="${e(csrf)}">
          <input type="hidden" name="action" value="update_profile">
          <div class="form-row">
            <label>${d.profile.siteName} <input type="text" name="site_name" value="${e(siteName)}" placeholder="SilentGalaxy"></label>
            <label>${d.profile.siteIcon}
              <input type="text" name="site_icon" id="siteIconInput" value="${e(siteIcon)}" style="max-width: 140px;">
              <div class="chip-suggestions" style="margin-top:0.35rem;">
                ${emojis.slice(0, 10).map((em) => `<button type="button" class="chip-suggest btn-quick-emoji" data-target="siteIconInput" data-emoji="${em}">${em}</button>`).join('')}
              </div>
            </label>
          </div>
          <div class="form-row">
            <label>${d.profile.fullName} <input type="text" name="full_name" required value="${e(profile.full_name)}"></label>
            <label>${d.profile.jobTitle} <input type="text" name="job_title" required value="${e(profile.job_title)}"></label>
          </div>
          <label>${d.profile.bio} <textarea name="bio" rows="3">${e(profile.bio ?? '')}</textarea></label>
          <div class="field-group">
            <span class="field-label">${d.profile.skills}</span>
            <div class="chip-field" data-suggestions="TypeScript,Cloudflare Workers,D1,JavaScript,HTML5,CSS3,Git,Python,React">
              <input type="hidden" name="skills" value="${e(profile.skills ?? '')}">
              <div class="chip-box" dir="ltr"><input type="text" class="chip-typer" placeholder="${d.profile.skillsPh}"></div>
              <div class="chip-suggestions" dir="ltr"></div>
            </div>
          </div>
          <div class="form-row">
            <label>${d.profile.github} <input type="url" name="github_url" dir="ltr" value="${e(profile.github_url ?? '')}"></label>
            <label>${d.profile.email} <input type="email" name="email" dir="ltr" value="${e(profile.email ?? '')}"></label>
          </div>
          ${renderLinkBuilder('social_links', 'لینک‌های شبکه‌های مجازی و فضاهای ارتباطی (ایموجی، نام، توضیح کوتاه و لینک)', profile.social_links ?? null, 'social')}
          ${renderLinkBuilder('donation_links', 'حمایت مالی و دونیت (ایموجی، نام، توضیح کوتاه و لینک درگاه یا شماره کارت/ولت)', profile.donation_links ?? null, 'donation')}
          <button type="submit" class="btn btn-primary">${d.profile.saveBtn}</button>
        </form>
      </div>
    </section>
  </main>`;

  return renderLayout({ title: `${siteName} | ${d.pageTitle}`, siteIcon, bodyCsrf: csrf, content });
}