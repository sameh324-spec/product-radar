const $ = (s) => document.querySelector(s);
const NA = 'غير متاح';
const fmt = (n) => Number(n).toLocaleString('en-US');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let INDEX = [], CUR = null, DATA = [], Q = '', PLAT = 'all', SORT = 'days', TAB = 'adv';
const IMPORT_KEY = 'radar-import-v1';

async function boot(){
  try{ INDEX = await fetchJSON('data/index.json') || []; }catch(e){ INDEX = []; }
  renderChips();
  const imported = localStorage.getItem(IMPORT_KEY);
  const job = jobState();
  if (job){
    const st = await jobStatus(job);
    if (st && st.status === 'ready'){ await loadResults(job.id); return; }
  }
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


/* ---------- job sync (requests / results / status) ---------- */
const REPO = 'sameh324-spec/product-radar';
const JOB_KEY = 'radar-job-v1';

function jobState(){ try { return JSON.parse(localStorage.getItem(JOB_KEY) || 'null'); } catch(e){ return null; } }
function setJobState(j){ localStorage.setItem(JOB_KEY, JSON.stringify(j)); renderStatus(); }

const BUILD = 'v8';
function bust(u){ return u + (u.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now(); }
async function fetchJSON(u){
  try {
    const r = await fetch(bust(u), {cache:'no-store'});
    if (!r.ok) return null;
    return await r.json();
  } catch(e){ return null; }
}
function fmtTime(s){
  if (!s) return '';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  const p = n => String(n).padStart(2,'0');
  return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' · '+p(d.getHours())+':'+p(d.getMinutes());
}

async function jobStatus(job){
  const per = await fetchJSON('data/status/' + encodeURIComponent(job.id) + '.json');
  if (per && per.status) return per;
  const ptr = await fetchJSON('data/status.json');
  return (ptr && ptr.job_id === job.id) ? ptr : {status:'pending'};
}

let statusTimer = null, loadedJob = null, readyStamp = null;

async function renderStatus(force){
  clearTimeout(statusTimer);
  const box = document.getElementById('statusBox');
  const job = jobState();
  if (!job){ box.innerHTML = ''; return; }
  const st = await jobStatus(job);
  const s = (st && st.status) || 'pending';
  box.innerHTML = `<div class="status">
    <div>طلبك: <b>${esc(job.name)}</b> · ${esc(job.platforms.join(' + '))} · ${esc(job.country)}
    <span class="st ${esc(s)}">${esc(s==='ready'?'جاهز':s==='searching'?'بيدور':s==='processing'?'بيتجهز':s==='error'?'خطأ':'مستني')}</span>
    <button class="mini" id="jobRefresh" type="button">تحديث</button></div>
    <div style="margin-top:6px;color:#8b9bb0">job_id: ${esc(job.id)}${st.updated_at ? ' · آخر تحديث '+esc(fmtTime(st.updated_at)) : ''}${st.note ? ' · '+esc(st.note) : ''}</div>
  </div>`;
  const btn = document.getElementById('jobRefresh');
  if (btn) btn.onclick = async () => { btn.textContent = 'بنحدّث…'; await renderStatus(true); };
  if (s === 'ready'){
    const stamp = st.updated_at || '';
    if (force || loadedJob !== job.id || readyStamp !== stamp){
      loadedJob = job.id; readyStamp = stamp;
      await loadResults(job.id);
    }
    statusTimer = setTimeout(renderStatus, 60000);
  } else {
    statusTimer = setTimeout(renderStatus, 20000);
  }
}

async function loadResults(jobId){
  const id = jobId || (jobState()||{}).id || '';
  let r = id ? await fetchJSON('data/results/' + encodeURIComponent(id) + '.json') : null;
  if (!r || !(Array.isArray(r) ? r.length : (r.advertisers || []).length)) r = await fetchJSON('data/results.json');
  if (!r) return;
  const arr = Array.isArray(r) ? r : (r && r.advertisers) || [];
  if (Array.isArray(arr) && arr.length){
    CUR = {slug:'job', title:'نتيجة البحث', note:'نتيجة الطلب '+((r && r.job_id)||'')+' · '+((r && r.product)||'')};
    DATA = arr; Q=''; document.getElementById('q').value=''; renderChips(); render();
    const b = document.getElementById('build');
    if (b) b.textContent = 'نسخة الواجهة '+BUILD+' · نتيجة '+(r.keyword||r.product||'')+' — سحب '+(fmtTime(r.captured_at)||'غير متاح')+' · '+(arr.length)+' معلن';
  }
}

document.getElementById('newReq').onclick = () => { document.getElementById('reqModal').classList.remove('hidden'); document.getElementById('reqOut').textContent=''; };
document.getElementById('closeReq').onclick = () => document.getElementById('reqModal').classList.add('hidden');
document.getElementById('sendReq').onclick = () => {
  const name = (document.getElementById('reqName').value || '').trim();
  if (!name){ document.getElementById('reqOut').textContent = 'اكتب اسم المنتج الأول'; return; }
  const platforms = [];
  if (document.getElementById('reqMeta').checked) platforms.push('meta');
  if (document.getElementById('reqTik').checked) platforms.push('tiktok');
  if (!platforms.length){ document.getElementById('reqOut').textContent = 'اختار منصة واحدة على الأقل'; return; }
  const job = {id:'job-'+Date.now().toString(36), name, platforms, country:'EG', created_at:new Date().toISOString(), status:'pending'};
  setJobState(job);
  const title = encodeURIComponent('[AD-SEARCH] ' + name);
  const body = encodeURIComponent('job_id: ' + job.id + '\nproduct: ' + name + '\nplatforms: ' + platforms.join(', ') + '\ncountry: EG\nstatus: pending');
  document.getElementById('reqOut').innerHTML = 'الطلب اتسجل على الجهاز. <a class="link" target="_blank" rel="noopener" href="https://github.com/'+REPO+'/issues/new?title='+title+'&body='+body+'">افتح الـ issue</a> عشان يوصل للـ Agent — أو ابعته في الشات.';
};

function download(name, text, type){
  const b = new Blob([text], {type});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
function csvCell(v){ const s = String(v==null?'':v).replace(/"/g,'""'); return '"'+s+'"'; }
document.getElementById('exportJson').onclick = () => download('radar-'+(CUR?CUR.slug:'data')+'.json', JSON.stringify(filtered(), null, 1), 'application/json');
document.getElementById('exportBtn').onclick = () => {
  const rows = [['advertiser','platform','adsCount','longestRunDays','priceEGP','landingUrl','ad_text','ad_hook','hookType','catalog','audience','daysRunning','ad_priceEGP']];
  filtered().forEach(a => (a.ads||[]).forEach(ad => rows.push([a.name, a.platform||'meta', (a.ads||[]).length||a.adsCount||0, a.longestRunDays||0, a.priceEGP==null?'غير متاح':a.priceEGP, a.landingUrl||'غير متاح', ad.text||'', ad.hook||'', ad.hookType||'', ad.catalog||'', ad.audience||'', ad.daysRunning||0, ad.priceEGP==null?'غير متاح':ad.priceEGP])));
  download('radar-'+(CUR?CUR.slug:'data')+'.csv', '\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\n'), 'text/csv');
};
(async () => { await boot(); await renderStatus(); })();
