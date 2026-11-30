import { e, sanitizeHttpUrl } from '../../system/library/html';
import type { CuratedResource, SectionItem } from '../../system/types';

export function renderAdminResourceRow(r: CuratedResource, secMap: Map<number, SectionItem>): string {
  const safeUrl = sanitizeHttpUrl(r.url) ?? '#';
  const secId = r.section_id ?? 2;
  const secTitle = secMap.get(secId)?.title;
  const icon = r.icon || '⚡';
  const isFeatured = Number(r.is_featured || 0) === 1;
  let likesCount = 0;
  try {
    const parsed = JSON.parse(r.reactions || '{}') as Record<string, unknown>;
    for (const v of Object.values(parsed)) likesCount += Math.max(0, Number(v) || 0);
  } catch {}
  return `
  <article class="resource-admin-item" data-res-id="${r.id}" data-sort-order="${r.sort_order}">
    <div class="resource-admin-main">
      <div class="resource-admin-icon" aria-hidden="true">${e(icon)}</div>
      <div class="resource-admin-info">
        <div class="resource-admin-title-row">
          <strong>${e(r.title)}</strong>
          <span class="tag tag-sm">${e(r.category)}</span>
          ${secTitle ? `<span class="tag tag-sm tag-tonal">${e(secTitle)}</span>` : ''}
          <span class="time-pill" title="ترتیب نمایش (عدد کمتر = بالاتر)">#${r.sort_order}</span>
          ${isFeatured ? '<span class="status-pill">⭐ منتخب</span>' : ''}
          ${likesCount > 0 ? `<span class="time-pill">❤️ ${likesCount}</span>` : ''}
        </div>
        <a class="resource-admin-url" href="${e(safeUrl)}" target="_blank" rel="noopener noreferrer" dir="ltr">${e(r.url)}</a>
        ${r.description ? `<div class="resource-admin-desc">${e(r.description)}</div>` : ''}
      </div>
    </div>
    <div class="stage-meta">
      <button type="button" class="btn btn-outline btn-sm btn-edit-resource"
        data-id="${r.id}" data-section-id="${secId}" data-title="${e(r.title)}"
        data-url="${e(r.url)}" data-category="${e(r.category)}" data-icon="${e(icon)}"
        data-order="${r.sort_order}" data-featured="${isFeatured ? 1 : 0}" data-desc="${e(r.description || '')}">ویرایش</button>
      <button type="button" class="btn btn-ghost btn-sm btn-del-resource" data-id="${r.id}" title="حذف منبع" aria-label="حذف منبع">✕</button>
    </div>
  </article>`;
}

export function renderResourcesTab(resources: CuratedResource[], sections: SectionItem[], isActive: boolean): string {
  const secMap = new Map(sections.map((s) => [s.id, s]));
  const resourceSections = sections.filter((s) => s.kind === 'resources');
  const emojis = ['⚡', '🤖', '🧠', '✨', '🛠️', '💎', '🎮', '📚', '✈️', '🌐', '🔗', '🎯'];
  const defaultCats = ['هوش مصنوعی و ابزارها', 'ربات‌های کاربردی', 'ارز دیجیتال و گیمینگ', 'منابع برنامه‌نویسی و دانلود'];
  const catPresets = Array.from(new Set([...defaultCats, ...resources.map((r) => r.category.trim()).filter(Boolean)]));

  return `
    <section id="tab-resources" class="admin-panel ${isActive ? 'active' : ''}" role="tabpanel">
      <div class="stack">
        <div class="card stack admin-form-card" id="resourceFormCard">
          <div class="admin-panel-head">
            <div>
              <h2>مدیریت ابزارها، ربات‌ها و منابع پیشنهادی</h2>
              <p class="muted" style="margin:0.25rem 0 0;">ابزارهای هوش مصنوعی، ربات‌های تلگرام و سایت‌های مفید را ثبت و دسته‌بندی کنید.</p>
            </div>
            <span class="badge-accent" id="resourceModeBadge">✨ افزودن مورد جدید</span>
          </div>
          <div id="resourceFormAlert" class="alert hidden" role="alert"></div>
          <form id="resourceForm" class="stack" novalidate>
            <input type="hidden" name="resource_id" value="0">
            <div class="form-row">
              <label>عنوان منبع / ابزار *
                <input type="text" name="title" id="resourceTitleInput" required maxlength="120" placeholder="مثلاً Claude AI یا ربات تلگرام">
              </label>
              <label>لینک وبسایت یا ربات *
                <input type="url" name="url" id="resourceUrlInput" required dir="ltr" placeholder="https://claude.ai">
                <span class="field-hint">اگر https:// را ننویسید، به‌صورت خودکار اضافه می‌شود.</span>
              </label>
            </div>
            <div class="form-row">
              <label>بخش نمایش در سایت
                <select name="section_id" id="resourceSectionSelect">
                  ${(resourceSections.length ? resourceSections : sections).map((s) => `<option value="${s.id}" data-title="${e(s.title)}">${e(s.icon)} ${e(s.title)}</option>`).join('')}
                </select>
              </label>
              <div class="field-group">
                <label>برچسب دسته‌بندی *
                  <input type="text" name="category" id="resourceCategoryInput" required list="categoryList" value="هوش مصنوعی و ابزارها" placeholder="هوش مصنوعی، ربات تلگرام...">
                </label>
                <datalist id="categoryList">
                  ${catPresets.map((c) => `<option value="${e(c)}">`).join('')}
                </datalist>
                <div class="chip-suggestions">
                  ${catPresets.map((c) => `<button type="button" class="chip-suggest btn-quick-fill${c === 'هوش مصنوعی و ابزارها' ? ' active' : ''}" data-target="resourceCategoryInput" data-value="${e(c)}">${e(c)}</button>`).join('')}
                </div>
              </div>
            </div>
            <div class="form-row">
              <div class="field-group">
                <label>آیکون یا ایموجی
                  <input type="text" name="icon" id="resourceIconInput" value="⚡" maxlength="8">
                </label>
                <div class="chip-suggestions">
                  ${emojis.map((em) => `<button type="button" class="chip-suggest btn-quick-emoji${em === '⚡' ? ' active' : ''}" data-target="resourceIconInput" data-emoji="${em}">${em}</button>`).join('')}
                </div>
              </div>
              <div class="field-group">
                <label>ترتیب نمایش (اولویت)
                  <input type="number" name="sort_order" id="resourceSortOrderInput" value="0" step="1">
                </label>
                <span class="field-hint">عدد کمتر = نمایش بالاتر در سایت (مثلاً ۱ بالاتر از ۲؛ ۰ = پیش‌فرض و جدیدترین‌ها بالاتر).</span>
                <div class="chip-suggestions">
                  <button type="button" class="chip-suggest btn-quick-fill" data-target="resourceSortOrderInput" data-value="1">۱ (بالای لیست)</button>
                  <button type="button" class="chip-suggest btn-quick-fill" data-target="resourceSortOrderInput" data-value="5">۵ (میانی)</button>
                  <button type="button" class="chip-suggest btn-quick-fill" data-target="resourceSortOrderInput" data-value="10">۱۰ (پایین‌تر)</button>
                  <button type="button" class="chip-suggest btn-quick-fill active" data-target="resourceSortOrderInput" data-value="0">۰ (پیش‌فرض)</button>
                </div>
              </div>
            </div>
            <label>توضیح کوتاه (اختیاری)
              <textarea name="description" id="resourceDescInput" rows="2" maxlength="400" placeholder="معرفی کوتاه درباره کاربرد این ابزار یا ربات..."></textarea>
            </label>
            <label class="checkbox-inline"><input type="checkbox" name="is_featured" id="resourceFeaturedInput" value="1"><span>منبع ویژه و منتخب (Featured ⭐)</span></label>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary" id="btnSaveResource">+ ثبت منبع جدید</button>
              <button type="button" class="btn btn-ghost hidden" id="btnCancelResourceEdit">انصراف از ویرایش</button>
            </div>
          </form>
        </div>

        <div class="card stack">
          <div class="admin-list-toolbar">
            <div class="admin-panel-head" style="gap:0.55rem;">
              <h3>📋 لیست منابع ثبت‌شده</h3>
              <span class="time-pill" id="resourceListCount">${resources.length} مورد</span>
            </div>
            <div class="search-box-wrap">
              <input type="search" id="adminResourceSearch" class="section-search-input" placeholder="🔍 جستجو در عنوان، دسته، لینک...">
            </div>
          </div>
          <div id="resourceEmptyState" class="empty-state ${resources.length ? 'hidden' : ''}">هنوز ابزاری یا منبعی ثبت نشده است. از فرم بالا اولین مورد را اضافه کنید.</div>
          <div id="resourceSearchEmpty" class="empty-state hidden">موردی با این عبارت جستجو پیدا نشد.</div>
          <div class="resource-admin-list stack" id="resourceAdminList">
            ${resources.map((r) => renderAdminResourceRow(r, secMap)).join('')}
          </div>
        </div>
      </div>
    </section>`;
}