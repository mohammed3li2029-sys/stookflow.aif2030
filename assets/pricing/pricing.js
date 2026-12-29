
/* =====================================================================
   الإعدادات (عدّلها هنا)
   ===================================================================== */
const CFG = {
  VAT: 1.15,
  STEEL_DENSITY: 7.85,               // كجم لكل (م × م × مم)
  /* معاملات تقدير أوزان الهياكل (تقريبية — عايرها على مشاريعك الفعلية):
     وزن قطاع الإطار كجم/م = (frameA × العرض + frameB) × معامل الحمل × (المسافة بين الإطارات ÷ 6)^bayExp */
  ST: {
    frameA: 1.8, frameB: 18, bayExp: 0.7, rafterFactor: 0.9,
    loads: { light: 0.85, normal: 1, heavy: 1.3 },
    purlinKg: 5.5,                   // كجم/م لبرلن السقف
    girtKg: 4.5,                     // كجم/م لرباط الجدار
    connPct: 0.08,                   // الوصلات والبلاطات % من وزن الإطارات
    bracePct: 0.04                   // التقوية % من الباقي
  }
};

/* =====================================================================
   أدوات عامة
   ===================================================================== */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (v, k = 2) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: k, maximumFractionDigits: k });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c1 = 1.1, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

// Keep the latest calculator inputs on this browser, including empty fields.
const PRICING_DRAFT_KEY = 'stockflow_pricing_draft_v1';
const pricingDraft = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(PRICING_DRAFT_KEY));
    if (saved && saved.version === 1 && saved.pages && typeof saved.pages === 'object') return saved;
  } catch {}
  return { version: 1, pages: {} };
})();
function writePricingDraft() {
  try { localStorage.setItem(PRICING_DRAFT_KEY, JSON.stringify(pricingDraft)); } catch {}
}
function pricingControls(id, mod) {
  return id === 'tanks'
    ? { diameter: mod.ddDiam, thickness: mod.ddThick, headThickness: mod.ddHeadThick, quantity: mod.R.qtyDD }
    : { shape: mod.ddShape, load: mod.ddLoad, coverage: mod.ddCoverage, quantity: mod.R.qtyDD };
}
function restorePricingDraft(id, mod) {
  const saved = pricingDraft.pages[id];
  if (!saved || typeof saved !== 'object') return;
  $$('input[id]', $('#pg-' + id)).forEach(input => {
    if (!input.readOnly && typeof saved.inputs?.[input.id] === 'string') input.value = saved.inputs[input.id];
  });
  Object.entries(pricingControls(id, mod)).forEach(([key, control]) => {
    if (saved.controls && Object.hasOwn(saved.controls, key)) control.set(saved.controls[key]);
  });
  mod.R.vatSw.set(saved.vat === true);
  if (mod.sw) mod.sw.set(saved.cladding === true);
  if (mod.masonrySw) mod.masonrySw.set(saved.previewMasonry === true);
}
function savePricingDraft(id, mod) {
  const inputs = {};
  $$('input[id]', $('#pg-' + id)).forEach(input => { if (!input.readOnly) inputs[input.id] = input.value; });
  const controls = Object.fromEntries(Object.entries(pricingControls(id, mod)).map(([key, control]) => [key, control.value]));
  pricingDraft.pages[id] = { inputs, controls, vat: mod.R.vat, cladding: mod.sw?.on === true, ...(mod.masonrySw?{previewMasonry:mod.masonrySw.on===true}:{}) };
  writePricingDraft();
}

const IC = {
  dots: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  copy: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>',
  print: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/></svg>',
  reset: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/></svg>',
  csv: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>'
};

/* عدّاد أرقام متحرك */
function setNum(el, to, k = 2, dur = 650, split = false) {
  if (!el) return;
  const paint = v => {
    const s = fmt(v, k);
    if (split && k > 0) { const i = s.lastIndexOf('.'); el.innerHTML = s.slice(0, i) + '<span class="dec">' + s.slice(i) + '</span>'; }
    else el.textContent = s;
  };
  const from = el._v == null ? 0 : el._v;
  cancelAnimationFrame(el._r);
  if (reduce || from === to) { el._v = to; paint(to); return; }
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / dur), v = from + (to - from) * easeOut(t);
    el._v = v; paint(v);
    if (t < 1) el._r = requestAnimationFrame(step); else { el._v = to; paint(to); }
  };
  el._r = requestAnimationFrame(step);
}

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.querySelector('span').textContent = pricingText(msg);
  t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2000);
}

/* ---------- قائمة منسدلة ---------- */
function closeAll(except) { $$('.dd.open,.mn.open').forEach(d => { if (d !== except) d.classList.remove('open'); }); }
document.addEventListener('pointerdown', e => { $$('.dd.open,.mn.open').forEach(d => { if (!d.contains(e.target)) d.classList.remove('open'); }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

class Dropdown {
  constructor(el, o) {
    this.el = el; this.o = o; this.opts = o.options;
    el.classList.add('dd'); if (o.block) el.classList.add('block'); if (o.sm) el.classList.add('sm');
    el.innerHTML = `<button type="button" class="dd-b" aria-haspopup="listbox" aria-expanded="false"><span class="dd-l"></span>${IC.chev}</button>` +
      `<div class="pop${o.up ? ' up' : ''}${o.align === 'end' ? ' end' : ''}" role="listbox">` +
      this.opts.map((x, i) => `<button type="button" class="opt" role="option" data-i="${i}"><span>${x.label}</span>${IC.check}</button>`).join('') + `</div>`;
    this.b = el.querySelector('.dd-b'); this.l = el.querySelector('.dd-l'); this.p = el.querySelector('.pop');
    this.i = Math.max(0, this.opts.findIndex(x => String(x.v) === String(o.value)));
    this.init = this.i;
    this.sync();
    this.b.addEventListener('click', () => {
      const open = !el.classList.contains('open');
      closeAll(el); el.classList.toggle('open', open); this.b.setAttribute('aria-expanded', open);
    });
    this.p.addEventListener('click', e => {
      const b = e.target.closest('.opt'); if (!b) return;
      this.i = +b.dataset.i; this.sync(); el.classList.remove('open'); this.b.setAttribute('aria-expanded', 'false');
      o.onChange && o.onChange(this.value);
    });
  }
  get value() { return this.opts[this.i].v; }
  set(v) { const i = this.opts.findIndex(x => String(x.v) === String(v)); if (i >= 0) { this.i = i; this.sync(); } }
  reset() { this.i = this.init; this.sync(); }
  sync() {
    this.l.textContent = pricingText(this.opts[this.i].label);
    localizePricingDOM(this.el);
    $$('.opt', this.p).forEach((b, i) => b.classList.toggle('sel', i === this.i));
  }
}

/* ---------- مفتاح تبديل ---------- */
function Switch(el, on, cb) {
  el.setAttribute('role', 'switch');
  const set = v => { el.classList.toggle('on', v); el.setAttribute('aria-checked', v); };
  set(on);
  el.addEventListener('click', () => { const v = !el.classList.contains('on'); set(v); cb && cb(v); });
  return { get on() { return el.classList.contains('on'); }, set };
}

/* ---------- أكورديون ---------- */
function initAcc(root) {
  $$('.acc', root).forEach(a => {
    const h = a.querySelector('.acc-h'), b = a.querySelector('.acc-b');
    h.addEventListener('click', () => {
      const open = a.classList.contains('open');
      h.setAttribute('aria-expanded', !open);
      if (reduce) { a.classList.toggle('open'); return; }
      b.style.overflow = 'hidden';
      if (open) {
        const h0 = b.offsetHeight;
        const an = b.animate([{ height: h0 + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 330, easing: 'cubic-bezier(.3,.9,.25,1)', fill: 'forwards' });
        an.onfinish = () => { a.classList.remove('open'); an.cancel(); b.style.overflow = ''; };
      } else {
        a.classList.add('open');
        const h1 = b.offsetHeight;
        const an = b.animate([{ height: '0px', opacity: 0 }, { height: h1 + 'px', opacity: 1 }], { duration: 400, easing: 'cubic-bezier(.3,.9,.25,1)' });
        an.onfinish = () => { b.style.overflow = ''; };
      }
    });
  });
}

/* =====================================================================
   بطاقة النتيجة (مشتركة بين الصفحتين) — بأسلوب الفيديو
   ===================================================================== */
class Result {
  constructor(root, o) {
    this.o = o; this.root = root; this.exp = false; this.pg = 1; this.ps = 5; this.rows = []; this.data = null; this.hover = null; this.first = true; this.COLLAPSED = 4;
    root.innerHTML = `
      <div class="hero">
        <div class="hero-top">
          <div>
            <span class="mono lbl" data-r="lbl"></span>
            <div class="big"><span class="v" data-r="big">0</span><small>ر.س</small></div>
          </div>
          <div class="vatbox"><span class="mono">إضافة ضريبة القيمة المضافة 15%</span><button class="sw" type="button" data-r="vat" aria-label="الضريبة"></button></div>
        </div>
        <div class="ticks" data-r="ticks"></div>
        <div class="legend" data-r="legend"></div>
      </div>
      <div class="stats" data-r="stats"></div>
      <div class="sec">
        <h3>كشف التكلفة</h3>
        <button class="chip" type="button" data-r="tog">عرض الكل</button>
        <span class="sp"></span>
        <span class="mono">${o.qtyLabel}</span><div data-r="qty"></div>
      </div>
      <div class="tw" data-r="tw">
        <table>
          <thead><tr><th>المكوّن</th><th class="dh">التفاصيل</th><th class="n">الوزن كجم</th><th class="n">التكلفة ر.س</th></tr></thead>
          <tbody data-r="tb"></tbody>
          <tfoot><tr data-part="*" class="tot"><td data-r="totn">الإجمالي</td><td class="dh"></td><td class="n" data-r="totw"></td><td class="n" data-r="totc"></td></tr></tfoot>
        </table>
        <div class="pager" data-r="pager" hidden>
          <div class="ppl"><span class="mono">الصفوف في الصفحة</span><div data-r="ps"></div></div>
          <div class="pgs" data-r="pgs"></div>
        </div>
      </div>
      <div class="foot">
        <div class="mn" data-r="mn">
          <button class="ib" type="button" data-r="mnb" aria-label="المزيد">${IC.dots}</button>
          <div class="pop up" role="menu">
            <button class="opt mi" data-a="copy">${IC.copy}<span>نسخ التسعير</span></button>
            <button class="opt mi" data-a="csv">${IC.csv}<span>تصدير CSV</span></button>
            <button class="opt mi" data-a="print">${IC.print}<span>طباعة / PDF</span></button>
            <button class="opt mi" data-a="reset">${IC.reset}<span>إعادة ضبط</span></button>
          </div>
        </div>
        <button class="ib" type="button" data-a="csv" data-r="dlb" aria-label="تنزيل CSV">${IC.dl}</button>
        <div class="status"><i class="dot" data-r="dot"></i><span data-r="st"></span></div>
        <button class="fbtn" type="button" data-r="copy"><span data-r="copyl">نسخ التسعير</span></button>
      </div>`;
    const q = this.q = k => root.querySelector(`[data-r="${k}"]`);

    this.vatSw = Switch(q('vat'), false, () => o.onChange());
    this.qtyDD = new Dropdown(q('qty'), { options: o.qtyOptions, value: 1, align: 'end', onChange: () => o.onChange() });
    this.psDD = new Dropdown(q('ps'), { sm: true, up: true, options: [{ v: 5, label: '5' }, { v: 10, label: '10' }], value: 5, onChange: v => { this.ps = +v; this.pg = 1; this.renderTable(true); } });

    /* الشريط المقسّم */
    this.N = 64;
    const tk = q('ticks'); tk.classList.add('intro');
    tk.innerHTML = Array.from({ length: this.N }, (_, i) => `<span class="tk" style="--i:${i}"></span>`).join('');
    this.ticks = $$('.tk', tk);
    setTimeout(() => tk.classList.remove('intro'), 1500);
    tk.addEventListener('mouseover', e => { const t = e.target.closest('.tk'); this.hoverSeg(t && t.dataset.k || null); });
    tk.addEventListener('mouseleave', () => this.hoverSeg(null));

    /* وسيلة الإيضاح */
    this.lgNum = {}; this.lgEl = {};
    q('legend').innerHTML = o.segs.map(s => `<button class="lg" type="button" data-k="${s.k}"><i style="background:${s.c}"></i><b data-n="${s.k}">0</b><span>${s.label}</span></button>`).join('');
    $$('.lg', root).forEach(b => {
      this.lgEl[b.dataset.k] = b; this.lgNum[b.dataset.k] = b.querySelector('b');
      b.addEventListener('mouseenter', () => this.hoverSeg(b.dataset.k));
      b.addEventListener('mouseleave', () => this.hoverSeg(null));
      b.addEventListener('focus', () => this.hoverSeg(b.dataset.k));
      b.addEventListener('blur', () => this.hoverSeg(null));
    });

    /* الإحصاءات */
    q('stats').innerHTML = o.stats.map((s, i) => `<div class="stat"><span class="mono">${s.l}</span><b><span data-s="${i}">0</span><em>${s.u}</em></b></div>`).join('');
    this.stNum = o.stats.map((_, i) => q('stats').querySelector(`[data-s="${i}"]`));

    /* الجدول */
    q('tog').addEventListener('click', () => { this.exp = !this.exp; this.pg = 1; this.renderTable(true); });
    const tb = q('tb');
    tb.addEventListener('mouseover', e => { const tr = e.target.closest('tr'); o.onRowHover && o.onRowHover(tr ? tr.dataset.part : null); this.markRow(tr); });
    tb.addEventListener('mouseleave', () => { o.onRowHover && o.onRowHover(null); this.markRow(null); });
    const tf = root.querySelector('tfoot tr');
    tf.addEventListener('mouseenter', () => o.onRowHover && o.onRowHover('*'));
    tf.addEventListener('mouseleave', () => o.onRowHover && o.onRowHover(null));
    q('pgs').addEventListener('click', e => {
      const b = e.target.closest('.pg'); if (!b || b.disabled) return;
      this.pg = +b.dataset.p; this.renderTable(true);
    });

    /* القائمة والأزرار */
    q('mnb').addEventListener('click', () => { const m = q('mn'); const open = !m.classList.contains('open'); closeAll(m); m.classList.toggle('open', open); });
    root.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      closeAll(); this.action(a.dataset.a);
    });
    q('copy').addEventListener('click', () => this.action('copy'));
    localizePricingDOM(root);
  }

  get vat() { return this.vatSw.on; }
  get qty() { return Number(this.qtyDD.value); }

  action(a) {
    if (a === 'copy') this.copy();
    else if (a === 'csv') this.csv();
    else if (a === 'print') window.print();
    else if (a === 'reset') { this.o.onReset && this.o.onReset(); toast('تمت إعادة الضبط'); }
  }

  async copy() {
    if (!this.data || !this.data.canCopy) { toast('راجع القيم المدخلة أولاً'); return; }
    const text = this.data.report; let ok = false;
    try { await navigator.clipboard.writeText(pricingText(text)); ok = true; }
    catch (_) {
      const t = document.createElement('textarea'); t.value = pricingText(text); document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (_) {} t.remove();
    }
    toast(ok ? 'تم نسخ التسعير' : 'تعذر النسخ؛ استخدم الطباعة');
    if (ok) {
      const l = this.q('copyl'); l.innerHTML = IC.check + '<span>' + pricingText('تم النسخ') + '</span>'; l.style.display = 'flex'; l.style.gap = '7px'; l.style.alignItems = 'center';
      clearTimeout(this._ct); this._ct = setTimeout(() => { l.style.display = ''; l.textContent = pricingText('نسخ التسعير'); }, 1500);
    }
  }

  csv() {
    if (!this.data) return;
    const d = this.data, esc = v => `"${pricingText(v).replace(/"/g, '""')}"`;
    const lines = [['المكوّن', 'التفاصيل', 'الوزن كجم', 'التكلفة ر.س'].map(esc).join(',')];
    d.rows.forEach(r => lines.push([esc(r.name), esc(r.d), r.w == null ? '' : r.w.toFixed(2), r.c.toFixed(2)].join(',')));
    lines.push([esc(d.total.name), '', d.total.w.toFixed(2), d.total.c.toFixed(2)].join(','));
    lines.push([esc('سعر البيع التقديري'), '', '', d.sale.toFixed(2)].join(','));
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${this.o.file}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('تم تنزيل ملف CSV');
  }

  /* تمرير على جزء من الشريط */
  hoverSeg(k) {
    this.hover = k;
    const tk = this.q('ticks');
    tk.classList.toggle('hov', !!k);
    this.ticks.forEach(t => t.classList.toggle('on', !!k && t.dataset.k === k));
    Object.entries(this.lgEl).forEach(([kk, el]) => el.classList.toggle('on', kk === k));
    this.paintHero();
  }
  paintHero() {
    if (!this.data) return;
    const k = this.hover, seg = k && this.o.segs.find(s => s.k === k);
    const lbl = this.q('lbl');
    const txt = seg ? seg.label : this.o.saleLabel;
    if (lbl.textContent !== pricingText(txt)) lbl.textContent = pricingText(txt);
    setNum(this.q('big'), seg ? this.data.segs[k] : this.data.sale, 2, 450, true);
  }

  paintTicks(vals, total) {
    const defs = this.o.segs, N = this.N;
    if (!(total > 0)) { this.ticks.forEach(t => { t.style.setProperty('--tkc', '#ececf0'); t.dataset.k = ''; }); return; }
    const c = defs.map(s => Math.round(Math.max(0, vals[s.k]) / total * N));
    defs.forEach((s, j) => { if (vals[s.k] > 0 && c[j] === 0) c[j] = 1; });
    let diff = N - c.reduce((a, b) => a + b, 0);
    while (diff !== 0) { const j = c.indexOf(Math.max(...c)); c[j] += diff > 0 ? 1 : -1; diff += diff > 0 ? -1 : 1; }
    let i = 0;
    defs.forEach((s, j) => { for (let n = 0; n < c[j]; n++) { const t = this.ticks[i++]; t.style.setProperty('--tkc', s.c); t.dataset.k = s.k; } });
    if (this.hover) this.hoverSeg(this.hover);
  }

  markRow(tr) {
    $$('#' + this.root.id + ' tbody tr.hl').forEach(r => r.classList.remove('hl'));
    if (tr && tr.dataset.part && tr.dataset.part !== '*') tr.classList.add('hl');
  }
  highlightRow(part) {
    $$('tbody tr', this.root).forEach(r => r.classList.toggle('hl', !!part && part !== '*' && r.dataset.part === part));
  }

  renderTable(animate) {
    const all = this.rows, tw = this.q('tw'), tb = this.q('tb');
    const h0 = tw.offsetHeight;
    let list;
    const pager = this.q('pager');
    if (this.printing) { list = all; pager.hidden = true; }
    else if (!this.exp) { list = all.slice(0, this.COLLAPSED); pager.hidden = true; }
    else {
      const pages = Math.max(1, Math.ceil(all.length / this.ps));
      this.pg = Math.min(this.pg, pages);
      list = all.slice((this.pg - 1) * this.ps, this.pg * this.ps);
      pager.hidden = all.length <= 5;
      let h = `<button class="pg" data-p="${this.pg - 1}" ${this.pg <= 1 ? 'disabled' : ''} aria-label="السابق">${IC.prev}</button>`;
      for (let p = 1; p <= pages; p++) h += `<button class="pg${p === this.pg ? ' on' : ''}" data-p="${p}">${p}</button>`;
      h += `<button class="pg" data-p="${this.pg + 1}" ${this.pg >= pages ? 'disabled' : ''} aria-label="التالي">${IC.next}</button>`;
      this.q('pgs').innerHTML = h;
    }
    tb.innerHTML = list.map((r, i) =>
      `<tr data-part="${r.part || ''}" class="${animate ? 'ri' : ''}" style="--i:${i}"><td><b>${r.name}</b></td><td class="d">${r.d}</td><td class="n">${r.w == null ? '—' : fmt(r.w)}</td><td class="n">${fmt(r.c)}</td></tr>`).join('');
    const tog = this.q('tog');
    tog.hidden = all.length <= this.COLLAPSED;
    tog.textContent = pricingText(this.exp ? 'عرض أقل' : `عرض الكل (${all.length})`);
    localizePricingDOM(this.root);
    if (animate && !reduce) {
      const h1 = tw.offsetHeight;
      if (h0 !== h1) tw.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 520, easing: 'cubic-bezier(.3,.9,.25,1)' });
    }
  }

  render(d) {
    this.data = d; this.rows = d.rows;
    const o = this.o;
    this.paintHero();
    o.segs.forEach(s => { setNum(this.lgNum[s.k], d.segs[s.k], 0, 600); this.lgEl[s.k].classList.toggle('zero', !(d.segs[s.k] > 0)); });
    this.paintTicks(d.segs, d.sale);
    d.stats.forEach((s, i) => setNum(this.stNum[i], s.v, s.dec));
    this.renderTable(this.first ? true : false);
    this.q('totn').textContent = d.total.name;
    setNum(this.q('totw'), d.total.w, 2, 500); setNum(this.q('totc'), d.total.c, 2, 500);
    const dot = this.q('dot'), st = this.q('st');
    dot.className = 'dot' + (d.status.lvl === 'ok' ? '' : ' ' + d.status.lvl);
    if (st.textContent !== d.status.text) {
      st.textContent = d.status.text;
      if (!reduce) st.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
    }
    this.q('copy').disabled = !d.canCopy;
    this.q('copy').title = d.canCopy ? '' : pricingText(d.status.text);
    localizePricingDOM(this.root);
    this.first = false;
  }
}

/* =====================================================================
   عارض الشكل (رسم SVG متحرك + تفاعل)
   ===================================================================== */
class Viewer {
  constructor(svg, draw, keys, o) {
    this.svg = svg; this.draw = draw; this.keys = keys; this.cur = null; this.hl = null; this.o = o;
    svg.addEventListener('mousemove', e => { const g = e.target.closest('[data-part]'); o.onHover && o.onHover(g ? g.dataset.part : null, e); });
    svg.addEventListener('mouseleave', () => o.onHover && o.onHover(null));
  }
  set(p) {
    if (!this.cur) { this.cur = { ...p }; this.keys.forEach(k => this.cur[k] = p[k] * 0.45); }
    const from = { ...this.cur }; cancelAnimationFrame(this.r);
    if (reduce) { this.cur = { ...p }; this.paint(); return; }
    const t0 = performance.now(), dur = 700;
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), e = easeBack(t);
      this.cur = { ...p }; this.keys.forEach(k => this.cur[k] = from[k] + (p[k] - from[k]) * e);
      this.paint();
      if (t < 1) this.r = requestAnimationFrame(step);
    };
    this.r = requestAnimationFrame(step);
  }
  paint() { this.svg.innerHTML = this.draw(this.cur); this.applyHL(); }
  highlight(part) { this.hl = part || null; this.applyHL(); }
  applyHL() {
    const on = !!this.hl;
    this.svg.classList.toggle('hl', on);
    $$('.part', this.svg).forEach(g => g.classList.toggle('on', on && (this.hl === '*' || g.dataset.part === this.hl)));
  }
}

function showTip(card, tip, row, e) {
  if (!row || !e) { tip.classList.remove('show'); return; }
  tip.innerHTML = `<b>${row.name}</b><span>${row.w != null ? `<bdi dir="ltr">${fmt(row.w)}</bdi> كجم · ` : ''}<bdi dir="ltr">${fmt(row.c)}</bdi> ر.س</span>`;
  localizePricingDOM(tip);
  const r = card.getBoundingClientRect();
  tip.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top - 14}px) translate(-50%,-100%)`;
  tip.classList.add('show');
}

/* =====================================================================
   رسم الخزان
   ===================================================================== */
function drawTank(p) {
  const W = 560, cy = 116, D = Math.max(p.D, .3), L = Math.max(p.L, .2);
  const s = Math.min(128 / D, 400 / (L + .56 * D));
  const h = D * s, bw = L * s, ry = h / 2, rx = h * .28;
  const cx = W / 2, x0 = cx - bw / 2, x1 = cx + bw / 2, top = cy - ry, bot = cy + ry;
  const f = n => n.toFixed(1);
  const legH = Math.max(16, h * .2), gy = bot + legH;   // ارتفاع الأرجل وخط الأرض

  /* المناهل */
  const k = Math.min(Math.round(p.nm), 8), mw = Math.max(10, Math.min(28, h * .2)), mh = mw * .62;
  let mhs = '';
  for (let i = 0; i < k; i++) {
    const x = x0 + bw * (i + 1) / (k + 1), fy = top - mh + 1, fr = mw / 2 + 4;
    let bolts = '';
    for (let a = 0.25; a < 3.0; a += 0.52) bolts += `<circle cx="${f(x + Math.cos(a) * (fr - 2))}" cy="${f(fy + Math.sin(a) * mw * .15)}" r=".95" fill="#4d6275"/>`;
    mhs += `<ellipse cx="${f(x)}" cy="${f(top + 1)}" rx="${f(mw * .5)}" ry="${f(mw * .1)}" fill="rgba(20,30,40,.22)"/>` +
      `<rect x="${f(x - mw * .4)}" y="${f(fy)}" width="${f(mw * .8)}" height="${f(mh)}" fill="url(#tk-neck)" stroke="#52677a" stroke-width=".7"/>` +
      `<ellipse cx="${f(x)}" cy="${f(fy)}" rx="${f(fr)}" ry="${f(mw * .17)}" fill="url(#tk-flange)" stroke="#52677a" stroke-width=".8"/>` + bolts +
      `<ellipse cx="${f(x)}" cy="${f(fy - 1)}" rx="${f(mw / 2 - 1)}" ry="${f(mw * .11)}" fill="#e6edf3" stroke="#52677a" stroke-width=".7"/>` +
      `<ellipse cx="${f(x - mw * .12)}" cy="${f(fy - 1.6)}" rx="${f(mw * .16)}" ry="${f(mw * .035)}" fill="#fff" opacity=".9"/>`;
  }

  /* الأرجل: إطار فولاذي أسود (عمود + لوح علوي + قاعدة + دعامات) كما في الخزانات الفعلية */
  const nS = Math.max(2, Math.min(5, Math.round(L / 2.2))), pw = Math.max(7, Math.min(15, h * .075));
  let saddles = '';
  for (let i = 0; i < nS; i++) {
    const xs = x0 + bw * (.11 + .78 * i / (nS - 1)), gz = gy - 4.5;
    saddles +=
      `<rect x="${f(xs - pw / 2 + 4)}" y="${f(bot - 2)}" width="${f(pw)}" height="${f(legH)}" fill="#161b20" opacity=".7"/>` +
      `<rect x="${f(xs - pw / 2)}" y="${f(bot - 1)}" width="${f(pw)}" height="${f(legH - 3)}" fill="url(#tk-leg)" stroke="#10151a" stroke-width=".8"/>` +
      `<rect x="${f(xs - pw / 2 + 1.2)}" y="${f(bot + 1)}" width="1.3" height="${f(legH - 7)}" fill="#fff" opacity=".22"/>` +
      `<polygon points="${f(xs - pw / 2)},${f(gz)} ${f(xs - pw / 2 - pw * .65)},${f(gz)} ${f(xs - pw / 2)},${f(gz - legH * .38)}" fill="#252d35" stroke="#10151a" stroke-width=".6"/>` +
      `<polygon points="${f(xs + pw / 2)},${f(gz)} ${f(xs + pw / 2 + pw * .65)},${f(gz)} ${f(xs + pw / 2)},${f(gz - legH * .38)}" fill="#252d35" stroke="#10151a" stroke-width=".6"/>` +
      `<rect x="${f(xs - pw * 1.2)}" y="${f(bot - 2.5)}" width="${f(pw * 2.4)}" height="3.6" rx="1" fill="#2b343d" stroke="#10151a" stroke-width=".7"/>` +
      `<rect x="${f(xs - pw * 1.8)}" y="${f(gz)}" width="${f(pw * 3.6)}" height="4.8" rx="1" fill="#2b343d" stroke="#10151a" stroke-width=".7"/>`;
  }

  /* اللحامات الحلقية */
  let seams = '';
  [.34, .67].forEach(fr => { const xs = x0 + bw * fr; seams += `<path d="M${f(xs)} ${f(top)}A${f(rx)} ${f(ry)} 0 0 1 ${f(xs)} ${f(bot)}" fill="none" stroke="rgba(60,84,108,.38)" stroke-width="1"/><path d="M${f(xs + 1.5)} ${f(top)}A${f(rx)} ${f(ry)} 0 0 1 ${f(xs + 1.5)} ${f(bot)}" fill="none" stroke="rgba(255,255,255,.5)" stroke-width=".8"/>`; });

  const bodyPath = `M${f(x0)} ${f(top)}H${f(x1)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x1)} ${f(bot)}H${f(x0)}Z`;
  const xd = x0 - rx - 24, yb = gy + 22;
  return `<defs>
    <linearGradient id="tk-glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".78"/><stop offset=".09" stop-color="#d8e6f1" stop-opacity=".42"/>
      <stop offset=".4" stop-color="#bcd1e2" stop-opacity=".16"/><stop offset=".72" stop-color="#9db8cf" stop-opacity=".24"/>
      <stop offset=".93" stop-color="#5d7c96" stop-opacity=".40"/><stop offset="1" stop-color="#43627c" stop-opacity=".55"/></linearGradient>
    <linearGradient id="tk-ends" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3d5a74" stop-opacity=".30"/><stop offset=".07" stop-color="#3d5a74" stop-opacity="0"/>
      <stop offset=".93" stop-color="#3d5a74" stop-opacity="0"/><stop offset="1" stop-color="#3d5a74" stop-opacity=".26"/></linearGradient>
    <linearGradient id="tk-leg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4b5764"/><stop offset=".5" stop-color="#2a3139"/><stop offset="1" stop-color="#171c21"/></linearGradient>
    <radialGradient id="tk-hf" cx=".34" cy=".28" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#d3e2ee" stop-opacity=".30"/><stop offset="1" stop-color="#6f8fa8" stop-opacity=".50"/></radialGradient>
    <linearGradient id="tk-neck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdd8e1"/><stop offset=".45" stop-color="#f0f4f7"/><stop offset="1" stop-color="#7f94a6"/></linearGradient>
    <linearGradient id="tk-flange" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9c7d3"/><stop offset=".5" stop-color="#eef2f6"/><stop offset="1" stop-color="#8398aa"/></linearGradient>
    <linearGradient id="tk-sad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9fb1c1"/><stop offset=".5" stop-color="#cfd9e2"/><stop offset="1" stop-color="#7d92a4"/></linearGradient>
    <radialGradient id="tk-sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#15171c" stop-opacity=".30"/><stop offset="1" stop-color="#15171c" stop-opacity="0"/></radialGradient>
    <filter id="tk-blur" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation="1.5"/></filter>
    <mask id="tk-m" maskUnits="userSpaceOnUse" x="-60" y="-60" width="700" height="420"><rect x="-60" y="-60" width="700" height="420" fill="#fff"/><ellipse cx="${f(x0)}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}" fill="#000"/></mask>
  </defs>
  <ellipse cx="${cx}" cy="${f(gy + 2)}" rx="${f(bw / 2 + rx + 18)}" ry="8" fill="url(#tk-sh)"/>
  <g class="deco" style="pointer-events:none">${saddles}</g>
  <g class="part" data-part="headB">
    <ellipse cx="${f(x1)}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}" fill="rgba(120,150,176,.20)" stroke="rgba(60,84,108,.75)" stroke-width="1"/>
    <ellipse cx="${f(x1)}" cy="${cy}" rx="${f(rx * .86)}" ry="${f(ry * .92)}" fill="none" stroke="rgba(60,84,108,.28)" stroke-width="1"/>
  </g>
  <g class="part" data-part="body" mask="url(#tk-m)">
    <path d="${bodyPath}" fill="url(#tk-glass)"/>
    <path d="${bodyPath}" fill="url(#tk-ends)"/>
    ${seams}
    <line x1="${f(x0)}" y1="${f(top)}" x2="${f(x1)}" y2="${f(top)}" stroke="rgba(60,84,108,.8)" stroke-width="1.1"/>
    <line x1="${f(x0)}" y1="${f(bot)}" x2="${f(x1)}" y2="${f(bot)}" stroke="rgba(60,84,108,.85)" stroke-width="1.2"/>
    <rect x="${f(x0 + bw * .04)}" y="${f(top + h * .07)}" width="${f(bw * .92)}" height="${f(Math.max(2.5, h * .07))}" rx="${f(Math.max(1.2, h * .035))}" fill="#fff" opacity=".75" filter="url(#tk-blur)"/>
    <rect x="${f(x0 + bw * .06)}" y="${f(top + h * .2)}" width="${f(bw * .5)}" height="${f(Math.max(1.5, h * .022))}" rx="1" fill="#fff" opacity=".4" filter="url(#tk-blur)"/>
    <rect x="${f(x0 + bw * .1)}" y="${f(bot - h * .13)}" width="${f(bw * .8)}" height="${f(Math.max(1.5, h * .03))}" rx="1" fill="#fff" opacity=".28" filter="url(#tk-blur)"/>
    ${bw > 110 && h > 36 ? `<text class="svgt" x="${f(cx)}" y="${f(cy + 4 - h * .1)}" fill="#26405a" style="paint-order:stroke;stroke:rgba(255,255,255,.75);stroke-width:3px">${(+p.t).toFixed(2)} mm</text>` : ''}
  </g>
  <g class="part" data-part="manholes">${mhs}</g>
  <g class="part" data-part="headF">
    <ellipse cx="${f(x0)}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#tk-hf)" stroke="rgba(55,80,104,.85)" stroke-width="1.2"/>
    <ellipse cx="${f(x0)}" cy="${cy}" rx="${f(rx * .86)}" ry="${f(ry * .92)}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>
    <path d="M${f(x0 - rx * .72)} ${f(cy - ry * .32)}Q${f(x0 - rx * .5)} ${f(cy - ry * .86)} ${f(x0 + rx * .12)} ${f(cy - ry * .94)}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".85" filter="url(#tk-blur)"/>
    ${h > 40 ? `<text class="svgt" x="${f(x0)}" y="${f(cy - 1)}" fill="#26405a" style="paint-order:stroke;stroke:rgba(255,255,255,.8);stroke-width:3px">${p.code}</text><text class="svgt" x="${f(x0)}" y="${f(cy + 13)}" fill="#3b536b" style="font-size:10px;font-weight:500;paint-order:stroke;stroke:rgba(255,255,255,.8);stroke-width:3px">${(+p.ht).toFixed(2)} mm</text>` : ''}
  </g>
  <g class="dim">
    <path d="M${f(x0)} ${f(gy + 8)}V${f(yb + 7)}M${f(x1)} ${f(gy + 8)}V${f(yb + 7)}M${f(x0)} ${f(yb)}H${f(x1)}"/>
    <text x="${cx}" y="${f(yb + 15)}">${fmt(p.L)} m</text>
    <path d="M${f(xd - 7)} ${f(top)}H${f(xd + 7)}M${f(xd - 7)} ${f(bot)}H${f(xd + 7)}M${f(xd)} ${f(top)}V${f(bot)}"/>
    <text transform="translate(${f(xd - 9)} ${cy}) rotate(-90)">Ø ${fmt(p.D, 3)} m</text>
  </g>`;
}

/* =====================================================================
   رسم الهيكل الحديدي (إسقاط مائل)
   ===================================================================== */
function drawStruct(p) {
  if(p.shape==='trapezoid')return drawAngledStructure(p);
  const W = 560, Hh = 300, kz = .4, dx = Math.cos(Math.PI / 6) * kz, dy = Math.sin(Math.PI / 6) * kz;
  const S = Math.max(p.S, 1), H = Math.max(p.H, 1), L = Math.max(p.L, 1), R = Math.max(p.rise, 0);
  const base=structurePreviewWallHeight(p),wt = S + L * dx, ht = base + H + R + L * dy;
  const s = Math.min((W - 120) / wt, (Hh - 100) / ht);
  const ox = (W - wt * s) / 2 + 6, oy = (Hh + ht * s) / 2 - 10;
  const P = (x, y, z) => [ox + (x + z * dx) * s, oy - (base + y + z * dy) * s];
  const f = n => n.toFixed(1);
  const ln = (a, b, w = 1.6, op = 1, dash = '') =>
    `<line class="ln" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke-width="${w}" stroke-opacity="${op}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>` +
    `<line class="hit" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`;
  const quad = (pts, fill, op) => `<polygon points="${pts.map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="${fill}" fill-opacity="${op}" stroke="#6b7f96" stroke-opacity=".35" stroke-width=".8"/>`;

  const nn = Math.max(2, Math.min(Math.round(p.n), 16));
  const zs = Array.from({ length: nn }, (_, i) => L * i / (nn - 1));
  const op = i => (.45 + .55 * (1 - i / (nn - 1)));
  let cols = '', raf = '', conn = '', pur = '', gir = '', brc = '', cl = '';

  for (let i = nn - 1; i >= 0; i--) {
    const z = zs[i], o = op(i);
    cols += ln(P(0, 0, z), P(0, H, z), 2.6, o) + ln(P(S, 0, z), P(S, H, z), 2.6, o);
    raf += ln(P(0, H, z), P(S / 2, H + R, z), 2.4, o) + ln(P(S / 2, H + R, z), P(S, H, z), 2.4, o);
    const b1 = P(0, 0, z), b2 = P(S, 0, z), k1 = P(0, H, z), k2 = P(S, H, z), rg = P(S / 2, H + R, z);
    conn += `<rect x="${f(b1[0] - 3.5)}" y="${f(b1[1] - 1)}" width="7" height="3" rx="1" fill="#566478" opacity="${o}"/><rect x="${f(b2[0] - 3.5)}" y="${f(b2[1] - 1)}" width="7" height="3" rx="1" fill="#566478" opacity="${o}"/>` +
            [k1, k2, rg].map(q => `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="2.6" fill="#fff" stroke="#566478" stroke-width="1.2" opacity="${o}"/>`).join('');
  }
  const cp = Math.max(2, Math.min(Math.round(p.cntP), 10));
  for (let side = 0; side < 2; side++) for (let k = 0; k < cp; k++) {
    const t = k / (cp - 1), x = side ? S - t * S / 2 : t * S / 2, y = H + t * R;
    pur += ln(P(x, y, 0), P(x, y, L), 1.2, .8);
  }
  const rg = Math.max(1, Math.min(Math.round(p.rowsG), 8));
  for (let r = 1; r <= rg; r++) { const y = r * H / (rg + 1); gir += ln(P(0, y, 0), P(0, y, L), 1.1, .55) + ln(P(S, y, 0), P(S, y, L), 1.1, .8); }
  const z0 = zs[0], z1 = zs[1];
  brc += ln(P(S, 0, z0), P(S, H, z1), 1.2, .9, '5 3') + ln(P(S, H, z0), P(S, 0, z1), 1.2, .9, '5 3') +
         ln(P(S, H, z0), P(S / 2, H + R, z1), 1.2, .9, '5 3') + ln(P(S / 2, H + R, z0), P(S, H, z1), 1.2, .9, '5 3');
  if (p.clad) {
    const roof = quad([P(S, H, 0), P(S, H, L), P(S / 2, H + R, L), P(S / 2, H + R, 0)], '#81aacd', .48) +
      quad([P(0, H, 0), P(0, H, L), P(S / 2, H + R, L), P(S / 2, H + R, 0)], '#a1c1dc', .38);
    const walls = p.coverage === 'full'
      ? [0, S].map(x => quad([P(x, 0, 0), P(x, 0, L), P(x, H, L), P(x, H, 0)], '#aebfbd', .36)).join('') +
        [0, L].map(z => quad([P(0, 0, z), P(S, 0, z), P(S, H, z), P(S / 2, H + R, z), P(0, H, z)], '#b9c9c5', .30)).join('')
      : '';
    cl = (walls ? '<g class="part" data-part="clad-walls" data-cladding="walls">' + walls + '</g>' : '') +
      '<g class="part" data-part="clad-roof" data-cladding="roof">' + roof + '</g>';
  }
  const g1 = P(-1.5, -base, -1.5), g2 = P(S + 1.5, -base, -1.5), g3 = P(S + 1.5, -base, L + 1.5), g4 = P(-1.5, -base, L + 1.5);
  const ground = `<polygon class="structure-ground-shadow" points="${[g1, g2, g3, g4].map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="#9da8b5" fill-opacity=".09"/>`;

  /* الأبعاد */
  const a = P(0, -base, 0), b = P(S, -base, 0), yd = a[1] + 30;
  const ha = P(0, 0, 0), hb = P(0, H, 0), xh = ha[0] - 26;
  const la = P(S + 1.2, -base, 0), lb = P(S + 1.2, -base, L), lo = [14, 9];
  const ang = Math.atan2(lb[1] - la[1], lb[0] - la[0]) * 180 / Math.PI;
  const lm = [(la[0] + lb[0]) / 2 + lo[0], (la[1] + lb[1]) / 2 + lo[1]];
  const dims = `<g class="dim">
    <path d="M${f(a[0])} ${f(a[1] + 14)}V${f(yd + 6)}M${f(b[0])} ${f(b[1] + 14)}V${f(yd + 6)}M${f(a[0])} ${f(yd)}H${f(b[0])}"/>
    <text x="${f((a[0] + b[0]) / 2)}" y="${f(yd + 16)}">${fmt(p.S)} m</text>
    <path d="M${f(xh - 6)} ${f(ha[1])}H${f(xh + 6)}M${f(xh - 6)} ${f(hb[1])}H${f(xh + 6)}M${f(xh)} ${f(ha[1])}V${f(hb[1])}"/>
    <text transform="translate(${f(xh - 8)} ${f((ha[1] + hb[1]) / 2)}) rotate(-90)">${fmt(p.H)} m</text>
    <path d="M${f(la[0] + lo[0])} ${f(la[1] + lo[1])}L${f(lb[0] + lo[0])} ${f(lb[1] + lo[1])}"/>
    <text transform="translate(${f(lm[0] + 4)} ${f(lm[1] + 15)}) rotate(${f(ang)})">${fmt(p.L)} m</text>
  </g>`;

  return ground + (base?'':dims) + drawStructureMasonry(p,P) +
    cl +
    `<g class="part" data-part="girts">${gir}</g><g class="part" data-part="purlins">${pur}</g><g class="part" data-part="brace">${brc}</g>` +
    `<g class="part" data-part="rafters">${raf}</g><g class="part" data-part="cols">${cols}</g><g class="part" data-part="conn">${conn}</g>`+(base?dims:'');
}

/* =====================================================================
   صفحة الخزانات
   ===================================================================== */
const SEGS_TANK = [
  { k: 'mat', label: 'المواد', c: '#ff8f82' },
  { k: 'lab', label: 'التصنيع والملحقات', c: '#ffc08a' },
  { k: 'prof', label: 'الربح', c: '#49c58a' },
  { k: 'vat', label: 'الضريبة', c: '#c3c9d4' }
];
const TANK_SIZES = [3000, 2340, 2140, 2000, 1890, 1555, 1265, 1180, 1140, 950, 875, 2500, 2700];
const QTY = (u) => [1, 2, 3, 4, 5, 10].map(n => ({ v: n, label: `${n} ${u}` }));

const Tank = {
  inited: false,
  init() {
    if (this.inited) return; this.inited = true;
    const root = $('#pg-tanks'), self = this;
    initAcc($('#t-inputs'));
    this.ddDiam = new Dropdown($('#t-diam'), { block: true, options: TANK_SIZES.map((d, i) => ({ v: d, label: `A${i + 1} — ${d} mm` })), value: 3000, onChange: () => this.update() });
    this.ddThick = new Dropdown($('#t-thick'), { block: true, options: [{ v: '2.80', label: '2.80' }, { v: '5.80', label: '5.80' }, { v: '6.80', label: '6.80' }], value: '5.80', onChange: () => this.update() });
    this.ddHeadThick = new Dropdown($('#t-head-thick'), { block: true, options: [{ v: '5.80', label: '5.80' }, { v: '2.80', label: '2.80' }], value: '5.80', onChange: () => this.update() });
    this.R = new Result($('#t-res'), {
      saleLabel: 'سعر البيع التقديري', qtyLabel: 'عدد الخزانات', qtyOptions: QTY('خزان'), file: 'tank-pricing',
      segs: SEGS_TANK,
      stats: [{ l: 'السعة الاسمية (للخزان)', u: 'لتر', dec: 0 }, { l: 'وزن الصاج النظري', u: 'كجم', dec: 0 }, { l: 'تكلفة اللتر', u: 'ر.س', dec: 3 }],
      onChange: () => this.update(),
      onReset: () => this.reset(),
      onRowHover: part => this.V.highlight(part || null)
    });
    this.R.root.id = 't-res';
    const card = $('#t-vcard'), tip = $('#t-tip');
    this.V = new Viewer($('#t-svg'), drawTank, ['L', 'D'], {
      onHover: (part, e) => {
        this.V.highlight(part); this.R.highlightRow(part);
        showTip(card, tip, part ? this.R.rows.find(r => r.part === part) : null, e);
      }
    });
    $$('input', root).forEach(i => i.addEventListener('input', () => this.update()));
    restorePricingDraft('tanks', this);
    this.update();
  },
  reset() {
    $$('#pg-tanks input').forEach(i => { if (!i.readOnly) i.value = i.defaultValue; });
    this.ddDiam.reset(); this.ddThick.reset(); this.ddHeadThick.reset(); this.R.vatSw.set(false); this.R.qtyDD.reset();
    this.update();
  },
  update() {
    const num = id => Math.max(0, Number($('#' + id).value) || 0);
    const R = this.R, q = R.qty, vat = R.vat;
    const d = this.ddDiam.value / 1000, l = num('t-len'), t = Number(this.ddThick.value), ht = Number(this.ddHeadThick.value), m = Math.floor(num('t-mh'));
    const bodyPriceField = { '2.80': 't-p28', '5.80': 't-p58', '6.80': 't-p68' }[this.ddThick.value];
    const headPriceField = this.ddHeadThick.value === '2.80' ? 't-p28' : 't-p58';
    const p = num(headPriceField), bp = num(bodyPriceField), w = Math.min(100, num('t-waste')) / 100, margin = num('t-margin') / 100;
    const area = Math.PI * d * d / 4, vol = area * l * 1000;
    const bw = Math.PI * d * l * t * CFG.STEEL_DENSITY, hw = area * ht * CFG.STEEL_DENSITY;
    const bc = bw * bp / 1000, hc = hw * p / 1000, loss = (bc + 2 * hc) * w, mc = m * num('t-mp');
    const labor = num('t-labor'), extra = num('t-extra');
    const materials = bc + 2 * hc + loss + mc, cost = materials + labor + extra, net = cost / (1 - margin), sale = net * (vat ? CFG.VAT : 1);
    const code = 'A' + (TANK_SIZES.indexOf(this.ddDiam.value) + 1);
    $('#t-mlab').textContent = num('t-margin') + '%';
    $('#t-margin').style.setProperty('--fill', (num('t-margin') / 70 * 100) + '%');

    const invalid = $$('#pg-tanks input[type=number]').some(e => !e.validity.valid) || l <= 0;
    const missingBodyPrice = $('#' + bodyPriceField).value.trim() === '';
    const missingHeadPrice = $('#' + headPriceField).value.trim() === '';
    const incomplete = missingBodyPrice || missingHeadPrice || $('#t-labor').value === '' || $('#t-extra').value === '';
    const status = invalid ? { lvl: 'bad', text: 'راجع القيم المدخلة قبل استخدام النتيجة.' }
      : missingBodyPrice ? { lvl: 'warn', text: 'التسعير غير مكتمل: أدخل سعر طن صاج الجسم بسماكة ' + t.toFixed(2) + ' مم.' }
      : missingHeadPrice ? { lvl: 'warn', text: 'التسعير غير مكتمل: أدخل سعر طن صاج الصحون بسماكة ' + ht.toFixed(2) + ' مم.' }
      : incomplete ? { lvl: 'warn', text: 'التسعير غير مكتمل: أدخل تكاليف التصنيع والملحقات.' }
      : { lvl: 'ok', text: 'تقدير أولي: تحقق من أسعار الموردين والهدر الفعلي قبل الاعتماد.' };

    const steelW = bw + 2 * hw;
    const rows = [
      { part: 'body', name: 'جسم الخزان', d: `Ø ${fmt(d, 3)} × ${fmt(l)} م · ${t.toFixed(2)} مم`, w: bw * q, c: bc * q },
      { part: 'headF', name: 'صحن أمامي ' + code, d: `${ht.toFixed(2)} مم`, w: hw * q, c: hc * q },
      { part: 'headB', name: 'صحن خلفي ' + code, d: `${ht.toFixed(2)} مم`, w: hw * q, c: hc * q },
      { part: '*', name: 'هدر الصاج', d: `${num('t-waste')}% من وزن الصاج`, w: steelW * w * q, c: loss * q },
      { part: 'manholes', name: 'المناهل', d: `${m} × ${fmt(num('t-mp'), 0)} ر.س`, w: null, c: mc * q },
      { part: '', name: 'العمالة والتصنيع', d: 'إدخال يدوي', w: null, c: labor * q },
      { part: '', name: 'الدهان والملحقات والاختبار', d: 'إدخال يدوي', w: null, c: extra * q }
    ];
    const total = { name: 'إجمالي التكلفة', w: steelW * (1 + w) * q, c: cost * q };
    const analysis = PRICING_EN ? `The tank has a nominal capacity of ${fmt(vol, 0)} L and a theoretical sheet weight of ${fmt(steelW / 1000, 3)} tonnes per tank${q > 1 ? ` (${q} tanks)` : ''}. Sheet cost before waste: SAR ${fmt(bc + 2 * hc)}. Head thickness: ${ht.toFixed(2)} mm. ${incomplete ? 'Complete fabrication and accessories costs before approval.' : 'Target profit margin: ' + num('t-margin') + '%.'}` : `الخزان بسعة اسمية ${fmt(vol, 0)} لتر، يحتاج نظرياً ${fmt(steelW / 1000, 3)} طن صاج${q > 1 ? ` للخزان الواحد (${q} خزانات)` : ''}. تكلفة الصاج قبل الهدر ${fmt(bc + 2 * hc)} ريال. سماكة الصحنين ${ht.toFixed(2)} مم. ${incomplete ? 'يجب استكمال تكاليف التصنيع قبل اعتماد السعر.' : 'هامش الربح المستهدف ' + num('t-margin') + '%.'}`;
    const report = PRICING_EN ? `Stock Flow — Preliminary estimate\nQuantity: ${q} tank(s)\nLength: ${l} m\nDiameter: ${d} m (${code})\nShell thickness: ${t} mm\nHeads: 2 × ${ht.toFixed(2)} mm\nManholes: ${m}\nNominal capacity: ${fmt(vol, 0)} L\nSheet weight: ${fmt(steelW * q)} kg\nEntered cost: SAR ${fmt(cost * q)}\nSelling price: SAR ${fmt(sale * q)} (${vat ? 'including VAT' : 'excluding VAT'})\n${pricingText(status.text)}` : `Stock Flow — تسعير تقديري\nالكمية: ${q} خزان\nالطول: ${l} م\nالقطر: ${d} م (${code})\nسماكة الجسم: ${t} مم\nالصحون: 2 × ${ht.toFixed(2)} مم\nالمناهل: ${m}\nالسعة الاسمية: ${fmt(vol, 0)} لتر\nوزن الصاج: ${fmt(steelW * q)} كجم\nالتكلفة المدخلة: ${fmt(cost * q)} ريال\nسعر البيع: ${fmt(sale * q)} ريال (${vat ? 'شامل الضريبة' : 'قبل الضريبة'})\n${status.text}`;

    R.render({
      sale: sale * q, segs: { mat: materials * q, lab: (labor + extra) * q, prof: (net - cost) * q, vat: (sale - net) * q },
      stats: [{ v: vol, dec: 0 }, { v: steelW, dec: 0 }, { v: vol ? cost / vol : 0, dec: 3 }],
      rows, total, status, canCopy: !invalid && !missingBodyPrice && !missingHeadPrice, report
    });
    this.V.set({ L: Math.max(l, .1), D: d, nm: m, t, ht, code });
    $('#t-chip').textContent = `Ø ${fmt(d, 3)} m × ${fmt(l)} m`;
    const an = $('#t-ana'); if (an.textContent !== analysis) an.textContent = pricingText(analysis);
    savePricingDraft('tanks', this);
  }
};

/* =====================================================================
   صفحة الهياكل الحديدية
   ===================================================================== */
const Struct = {
  inited: false,
  init() {
    if (this.inited) return; this.inited = true;
    const root = $('#pg-structures');
    initAcc($('#s-inputs'));
    this.ddShape = new Dropdown($('#s-shape'), { block: true, options: [{ v: 'rectangle', label: 'مستطيل' }, { v: 'trapezoid', label: 'واجهة مائلة (طولان مختلفان)' }], value: 'rectangle', onChange: () => this.update() });
    this.ddLoad = new Dropdown($('#s-load'), { block: true, options: [{ v: 'light', label: 'خفيف (مستودع بسيط)' }, { v: 'normal', label: 'عادي' }, { v: 'heavy', label: 'ثقيل (رافعة / رياح عالية)' }], value: 'normal', onChange: () => this.update() });
    this.ddCoverage = new Dropdown($('#s-coverage'), { block: true, options: [{ v: 'roof', label: 'سقف فقط' }, { v: 'full', label: 'سقف وجدران' }], value: 'full', onChange: () => this.update() });
    this.sw = Switch($('#s-clad'), false, () => this.update());
    this.masonrySw = Switch($('#s-masonry'), false, () => this.update());
    this.R = new Result($('#s-res'), {
      saleLabel: 'سعر البيع التقديري', qtyLabel: 'عدد المباني', qtyOptions: QTY('مبنى'), file: 'steel-structure-pricing',
      segs: [
        { k: 'mat', label: 'الحديد والتغطية', c: '#ff8f82' },
        { k: 'lab', label: 'التصنيع والتركيب', c: '#ffc08a' },
        { k: 'prof', label: 'الربح', c: '#49c58a' },
        { k: 'vat', label: 'الضريبة', c: '#c3c9d4' }
      ],
      stats: [{ l: 'المساحة (للمبنى)', u: 'م²', dec: 0 }, { l: 'الوزن النظري', u: 'طن', dec: 2 }, { l: 'سعر البيع للمتر المربع', u: 'ر.س', dec: 0 }],
      onChange: () => this.update(),
      onReset: () => this.reset(),
      onRowHover: part => this.V.highlight(part || null)
    });
    this.R.root.id = 's-res';
    const card = $('#s-vcard'), tip = $('#s-tip');
    this.V = new Viewer($('#s-svg'), drawStruct, ['S', 'H', 'L', 'L1', 'L2', 'rise', 'wallHeight'], {
      onHover: (part, e) => {
        this.V.highlight(part); this.R.highlightRow(part);
        showTip(card, tip, part ? this.R.rows.find(r => r.part === part) : null, e);
      }
    });
    $$('input', root).forEach(i => i.addEventListener('input', () => this.update()));
    $('#s-margin-number').addEventListener('input', e => {
      if (e.target.value !== '' && Number.isFinite(e.target.valueAsNumber)) $('#s-margin').value = Math.min(70, Math.max(0, e.target.valueAsNumber));
      this.update();
    });
    $('#s-margin-number').addEventListener('blur', () => { $('#s-margin-number').value = $('#s-margin').value; this.update(); });
    restorePricingDraft('structures', this);
    this.update();
  },
  reset() {
    $$('#pg-structures input').forEach(i => { if (!i.readOnly) i.value = i.defaultValue; });
    this.ddShape.reset(); this.ddLoad.reset(); this.ddCoverage.reset(); this.sw.set(false); this.masonrySw.set(false); this.R.vatSw.set(false); this.R.qtyDD.reset();
    this.update();
  },
  update() {
    const num = id => Math.max(0, Number($('#' + id).value) || 0);
    const ST = CFG.ST, R = this.R, q = R.qty, vat = R.vat, clad = this.sw.on;
    const masonry=this.masonrySw?.on===true,wallHeight=masonry?Math.max(.1,Math.min(20,num('s-wall-height')||2.4)):0;
    $('#s-wall-height-wrap').hidden=!masonry;
    $('#s-masonry-badge').hidden=!masonry;
    const shape=this.ddShape.value,angled=shape==='trapezoid';
    $$('[data-structure-shape]').forEach(field=>{field.hidden=field.dataset.structureShape!==shape;});
    const shapeLabel=angled?'واجهة مائلة':'مستطيل';
    $('#s-shape-badge').textContent=pricingText(shapeLabel);
    const coverage = this.ddCoverage.value, fullCoverage = coverage === 'full';
    $('#s-coverage-wrap').hidden = !clad;
    const coverageLabel = clad ? (fullCoverage ? 'تغطية: سقف وجدران' : 'تغطية: سقف فقط') : 'بدون تغطية';
    $('#s-coverage-badge').textContent = pricingText(coverageLabel);
    $('#s-coverage-badge').dataset.coverage = clad ? coverage : 'none';
    if (document.activeElement !== $('#s-margin-number')) $('#s-margin-number').value = $('#s-margin').value;
    const S = num(angled?'s-trap-span':'s-span'), H = num(angled?'s-trap-ht':'s-ht'), B = num('s-bay'), slope = num('s-slope') / 100;
    const L1=num(angled?'s-side-left':'s-len'),L2=num(angled?'s-side-right':'s-len');
    const ps = Math.max(.1, num('s-ps')), gs = Math.max(.1, num('s-gs'));
    const price = num('s-price'), w = Math.min(100, num('s-waste')) / 100, margin = num('s-margin') / 100;
    const fabRate = num('s-fab'), inst = num('s-inst'), cprice = num('s-cprice');
    $('#s-mlab').textContent = num('s-margin') + '%';
    $('#s-margin').style.setProperty('--fill', (num('s-margin') / 70 * 100) + '%');

    const geometry=structureGeometry({shape,S,L:num('s-len'),L1,L2,H,B,slope,ps,gs,ST,load:this.ddLoad.value});
    const {valid,L,rise,rl,n,bay,cntP,rowsG,lenRaf,lenPur,wCols,wRaf,conn,wPur,wGir,brace,steel,area,roofArea,wallArea,frontLength,perimeter}=geometry;
    const wasteKg=steel*w;
    const coveredRoofArea = clad ? roofArea : 0, coveredWallArea = clad && fullCoverage ? wallArea : 0;
    const cladArea = coveredRoofArea + coveredWallArea;
    const k = price / 1000;
    const cCols = wCols * k, cRaf = wRaf * k, cConn = conn * k, cPur = wPur * k, cGir = wGir * k, cBrace = brace * k, cWaste = wasteKg * k, cClad = cladArea * cprice;
    const materials = (steel + wasteKg) * k + cClad;
    const fab = steel / 1000 * fabRate;
    const cost = materials + fab + inst, net = cost / (1 - margin), sale = net * (vat ? CFG.VAT : 1);

    const invalidInput = $$('#pg-structures input[type=number]').find(e => !e.disabled&&!e.closest('[data-preview-only]')&&!e.closest('[data-structure-shape][hidden]')&&(clad||e.id!=='s-cprice')&&!e.validity.valid);
    const invalid = !!invalidInput || !valid;
    let validationMessage = 'راجع القيم المدخلة قبل استخدام النتيجة.';
    if(invalidInput){
      const label=$(`label[for="${invalidInput.id}"]`)?.textContent?.trim()||invalidInput.id;
      const reason=invalidInput.validity.rangeUnderflow
        ? (PRICING_EN?`Minimum: ${invalidInput.min}.`:`الحد الأدنى ${invalidInput.min}.`)
        : invalidInput.validity.rangeOverflow
          ? (PRICING_EN?`Maximum: ${invalidInput.max}.`:`الحد الأعلى ${invalidInput.max}.`)
          : (PRICING_EN?'Enter a valid number.':'أدخل رقماً صالحاً.');
      validationMessage=PRICING_EN?`Check ${label}: ${reason}`:`راجع خانة ${label}: ${reason}`;
    }
    const incomplete = $('#s-fab').value === '' || $('#s-inst').value === '';
    const status = invalid ? { lvl: 'bad', text: validationMessage }
      : incomplete ? { lvl: 'warn', text: 'التسعير غير مكتمل: أدخل تكلفة التصنيع والتركيب.' }
      : { lvl: 'ok', text: 'تقدير أولي: الأوزان بمعاملات تقريبية، تحقق قبل الاعتماد.' };

    const rows = [
      { part: 'cols', name: 'الأعمدة الرئيسية', d: `${n * 2} عمود × ${fmt(H)} م`, w: wCols * q, c: cCols * q },
      { part: 'rafters', name: 'الرافترات (عوارض السقف)', d: angled?`${n*2} رافتر · أطوال متغيرة؛ الإجمالي ${fmt(lenRaf)} م`:`${n * 2} رافتر × ${fmt(rl)} م`, w: wRaf * q, c: cRaf * q },
      { part: 'conn', name: 'الوصلات والبلاطات', d: `${fmt(ST.connPct * 100, 0)}% من وزن الإطارات`, w: conn * q, c: cConn * q },
      { part: 'purlins', name: 'برلنات السقف', d: angled?`${cntP*2} صف · طول إجمالي ${fmt(lenPur)} م`:`${cntP * 2} صف × ${fmt(L)} م`, w: wPur * q, c: cPur * q },
      { part: 'girts', name: 'أربطة الجدران', d: `${rowsG * 4} صف`, w: wGir * q, c: cGir * q },
      { part: 'brace', name: 'التقوية والشدادات', d: `${fmt(ST.bracePct * 100, 0)}% من الباقي`, w: brace * q, c: cBrace * q },
      { part: '*', name: 'هدر الحديد', d: `${num('s-waste')}% من الوزن`, w: wasteKg * q, c: cWaste * q }
    ];
    if (clad) rows.splice(2, 0,
      { part: 'clad-roof', name: 'تغطية السقف المائل', d: `${fmt(roofArea * q)} م² × ${fmt(cprice)} ر.س`, w: null, c: coveredRoofArea * cprice * q },
      { part: 'clad-walls', name: 'تغطية الجدران والواجهات المثلثة', d: `${fmt(wallArea * q)} م² · ${fullCoverage ? fmt(cprice) + ' ر.س/م²' : 'غير مشمولة في التغطية'}`, w: null, c: coveredWallArea * cprice * q }
    );
    rows.push({ part: '', name: 'التصنيع والدهان', d: `${fmt(steel / 1000, 2)} طن × ${fmt(fabRate, 0)} ر.س`, w: null, c: fab * q });
    rows.push({ part: '', name: 'النقل والتركيب', d: 'إدخال يدوي', w: null, c: inst * q });
    const total = { name: 'إجمالي التكلفة', w: (steel + wasteKg) * q, c: cost * q };

    const kgm2 = area ? steel / area : 0;
    const dimensionsEn=angled?`The building has an angled front, a width of ${fmt(S)} m and side lengths of ${fmt(L1)} / ${fmt(L2)} m (${fmt(area)} m²). Front edge: ${fmt(frontLength)} m; perimeter: ${fmt(perimeter)} m.`:`The building is ${fmt(S)} m wide and ${fmt(L)} m long (${fmt(area,0)} m²).`;
    const dimensionsAr=angled?`الهيكل بواجهة مائلة وعرض ${fmt(S)} م وطولين ${fmt(L1)} / ${fmt(L2)} م، بمساحة أفقية ${fmt(area)} م². طول الواجهة المائلة ${fmt(frontLength)} م والمحيط ${fmt(perimeter)} م.`:`المبنى بعرض ${fmt(S)} م وطول ${fmt(L)} م (${fmt(area,0)} م²).`;
    const analysis=PRICING_EN?`${dimensionsEn} Eaves height: ${fmt(H)} m. ${n} estimated frames; maximum spacing: ${fmt(bay)} m. ${angled?'The preliminary frame layout follows the angled boundary. ':''}Theoretical steel weight: ${fmt(steel/1000,2)} tonnes (${fmt(kgm2,1)} kg/m²) per building${q>1?` (${q} buildings)`:''}. Steel cost before waste: SAR ${fmt(steel*k)}. ${incomplete?'Complete fabrication and installation costs before approval.':'Target profit margin: '+num('s-margin')+'%.'} ${pricingText(coverageLabel)}. Sloped roof area: ${fmt(roofArea)} m². Wall and gable area: ${fmt(wallArea)} m². Charged cladding area: ${fmt(cladArea)} m².`:`${dimensionsAr} ارتفاع الكتف ${fmt(H)} م، وعدد الإطارات التقديري ${n} بأقصى مسافة ${fmt(bay)} م بينها. ${angled?'توزيع الإطارات مبدئي ويتبع حدود الواجهة المائلة. ':''}الوزن النظري للحديد ${fmt(steel/1000,2)} طن بمعدل ${fmt(kgm2,1)} كجم/م²${q>1?` للمبنى الواحد (${q} مبانٍ)`:''}. تكلفة الحديد قبل الهدر ${fmt(steel*k)} ريال. ${incomplete?'يجب استكمال تكلفة التصنيع والتركيب قبل اعتماد السعر.':'هامش الربح المستهدف '+num('s-margin')+'%.'} ${coverageLabel}، مساحة السقف ${fmt(roofArea)} م²، مساحة الجدران والواجهات ${fmt(wallArea)} م²، المساحة المغطاة ${fmt(cladArea)} م².`;
    const reportDimensions=PRICING_EN
      ? (angled?[`Shape: angled front`,`Span: ${S} m`,`Left side: ${L1} m`,`Right side: ${L2} m`,`Angled front edge: ${fmt(frontLength)} m`,`Perimeter: ${fmt(perimeter)} m`]:[`Shape: rectangular`,`Span: ${S} m`,`Length: ${L} m`])
      : (angled?[`الشكل: واجهة مائلة`,`العرض: ${S} م`,`طول الجانب الأيسر: ${L1} م`,`طول الجانب الأيمن: ${L2} م`,`طول الواجهة المائلة: ${fmt(frontLength)} م`,`المحيط: ${fmt(perimeter)} م`]:[`الشكل: مستطيل`,`العرض: ${S} م`,`الطول: ${L} م`]);
    const report=PRICING_EN
      ? [`Stock Flow — Preliminary estimate (steel structure)`,`Quantity: ${q} building(s)`,...reportDimensions,`Eaves height: ${H} m`,`Roof slope: ${num('s-slope')}%`,`Frames: ${n} (maximum spacing: ${fmt(bay)} m)`,`Floor area: ${fmt(area,angled?2:0)} m²`,`Steel weight: ${fmt((steel+wasteKg)*q)} kg (${fmt(kgm2,1)} kg/m²)`,pricingText(coverageLabel),`Sloped roof area: ${fmt(roofArea)} m²`,`Wall and gable area: ${fmt(wallArea)} m²`,`Charged cladding area: ${fmt(cladArea)} m²`,`Entered cost: SAR ${fmt(cost*q)}`,`Selling price: SAR ${fmt(sale*q)} (${vat?'including VAT':'excluding VAT'})`,pricingText(status.text)].join('\n')
      : [`Stock Flow — تسعير تقديري (هيكل حديدي)`,`الكمية: ${q} مبنى`,...reportDimensions,`ارتفاع الكتف: ${H} م`,`ميل السقف: ${num('s-slope')}%`,`عدد الإطارات: ${n} (أقصى مسافة: ${fmt(bay)} م)`,`المساحة: ${fmt(area,angled?2:0)} م²`,`وزن الحديد: ${fmt((steel+wasteKg)*q)} كجم (${fmt(kgm2,1)} كجم/م²)`,coverageLabel,`مساحة السقف المائل: ${fmt(roofArea)} م²`,`مساحة الجدران والواجهات: ${fmt(wallArea)} م²`,`مساحة التغطية المحتسبة: ${fmt(cladArea)} م²`,`التكلفة المدخلة: ${fmt(cost*q)} ريال`,`سعر البيع: ${fmt(sale*q)} ريال (${vat?'شامل الضريبة':'قبل الضريبة'})`,status.text].join('\n');

    R.render({
      sale: sale * q, segs: { mat: materials * q, lab: (fab + inst) * q, prof: (net - cost) * q, vat: (sale - net) * q },
      stats: [{ v: area, dec: angled?2:0 }, { v: (steel + wasteKg) / 1000, dec: 2 }, { v: area ? sale / area : 0, dec: 0 }],
      rows, total, status, canCopy: !invalid, report
    });
    if (valid) {
      this.previewParams={shape,S,H,L,L1,L2,rise,n,cntP,rowsG,clad:clad?1:0,coverage,masonry,wallHeight};
      this.V.set(this.previewParams);
    }
    $('#s-chip').textContent = angled?`${fmt(S)} × (${fmt(L1)} / ${fmt(L2)}) × ${fmt(H)} m`:`${fmt(S)} × ${fmt(L)} × ${fmt(H)} m`;
    const an = $('#s-ana'); if (an.textContent !== analysis) an.textContent = pricingText(analysis);
    savePricingDraft('structures', this);
  }
};

/* =====================================================================
   التبويبات
   ===================================================================== */
// Print and PDF use the same SVG and coverage badge as the screen preview.
window.addEventListener('beforeprint', () => {
  if (!Struct.inited || $('#pg-structures').hidden) return;
  Struct.R.printing = true; Struct.R.renderTable(false);
  if(Struct.previewParams){cancelAnimationFrame(Struct.V.r);Struct.V.cur={...Struct.previewParams};Struct.V.paint();}
  Struct.V.highlight(null);
});
window.addEventListener('afterprint', () => {
  if (!Struct.inited || !Struct.R.printing) return;
  Struct.R.printing = false; Struct.R.renderTable(false);
});

const PAGES = {
  tanks: { mod: Tank, title: 'تسعير خزانات المحروقات', sub: 'محرك تكلفة التصنيع' },
  structures: { mod: Struct, title: 'تسعير الهياكل الحديدية', sub: 'محرك تقدير الأوزان والتكلفة' }
};
const tabs = $$('.tab'), glide = $('.glide');
function moveGlide(instant) {
  const t = $('.tab[aria-selected="true"]');
  if (instant) glide.style.transition = 'none';
  glide.style.width = t.offsetWidth + 'px';
  glide.style.transform = `translateX(${t.offsetLeft}px)`;
  if (instant) { void glide.offsetWidth; glide.style.transition = ''; }
}
function show(id, push) {
  if (!PAGES[id]) id = 'tanks';
  tabs.forEach(t => t.setAttribute('aria-selected', t.dataset.p === id));
  $$('.page').forEach(p => {
    const on = p.id === 'pg-' + id; p.hidden = !on;
    if (on) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); }
  });
  $('#ttl').textContent = pricingText(PAGES[id].title); $('#sub').textContent = pricingText(PAGES[id].sub);
  document.title = 'Stock Flow | ' + pricingText(PAGES[id].title);
  PAGES[id].mod.init();
  moveGlide(false);
  if (push) {
    history.replaceState(null, '', '#' + id);
    pricingDraft.active = id; writePricingDraft();
  }
}
tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.p, true)));
addEventListener('resize', () => moveGlide(true));
localizePricingDOM();
const start = (location.hash || '').slice(1);
show(PAGES[start] ? start : (PAGES[pricingDraft.active] ? pricingDraft.active : 'tanks'), false);
moveGlide(true);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveGlide(true));

// The pricing frame owns native scrolling while its scrollbar stays hidden.
if(window.frameElement){
  document.documentElement.classList.add('embedded');
  const syncTheme=()=>{
    document.documentElement.dataset.theme=parent.document.body.getAttribute('data-theme')||'light';
  };
  const themeObserver=new MutationObserver(syncTheme);
  themeObserver.observe(parent.document.body,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('pagehide',()=>themeObserver.disconnect(),{once:true});
  syncTheme();
}else{
  document.documentElement.dataset.theme=new URLSearchParams(location.search).get('theme')||'light';
}
