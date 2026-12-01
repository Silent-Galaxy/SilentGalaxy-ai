(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);
  const dlg = $('#marketChartDialog');
  if (!dlg) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ASSETS = [
    { id: 'key_toman', fa: '🔑 کلید TF2', en: '🔑 TF2 Key' },
    { id: 'gold', fa: '🪙 طلا ۱۸', en: '🪙 Gold 18K' },
    { id: 'silver', fa: '🥈 نقره ۹۹۹', en: '🥈 Silver 999' },
    { id: 'sekee', fa: '🥇 سکه امامی', en: '🥇 Imami Coin' },
    { id: 'sekeb', fa: '🪙 بهار آزادی', en: '🪙 Bahar Coin' },
    { id: 'nim', fa: '🌗 نیم‌سکه', en: '🌗 Half Coin' },
    { id: 'rob', fa: '🌘 ربع‌سکه', en: '🌘 Quarter Coin' },
    { id: 'gerami', fa: '✨ گرمی', en: '✨ Gerami Coin' },
    { id: 'usdt', fa: '₮ تتر', en: '₮ Tether' },
    { id: 'btc', fa: '₿ BTC', en: '₿ BTC' },
    { id: 'eth', fa: 'Ξ ETH', en: 'Ξ ETH' },
    { id: 'ton', fa: '💎 TON', en: '💎 TON' },
    { id: 'sol', fa: '◎ SOL', en: '◎ SOL' },
    { id: 'trx', fa: '◈ TRX', en: '◈ TRX' },
  ];
  const isDailyOnly = (id) => ['gold', 'silver', 'sekee', 'sekeb', 'nim', 'rob', 'gerami'].includes(id);

  const cache = new Map();
  let activeAsset = 'key_toman';
  let activeRange = '7d';
  let activeSeries = null;
  let lastSnapshot = null;
  let activeSeries = null;
  let lastSnapshot = null;
  let loadToken = 0;

  const isEn = () => (window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa')) === 'en';
  const fmtNum = (v, frac = 0) => (!Number.isFinite(v) ? '---' : new Intl.NumberFormat(isEn() ? 'en-US' : 'fa-IR', { maximumFractionDigits: frac }).format(v));
  const fmtPrice = (v, unit) => {
    if (!Number.isFinite(v)) return '---';
    if (unit === 'toman') return `${fmtNum(Math.round(v))} ${isEn() ? 'Toman' : 'تومان'}`;
    const maxF = v >= 100 ? 0 : v >= 1 ? 2 : 4;
    return `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: v >= 1 && v < 100 ? 2 : 0, maximumFractionDigits: maxF }).format(v)}`;
  };
  const fmtDate = (raw) => {
    if (typeof raw === 'number' && raw > 1e11) {
      return new Intl.DateTimeFormat(isEn() ? 'en-US' : 'fa-IR', activeRange === '24h' ? { hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric' }).format(raw);
    }
    return String(raw || '');
  };

  const renderTabs = () => {
    const assetsBar = $('#marketChartAssets', dlg);
    if (assetsBar) {
      const ind = $('.pill-indicator', assetsBar);
      const btns = ASSETS.map((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `pill-btn${a.id === activeAsset ? ' active' : ''}`;
        b.dataset.chartAsset = a.id;
        b.textContent = isEn() ? a.en : a.fa;
        return b;
      });
      assetsBar.replaceChildren(...(ind ? [ind] : []), ...btns);
    }
    $$('#marketChartRanges .pill-btn', dlg).forEach((b) => {
      const r = b.dataset.chartRange;
      const disabled = (activeAsset === 'key_toman' && r !== '7d') || (isDailyOnly(activeAsset) && r === '24h');
      b.disabled = disabled;
      b.classList.toggle('active', r === activeRange);
    });
    requestAnimationFrame(() => window.SG_UI?.syncAllPillBars?.(true));
  };

  const drawChart = (series) => {
    activeSeries = series;
    const svg = $('#marketChartSvg', dlg);
    const tip = $('#marketChartTooltip', dlg);
    if (!svg) return;
    tip?.classList.add('hidden');
    svg.replaceChildren();

    const pts = (series?.points || []).filter((p) => Number.isFinite(p.v));
    const unit = series?.unit || 'usd';
    const meta = ASSETS.find((a) => a.id === activeAsset);
    $('#marketChartDlgTitle', dlg).textContent = `${isEn() ? meta?.en : meta?.fa} — ${activeRange.toUpperCase()}`;
    $('#marketChartSource', dlg).textContent = series?.source || '';

    if (!pts.length) {
      $('#marketChartNow', dlg).textContent = '---';
      ['#chartKpiLow', '#chartKpiAvg', '#chartKpiHigh', '#chartKpiChg'].forEach((id) => { $(id, dlg).textContent = '---'; });
      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('x', '300'); txt.setAttribute('y', '115'); txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('fill', 'var(--md-muted)'); txt.setAttribute('font-size', '14');
      txt.textContent = isEn() ? 'No history data available right now.' : 'داده تاریخچه برای این بازه در دسترس نیست.';
      svg.appendChild(txt);
      return;
    }

    const vals = pts.flatMap((p) => (Number.isFinite(p.v2) ? [p.v, p.v2] : [p.v]));
    const minV = Math.min(...vals), maxV = Math.max(...vals);
    const avgV = pts.reduce((s, p) => s + p.v, 0) / pts.length;
    const first = pts[0].v, last = pts[pts.length - 1].v;
    const chgPct = first > 0 ? ((last - first) / first) * 100 : 0;

    $('#marketChartNow', dlg).textContent = fmtPrice(last, unit);
    $('#chartKpiLow', dlg).textContent = fmtPrice(minV, unit);
    $('#chartKpiAvg', dlg).textContent = fmtPrice(avgV, unit);
    $('#chartKpiHigh', dlg).textContent = fmtPrice(maxV, unit);
    const chgEl = $('#chartKpiChg', dlg);
    chgEl.textContent = `${chgPct >= 0 ? '▲' : '▼'} ${Math.abs(chgPct).toFixed(2)}%`;
    chgEl.style.color = chgPct >= 0 ? 'var(--md-success)' : 'var(--md-danger)';

    const W = 600, H = 220, padX = 14, padY = 18;
    const span = maxV - minV || Math.max(1, maxV * 0.02);
    const getX = (i) => padX + (pts.length === 1 ? (W - 2 * padX) / 2 : (i / (pts.length - 1)) * (W - 2 * padX));
    const getY = (v) => padY + (1 - (v - minV) / span) * (H - 2 * padY);

    const defs = document.createElementNS(SVG_NS, 'defs');
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.id = 'sgChartGrad'; grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0'); grad.setAttribute('x2', '0'); grad.setAttribute('y2', '1');
    const s1 = document.createElementNS(SVG_NS, 'stop'); s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', 'var(--md-primary)'); s1.setAttribute('stop-opacity', '0.35');
    const s2 = document.createElementNS(SVG_NS, 'stop'); s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', 'var(--md-primary)'); s2.setAttribute('stop-opacity', '0.02');
    grad.append(s1, s2); defs.appendChild(grad); svg.appendChild(defs);

    for (let g = 0; g < 3; g++) {
      const y = padY + (g / 2) * (H - 2 * padY);
      const gl = document.createElementNS(SVG_NS, 'line');
      gl.setAttribute('x1', String(padX)); gl.setAttribute('x2', String(W - padX)); gl.setAttribute('y1', y.toFixed(1)); gl.setAttribute('y2', y.toFixed(1));
      gl.setAttribute('stroke', 'var(--md-outline-variant)'); gl.setAttribute('stroke-dasharray', '4 4');
      svg.appendChild(gl);
    }

    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${getX(i).toFixed(1)},${getY(p.v).toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${getX(pts.length - 1).toFixed(1)},${H - padY} L${getX(0).toFixed(1)},${H - padY} Z`;
    const area = document.createElementNS(SVG_NS, 'path'); area.setAttribute('d', areaD); area.setAttribute('fill', 'url(#sgChartGrad)');
    const line = document.createElementNS(SVG_NS, 'path'); line.setAttribute('d', lineD); line.setAttribute('fill', 'none'); line.setAttribute('stroke', 'var(--md-primary)'); line.setAttribute('stroke-width', '2.5'); line.setAttribute('stroke-linejoin', 'round');
    svg.append(area, line);

    if (pts.some((p) => Number.isFinite(p.v2))) {
      const d2 = pts.filter((p) => Number.isFinite(p.v2)).map((p, i) => `${i === 0 ? 'M' : 'L'}${getX(pts.indexOf(p)).toFixed(1)},${getY(p.v2).toFixed(1)}`).join(' ');
      const l2 = document.createElementNS(SVG_NS, 'path');
      l2.setAttribute('d', d2); l2.setAttribute('fill', 'none'); l2.setAttribute('stroke', 'var(--md-warning)'); l2.setAttribute('stroke-width', '1.8'); l2.setAttribute('stroke-dasharray', '5 4');
      svg.appendChild(l2);
    }

    const xHair = document.createElementNS(SVG_NS, 'line');
    xHair.setAttribute('y1', String(padY)); xHair.setAttribute('y2', String(H - padY)); xHair.setAttribute('stroke', 'var(--md-outline)'); xHair.setAttribute('stroke-dasharray', '3 3'); xHair.style.display = 'none';
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', '5'); dot.setAttribute('fill', 'var(--md-primary)'); dot.setAttribute('stroke', 'var(--md-surface)'); dot.setAttribute('stroke-width', '2'); dot.style.display = 'none';
    svg.append(xHair, dot);

    svg._chartState = { pts, unit, getX, getY, xHair, dot };
  };

  const loadHistory = async () => {
    const token = ++loadToken;
    renderTabs();
    const key = `${activeAsset}_${activeRange}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.ts < 180_000) return drawChart(hit.data);
    if (activeAsset === 'key_toman' && lastSnapshot?.dragonSteam?.history7d?.length) {
      const data = { asset: 'key_toman', range: '7d', unit: 'toman', source: 'DragonSteam (7d)', points: lastSnapshot.dragonSteam.history7d.map((p) => ({ t: p.t, v: p.buy, v2: p.sell })) };
      cache.set(key, { ts: Date.now(), data });
      return drawChart(data);
    }
    $('#marketChartSource', dlg).textContent = isEn() ? 'Loading...' : 'در حال دریافت...';
    try {
      const res = await fetch(`/api/market-history?asset=${encodeURIComponent(activeAsset)}&range=${encodeURIComponent(activeRange)}`, { cache: 'no-store' });
      const json = await res.json();
      if (token !== loadToken) return;
      if (res.ok && json?.ok && json.data) {
        cache.set(key, { ts: Date.now(), data: json.data });
        drawChart(json.data);
      } else drawChart(null);
    } catch { if (token === loadToken) drawChart(null); }
  };

  const stage = $('#marketChartStage', dlg);
  const moveTip = (clientX) => {
    const svg = $('#marketChartSvg', dlg), tip = $('#marketChartTooltip', dlg);
    const st = svg?._chartState;
    if (!st || !st.pts.length || !tip) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (st.pts.length - 1));
    const p = st.pts[idx], cx = st.getX(idx), cy = st.getY(p.v);
    st.xHair.setAttribute('x1', cx.toFixed(1)); st.xHair.setAttribute('x2', cx.toFixed(1)); st.xHair.style.display = '';
    st.dot.setAttribute('cx', cx.toFixed(1)); st.dot.setAttribute('cy', cy.toFixed(1)); st.dot.style.display = '';
    const extra = Number.isFinite(p.v2) ? ` · ${isEn() ? 'Sell' : 'فروش'}: ${fmtPrice(p.v2, st.unit)}` : '';
    tip.textContent = `${fmtPrice(p.v, st.unit)}${extra} (${fmtDate(p.t)})`;
    tip.classList.remove('hidden');
    const px = (cx / 600) * rect.width;
    tip.style.left = `${Math.max(8, Math.min(rect.width - tip.offsetWidth - 8, px - tip.offsetWidth / 2))}px`;
  };
  stage?.addEventListener('pointermove', (e) => moveTip(e.clientX));
  stage?.addEventListener('pointerdown', (e) => moveTip(e.clientX));
  stage?.addEventListener('pointerleave', () => {
    const st = $('#marketChartSvg', dlg)?._chartState;
    if (st) { st.xHair.style.display = 'none'; st.dot.style.display = 'none'; }
    $('#marketChartTooltip', dlg)?.classList.add('hidden');
  });

  dlg.addEventListener('click', (e) => {
    const aBtn = e.target.closest?.('[data-chart-asset]');
    if (aBtn) {
      activeAsset = aBtn.dataset.chartAsset;
      if (activeAsset === 'key_toman') activeRange = '7d';
      else if (isDailyOnly(activeAsset) && activeRange === '24h') activeRange = '7d';
      return loadHistory();
    }
    const rBtn = e.target.closest?.('[data-chart-range]');
    if (rBtn && !rBtn.disabled) { activeRange = rBtn.dataset.chartRange; return loadHistory(); }
  });

  window.SG_MARKET_CHART = {
    open: (asset, snap) => {
      if (snap) lastSnapshot = snap;
      activeAsset = ASSETS.some((a) => a.id === asset) ? asset : 'key_toman';
      if (activeAsset === 'key_toman') activeRange = '7d';
      else if (isDailyOnly(activeAsset) && activeRange === '24h') activeRange = '7d';
      if (!dlg.open) dlg.showModal();
      loadHistory();
    },
    sync: () => { if (dlg.open) { renderTabs(); if (activeSeries) drawChart(activeSeries); } },
  };
})();