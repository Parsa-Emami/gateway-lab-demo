'use strict';
(() => {
  const arms=['G','B0','B1','B3'];
  const conditions={
    routine:['عادی','Routine'],
    flash:['جهش بار','Demand surge'],
    slow_legitimate:['کاربران کند','Slow clients'],
    stalled_mix:['اتصال‌های معطل','Stalled connections'],
    shifted_mix:['ترکیب تغییریافته','Changed mix'],
    late_shift:['تغییر دیرهنگام','Late shift'],
    burst_shift:['جهش ناگهانی','Burst shift']
  };
  const demo={
    version:'7.7',simulated:true,
    cohorts:[{
      id:'main',label_fa:'نمونهٔ آموزشی',label_en:'Teaching example',blocks:50,deadlines:[75,95,125],
      strata:[
        {id:'routine',rates:{B0:[90,96,98],B1:[89,95,98],B3:[89,96,99],G:[92,97,99]}},
        {id:'flash',rates:{B0:[54,69,76],B1:[57,72,76],B3:[59,75,80],G:[61,77,81]}},
        {id:'slow_legitimate',rates:{B0:[41,68,81],B1:[33,53,60],B3:[25,46,52],G:[45,74,87]}},
        {id:'stalled_mix',rates:{B0:[44,56,61],B1:[68,83,89],B3:[75,92,95],G:[64,78,85]}},
        {id:'shifted_mix',rates:{B0:[39,55,68],B1:[42,51,55],B3:[30,46,50],G:[44,64,75]}}
      ],ci:{'G-B0':[3.1,14.6],'G-B3':[-1.4,13.7]},lag95:{legacy:7.8,updated:4.2}
    }]
  };
  const finite=(v,lo,hi)=>typeof v==='number' && Number.isFinite(v) && v>=lo && v<=hi;
  const check=(ok,field)=>{if(!ok)throw Error(field)};
  const object=v=>v!==null && typeof v==='object' && !Array.isArray(v);
  const unique=arr=>arr.length===new Set(arr).size;
  const approx=(a,b)=>Math.abs(a-b)<1e-8;
  const weights=n=>Array(n).fill(100/n);
  function validate(data) {
    check(object(data) && ['7.7','V7.7'].includes(data.version),'version');
    check(Array.isArray(data.cohorts) && data.cohorts.length>=1 && data.cohorts.length<=8,'cohorts');
    const cohorts=data.cohorts.map(c=>{
      check(object(c) && typeof c.id==='string' && /^[a-zA-Z0-9._-]{1,64}$/.test(c.id),'cohort.id');
      for(const k of ['label_fa','label_en']){
        check(typeof c[k]==='string' && c[k].trim().length>0 && c[k].length<=100 &&
          !/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(c[k]),'labels');
      }
      check(Number.isSafeInteger(c.blocks) && c.blocks>0,'blocks');
      check(Array.isArray(c.deadlines) && c.deadlines.length<=8 && c.deadlines.includes(95) &&
        c.deadlines.every((d,i,a)=>Number.isInteger(d) && d>0 && d<=10000 && (!i || d>a[i-1])),'deadlines');
      check(Array.isArray(c.strata) && c.strata.length>=2 && c.strata.length<=7 && c.blocks>=c.strata.length,'strata');
      const strata=c.strata.map(s=>{
        check(object(s) && typeof s.id==='string' && Object.hasOwn(conditions,s.id) && object(s.rates),'stratum');
        const rates={};
        for(const arm of arms) {
          const values=s.rates[arm];
          check(Array.isArray(values) && values.length===c.deadlines.length &&
            values.every((v,i)=>finite(v,0,100) && (!i || v>=values[i-1])),'rates');
          rates[arm]=values.slice();
        }
        return {id:s.id,rates};
      });
      check(unique(strata.map(s=>s.id)),'duplicate strata');
      const ci={};
      if(c.ci!=null) {
        check(object(c.ci),'ci');
        for(const key of ['G-B0','G-B3']) if(Object.hasOwn(c.ci,key)) {
          const a=c.ci[key];
          check(Array.isArray(a) && a.length===2 && a.every(x=>finite(x,-100,100)) && a[0]<=a[1],'ci');
          ci[key]=a.slice();
        }
      }
      let lag95=null;
      if(c.lag95!=null) {
        check(object(c.lag95) && ['legacy','updated'].every(k=>finite(c.lag95[k],0,1e6)),'lag95');
        lag95={legacy:c.lag95.legacy,updated:c.lag95.updated};
      }
      return {id:c.id,label_fa:c.label_fa,label_en:c.label_en,blocks:c.blocks,deadlines:c.deadlines.slice(),strata,ci,lag95};
    });
    check(unique(cohorts.map(c=>c.id)),'duplicate cohorts');
    return {version:'7.7',simulated:data.simulated===true,cohorts};
  }
  // Largest remainders keep whole percentage sliders at a total of 100.
  function redistribute(base,index,value) {
    const target=Math.max(0,Math.min(100,Math.round(value)));
    const rest=base.map((x,i)=>i===index?0:x);
    const total=rest.reduce((a,b)=>a+b,0);
    const exact=rest.map((x,i)=>i===index?target:(100-target)*(total?x/total:1/(rest.length-1)));
    const out=exact.map(Math.floor);
    const order=out.map((v,i)=>({i,r:exact[i]-v})).filter(x=>x.i!==index).sort((a,b)=>b.r-a.r||a.i-b.i);
    const n=100-out.reduce((a,b)=>a+b,0);
    for(let j=0;j<n;j++)out[order[j].i]++;
    return out;
  }
  function rates(c,w,deadline){
    const j=c.deadlines.indexOf(deadline);
    check(j>=0 && w.length===c.strata.length && w.every(v=>finite(v,0,100)) && approx(w.reduce((a,b)=>a+b,0),100),'weights');
    return Object.fromEntries(arms.map(a=>[a,c.strata.reduce((t,s,i)=>t+s.rates[a][j]*w[i]/100,0)]));
  }
  if(typeof module!=='undefined' && module.exports) {
    module.exports={validate,demo,rates,redistribute,weights,arms};
    return;
  }

  const by=id=>document.getElementById(id);
  const app=by('app');
  let lang='fa',input=validate(demo),source='demo',cohort=0,deadline=95,wt=weights(5),message='';
  const fa=()=>lang==='fa';
  const tx=(p,e)=>fa()?p:e;
  const local=p=>tx(...p);
  const c=()=>input.cohorts[cohort];
  const number=(n,d=0)=>new Intl.NumberFormat(fa()?'fa-IR':'en-US',{maximumFractionDigits:d,minimumFractionDigits:d}).format(n);
  const pct=(n,d=1)=>number(n,d)+tx('٪','%');
  const sign=n=>(Math.abs(n)<.005?'':n<0?'−':'+')+number(Math.abs(n),2);
  const pp=n=>sign(n)+' '+tx('واحد درصد','pp');
  const millis=n=>number(n)+' '+tx('میلی‌ثانیه','ms');
  const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const icon=(path)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const upload=icon('<path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>');
  const reset=icon('<path d="M4 11a8 8 0 1 1 1 5M4 5v6h6"/>');
  const help=icon('<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01"/>');
  const symbol='<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#12363a"/><path d="M5 22h8l4-11 5 18 5-12h7" stroke="#a1f3cf" stroke-width="2.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="34" cy="17" r="2.3" fill="#fff"/></svg>';
  const policy={
    G:['محافظ‌دار','Guarded'],
    B0:['ثابت','Fixed'],
    B1:['دروازه‌دار','Gated'],
    B3:['بدون دروازه','Ungated']
  };
  const helpText={
    G:['اگر B1 مهلت کوتاه را انتخاب کند و شواهد کافی نباشد یا زمان دست‌دهی در بخش کند توزیع بالا باشد، G مهلت بلند با ظرفیت باز را جایگزین می‌کند. انتخاب‌های دیگر ثابت‌اند.','When B1 chooses a short timeout, G replaces it with a wide, long-timeout setting if observations are scarce or the handshake tail is high. Other choices stay unchanged.'],
    B0:['همیشه از ظرفیت باز و مهلت بلند استفاده می‌کند. این گزینه مرجع ثابت است.','Keeps the wide capacity and long timeout throughout. This is the static reference.'],
    B1:['برنامه‌ریز تنها زمانی اجازهٔ مهلت کوتاه دارد که شروط اطمینان، اختلاف مدل‌ها و فاصله از توزیع توسعه برقرار باشند.','The planner may use a short timeout only when confidence, model disagreement and distance from development data pass its checks.'],
    B3:['همان برنامه‌ریز، بدون شرط اعتماد برای انتخاب مهلت کوتاه. قیود حفاظت ارتباط ثابت‌اند.','The same planner without the gate on the short timeout. Communication safeguards remain fixed.']
  };
  function mark(){
    return input.simulated?tx('نمونهٔ آموزشی · دادهٔ شبیه‌سازی‌شده','Teaching example · Simulated data'):
      source==='file'?tx('دادهٔ واردشده · محلی','Imported data · Local'):tx('نتایج تجمیعی · محلی','Aggregate results · Local');
  }
  const chip=a=>`<bdi class="code">${a}</bdi>`;
  const weightLabel=s=>local(conditions[s.id]);
  function draw(){
    document.documentElement.lang=lang;
    document.documentElement.dir=fa()?'rtl':'ltr';
    document.title=tx('آزمایشگاه خدمت','Service Lab')+' · V7.7';
    const d=c(), simulated=input.simulated, importTitle=tx('ورود فایل JSON','Import JSON');
    const presets=d.strata.map((s,i)=>({s,i})).filter(({s})=>['slow_legitimate','flash','late_shift','burst_shift'].includes(s.id));
    app.innerHTML=`
      <a class="skip" href="#dashboard">${tx('رفتن به نتایج','Skip to results')}</a>
      <header class="top"><div class="wrap split">
        <div class="brand">${symbol}${tx('آزمایشگاه خدمت','Service Lab')}<span class="tag" dir="ltr">V7.7</span></div>
        <nav class="actions" aria-label="${tx('ابزارها','Tools')}">
          <button id="language" lang="${tx('en','fa')}"><span class="lang">${tx('English','فارسی')}</span></button>
          <button id="help" title="${tx('راهنمای سیاست‌ها','Policy guide')}">${help}<span>${tx('راهنما','Guide')}</span></button>
          <button class="primary" id="import" title="${importTitle}">${upload}<span>${importTitle}</span></button>
        </nav>
      </div></header>
      <main class="wrap" id="dashboard">
        <div class="intro split">
          <div><h1>${tx('مقایسهٔ سیاست‌های پذیرش','Admission policy comparison')}</h1>
            <p class="mute">${tx('با تغییر ترکیب بار ببینید چه سهمی از درخواست‌های مشروع به‌موقع پاسخ می‌گیرند.','Adjust the workload mix to see how many legitimate requests get a reply on time.')}</p>
          </div>
          <div class="flex">
            <span class="source ${simulated?'':'file'}">${mark()}</span>
            ${source!=='demo'?`<button id="demo" class="text-button">${tx('بازگشت به نمونه','Restore demo')}</button>`:''}
          </div>
        </div>
        <div class="notice" id="error" role="alert" ${message?'':'hidden'}>${esc(message)}</div>
        <div class="toolbar">
          <div class="flex">
            <strong id="deadline-label">${tx('مهلت پاسخ','Reply deadline')}</strong>
            <div class="tabs" role="group" aria-labelledby="deadline-label" dir="ltr">
              ${d.deadlines.map(v=>`<button data-deadline="${v}" aria-label="${millis(v)}" aria-pressed="${deadline===v}"><bdi>${number(v)} ms</bdi></button>`).join('')}
            </div>
          </div>
          <div class="flex">
            ${input.cohorts.length>1?`<select aria-label="${tx('مجموعهٔ آزمایش','Cohort')}" id="cohort">${input.cohorts.map((x,i)=>`<option value="${i}" ${i===cohort?'selected':''}>${esc(x['label_'+lang])}</option>`).join('')}</select>`:
            `<bdi dir="auto" style="font-family:inherit;white-space:normal;overflow-wrap:anywhere">${esc(d['label_'+lang])}</bdi>`}
            <span class="mute">${number(d.blocks)} ${tx('بلوک','blocks')} · ${number(d.strata.length)} ${tx('نوع بار','conditions')}</span>
          </div>
        </div>
        <div class="panels">
          <section class="card result" aria-labelledby="endpoint">
            <div class="split"><h2 id="endpoint">${tx('پاسخ به‌موقعِ سیاست G','On-time replies with G')}</h2>
              <span class="watermark">${simulated?tx('شبیه‌سازی آموزشی','SIMULATED'):tx('دادهٔ محلی','LOCAL DATA')}</span></div>
            <div class="score"><bdi class="big" id="score"></bdi><div id="summary"></div></div>
            <div class="bar-list">
              ${arms.map(a=>`<div class="bar"><div class="policy">${chip(a)}${local(policy[a])}</div><div class="track" aria-hidden="true"><div class="fill" id="bar-${a}"></div></div><bdi id="val-${a}" class="num"></bdi></div>`).join('')}
              <div class="scale" aria-hidden="true">${[0,25,50,75,100].map(n=>`<bdi>${pct(n,0)}</bdi>`).join('')}</div>
            </div>
            <div class="note" id="interpretation"></div>
          </section>
          <section class="card weights" aria-labelledby="weights-label">
            <header><div class="split"><h2 id="weights-label">${tx('ترکیب بار','Workload mix')}</h2>
              <button id="equal" class="text-button">${reset}${tx('وزن برابر','Equal weights')}</button></div>
              <p class="mute" id="instructions">${tx('هر سهم را جابه‌جا کنید. سهم‌های دیگر خودکار تنظیم می‌شوند.','Drag a slider or use arrow keys. The other shares adjust automatically.')}</p>
            </header>
            <div class="weight-list">
              ${d.strata.map((s,i)=>`<div class="weight-row">
                <label for="weight-${i}"><span>${weightLabel(s)}</span><output for="weight-${i}" id="out-${i}"></output></label>
                <input type="range" min="0" max="100" step="1" dir="ltr" id="weight-${i}" aria-label="${weightLabel(s)}" aria-describedby="instructions">
              </div>`).join('')}
            </div>
            <div class="sum"><div class="split"><span>${tx('مجموع سهم‌ها','Total share')}</span><bdi>${pct(100,0)}</bdi></div>
              <div class="presets">${presets.map(({s,i})=>`<button data-preset="${i}">${weightLabel(s)} · <bdi>${pct(60,0)}</bdi></button>`).join('')}</div>
            </div>
          </section>
        </div>
        <section class="card interval" aria-labelledby="interval-title">
          <div class="split">
            <h2 id="interval-title">${tx('عدم‌قطعیتِ مقایسه','Comparison uncertainty')}
            <span class="label">${tx('وزن برابر · ۹۵ میلی‌ثانیه','Equal weights · 95 ms')}</span></h2>
            <div class="legend"><span>${tx('بدون تفاوت','No difference')}</span><span>${tx('مرز عملی ۵+','Practical margin +5')}</span></div>
          </div>
          <p class="mute small" id="ci-context"></p>
          ${intervals(d)}
          <button class="text-button" id="restore" hidden>${reset}${tx('نمایش شرایط مرجع','Restore reference conditions')}</button>
        </section>
        <section class="card bottom" aria-labelledby="table-title">
          <div class="split"><h2 id="table-title">${tx('عملکرد در هر نوع بار','Results by workload')}</h2>
            <span class="small" id="table-note"></span>
          </div>
          <div class="table-wrap">
            <table><thead><tr><th scope="col">${tx('نوع بار','Workload')}</th>${arms.map(a=>`<th scope="col">${chip(a)}</th>`).join('')}</tr></thead>
              <tbody id="data-rows"></tbody></table>
          </div>
          ${d.lag95?`<div class="lag"><div><h3>${tx('تأخیر شروع کار مشتری · صدک ۹۵','Client dispatch lag · 95th percentile')}</h3><p class="small">${tx('از زمان برنامه‌ریزی‌شده تا شروع کار مشتری، پیش از مکث عمدی. هر دو اجرا با ظرفیت باز، روی همهٔ عرضه‌های مشروع.','From scheduled release to client start, before intentional delay. Both versions use wide capacity across all legitimate offers.')}</p></div>
          <div class="flex">${['legacy','updated'].map((k,i)=>`<div><div class="small">${i?tx('به‌روزشده','Updated'):tx('پیشین','Legacy')}</div><bdi class="num">${number(d.lag95[k],2)} ms</bdi></div>`).join('')}</div></div>`:''}
        </section>
        <section class="card more">
          <details id="guide"><summary>${tx('چهار سیاست چه تفاوتی دارند؟','How do the four policies differ?')}</summary>
            <dl>${arms.map(a=>`<dt>${chip(a)} <strong>${local(policy[a])}</strong></dt><dd>${local(helpText[a])}</dd>`).join('')}</dl>
          </details>
          <details><summary>${tx('عددها چگونه محاسبه می‌شوند؟','How are the numbers calculated?')}</summary>
            <p>${tx('در هر نوع بار، سهم پاسخ‌های معتبر تا مهلت انتخابی از تمام درخواست‌های مشروع عرضه‌شده محاسبه می‌شود. رد، انقضا و پاسخ دیررس هم در مخرج‌اند. نتیجهٔ نمای بالا میانگین وزن‌دار این سهم‌هاست. تغییر وزن، محاسبهٔ سناریوی فرضی است و آزمایش جدیدی اجرا نمی‌کند.','For each workload, count valid replies by the chosen deadline over all legitimate offers, including rejections, expirations and late replies in the denominator. The chart combines these rates using the selected shares. Changing weights explores a hypothetical mix without running a new experiment.')}</p>
            <p>${tx('هر بازهٔ مرجع ۹۷٫۵٪ یک مقایسه را توصیف می‌کند. هدف عملی وقتی برآورده می‌شود که کران پایین از پنج واحد درصد بزرگ‌تر باشد. نرسیدن به این مرز هم‌ارزی را اثبات نمی‌کند. از نرخ‌های تجمیعی نمی‌توان بازهٔ شرایط تازه را بازسازی کرد.','Each reference interval is a 97.5% interval for one contrast. Practical superiority requires its lower endpoint to exceed five percentage points. Missing that criterion does not establish equivalence. Aggregate rates alone cannot recover intervals for changed settings.')}</p>
          </details>
          <details><summary>${tx('قالب فایل و حریم خصوصی','File format and privacy')}</summary>
            <p>${tx('فایل تجمیعی JSON نسخهٔ ۷٫۷، حداکثر ۲۵۶ کیبی‌بایت، در همین صفحه خوانده می‌شود. داده‌ای به سرور فرستاده نمی‌شود و فایل در مرورگر ذخیره نمی‌شود. نرخ‌ها باید بین صفر و صد و به ترتیب مهلت‌ها غیرکاهشی باشند. فایل نمونه صرفاً برای آموزش است.','Import an aggregate V7.7 JSON file up to 256 KiB. The file stays in memory on this page. It is never uploaded or saved by the app. Rates must be percentages from 0 to 100 that do not decrease as deadlines increase. The example is simulated.')}</p>
            <button class="secondary" id="template">${tx('دریافت نمونهٔ JSON','Download example JSON')}</button>
          </details>
        </section>
      </main>
      <footer class="wrap foot">${simulated?tx('همهٔ اعداد و بازه‌ها در این نمونه ساختگی و آموزشی‌اند.','All values and intervals in this example are simulated for teaching.'):tx('دادهٔ تجمیعی واردشده در این صفحه مستقلاً تأیید نمی‌شود.','This page does not independently verify imported aggregates.')}
      ${tx('دامنهٔ تفسیر به آزمایش محلی روی یک میزبان محدود است. این نمایش، مدرک عملکرد روی تجهیزات فیزیکی مستقل نیست.','Interpret within the limits of a single-host local experiment. This view cannot establish performance on independent physical devices.')}</footer>`;
    bind();
    update();
  }
  function intervals(d){
    const baseline=rates(d,weights(d.strata.length),95);
    const pairs=['B0','B3'].map(a=>({arm:a,interval:d.ci['G-'+a],point:baseline.G-baseline[a]}));
    const values=pairs.flatMap(o=>[o.point,...(o.interval||[])]);
    const domain=Math.max(10,Math.ceil((Math.max(5,...values.map(Math.abs))+1)/5)*5);
    const offset=n=>50+50*n/domain;
    return `<div class="interval-grid">${pairs.map(({arm,interval,point})=>{
      const title=`<div class="split"><strong><bdi>G − ${arm}</bdi></strong><bdi class="ci-value">${pp(point)}</bdi></div>`;
      if(!interval)return `<div class="ci">${title}<p class="ci-text">${tx('بازهٔ مرجع برای این مقایسه ارائه نشده است.','No reference interval was supplied for this comparison.')}</p></div>`;
      const [lo,hi]=interval;
      const label=lo>5?tx('کران پایین بیش از پنج است.','The lower bound exceeds five.'):tx('کران پایین از پنج بیشتر نیست.','The lower bound does not exceed five.');
      return `<div class="ci">${title}
        <div class="ci-chart" aria-hidden="true" style="--zero:50%;--target:${offset(5)}%">
          <span class="ci-zero"></span><span class="ci-target"></span>
          <span class="ci-line" style="left:${offset(lo)}%;width:${offset(hi)-offset(lo)}%"></span>
          <span class="ci-dot" style="left:${offset(point)}%"></span>
        </div>
        <div class="ci-axis" dir="ltr" aria-hidden="true"><bdi>−${number(domain)}</bdi><bdi>${number(0)}</bdi><bdi>+${number(domain)}</bdi></div>
        <div class="ci-text">${tx('بازهٔ ۹۷٫۵٪','97.5% interval')} <bdi>[${sign(lo)}, ${sign(hi)}]</bdi> · ${label}</div></div>`;
    }).join('')}</div>`;
  }
  function update(){
    const d=c(),v=rates(d,wt,deadline),timeIndex=d.deadlines.indexOf(deadline);
    const equal=wt.every(w=>approx(w,100/wt.length)),ref=equal && deadline===95;
    for(const b of app.querySelectorAll('[data-deadline]'))b.setAttribute('aria-pressed',String(Number(b.dataset.deadline)===deadline));
    wt.forEach((x,i)=>{
      const el=by('weight-'+i);
      el.value=x;
      el.style.setProperty('--w',x+'%');
      const value=pct(x,Number.isInteger(x)?0:1);
      el.setAttribute('aria-valuetext',value);
      by('out-'+i).textContent=value;
    });
    by('score').textContent=pct(v.G,2);
    by('summary').innerHTML=`<strong><bdi>${pp(v.G-v.B0)}</bdi></strong>${tx('در مقایسه با سیاست ثابت B0','compared with fixed policy B0')}`;
    for(const a of arms){
      by('bar-'+a).style.width=Math.max(0,Math.min(100,v[a]))+'%';
      by('val-'+a).textContent=pct(v[a],2);
    }
    by('interpretation').innerHTML=`${tx('اختلاف با برنامه‌ریز بدون دروازه B3','Difference from ungated planner B3')} <bdi>${pp(v.G-v.B3)}</bdi> · ${millis(deadline)} · ${equal?tx('وزن برابر','Equal weights'):tx('ترکیب انتخابی','Custom mix')}`;
    by('ci-context').textContent=(input.simulated?tx('بازه‌ها فرضی‌اند. ','The intervals are simulated. '):'')+
      (ref?tx('نقطه، اختلاف میانگین‌ها و خط، بازهٔ هر مقایسه را بر حسب واحد درصد نشان می‌دهد.','Dots show the mean differences. Horizontal lines show intervals in percentage points.'):
        tx('تنظیمات بالا تغییر کرده‌اند. این بازه‌ها فقط برای مرجعِ هم‌وزن در ۹۵ میلی‌ثانیه‌اند و به حالت انتخابی تعمیم نمی‌یابند.','The settings above have changed. These intervals only apply to the equal-weight, 95 ms reference.'));
    by('restore').hidden=ref;
    by('table-note').textContent=millis(deadline)+' · '+tx('نرخ پاسخ معتبر در همان نوع بار','Valid reply rate within each condition');
    by('data-rows').innerHTML=d.strata.map(s=>`<tr><td>${weightLabel(s)}</td>${arms.map(a=>`<td><bdi>${pct(s.rates[a][timeIndex],1)}</bdi></td>`).join('')}</tr>`).join('');
  }
  function announce(){
    by('live').textContent=tx('پاسخ به‌موقع G ','G on-time rate ')+by('score').textContent+' · '+millis(deadline);
  }
  function showError(){
    message=tx('فایل معتبر نیست. قالب نسخهٔ ۷٫۷، اندازه، مهلت‌ها و نرخ‌های تجمعی را بررسی کنید. داده‌های قبلی حفظ شدند.','Invalid file. Check the V7.7 schema, file size, deadlines and cumulative rates. The current data were kept.');
    by('error').hidden=false;
    by('error').textContent=message;
  }
  function loadData(data,origin){
    const clean=validate(data);
    input=clean; source=origin;
    cohort=0;message='';deadline=95;wt=weights(c().strata.length);
    draw(); announce();
  }
  function bind(){
    by('language').onclick=()=>{lang=fa()?'en':'fa';message='';draw();by('language').focus()};
    by('help').onclick=()=>{
      by('guide').open=true;
      by('guide').querySelector('summary').focus();
      by('guide').scrollIntoView({block:'start'});
    };
    by('import').onclick=()=>by('file').click();
    if(by('demo'))by('demo').onclick=()=>loadData(demo,'demo');
    if(by('cohort'))by('cohort').onchange=e=>{
      cohort=Number(e.currentTarget.value);
      wt=weights(c().strata.length);deadline=95;draw();by('cohort').focus();announce();
    };
    by('restore').onclick=()=>{
      wt=weights(c().strata.length);deadline=95;update();
      by('equal').focus();announce();
    };
    by('equal').onclick=()=>{wt=weights(c().strata.length);update();announce()};
    for(const b of app.querySelectorAll('[data-deadline]')){
      b.onclick=()=>{deadline=Number(b.dataset.deadline);update();announce()};
    }
    for(const b of app.querySelectorAll('[data-preset]')){
      b.onclick=()=>{wt=redistribute(weights(c().strata.length),Number(b.dataset.preset),60);update();announce()};
    }
    wt.forEach((_,i)=>{
      const slider=by('weight-'+i);
      let base=null;
      slider.onpointerdown=()=>{base=wt.slice()};
      slider.onpointerup=slider.onpointercancel=slider.onblur=()=>{base=null};
      slider.oninput=()=>{wt=redistribute(base||wt,i,Number(slider.value));update()};
      slider.onchange=announce;
    });
    by('template').onclick=()=>{
      const a=document.createElement('a');
      const url=URL.createObjectURL(new Blob([JSON.stringify(demo,null,2)],{type:'application/json'}));
      a.href=url;a.download='simulated-example-v7.7.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
  }
  let generation=0;
  by('file').onchange=e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    const seq=++generation;
    if(!file.size||file.size>256*1024||!file.name.toLowerCase().endsWith('.json')){showError();return}
    const reader=new FileReader();
    reader.onload=()=>{
      if(seq!==generation)return;
      try{loadData(JSON.parse(String(reader.result).replace(/^\uFEFF/,'')),'file')}
      catch{showError()}
    };
    reader.onerror=()=>{if(seq===generation)showError()};
    reader.readAsText(file,'UTF-8');
  };
  if(window.LAB_RESULTS!=null){
    try{loadData(window.LAB_RESULTS,'local')}
    catch{draw();showError()}
  }else draw();
})();
