const $ = (s) => document.querySelector(s);
const NA = 'غير متاح';
const fmt = (n) => Number(n).toLocaleString('en-US');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let INDEX = [], CUR = null, DATA = [], Q = '', PLAT = 'all', SORT = 'days', TAB = 'adv';
const IMPORT_KEY = 'radar-import-v1';

async function boot(){
  try{ INDEX = await (await fetch('data/index.json', {cache:'no-cache'})).json(); }catch(e){ INDEX = []; }
  renderChips();
  const imported = localStorage.getItem(IMPORT_KEY);
  if (imported) { CUR = {slug:'import', title:'داتا مستوردة', note:'داتا محفوظة على الجهاز من استيراد يدوي'}; DATA = JSON.parse(imported); }
  else if (INDEX.length) await loadSet(INDEX[0].slug);
  render();
}

async function loadSet(slug){
  const meta = INDEX.find(r => r.slug === slug) || INDEX[0];
  CUR = meta;
  DATA = await (await fetch(meta.file, {cache:'no-cache'})).json();
  renderChips();
}

function renderChips(){
  $('#chips').innerHTML = INDEX.map(r => `<button class="chip ${CUR && CUR.slug===r.slug?'on':''}" data-s="${esc(r.slug)}">${esc(r.title)}</button>`).join('')
    + (localStorage.getItem(IMPORT_KEY) ? `<button class="chip ${CUR&&CUR.slug==='import'?'on':''}" data-s="import">داتا مستوردة</button>` : '');
  $('#chips').querySelectorAll('.chip').forEach(b => b.onclick = async () => {
    const s = b.dataset.s;
    if (s === 'import') { CUR = {slug:'import', title:'داتا مستوردة'}; DATA = JSON.parse(localStorage.getItem(IMPORT_KEY)||'[]'); }
    else await loadSet(s);
    render();
  });
}

function filtered(){
  const q = Q.trim().toLowerCase();
  let rows = DATA.filter(a => PLAT === 'all' || (a.platform || 'meta') === PLAT);
  if (q) rows = rows.filter(a => (a.name||'').toLowerCase().includes(q) || (a.ads||[]).some(ad => (ad.text||'').toLowerCase().includes(q) || (ad.hook||'').toLowerCase().includes(q)));
  return rows.slice().sort((a,b) => SORT === 'price' ? (b.priceEGP||-1) - (a.priceEGP||-1)
    : SORT === 'ads' ? (b.adsCount||0) - (a.adsCount||0)
    : (b.longestRunDays||0) - (a.longestRunDays||0));
}

function kpis(rows){
  const advertisers = rows.length;
  const ads = rows.reduce((s,a) => s + ((a.ads||[]).length || a.adsCount || 0), 0);
  const days = rows.flatMap(a => (a.ads||[]).map(ad => ad.daysRunning||0)).filter(d => d > 0);
  const avgDays = days.length ? Math.round(days.reduce((s,d)=>s+d,0)/days.length) : null;
  const prices = rows.flatMap(a => (a.ads||[]).map(ad => ad.priceEGP)).filter(p => typeof p === 'number' && p > 0);
  const avgPrice = prices.length ? Math.round(prices.reduce((s,p)=>s+p,0)/prices.length) : null;
  return {advertisers, ads, avgDays, avgPrice, pricedAds: prices.length, adsWithDays: days.length};
}

function render(){
  const rows = filtered();
  const k = kpis(rows);
  $('#kpis').innerHTML = `
    <div class="kpi"><b>${fmt(k.ads)}</b><span>إجمالي الإعلانات</span><small>من ${fmt(k.advertisers)} معلن معروضين تحت</small></div>
    <div class="kpi"><b>${fmt(k.advertisers)}</b><span>عدد المعلنين</span><small>نفس العدد اللي في التبويبات</small></div>
    <div class="kpi"><b>${k.avgDays==null?NA:fmt(k.avgDays)+' يوم'}</b><span>متوسط مدة التشغيل</span><small>${k.adsWithDays?('محسوب على '+fmt(k.adsWithDays)+' إعلان'):'مفيش إعلانات بمدة معروفة'}</small></div>
    <div class="kpi"><b>${k.avgPrice==null?NA:fmt(k.avgPrice)+' ج.م'}</b><span>متوسط سعر اللاند بيدج</span><small>${k.pricedAds?('محسوب على '+fmt(k.pricedAds)+' إعلان بسعر مقروء'):'مفيش أسعار مقروءة في الداتا دي'}</small></div>`;
  $('#panel').innerHTML = TAB === 'adv' ? renderAdv(rows) : TAB === 'cat' ? renderCat(rows) : renderHooks(rows);
  $('#footnote').innerHTML = `${CUR ? esc(CUR.note || '') : ''}${CUR && CUR.captured ? ' · تاريخ القراءة ' + esc(CUR.captured) : ''}<br>الأرقام دي محسوبة من نفس الداتا المعروضة. السعر اللي مش مقروء مكتوب «غير متاح» ومش داخل في المتوسط.`;
  bind();
}

function renderAdv(rows){
  if (!rows.length) return `<p class="empty">مفيش معلنين مطابقين للبحث أو الفلتر.</p>`;
  return rows.map(a => `
    <div class="adv">
      <div class="adv-head">
        <span class="adv-name">${esc(a.name)}</span>
        <span class="badge">${fmt((a.ads||[]).length || a.adsCount || 0)} إعلان</span>
        <span class="badge">${fmt(a.longestRunDays||0)} يوم</span>
      </div>
      <div class="adv-body">
        <div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;font-size:.7rem;color:var(--mut);padding-top:8px">
          <span class="tag">${a.priceEGP ? fmt(a.priceEGP)+' ج.م' : 'السعر: غير متاح'}</span>
          <span class="tag">${a.platform==='tiktok'?'تيك توك':'فيسبوك'}</span>
          ${a.landingUrl ? `<a class="link" href="${esc(a.landingUrl)}" target="_blank" rel="noopener">صفحة الهبوط</a>` : '<span class="tag warn">مفيش رابط هبوط</span>'}
        </div>
        ${(a.ads||[]).map(ad => `
          <div class="ad">
            <div class="txt">${esc((ad.text||'').slice(0,700))}</div>
            <div class="meta">
              <span class="tag">${fmt(ad.daysRunning||0)} يوم</span>
              <span class="tag">${ad.priceEGP ? fmt(ad.priceEGP)+' ج.م' : 'السعر: غير متاح'}</span>
              <span class="tag">${esc(ad.catalog||'')}</span>
              <span class="tag">${esc(ad.hookType||'')}</span>
              ${ad.url ? `<a class="link" href="${esc(ad.url)}" target="_blank" rel="noopener">الإعلان في المكتبة</a>` : ''}
            </div>
          </div>`).join('')}
      </div>
    </div>`).join('');
}

function renderCat(rows){
  const groups = {};
  rows.forEach(a => (a.ads||[]).forEach(ad => {
    const c = ad.catalog || 'زاوية: عرض مباشر';
    (groups[c] = groups[c] || []).push({ad, adv:a});
  }));
  const keys = Object.keys(groups).sort((x,y) => groups[y].length - groups[x].length);
  if (!keys.length) return `<p class="empty">مفيش إعلانات في الفلتر الحالي.</p>`;
  return keys.map(k => `
    <div class="cat">
      <h3>${esc(k)} <span class="badge">${fmt(groups[k].length)} إعلان</span></h3>
      ${groups[k].slice(0, 12).map(({ad, adv}) => `
        <div class="hook">
          <div class="h">${esc((ad.hook||ad.text||'').slice(0,160))}</div>
          <div class="meta">
            <span>${esc(adv.name)} · ${fmt(ad.daysRunning||0)} يوم · ${ad.priceEGP?fmt(ad.priceEGP)+' ج.م':'السعر غير متاح'}</span>
            ${ad.url?`<a class="link" href="${esc(ad.url)}" target="_blank" rel="noopener">الإعلان</a>`:''}
          </div>
        </div>`).join('')}
    </div>`).join('');
}

function renderHooks(rows){
  const hooks = [];
  rows.forEach(a => (a.ads||[]).forEach(ad => { if (ad.hook && ad.hook !== NA) hooks.push({h:ad.hook, adv:a.name, days:ad.daysRunning||0}); }));
  if (!hooks.length) return `<p class="empty">مفيش هوكس في الفلتر الحالي.</p>`;
  return hooks.slice(0, 200).map((x,i) => `
    <div class="hook">
      <div class="h">${esc(x.h)}</div>
      <div class="meta">
        <span>${esc(x.adv)} · ${fmt(x.days)} يوم</span>
        <button class="copy" data-i="${i}">نسخ</button>
      </div>
    </div>`).join('');
}

let HOOKS_CACHE = [];
function bind(){
  document.querySelectorAll('.adv-head').forEach(h => h.onclick = () => h.parentElement.classList.toggle('open'));
  const hooks = [];
  filtered().forEach(a => (a.ads||[]).forEach(ad => { if (ad.hook && ad.hook !== NA) hooks.push(ad.hook); }));
  HOOKS_CACHE = hooks;
  document.querySelectorAll('.copy').forEach(b => b.onclick = async () => {
    const t = HOOKS_CACHE[Number(b.dataset.i)];
    if (!t) return;
    try { await navigator.clipboard.writeText(t); b.textContent = 'اتنسخ ✓'; setTimeout(()=>b.textContent='نسخ', 1500); }
    catch(e){ b.textContent = 'مش قادر أنسخ'; }
  });
}

$('#q').addEventListener('input', e => { Q = e.target.value; render(); });
$('#sort').addEventListener('change', e => { SORT = e.target.value; render(); });
$('#platform').querySelectorAll('button').forEach(b => b.onclick = () => {
  PLAT = b.dataset.p;
  $('#platform').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  render();
});
$('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => {
  TAB = b.dataset.t;
  $('#tabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  render();
});

$('#img').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const n = $('#imgNote');
  n.classList.remove('hidden');
  n.innerHTML = `الصورة اتسجلت هنا بس مفيش مطابقة بصرية أوتوماتيك.<br>ابعتها في الشات مع اسم المنتج، وهتأكد معاك الكلمة المفتاحية والمنصات قبل أي بحث.<img src="${url}" alt="">`;
});

$('#importBtn').onclick = () => { $('#modal').classList.remove('hidden'); $('#importErr').textContent=''; };
$('#closeModal').onclick = () => $('#modal').classList.add('hidden');
$('#jsonFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { $('#jsonBox').value = r.result; };
  r.readAsText(f);
});
$('#useImport').onclick = () => {
  try{
    const parsed = JSON.parse($('#jsonBox').value);
    if (!Array.isArray(parsed)) throw new Error('لازم تكون مصفوفة []');
    localStorage.setItem(IMPORT_KEY, JSON.stringify(parsed));
    CUR = {slug:'import', title:'داتا مستوردة', note:'داتا محفوظة على الجهاز من استيراد يدوي'};
    DATA = parsed; Q=''; $('#q').value='';
    $('#modal').classList.add('hidden');
    renderChips(); render();
  }catch(err){ $('#importErr').textContent = 'JSON مش سليم: ' + err.message; }
};

boot();
