const app = document.getElementById('app');
const ar = (x) => String(x).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function daysLabel(d){
  if (!d) return '—';
  if (d >= 365) { const y = Math.floor(d/365), m = Math.floor((d%365)/30); let s = y===1?'سنة':(y===2?'سنتين':ar(y)+' سنين'); if (m>=2) s += ' و'+ar(m)+' شهور'; return s; }
  if (d >= 60) return ar(Math.floor(d/30))+' شهور';
  if (d >= 30) return 'شهر وشوية';
  return ar(d)+' يوم';
}

async function getJSON(path){
  const res = await fetch(path, {cache:'no-cache'});
  if (!res.ok) throw new Error(path+' '+res.status);
  return res.json();
}

/* ---------------- score ---------------- */
function scoreParts(inp, margin, svc){
  const noun = svc ? 'المجال' : 'المنتج';
  const parts=[];
  const n = inp.advertisers || 0;
  const comp = n<=5 ? 1.5 : n<=12 ? 3 : n<=25 ? 2 : 1;
  parts.push({label:'المنافسة', pts:comp, max:3,
    text:`${ar(n)} معلن شغالين على نفس ${noun} — ${n<=5?'السوق لسه صغير والطلب مش متأكد':n<=12?'سوق صحّي: فيه طلب وفيه منافسة':'سوق مزدحم: الطلب متأكد بس المنافسة عالية'}.`});
  const d = inp.longest_days || 0;
  const lon = d>=120 ? 3 : d>=60 ? 2.5 : d>=30 ? 2 : d>=15 ? 1 : 0.5;
  parts.push({label:'طول النشاط', pts:lon, max:3,
    text:`أطول إعلان شغال ${daysLabel(d)} — ${d>=60?(svc?'يعني فيه فلوس بتتصرف على الإعلان فعلًا مش تجربة':'يعني المنتج بيبيع فعلًا مش تجربة'):'لسه جديد، محتاج تشوفه كمان شوية'}.`});
  const pmin=inp.price_min, pmax=inp.price_max;
  let spr=0.5, sprText='مفيش أسعار كفاية نقارن بيها.';
  if (pmin && pmax && pmax>0){
    const ratio = pmax/pmin;
    spr = ratio>=2 ? 2 : ratio>=1.4 ? 1.5 : ratio>=1.2 ? 1 : 0.5;
    sprText = `السعر في السوق من ${ar(pmin)} لـ${ar(pmax)} جنيه (فرق ${ar(pmax-pmin)}) — ${ratio>=1.4?'فيه مساحة تفرق بالسعر أو بالعرض':'الأسعار قريبة، فالتميز لازم يبقى بالخامة أو العرض'}.`;
  }
  parts.push({label:'فرق الأسعار', pts:spr, max:2, text:sprText});
  let mar=null, marText='دخّل التكلفة وسعر البيع تحت، والسكور هيتحسب على تليفونك.';
  if (margin!=null){
    mar = margin>=0.4 ? 2 : margin>=0.3 ? 1.5 : margin>=0.2 ? 1 : 0.5;
    marText = `هامشك ${ar(Math.round(margin*100))}٪ — ${margin>=0.3?'هامش مريح يستحمل تكلفة الإعلان':'هامش ضيق، لازم تكلفة الطلب تبقى منخفضة'}.`;
  }
  parts.push({label:'الهامش', pts:mar, max:2, text:marText, pending: mar==null});
  const got = parts.reduce((s,p)=>s+(p.pts||0),0);
  const max = parts.reduce((s,p)=>s+(p.max||0),0);
  return {parts, got, max};
}

function marginFromStore(slug){
  try{
    const raw = localStorage.getItem('margin-'+slug);
    if(!raw) return null;
    const v = JSON.parse(raw);
    const cost = Number(v.cost), price = Number(v.price);
    if(!price || price<=0 || cost<0) return null;
    return {cost, price, margin:(price-cost)/price};
  }catch(e){ return null; }
}

/* ---------------- home ---------------- */
async function renderLibrary(){
  const idx = await getJSON('index.json');
  const items = idx.reports || [];
  const cards = items.map((r) => {
    const inp = r.score_inputs || {};
    const sc = scoreParts(inp, null);
    const score = r.score_inputs ? sc.got.toFixed(1) : '-'
    const stage = r.filtered_ads
      ? `<b>${ar(r.filtered_ads)}</b><span>${esc(r.unit||'إعلان')} من ${ar(r.filtered_pages||r.advertiser_count||0)} صفحة</span>`
      : `<b>${ar(r.advertiser_count || 0)}</b><span>معلن شغالين</span>`;
    const denom = r.filtered_ads
      ? `${ar(r.filtered_pages||0)} صفحة معلن · ${ar(r.raw_ads_read||0)} إعلان اتقرا خام قبل الفلترة · ${esc(r.library_estimate||r.total_results||'—')} نتيجة تقدير فيسبوك من البحث`
      : `${ar(r.advertiser_count||0)} معلن مختلف من ${ar(r.ads_read||0)} إعلان قريّناه من ${esc(r.total_results||'—')} نتيجة في المكتبة`;
    return `
    <a class="pcard" href="#/r/${esc(r.slug)}">
      <h3>${esc(r.title)}</h3>
      <div class="row">
        <div class="cell">${stage}</div>
        <div class="cell acc"><b>${score}</b><span>السكور من ${ar(10)}</span></div>
        <div class="cell date"><b>${esc(r.captured_at || '')}</b><span>تاريخ القراءة</span></div>
      </div>
      <p class="denom">${denom}</p>
    </a>`;
  }).join('');

  app.innerHTML = `
    <div class="search">
      <input id="q" type="search" inputmode="search" placeholder="دوّر على منتج…" autocomplete="off">
    </div>
    <div class="plist" id="plist">${cards || '<p class="empty">مفيش تقارير لسه.</p>'}</div>`;

  const q = document.getElementById('q');
  const list = document.getElementById('plist');
  q.addEventListener('input', () => {
    const v = q.value.trim();
    [...list.querySelectorAll('.pcard')].forEach((c, i) => {
      const r = items[i];
      const hay = (r.title || '') + ' ' + (r.query || '');
      c.style.display = (!v || hay.includes(v)) ? '' : 'none';
    });
  });
}

/* ---------------- report ---------------- */
async function renderReport(slug){
  const r = await getJSON(slug + '.json');
  const inp = r.score_inputs || {};
  const m = marginFromStore(r.slug);
  const isSvc = r.kind === 'service';
  const {parts, got, max} = scoreParts(inp, m ? m.margin : null, isSvc);
  const pct = got/max;
  const tone = pct >= 0.7 ? (isSvc?'مجال قوي على الورق — الطلب متأكد والمنافسة محتملة.':'منتج قوي على الورق — الطلب متأكد والمنافسة محتملة.') : pct >= 0.5 ? (isSvc?'مجال متوسط — فيه فرصة بس محتاج عرض يميزك.':'منتج متوسط — فيه فرصة بس محتاج عرض يميزك.') : (isSvc?'مجال صعب — المنافسة أو السعر مش في صالحك دلوقتي.':'منتج صعب — المنافسة أو السعر مش في صالحك دلوقتي.');

  const longest = r.longest || [];
  const longestSec = longest.length ? `
  <section class="sec">
    <h2>أطول إعلان شغال</h2>
    <div class="score-card">
      <div class="score-top"><b>${ar(longest[0].days)}</b><span>يوم شغال</span></div>
      <p class="score-tone"><b>${esc(longest[0].page)}</b><br>بدأ ${esc(longest[0].started)} · <a class="acc" href="${esc(longest[0].url)}" target="_blank" rel="noopener">افتح الإعلان على فيسبوك</a></p>
      <div class="tablewrap">
        <table>
          <thead><tr><th>أقدم ٥ إعلانات</th><th>البداية</th><th>أيام</th><th></th></tr></thead>
          <tbody>${longest.map(x=>`<tr>
            <td><b>${esc(x.page)}</b></td>
            <td class="num">${esc(x.started)}</td>
            <td class="num">${ar(x.days)}</td>
            <td><a class="acc" href="${esc(x.url)}" target="_blank" rel="noopener">افتح</a></td>
          </tr>`).join('')}</tbody>
        </table>
      </div>
    </div>
  </section>` : '';

  const scoreSec = `
  <section class="sec">
    <h2>${isSvc ? 'سكور المجال' : 'سكور المنتج'}</h2>
    <div class="score-card">
      <div class="score-top"><b>${got.toFixed(1)}</b><span>من ${ar(max)}</span></div>
      <p class="score-tone">${tone}</p>
      <ul class="factors">
        ${parts.map(p=>`<li>
          <span class="pts ${p.pending?'pend':''}">${p.pts==null?'—':p.pts}</span>
          <span class="fbody"><b>${esc(p.label)}</b><span>${esc(p.text)}</span></span>
        </li>`).join('')}
      </ul>
      <form class="margin-form" data-slug="${esc(r.slug)}">
        <label>${isSvc ? 'تكلفة الجلسة' : 'تكلفة القطعة'} <input type="number" name="cost" min="0" step="1" inputmode="numeric" value="${m?m.cost:''}" placeholder="١٥٠"></label>
        <label>${isSvc ? 'سعر الجلسة' : 'سعر بيعك'} <input type="number" name="price" min="0" step="1" inputmode="numeric" value="${m?m.price:''}" placeholder="٣٥٠"></label>
        <button type="submit">احسب الهامش</button>
        <p class="hint">الحساب على تليفونك بس — مفيش حاجة بتتبعت لأي مكان.</p>
      </form>
    </div>
  </section>`;

  const marketSec = r.filtered_ads ? `
  <section class="sec">
    <h2>أرقام السوق</h2>
    <div class="stats">
      <div class="stat"><b>${ar(r.filtered_ads)}</b><span>${esc(r.unit||'إعلان')} بعد الفلترة</span></div>
      <div class="stat"><b>${ar(r.filtered_pages||r.advertiser_count||0)}</b><span>صفحة معلن</span></div>
      <div class="stat"><b>${ar(inp.longest_days||0)}</b><span>يوم أطول إعلان شغال</span></div>
      <div class="stat"><b>${esc(r.captured_at||'')}</b><span>تاريخ القراءة</span></div>
    </div>
    <p class="small" style="margin:14px 2px 0">اتقرا خام ${ar(r.raw_ads_read||0)} إعلان قبل الفلترة · ${esc(r.library_estimate||r.total_results||'—')} نتيجة تقدير فيسبوك من البحث</p>
  </section>` : `
  <section class="sec">
    <h2>أرقام السوق</h2>
    <div class="stats">
      <div class="stat"><b>${ar(r.advertiser_count||0)}</b><span>معلن مختلف على المنتج</span></div>
      <div class="stat"><b>${ar(r.ads_read||r.parsed_ads||0)}</b><span>إعلان قريّناه من ${esc(r.total_results||'—')}</span></div>
      <div class="stat"><b>${ar(inp.longest_days||0)}</b><span>يوم أطول إعلان شغال</span></div>
      <div class="stat"><b>${esc(r.captured_at||'')}</b><span>تاريخ القراءة</span></div>
    </div>
  </section>`;

  const ps = r.price_stats;
  const maxCount = Math.max(1, ...((r.price_distribution||[]).map(d=>d.count||0)));
  const dist = (r.price_distribution||[]).map(d=>`<tr>
      <td class="num">${ar(d.price)} جنيه</td>
      <td class="num">${ar(d.count)}</td>
      <td class="names">${esc((d.names||[]).join('، '))}${d.count>(d.names||[]).length?' …':''}
        <span class="bar"><i style="width:${Math.round(((d.count||0)/maxCount)*100)}%"></i></span></td>
    </tr>`).join('');
  const priceSec = ps ? `
  <section class="sec">
    <h2>صورة السعر</h2>
    <div class="stats">
      <div class="stat"><b>${ar(ps.avg)}</b><span>متوسط السعر (جنيه)</span></div>
      <div class="stat"><b>${ar(ps.median)}</b><span>الوسيط</span></div>
      <div class="stat"><b>${ar(ps.min)}–${ar(ps.max)}</b><span>الأقل والأعلى</span></div>
      <div class="stat"><b>${ar(ps.count)}</b><span>معلن عليه سعر مقروء</span></div>
    </div>
    <p class="small" style="margin:14px 2px 14px">
      ${ps.gap_warning ? 'المتوسط والوسيط بعيدين عن بعض — في سعر شاذ بيسحب المتوسط، بص للوسيط.' : 'المتوسط والوسيط قريبين، يعني الأرقام مش مسحوبة بسعر شاذ.'}
      الأرقام دي محسوبة على ${ar(ps.count)} معلن بس — اللي سعرهم اتقرأ من صفحة المتجر — مش على كل ${ar(r.advertiser_count||0)}. و${ar(ps.unknown)} معلن من غير سعر مقروء ومش داخلين في الحساب.</p>
    <div class="tablewrap">
      <table>
        <thead><tr><th>السعر</th><th>معلنين</th><th>مين</th></tr></thead>
        <tbody>${dist || '<tr><td colspan="3" class="small">مفيش أسعار مقروءة.</td></tr>'}</tbody>
      </table>
    </div>
  </section>` : '';

  const pats = r.patterns || [];
  const patSec = pats.length ? `
  <section class="sec">
    <h2>الأنماط الإعلانية</h2>
    <div class="tablewrap">
      <table>
        <thead><tr><th>النمط</th><th>إعلانات</th><th>الشكل اللي بيتكرر</th></tr></thead>
        <tbody>${pats.map(p=>`<tr>
          <td><b>${esc(p.label)}</b></td>
          <td class="num">${ar(p.count)}</td>
          <td class="names">${esc(p.example)}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
  </section>` : '';

  const segs = (r.segments||[]);
  const segSec = segs.length ? `
  <section class="sec">
    <h2>الأقسام</h2>
    <div class="tablewrap">
      <table>
        <thead><tr><th>القسم</th><th>معلنين</th><th>أقواهم (الأطول نشاطًا)</th></tr></thead>
        <tbody>${segs.map(s=>`<tr>
          <td><b>${esc(s.label)}</b></td>
          <td class="num">${ar(s.advertisers)}</td>
          <td class="names">${(s.top||[]).map(t=>esc(t.name)+' · '+daysLabel(t.days)).join('<br>') || '—'}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
  </section>` : '';

  const HOOK_LABEL = {price:'صدمة سعر', question:'سؤال', problem:'مشكلة', compare:'مقارنة', surprise:'مفاجأة', statement:'تصريح مباشر'};
  const hooks = r.hooks || [];
  const groups = {};
  hooks.forEach(h=>{ (groups[h.type] = groups[h.type] || []).push(h); });
  const order = ['question','surprise','problem','compare','price','statement'];
  const hookSec = hooks.length ? `
  <section class="sec">
    <h2>بنك الهوكس <span class="count">${ar(hooks.length)} هوك</span></h2>
    <div class="card">
      ${order.filter(t=>groups[t]).map(t=>`
        <div class="hookgroup">
          <h3>${esc(HOOK_LABEL[t]||t)} <span class="pill">${ar(groups[t].length)}</span></h3>
          <ul class="hooks">${groups[t].map(h=>`<li>
            <span>${esc(h.text)}</span>
            <span class="src">${esc(h.advertiser)} · ${daysLabel(h.days)} · <a href="${esc(h.url)}" target="_blank" rel="noopener">الإعلان</a></span>
          </li>`).join('')}</ul>
        </div>`).join('')}
    </div>
  </section>` : '';

  const advs = r.advertisers || [];
  const advSec = r.patterns_only && !advs.length ? `
  <section class="sec">
    <h2>المعلنين والنصوص واللينكات</h2>
    <div class="note">الصفحة دي فيها الأنماط والأرقام بس. أسماء المعلنين ونصوص إعلاناتهم ولينك كل إعلان موجودة في الشيت الخاص، مش على صفحة مفتوحة لأي حد.</div>
  </section>` : `
  <section class="sec">
    <h2>كروت المعلنين <span class="count">${ar(advs.length)}</span></h2>
    <div class="advs">
      ${advs.map(a=>`<article class="adv">
        <div class="adv-head">
          <span class="adv-name">${esc(a.name)}</span>
          <span class="adv-meta">${ar(a.ad_count)} إعلان${a.first_date?' · أول ظهور '+esc(a.first_date):''} · أطولهم ${daysLabel(a.longest_days)}${a.creative?' · '+esc(a.creative):''}</span>
        </div>
        <p class="adv-meta" style="margin:6px 0 0">صفحة الهبوط: ${a.landing ? esc(a.landing) : 'مش ظاهرة في الإعلان'}${a.price ? ' · سعره في صورة السعر فوق' : ''}</p>
        ${(a.ads||[]).map(ad=>`<div class="copy">
          ${ad.img ? `<a class="adshot" href="${esc(ad.url)}" target="_blank" rel="noopener"><img src="${esc(ad.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.style.display='none'"></a>` : ''}
          ${ad.price ? `<div class="adprice">السعر في الإعلان: ${esc(ad.price)}</div>` : ''}
          <div class="adtext">${esc(ad.copy || '(كوبي فاضي)')}</div>
          <div class="admeta">بدأ ${esc(ad.started)} · ${daysLabel(ad.days)} · ${ad.video ? 'فيديو' : 'صورة'} · <a href="${esc(ad.url)}" target="_blank" rel="noopener">افتح الإعلان على فيسبوك</a></div>
        </div>`).join('')}
      </article>`).join('')}
    </div>
  </section>`;

  const limitsSec = (r.limits||[]).length ? `
  <section class="sec">
    <h2>حدود التقرير</h2>
    <div class="note">${r.limits.map(l=>esc(l)).join('<br>')}</div>
  </section>` : '';

  app.innerHTML = `
    <a class="back" href="#/">← كل التقارير</a>
    <div class="ptitle">
      <h1>${esc(r.title)}</h1>
      <p>بحث «${esc(r.query)}» · ${esc(r.market)} · ${ar(r.advertiser_count||0)} معلن · اتجمع ${esc(r.captured_at)}</p>
    </div>
    ${longestSec}
    ${scoreSec}
    ${marketSec}
    ${priceSec}
    ${patSec}
    ${segSec}
    ${hookSec}
    ${advSec}
    ${limitsSec}
    <p class="small" style="margin-top:26px"><a class="acc" href="${esc(r.source_url)}" target="_blank" rel="noopener">مصدر البحث في مكتبة إعلانات ميتا</a></p>`;

  const form = app.querySelector('.margin-form');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const cost = Number(String(fd.get('cost')||'').replace(/[^\d.]/g,''));
    const price = Number(String(fd.get('price')||'').replace(/[^\d.]/g,''));
    if (!price || price<=0) return;
    localStorage.setItem('margin-' + form.dataset.slug, JSON.stringify({cost, price}));
    route();
  });
}

async function route(){
  const hash = location.hash || '#/';
  try {
    const m = hash.match(/^#\/r\/([\w-]+)$/);
    if (m) await renderReport(m[1]); else await renderLibrary();
    window.scrollTo(0, 0);
  } catch (err) {
    app.innerHTML = `<p class="empty">مش قادر أحمّل التقرير. جرّب تحديث الصفحة.<br><span class="small">${esc(err.message)}</span></p>`;
  }
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
