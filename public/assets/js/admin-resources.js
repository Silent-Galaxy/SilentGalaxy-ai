(() => {
  'use strict';

  const resourceForm = document.getElementById('resourceForm');
  const sectionForm = document.getElementById('sectionForm');
  if (!resourceForm && !sectionForm) return;

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);
  const setVal = (sel, val, ctx = document) => { const el = $(sel, ctx); if (el) el.value = val; };
  const toast = (msg, isError = false) => { window.SG_UI?.showSnackbar?.(msg, isError); };

  const postApi = async (payload) => {
    const res = await fetch('/admin/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, csrf_token: document.body.dataset.csrf || '' }),
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await res.json() : null;
    if (!res.ok || !data?.ok) throw new Error(data?.error || `خطا در ارتباط با سرور (${res.status})`);
    return data;
  };

  const normalizeHttpUrl = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return '';
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) ? s : (/^[^\s/]+\.[^\s]{2,}/.test(s) ? `https://${s}` : s);
    try { const u = new URL(candidate); return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : ''; } catch { return ''; }
  };

  const syncQuickChips = (targetId) => {
    const val = $(`#${targetId}`)?.value.trim() ?? '';
    $$('.btn-quick-emoji, .btn-quick-fill').forEach((b) => {
      if (b.dataset.target === targetId) {
        b.classList.toggle('active', (b.classList.contains('btn-quick-emoji') ? b.dataset.emoji : b.dataset.value) === val);
      }
    });
  };

  const setResourceAlert = (msg = '', isError = true) => {
    const box = $('#resourceFormAlert');
    if (!box) return;
    box.textContent = msg;
    box.classList.toggle('hidden', !msg);
    box.classList.toggle('alert-error', Boolean(msg) && isError);
    box.classList.toggle('alert-success', Boolean(msg) && !isError);
  };

  const resetResourceForm = () => {
    if (!resourceForm) return;
    resourceForm.reset();
    [['input[name="resource_id"]', '0'], ['#resourceCategoryInput', 'هوش مصنوعی و ابزارها'], ['#resourceIconInput', '⚡'], ['#resourceSortOrderInput', '0']].forEach(([s, v]) => setVal(s, v, resourceForm));
    $$('.field-invalid', resourceForm).forEach((el) => el.classList.remove('field-invalid'));
    $('#resourceFormCard')?.classList.remove('is-editing');
    if ($('#resourceModeBadge')) $('#resourceModeBadge').textContent = '✨ افزودن مورد جدید';
    if ($('#btnSaveResource')) $('#btnSaveResource').textContent = '+ ثبت منبع جدید';
    $('#btnCancelResourceEdit')?.classList.add('hidden');
    setResourceAlert('');
    ['resourceCategoryInput', 'resourceIconInput', 'resourceSortOrderInput'].forEach(syncQuickChips);
  };

  const filterAdminResources = () => {
    const list = $('#resourceAdminList');
    if (!list) return;
    const q = ($('#adminResourceSearch')?.value || '').trim().toLowerCase();
    const items = Array.from($$('.resource-admin-item', list));
    let shown = 0;
    items.forEach((it) => { const ok = !q || it.textContent.toLowerCase().includes(q); it.classList.toggle('hidden', !ok); if (ok) shown++; });
    $('#resourceEmptyState')?.classList.toggle('hidden', items.length > 0);
    $('#resourceSearchEmpty')?.classList.toggle('hidden', !(items.length > 0 && shown === 0));
  };

  const syncResourceList = () => {
    const list = $('#resourceAdminList');
    if (!list) return;
    const items = Array.from($$('.resource-admin-item', list))
      .sort((a, b) => (Number(a.dataset.sortOrder || 0) - Number(b.dataset.sortOrder || 0)) || (Number(b.dataset.resId || 0) - Number(a.dataset.resId || 0)));
    items.forEach((el) => list.appendChild(el));
    if ($('#resourceListCount')) $('#resourceListCount').textContent = `${items.length} مورد`;
    if ($('#resourceTabCount')) $('#resourceTabCount').textContent = String(items.length);
    filterAdminResources();
  };

  const createResourceItem = (r, secTitle) => {
    const mk = (tag, cls, txt = '') => { const el = document.createElement(tag); if (cls) el.className = cls; if (txt) el.textContent = txt; return el; };
    const art = mk('article', 'resource-admin-item is-just-saved');
    art.dataset.resId = String(r.id); art.dataset.sortOrder = String(r.sort_order ?? 0);
    const main = mk('div', 'resource-admin-main'), ico = mk('div', 'resource-admin-icon', r.icon || '⚡');
    ico.setAttribute('aria-hidden', 'true');
    const info = mk('div', 'resource-admin-info'), row = mk('div', 'resource-admin-title-row');
    row.append(mk('strong', '', r.title), mk('span', 'tag tag-sm', r.category));
    if (secTitle) row.appendChild(mk('span', 'tag tag-sm tag-tonal', secTitle));
    let likes = 0;
    try { Object.values(JSON.parse(r.reactions || '{}')).forEach((v) => { likes += Math.max(0, Number(v) || 0); }); } catch {}
    if (Number(r.is_featured || 0) === 1) row.appendChild(mk('span', 'status-pill', '⭐ منتخب'));
    if (likes > 0) row.appendChild(mk('span', 'time-pill', `❤️ ${likes}`));
    const pill = mk('span', 'time-pill', `#${r.sort_order ?? 0}`); pill.title = 'ترتیب نمایش (عدد کمتر = بالاتر)'; row.appendChild(pill);
    const link = mk('a', 'resource-admin-url', r.url);
    Object.assign(link, { href: normalizeHttpUrl(r.url) || '#', target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' });
    info.append(row, link);
    if (r.description) info.appendChild(mk('div', 'resource-admin-desc', r.description));
    main.append(ico, info);
    const meta = mk('div', 'stage-meta'), editBtn = mk('button', 'btn btn-outline btn-sm btn-edit-resource', 'ویرایش');
    editBtn.type = 'button';
    Object.assign(editBtn.dataset, { id: String(r.id), sectionId: String(r.section_id ?? 2), title: r.title, url: r.url, category: r.category, icon: r.icon || '⚡', order: String(r.sort_order ?? 0), featured: Number(r.is_featured || 0) === 1 ? '1' : '0', desc: r.description || '' });
    const delBtn = mk('button', 'btn btn-ghost btn-sm btn-del-resource', '✕');
    delBtn.type = 'button'; delBtn.dataset.id = String(r.id); delBtn.title = 'حذف منبع'; delBtn.setAttribute('aria-label', 'حذف منبع');
    meta.append(editBtn, delBtn); art.append(main, meta); return art;
  };

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('button');
    if (!btn) return;

    if (btn.classList.contains('btn-quick-fill') || (btn.classList.contains('btn-quick-emoji') && btn.dataset.target === 'resourceIconInput')) {
      e.stopImmediatePropagation();
      const targetId = btn.dataset.target || '';
      const inp = $(`#${targetId}`);
      if (inp) {
        inp.value = btn.classList.contains('btn-quick-emoji') ? (btn.dataset.emoji || '') : (btn.dataset.value ?? '');
        inp.classList.remove('field-invalid');
        syncQuickChips(targetId);
      }
      return;
    }

    if (btn.classList.contains('btn-edit-section') && sectionForm) {
      e.stopImmediatePropagation();
      [['input[name="section_id"]', btn.dataset.id || '0'], ['input[name="title"]', btn.dataset.title || ''], ['input[name="subtitle"]', btn.dataset.subtitle || ''], ['input[name="icon"]', btn.dataset.icon || '🚀'], ['select[name="kind"]', btn.dataset.kind || 'projects'], ['input[name="sort_order"]', btn.dataset.order || '1']].forEach(([s, v]) => setVal(s, v, sectionForm));
      const vis = $('input[name="is_visible"]', sectionForm);
      if (vis) vis.checked = btn.dataset.visible === '1';
      if ($('#btnSaveSection')) $('#btnSaveSection').textContent = '✓ ذخیره تغییرات بخش';
      $('#btnCancelSectionEdit')?.classList.remove('hidden');
      sectionForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (btn.id === 'btnCancelSectionEdit' && sectionForm) {
      e.stopImmediatePropagation();
      sectionForm.reset();
      setVal('input[name="section_id"]', '0', sectionForm);
      if ($('#btnSaveSection')) $('#btnSaveSection').textContent = '+ ثبت / ذخیره بخش';
      btn.classList.add('hidden');
      return;
    }

    if (btn.classList.contains('btn-edit-resource') && resourceForm) {
      e.stopImmediatePropagation();
      setResourceAlert('');
      $$('.field-invalid', resourceForm).forEach((el) => el.classList.remove('field-invalid'));
      const secSel = $('#resourceSectionSelect'), wanted = btn.dataset.sectionId || '2';
      if (secSel) secSel.value = Array.from(secSel.options).some((o) => o.value === wanted) ? wanted : (secSel.options[0]?.value || '');
      [['input[name="resource_id"]', btn.dataset.id || '0'], ['#resourceTitleInput', btn.dataset.title || ''], ['#resourceUrlInput', btn.dataset.url || ''], ['#resourceCategoryInput', btn.dataset.category || 'هوش مصنوعی و ابزارها'], ['#resourceIconInput', btn.dataset.icon || '⚡'], ['#resourceSortOrderInput', btn.dataset.order || '0'], ['#resourceDescInput', btn.dataset.desc || '']].forEach(([s, v]) => setVal(s, v, resourceForm));
      ['resourceCategoryInput', 'resourceIconInput', 'resourceSortOrderInput'].forEach(syncQuickChips);
      const featInp = $('#resourceFeaturedInput'); if (featInp) featInp.checked = btn.dataset.featured === '1';
      $('#resourceFormCard')?.classList.add('is-editing');
      if ($('#resourceModeBadge')) $('#resourceModeBadge').textContent = '✏️ در حال ویرایش';
      if ($('#btnSaveResource')) $('#btnSaveResource').textContent = '✓ ذخیره تغییرات';
      $('#btnCancelResourceEdit')?.classList.remove('hidden');
      $('#resourceFormCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (btn.id === 'btnCancelResourceEdit') { e.stopImmediatePropagation(); resetResourceForm(); return; }

    if (btn.classList.contains('btn-del-resource')) {
      e.stopImmediatePropagation();
      if (!confirm('آیا از حذف این منبع مطمئن هستید؟')) return;
      const resId = btn.dataset.id || '';
      try {
        await postApi({ action: 'delete_resource', id: Number(resId) });
        btn.closest('.resource-admin-item, .stage-row')?.remove();
        if ($('input[name="resource_id"]', resourceForm || document)?.value === resId) resetResourceForm();
        syncResourceList();
        toast('منبع حذف شد.');
      } catch (err) { toast(err.message, true); }
    }
  }, true);

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    const formId = form.getAttribute('id');

    if (formId === 'sectionForm') {
      e.preventDefault(); e.stopImmediatePropagation();
      const fd = new FormData(form), title = String(fd.get('title') || '').trim();
      if (!title) { $('input[name="title"]', form)?.focus(); return toast('لطفاً عنوان بخش را وارد کنید.', true); }
      const btn = $('#btnSaveSection'), prevTxt = btn?.textContent || '+ ثبت / ذخیره بخش';
      if (btn) { btn.disabled = true; btn.textContent = '⏳ در حال ذخیره...'; }
      try {
        await postApi({ action: 'save_section', id: Number(fd.get('section_id') || 0), title, subtitle: String(fd.get('subtitle') || '').trim(), icon: String(fd.get('icon') || '').trim(), kind: String(fd.get('kind') || 'projects'), sort_order: Number(fd.get('sort_order') || 0), is_visible: fd.get('is_visible') ? 1 : 0 });
        toast('بخش با موفقیت ذخیره شد.');
        setTimeout(() => location.reload(), 450);
      } catch (err) { toast(err.message, true); if (btn) { btn.disabled = false; btn.textContent = prevTxt; } }
      return;
    }

    if (formId === 'resourceForm') {
      e.preventDefault(); e.stopImmediatePropagation();
      setResourceAlert('');
      $$('.field-invalid', form).forEach((el) => el.classList.remove('field-invalid'));
      const titleInp = $('#resourceTitleInput'), urlInp = $('#resourceUrlInput'), catInp = $('#resourceCategoryInput'), secSel = $('#resourceSectionSelect');
      const id = Number($('input[name="resource_id"]', form)?.value || 0), title = titleInp?.value.trim() || '';
      if (!title) { titleInp?.classList.add('field-invalid'); titleInp?.focus(); setResourceAlert('لطفاً عنوان منبع یا ابزار را وارد کنید.'); return toast('عنوان منبع الزامی است.', true); }
      const normUrl = normalizeHttpUrl(urlInp?.value || '');
      if (!normUrl) { urlInp?.classList.add('field-invalid'); urlInp?.focus(); setResourceAlert('لینک واردشده معتبر نیست؛ آدرس را با https:// (مثلاً https://t.me/bot) وارد کنید.'); return toast('لینک واردشده معتبر نیست.', true); }
      if (urlInp) urlInp.value = normUrl;
      const category = catInp?.value.trim() || 'هوش مصنوعی و ابزارها';
      if (catInp && !catInp.value.trim()) catInp.value = category;
      const icon = $('#resourceIconInput')?.value.trim() || '⚡', sortOrder = Number($('#resourceSortOrderInput')?.value || 0) || 0;
      const sectionId = Number(secSel?.value || 2) || 2, description = $('#resourceDescInput')?.value.trim() || '';
      const btn = $('#btnSaveResource'), prevTxt = btn?.textContent || '+ ثبت منبع جدید';
      if (btn) { btn.disabled = true; btn.textContent = '⏳ در حال ذخیره...'; }
      try {
        const isFeatured = $('#resourceFeaturedInput')?.checked ? 1 : 0;
        const data = await postApi({ action: 'save_resource', id, section_id: sectionId, title, url: normUrl, category, description, icon, sort_order: sortOrder, is_featured: isFeatured });
        const saved = data.resource || { id: id || Date.now(), section_id: sectionId, title, url: normUrl, category, description, icon, sort_order: sortOrder, is_featured: isFeatured, reactions: '{}' };
        const list = $('#resourceAdminList'), secTitle = secSel?.selectedOptions?.[0]?.dataset?.title || '';
        if (list) {
          const card = createResourceItem(saved, secTitle), existing = $(`.resource-admin-item[data-res-id="${saved.id}"]`, list);
          if (existing) existing.replaceWith(card); else list.prepend(card);
          syncResourceList();
        }
        resetResourceForm();
        toast(id > 0 ? 'تغییرات منبع با موفقیت ذخیره شد ✓' : 'منبع جدید با موفقیت ثبت شد ✓');
      } catch (err) { setResourceAlert(err.message); toast(err.message, true); if (btn) btn.textContent = prevTxt; }
      finally { if (btn) btn.disabled = false; }
    }
  }, true);

  $('#adminResourceSearch')?.addEventListener('input', filterAdminResources);
  resourceForm?.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLElement)) return;
    el.classList.remove('field-invalid');
    setResourceAlert('');
    if (el.id) syncQuickChips(el.id);
  });
})();