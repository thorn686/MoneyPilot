// ── DATA ──────────────────────────────────────────────────────
const SK = 'moneypilot_v3';
const DFLT = {
  weekly:[], monthly:{planned:Array(12).fill(0)},
  expenses:[], income:[], goals:[],
  settings:{currency:'$',theme:'light',weekStart:'Monday'},
  categories:['Food','Drinks','Transportation','Shopping','Entertainment',
               'Bills','Education','Health','Family','Gift','Investment','Savings','Others']
};
let D = {};

function loadD() {
  try {
    const r = localStorage.getItem(SK);
    D = r ? JSON.parse(r) : JSON.parse(JSON.stringify(DFLT));
    for (const k in DFLT) if (D[k]==null) D[k] = JSON.parse(JSON.stringify(DFLT[k]));
    if (!D.settings.currency) D.settings.currency = '$';
  } catch { D = JSON.parse(JSON.stringify(DFLT)); }
}

function saveD() {
  try { localStorage.setItem(SK, JSON.stringify(D)); } catch { toast('Storage full!','e'); }
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

// ── CURRENCY & DATE UTILS ────────────────────────────────────
function cur(n) {
  n = parseFloat(n)||0;
  return D.settings.currency + n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
}
function today() { return new Date().toISOString().slice(0,10); }
function nowTime() { return new Date().toTimeString().slice(0,5); }
function fmtDate(d) {
  if (!d) return '';
  return new Date(d+'T00:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
}
function sessionOf(t) {
  if (!t) return 'morning';
  const h = parseInt(t.split(':')[0]);
  if (h>=5 && h<12) return 'morning';
  if (h>=12 && h<18) return 'afternoon';
  return 'evening';
}
function monthName(i) { return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i]; }
function fullMonthName(i) { return ['January','February','March','April','May','June','July','August','September','October','November','December'][i]; }
function thisM() { return new Date().getMonth(); }
function thisY() { return new Date().getFullYear(); }
function mExp(m,y) { return D.expenses.filter(e=>{ const d=new Date(e.date); return d.getMonth()===m&&d.getFullYear()===y; }).reduce((s,e)=>s+e.amount,0); }
function mInc(m,y) { return D.income.filter(i=>{ const d=new Date(i.date); return d.getMonth()===m&&d.getFullYear()===y; }).reduce((s,i)=>s+i.amount,0); }

// ── TOAST ────────────────────────────────────────────────────
function toast(msg, type='s') {
  const ic = {s:'bi-check-circle-fill',e:'bi-x-circle-fill',i:'bi-info-circle-fill'}[type]||'bi-info-circle-fill';
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="bi ${ic}"></i>${msg}`;
  document.getElementById('toast-wrap').appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transform='translateX(20px)'; el.style.transition='all .3s'; setTimeout(()=>el.remove(),300); },3000);
}

// ── MODALS ───────────────────────────────────────────────────
function openM(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeM(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}

function showConfirm(title, msg, onOk, type='danger') {
  document.getElementById('conf-title').textContent = title;
  document.getElementById('conf-msg').textContent = msg;
  const wrap = document.getElementById('conf-icon-wrap');
  wrap.className = `confirm-icon-wrap ${type}`;
  const btn = document.getElementById('conf-ok');
  btn.className = `btn btn-${type==='danger'?'danger':'gold'}`;
  btn._handler = onOk;
  openM('modal-confirm');
}

document.getElementById('conf-ok').addEventListener('click', function() {
  if (this._handler) { this._handler(); }
  closeM('modal-confirm');
});

// Close on overlay click or close button
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeM(overlay.id);
  });
});
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-close]');
  if (btn) closeM(btn.dataset.close);
});

// ── THEME ────────────────────────────────────────────────────
function applyTheme() {
  document.documentElement.setAttribute('data-theme', D.settings.theme);
  const icon = document.getElementById('theme-icon');
  if (icon) icon.className = D.settings.theme==='dark' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  const tSet = document.getElementById('theme-toggle-set');
  if (tSet) { if (D.settings.theme==='dark') tSet.classList.add('on'); else tSet.classList.remove('on'); }
}
function toggleTheme() {
  D.settings.theme = D.settings.theme==='dark' ? 'light' : 'dark';
  saveD(); applyTheme();
}

// ── NAVIGATION ───────────────────────────────────────────────
const PAGE_TITLES = {
  dashboard:'Dashboard', timeline:'Daily Timeline', weekly:'Weekly Budget',
  monthly:'Monthly Plan', income:'Income', goals:'Savings Goals',
  analytics:'Analytics', reports:'Reports', settings:'Settings'
};
let curPage = 'dashboard';

function navigate(page) {
  document.querySelectorAll('.page-content').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  const navEl = document.querySelector(`[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');
  document.getElementById('page-title').textContent = PAGE_TITLES[page];
  curPage = page;
  closeSidebar();
  renderPage(page);
}

function renderPage(p) {
  if (p==='dashboard') renderDashboard();
  else if (p==='timeline') renderTimeline();
  else if (p==='weekly') renderWeekly();
  else if (p==='monthly') renderMonthly();
  else if (p==='income') renderIncome();
  else if (p==='goals') renderGoals();
  else if (p==='analytics') renderAnalytics();
  else if (p==='reports') renderReports();
  else if (p==='settings') renderSettings();
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('on');
}

// ── CATEGORY META ────────────────────────────────────────────
const CAT_COLOR = {
  Food:'#F97316',Drinks:'#6366F1',Transportation:'#0EA5E9',Shopping:'#EC4899',
  Entertainment:'#8B5CF6',Bills:'#EF4444',Education:'#3B82F6',Health:'#22C55E',
  Family:'#F59E0B',Gift:'#F472B6',Investment:'#10B981',Savings:'#14B8A6',Others:'#94A3B8'
};
const CAT_ICON = {
  Food:'bi-egg-fried',Drinks:'bi-cup-straw',Transportation:'bi-car-front',Shopping:'bi-bag-fill',
  Entertainment:'bi-controller',Bills:'bi-receipt',Education:'bi-book-fill',Health:'bi-heart-pulse-fill',
  Family:'bi-people-fill',Gift:'bi-gift-fill',Investment:'bi-graph-up-arrow',Savings:'bi-piggy-bank-fill',Others:'bi-three-dots'
};
function cc(c) { return CAT_COLOR[c]||'#94A3B8'; }
function ci(c) { return CAT_ICON[c]||'bi-tag'; }

// ── DASHBOARD ────────────────────────────────────────────────
let ctTrend, ctCat;

function renderDashboard() {
  const m=thisM(), y=thisY();
  const inc=mInc(m,y), exp=mExp(m,y), bal=inc-exp;
  const rate=inc>0?((bal/inc)*100).toFixed(1):0;
  const avgGoalPct=D.goals.length?Math.round(D.goals.reduce((s,g)=>s+Math.min(1,(g.saved||0)/(g.target||1)),0)/D.goals.length*100):0;

  // Hero
  const heroNum = document.getElementById('hero-bal-num');
  heroNum.textContent = Math.abs(bal).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  document.querySelector('.hero-balance .currency').textContent = D.settings.currency;
  document.querySelector('.hero-balance .currency').style.color = bal<0 ? 'var(--danger)' : 'var(--gold)';
  heroNum.style.color = bal<0 ? 'var(--danger)' : '#FFF';
  document.getElementById('hero-bal-sub').textContent = inc===0 && exp===0 ? 'No data yet — add your income & expenses to begin' : `${fullMonthName(m)} ${y}`;
  document.getElementById('hero-income').textContent = cur(inc);
  document.getElementById('hero-expense').textContent = cur(exp);
  document.getElementById('dash-rate').textContent = rate+'%';
  document.getElementById('dash-goal-pct').textContent = avgGoalPct+'%';

  // Sidebar balance
  const sbEl = document.getElementById('sidebar-balance');
  if (sbEl) sbEl.textContent = cur(bal);

  // Charts
  buildTrendChart(); buildCatChart();
  renderRecent();
}

function buildTrendChart() {
  if (ctTrend) { ctTrend.destroy(); ctTrend=null; }
  const days=[], amts=[];
  for (let i=29;i>=0;i--) {
    const d=new Date(); d.setDate(d.getDate()-i);
    const ds=d.toISOString().slice(0,10);
    days.push(d.toLocaleDateString('en-US',{month:'short',day:'numeric'}));
    amts.push(D.expenses.filter(e=>e.date===ds).reduce((s,e)=>s+e.amount,0));
  }
  ctTrend = new Chart(document.getElementById('chart-trend'),{
    type:'line',
    data:{ labels:days, datasets:[{ data:amts, borderColor:'#F5A623', backgroundColor:'rgba(245,166,35,0.08)', fill:true, tension:0.4, pointRadius:2, pointBackgroundColor:'#F5A623', borderWidth:2 }]},
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}},
      scales:{ x:{grid:{display:false},ticks:{maxTicksLimit:8,font:{size:11},color:'#999'}}, y:{grid:{color:'rgba(0,0,0,0.04)'},ticks:{font:{size:11},color:'#999'}} }}
  });
}

function buildCatChart() {
  if (ctCat) { ctCat.destroy(); ctCat=null; }
  const m=thisM(),y=thisY(), bc={};
  D.expenses.filter(e=>{const d=new Date(e.date);return d.getMonth()===m&&d.getFullYear()===y;})
    .forEach(e=>{bc[e.category]=(bc[e.category]||0)+e.amount;});
  const labels=Object.keys(bc), vals=Object.values(bc), colors=labels.map(l=>cc(l));
  if (!labels.length) {
    const wrap=document.getElementById('chart-cat').parentElement;
    wrap.innerHTML='<div class="empty" style="padding:40px 0"><span class="empty-icon" style="font-size:36px">📊</span><p class="tm fs14">No expenses this month yet</p></div>';
    return;
  }
  ctCat = new Chart(document.getElementById('chart-cat'),{
    type:'doughnut',
    data:{ labels, datasets:[{ data:vals, backgroundColor:colors, borderWidth:0, hoverBorderWidth:3, hoverBorderColor:'#FFF' }]},
    options:{ responsive:true, maintainAspectRatio:false, cutout:'65%',
      plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:12,color:getComputedStyle(document.documentElement).getPropertyValue('--text').trim()||'#000'}}} }
  });
}

function renderRecent() {
  const list=document.getElementById('recent-list');
  const items=[...D.expenses].sort((a,b)=>String(b.id).localeCompare(String(a.id))).slice(0,5);
  if (!items.length) {
    list.innerHTML='<div class="empty"><span class="empty-icon">🧾</span><div class="empty-title">No transactions yet</div><div class="empty-sub">Add your first expense to start tracking your spending.</div></div>';
    return;
  }
  list.innerHTML = items.map(e=>`
    <div class="exp-card">
      <div class="exp-icon" style="background:${cc(e.category)}18;color:${cc(e.category)}"><i class="bi ${ci(e.category)}"></i></div>
      <div class="exp-info">
        <div class="exp-name">${e.description||e.category}</div>
        <div class="exp-meta">
          <span class="chip chip-gold" style="background:${cc(e.category)}18;color:${cc(e.category)}">${e.category}</span>
          <span>${fmtDate(e.date)}</span><span>·</span><span>${e.method||'Cash'}</span>
        </div>
      </div>
      <div class="exp-amount td">−${cur(e.amount)}</div>
    </div>`).join('');
}

// ── TIMELINE ────────────────────────────────────────────────
function renderTimeline() {
  const cnt=document.getElementById('timeline-container');
  const f=document.getElementById('tl-date-filter').value;
  let exps=[...D.expenses];
  if (f) exps=exps.filter(e=>e.date===f);
  const dates=[...new Set(exps.map(e=>e.date))].sort((a,b)=>b.localeCompare(a));
  if (!dates.length) {
    cnt.innerHTML='<div class="empty"><span class="empty-icon">📅</span><div class="empty-title">No expenses found</div><div class="empty-sub">Try adding an expense or clearing the date filter.</div><button class="btn btn-gold" id="tl-empty-add"><i class="bi bi-plus-lg"></i> Add Expense</button></div>';
    const btn=document.getElementById('tl-empty-add');
    if (btn) btn.addEventListener('click', openExpModal);
    return;
  }
  cnt.innerHTML = dates.map(date=>buildDayHtml(date, exps.filter(e=>e.date===date))).join('');
}

function buildDayHtml(date, exps) {
  const totalExp=exps.reduce((s,e)=>s+e.amount,0);
  const dayInc=D.income.filter(i=>i.date===date).reduce((s,i)=>s+i.amount,0);
  const saved=dayInc-totalExp;
  const wBudget=D.weekly.length ? D.weekly[0].budget/7 : 0;
  const bPct=wBudget>0?Math.min(100,Math.round(totalExp/wBudget*100)):0;
  let hColor='var(--success)', hLabel='🟢 Excellent';
  if (bPct>=100){hColor='var(--danger)';hLabel='🔴 Over Budget';}
  else if (bPct>=75){hColor='#F97316';hLabel='🟠 Warning';}
  else if (bPct>=50){hColor='var(--warning)';hLabel='🟡 Good';}

  const SESS=[
    {key:'morning',label:'🌅 Morning',cls:'sess-m',color:'var(--morning-c)'},
    {key:'afternoon',label:'☀️ Afternoon',cls:'sess-a',color:'var(--afternoon-c)'},
    {key:'evening',label:'🌙 Evening',cls:'sess-e',color:'var(--evening-c)'},
  ];

  const sessHtml = SESS.map(s=>{
    const se=exps.filter(e=>e.session===s.key);
    const sTotal=se.reduce((sum,e)=>sum+e.amount,0);
    return `
      <div class="session-block" id="sb-${date}-${s.key}">
        <div class="session-head ${s.cls}" onclick="toggleSess('sc-${date}-${s.key}','schev-${date}-${s.key}')">
          <div class="sess-label"><span>${s.label}</span></div>
          <div class="sess-right">
            <span class="sess-count fs12">${se.length} item${se.length!==1?'s':''}</span>
            <span class="sess-total" style="color:${s.color}">${sTotal>0?'−'+cur(sTotal):cur(0)}</span>
            <i class="bi bi-chevron-down t3" id="schev-${date}-${s.key}" style="font-size:13px;transition:transform .3s;"></i>
          </div>
        </div>
        <div id="sc-${date}-${s.key}">
          ${se.length ? se.map(e=>buildExpCard(e)).join('') : '<div class="fs13 tm" style="padding:10px 4px">Nothing in this session</div>'}
        </div>
      </div>`;
  }).join('');

  return `
    <div class="day-wrap">
      <div class="day-bar" onclick="toggleDay('dc-${date}','dchev-${date}')">
        <div class="day-bar-left">
          <div class="day-bar-date">${fmtDate(date)}</div>
          <div class="day-bar-count">${exps.length} expense${exps.length!==1?'s':''}</div>
        </div>
        <div class="day-bar-right">
          <div class="day-total">−${cur(totalExp)}</div>
          <i class="bi bi-chevron-down day-chevron" id="dchev-${date}"></i>
        </div>
      </div>
      <div id="dc-${date}">
        ${sessHtml}
        <div class="day-summary">
          <div class="day-sum-grid">
            <div class="day-sum-item"><div class="label">Income</div><div class="val ts">${cur(dayInc)}</div></div>
            <div class="day-sum-item"><div class="label">Expenses</div><div class="val td">−${cur(totalExp)}</div></div>
            <div class="day-sum-item"><div class="label">Saved</div><div class="val" style="color:${saved>=0?'var(--success)':'var(--danger)'}">${cur(saved)}</div></div>
            <div class="day-sum-item"><div class="label">Health</div><div class="val fs14">${hLabel}</div></div>
          </div>
          <div class="fs12 tm fw6 mb6">Budget Usage — ${bPct}%</div>
          <div class="prog-wrap" style="height:8px;"><div class="prog-fill" style="width:${bPct}%;height:8px;background:${hColor}"></div></div>
        </div>
      </div>
    </div>`;
}

function buildExpCard(e) {
  return `
    <div class="exp-card">
      <div class="exp-icon" style="background:${cc(e.category)}18;color:${cc(e.category)}"><i class="bi ${ci(e.category)}"></i></div>
      <div class="exp-info">
        <div class="exp-name">${e.description||e.category}</div>
        <div class="exp-meta">
          <span class="chip" style="background:${cc(e.category)}18;color:${cc(e.category)};font-size:11px;padding:3px 9px;">${e.category}</span>
          ${e.time?'<span>'+e.time+'</span>':''}
          <span>·</span><span>${e.method||'Cash'}</span>
          ${e.notes?'<span>· '+e.notes+'</span>':''}
        </div>
      </div>
      <div class="exp-amount td">−${cur(e.amount)}</div>
      <div class="exp-actions">
        <button class="btn-icon" onclick="editExpense('${e.id}')" title="Edit"><i class="bi bi-pencil"></i></button>
        <button class="btn-icon" onclick="dupExpense('${e.id}')" title="Duplicate"><i class="bi bi-copy"></i></button>
        <button class="btn-icon" onclick="delExpense('${e.id}')" title="Delete" style="color:var(--danger)"><i class="bi bi-trash3"></i></button>
      </div>
    </div>`;
}

function toggleDay(cId, chevId) {
  const c=document.getElementById(cId), ch=document.getElementById(chevId);
  if (!c) return;
  const hidden=c.style.display==='none';
  c.style.display=hidden?'':'none';
  if (ch) ch.classList.toggle('open', hidden);
}
function toggleSess(cId, chevId) {
  const c=document.getElementById(cId), ch=document.getElementById(chevId);
  if (!c) return;
  const hidden=c.style.display==='none';
  c.style.display=hidden?'':'none';
  if (ch) ch.style.transform=hidden?'':'rotate(-90deg)';
}

// ── EXPENSE CRUD ─────────────────────────────────────────────
function populateCats(selId) {
  const s=document.getElementById(selId);
  s.innerHTML=D.categories.map(c=>`<option value="${c}">${c}</option>`).join('');
}

function openExpModal(editId) {
  populateCats('e-category');
  document.getElementById('e-id').value='';
  document.getElementById('expense-modal-title').textContent='Add Expense';
  document.getElementById('e-amount').value='';
  document.getElementById('e-desc').value='';
  document.getElementById('e-date').value=today();
  document.getElementById('e-time').value=nowTime();
  document.getElementById('e-session').value=sessionOf(nowTime());
  document.getElementById('e-method').value='Cash';
  document.getElementById('e-notes').value='';
  document.getElementById('receipt-img').style.display='none';
  document.getElementById('e-receipt').value='';
  openM('modal-expense');
}

function editExpense(id) {
  const e=D.expenses.find(x=>x.id==id); if (!e) return;
  populateCats('e-category');
  document.getElementById('e-id').value=e.id;
  document.getElementById('expense-modal-title').textContent='Edit Expense';
  document.getElementById('e-amount').value=e.amount;
  document.getElementById('e-category').value=e.category;
  document.getElementById('e-desc').value=e.description||'';
  document.getElementById('e-date').value=e.date;
  document.getElementById('e-time').value=e.time||'';
  document.getElementById('e-session').value=e.session||'morning';
  document.getElementById('e-method').value=e.method||'Cash';
  document.getElementById('e-notes').value=e.notes||'';
  const img=document.getElementById('receipt-img');
  if (e.receipt){img.src=e.receipt;img.style.display='block';}else{img.style.display='none';}
  openM('modal-expense');
}

function dupExpense(id) {
  const e=D.expenses.find(x=>x.id==id); if (!e) return;
  D.expenses.push({...e,id:uid(),date:today()});
  saveD(); renderPage(curPage); toast('Expense duplicated','i');
}

function delExpense(id) {
  showConfirm('Delete Expense','This expense will be permanently removed.',()=>{
    D.expenses=D.expenses.filter(e=>e.id!=id);
    saveD(); renderPage(curPage); toast('Expense deleted');
  });
}

function saveExpense() {
  const amount=parseFloat(document.getElementById('e-amount').value);
  if (!amount||amount<=0){toast('Enter a valid amount','e');return;}
  const date=document.getElementById('e-date').value;
  if (!date){toast('Select a date','e');return;}
  const time=document.getElementById('e-time').value;
  const id=document.getElementById('e-id').value;
  const img=document.getElementById('receipt-img');
  const existing=id?D.expenses.find(e=>e.id==id):null;

  const obj={
    id:id||uid(), date, time,
    session:document.getElementById('e-session').value||sessionOf(time),
    amount,
    category:document.getElementById('e-category').value,
    description:document.getElementById('e-desc').value,
    method:document.getElementById('e-method').value,
    notes:document.getElementById('e-notes').value,
    receipt:img.style.display!=='none'&&img.src&&img.src!==window.location.href ? img.src : (existing?existing.receipt:null)
  };

  if (id) { const idx=D.expenses.findIndex(e=>e.id==id); if (idx>=0) D.expenses[idx]=obj; }
  else D.expenses.push(obj);
  saveD(); closeM('modal-expense'); renderPage(curPage);
  toast(id?'Expense updated':'Expense added','s');
  updateSidebarBalance();
}

function prevReceipt(ev) {
  const f=ev.target.files[0]; if (!f) return;
  const r=new FileReader();
  r.onload=e=>{const img=document.getElementById('receipt-img');img.src=e.target.result;img.style.display='block';};
  r.readAsDataURL(f);
}

document.getElementById('e-time').addEventListener('input',function(){
  document.getElementById('e-session').value=sessionOf(this.value);
});

// ── INCOME CRUD ───────────────────────────────────────────────
function openIncModal() {
  document.getElementById('i-id').value='';
  document.getElementById('income-modal-title').textContent='Add Income';
  document.getElementById('i-amount').value='';
  document.getElementById('i-source').value='';
  document.getElementById('i-date').value=today();
  document.getElementById('i-desc').value='';
  openM('modal-income');
}

function editIncome(id) {
  const inc=D.income.find(x=>x.id==id); if (!inc) return;
  document.getElementById('i-id').value=inc.id;
  document.getElementById('income-modal-title').textContent='Edit Income';
  document.getElementById('i-amount').value=inc.amount;
  document.getElementById('i-source').value=inc.source;
  document.getElementById('i-date').value=inc.date;
  document.getElementById('i-desc').value=inc.description||'';
  openM('modal-income');
}

function saveIncome() {
  const amount=parseFloat(document.getElementById('i-amount').value);
  if (!amount||amount<=0){toast('Enter a valid amount','e');return;}
  const source=document.getElementById('i-source').value.trim();
  if (!source){toast('Enter a source','e');return;}
  const date=document.getElementById('i-date').value;
  if (!date){toast('Select a date','e');return;}
  const id=document.getElementById('i-id').value;
  const obj={id:id||uid(), date, source, amount, description:document.getElementById('i-desc').value};
  if (id){const idx=D.income.findIndex(i=>i.id==id);if(idx>=0)D.income[idx]=obj;}
  else D.income.push(obj);
  saveD(); closeM('modal-income'); renderIncome();
  toast(id?'Income updated':'Income added','s');
  updateSidebarBalance();
}

function delIncome(id) {
  showConfirm('Delete Income','This income entry will be permanently removed.',()=>{
    D.income=D.income.filter(i=>i.id!=id);
    saveD(); renderIncome(); toast('Income deleted');
  });
}

function renderIncome() {
  const q=(document.getElementById('income-search')?.value||'').toLowerCase();
  const list=[...D.income]
    .filter(i=>!q||i.source.toLowerCase().includes(q)||(i.description||'').toLowerCase().includes(q))
    .sort((a,b)=>b.date.localeCompare(a.date));
  const tbody=document.getElementById('income-tbody');
  if (!list.length) {
    tbody.innerHTML=`<tr><td colspan="5"><div class="empty"><span class="empty-icon">💰</span><div class="empty-title">No income yet</div><div class="empty-sub">Add your income sources to track your finances.</div></div></td></tr>`;
    return;
  }
  tbody.innerHTML=list.map(i=>`
    <tr>
      <td class="fs14">${fmtDate(i.date)}</td>
      <td class="fw7">${i.source}</td>
      <td class="fw8 ts" style="font-size:15px">${cur(i.amount)}</td>
      <td class="fs14 tm">${i.description||'—'}</td>
      <td>
        <div class="df g8">
          <button class="btn-icon" onclick="editIncome('${i.id}')"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon" onclick="delIncome('${i.id}')" style="color:var(--danger)"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`).join('');
}

// ── GOALS ────────────────────────────────────────────────────
const ALL_ICONS=[
  'bi-car-front','bi-bicycle','bi-scooter','bi-bus-front','bi-airplane','bi-rocket-fill',
  'bi-house-fill','bi-building-fill','bi-house-heart-fill','bi-door-open','bi-tree-fill','bi-flower1',
  'bi-globe','bi-compass-fill','bi-map-fill','bi-luggage-fill','bi-backpack-fill',
  'bi-mortarboard-fill','bi-book-fill','bi-journal-bookmark-fill','bi-pencil-fill',
  'bi-laptop-fill','bi-phone-fill','bi-tablet-fill','bi-tv-fill','bi-headphones','bi-camera-fill',
  'bi-piggy-bank-fill','bi-wallet2','bi-credit-card-fill','bi-cash-stack','bi-graph-up-arrow','bi-currency-dollar',
  'bi-heart-fill','bi-star-fill','bi-trophy-fill','bi-lightning-fill','bi-fire','bi-gem','bi-diamond-fill',
  'bi-bag-fill','bi-cart-fill','bi-shop-window','bi-tag-fill','bi-gift-fill','bi-balloon-fill',
  'bi-music-note-beamed','bi-film','bi-palette-fill','bi-mic-fill','bi-controller',
  'bi-cup-hot-fill','bi-egg-fried','bi-cup-straw',
  'bi-sun-fill','bi-moon-fill','bi-snow2','bi-cloud-fill','bi-umbrella-fill','bi-droplet-fill',
  'bi-hammer','bi-tools','bi-wrench-adjustable-fill','bi-scissors','bi-person-arms-up','bi-hospital-fill'
];
let filtIcons=[...ALL_ICONS], selIcon='bi-star-fill';

function filterIcons(q) {
  filtIcons=q?ALL_ICONS.filter(i=>i.includes(q.toLowerCase())):[...ALL_ICONS];
  renderIconGrid();
}
function renderIconGrid() {
  const g=document.getElementById('icon-grid');
  g.innerHTML=filtIcons.map(ic=>`<div class="icon-opt ${ic===selIcon?'active':''}" onclick="selIconFn('${ic}')" title="${ic}"><i class="bi ${ic}"></i></div>`).join('');
}
function selIconFn(ic) {
  selIcon=ic;
  document.getElementById('g-icon').value=ic;
  document.getElementById('g-icon-prev').innerHTML=`<i class="bi ${ic}"></i>`;
  document.getElementById('g-icon-name').textContent=ic;
  renderIconGrid();
}

function prevGoalPhoto(ev) {
  const f=ev.target.files[0]; if (!f) return;
  const r=new FileReader();
  r.onload=e=>{const img=document.getElementById('goal-photo-img');img.src=e.target.result;img.style.display='block';};
  r.readAsDataURL(f);
}

function openGoalModal() {
  document.getElementById('g-id').value='';
  document.getElementById('goal-modal-title').textContent='New Savings Goal';
  document.getElementById('g-name').value='';
  document.getElementById('g-target').value='';
  document.getElementById('g-saved').value='0';
  document.getElementById('g-deadline').value='';
  document.getElementById('g-photo').value='';
  document.getElementById('goal-photo-img').style.display='none';
  document.getElementById('icon-search').value='';
  selIcon='bi-star-fill';
  document.getElementById('g-icon').value=selIcon;
  document.getElementById('g-icon-prev').innerHTML=`<i class="bi ${selIcon}"></i>`;
  document.getElementById('g-icon-name').textContent=selIcon;
  filtIcons=[...ALL_ICONS]; renderIconGrid();
  openM('modal-goal');
}

function editGoal(id) {
  const g=D.goals.find(x=>x.id==id); if (!g) return;
  document.getElementById('g-id').value=g.id;
  document.getElementById('goal-modal-title').textContent='Edit Goal';
  document.getElementById('g-name').value=g.name;
  document.getElementById('g-target').value=g.target;
  document.getElementById('g-saved').value=g.saved||0;
  document.getElementById('g-deadline').value=g.deadline||'';
  document.getElementById('icon-search').value='';
  const pimg=document.getElementById('goal-photo-img');
  if (g.photo){pimg.src=g.photo;pimg.style.display='block';}else{pimg.style.display='none';}
  selIcon=g.icon||'bi-star-fill';
  document.getElementById('g-icon').value=selIcon;
  document.getElementById('g-icon-prev').innerHTML=`<i class="bi ${selIcon}"></i>`;
  document.getElementById('g-icon-name').textContent=selIcon;
  filtIcons=[...ALL_ICONS]; renderIconGrid();
  openM('modal-goal');
}

function saveGoal() {
  const name=document.getElementById('g-name').value.trim();
  if (!name){toast('Enter a goal name','e');return;}
  const target=parseFloat(document.getElementById('g-target').value);
  if (!target||target<=0){toast('Enter a valid target amount','e');return;}
  const id=document.getElementById('g-id').value;
  const pimg=document.getElementById('goal-photo-img');
  const existing=id?D.goals.find(g=>g.id==id):null;
  const obj={
    id:id||uid(), name, target,
    saved:parseFloat(document.getElementById('g-saved').value)||0,
    deadline:document.getElementById('g-deadline').value,
    icon:document.getElementById('g-icon').value||'bi-star-fill',
    photo:pimg.style.display!=='none'&&pimg.src&&pimg.src!==window.location.href?pimg.src:(existing?existing.photo:null)
  };
  if (id){const idx=D.goals.findIndex(g=>g.id==id);if(idx>=0)D.goals[idx]=obj;}
  else D.goals.push(obj);
  saveD(); closeM('modal-goal'); renderGoals();
  toast(id?'Goal updated':'Goal created','s');
}

function openDeposit(id) {
  const g=D.goals.find(x=>x.id==id); if (!g) return;
  document.getElementById('dep-gid').value=id;
  const pct=Math.round((g.saved||0)/g.target*100);
  document.getElementById('dep-info').innerHTML=`
    <div class="fw8 fs15 mb6">${g.name}</div>
    <div class="df jb mb8"><span class="fs13 tm">Saved</span><span class="fw7 ts">${cur(g.saved||0)}</span></div>
    <div class="df jb mb8"><span class="fs13 tm">Target</span><span class="fw7">${cur(g.target)}</span></div>
    <div class="prog-wrap" style="height:8px;"><div class="prog-fill" style="width:${pct}%;height:8px;background:var(--success)"></div></div>
    <div class="fs12 tm mt8">${pct}% complete</div>`;
  document.getElementById('dep-amount').value='';
  openM('modal-deposit');
}

function saveDeposit() {
  const amount=parseFloat(document.getElementById('dep-amount').value);
  if (!amount||amount<=0){toast('Enter a valid amount','e');return;}
  const id=document.getElementById('dep-gid').value;
  const g=D.goals.find(x=>x.id==id); if (!g) return;
  g.saved=(g.saved||0)+amount;
  saveD(); closeM('modal-deposit'); renderGoals();
  toast(`${cur(amount)} deposited!`,'s');
}

function delGoal(id) {
  showConfirm('Delete Goal','This goal and its progress will be permanently removed.',()=>{
    D.goals=D.goals.filter(g=>g.id!=id);
    saveD(); renderGoals(); toast('Goal deleted');
  });
}

const GOAL_COLORS=['#F5A623','#00C896','#4A9FFF','#FF4D6A','#A78BFA','#EC4899','#F97316','#14B8A6'];

function renderGoals() {
  const g=document.getElementById('goals-grid');
  if (!D.goals.length) {
    g.innerHTML='<div class="empty" style="grid-column:1/-1"><span class="empty-icon">🏆</span><div class="empty-title">No goals yet</div><div class="empty-sub">Create a savings goal to visualize your financial targets.</div></div>';
    return;
  }
  g.innerHTML=D.goals.map(goal=>{
    const pct=Math.min(100,Math.round((goal.saved||0)/goal.target*100));
    const color=GOAL_COLORS[Math.abs(goal.name.charCodeAt(0))%GOAL_COLORS.length];
    const dl=goal.deadline?Math.ceil((new Date(goal.deadline)-new Date())/86400000):null;
    const dlText=dl===null?'No deadline':dl>0?`${dl} days left`:'Deadline passed';
    return `
      <div class="goal-card">
        ${goal.photo
          ? `<div class="goal-photo-wrap"><img src="${goal.photo}" alt="${goal.name}"></div>`
          : `<div class="goal-photo-placeholder" style="background:${color}12"><i class="bi ${goal.icon||'bi-star-fill'}" style="color:${color};font-size:52px"></i></div>`
        }
        <div class="goal-body">
          <div class="df aic jb mb4">
            <div class="goal-name">${goal.name}</div>
            ${goal.photo?`<div style="width:36px;height:36px;border-radius:10px;background:${color}18;color:${color};display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;"><i class="bi ${goal.icon||'bi-star-fill'}"></i></div>`:''}
          </div>
          <div class="goal-days fs12 tm">${dlText}</div>
          <div class="goal-pct" style="color:${color}">${pct}%</div>
          <div class="prog-wrap goal-prog"><div class="prog-fill" style="width:${pct}%;height:10px;background:${pct>=100?'var(--success)':color}"></div></div>
          <div class="goal-amounts">
            <span class="saved">${cur(goal.saved||0)} saved</span>
            <span class="target">of ${cur(goal.target)}</span>
          </div>
          <div class="goal-actions">
            <button class="btn btn-success btn-sm" onclick="openDeposit('${goal.id}')"><i class="bi bi-piggy-bank-fill"></i> Deposit</button>
            <button class="btn-icon" onclick="editGoal('${goal.id}')"><i class="bi bi-pencil"></i></button>
            <button class="btn-icon" onclick="delGoal('${goal.id}')" style="color:var(--danger)"><i class="bi bi-trash3"></i></button>
          </div>
        </div>
      </div>`}).join('');
}

// ── WEEKLY ───────────────────────────────────────────────────
let expandedW=new Set();

function openWeekModal() {
  document.getElementById('w-id').value='';
  document.getElementById('week-modal-title').textContent='Add Week';
  document.getElementById('w-name').value=`Week ${D.weekly.length+1}`;
  document.getElementById('w-budget').value='';
  document.getElementById('w-save').value='';
  document.getElementById('w-notes').value='';
  openM('modal-week');
}

function editWeek(id) {
  const w=D.weekly.find(x=>x.id==id); if (!w) return;
  document.getElementById('w-id').value=w.id;
  document.getElementById('week-modal-title').textContent='Edit Week';
  document.getElementById('w-name').value=w.name||'';
  document.getElementById('w-budget').value=w.budget||'';
  document.getElementById('w-save').value=w.targetSave||'';
  document.getElementById('w-notes').value=w.notes||'';
  openM('modal-week');
}

function saveWeek() {
  const name=document.getElementById('w-name').value.trim();
  if (!name){toast('Enter a week name','e');return;}
  const budget=parseFloat(document.getElementById('w-budget').value);
  if (!budget||budget<=0){toast('Enter a valid budget','e');return;}
  const id=document.getElementById('w-id').value;
  const obj={
    id:id||uid(), name, budget,
    targetSave:parseFloat(document.getElementById('w-save').value)||0,
    notes:document.getElementById('w-notes').value,
    days:id?(D.weekly.find(w=>w.id==id)||{}).days||{}:{}
  };
  if (id){const idx=D.weekly.findIndex(w=>w.id==id);if(idx>=0)D.weekly[idx]=obj;}
  else D.weekly.push(obj);
  saveD(); closeM('modal-week'); renderWeekly();
  toast(id?'Week updated':'Week added','s');
}

function delWeek(id) {
  showConfirm('Delete Week','This week and its data will be permanently removed.',()=>{
    D.weekly=D.weekly.filter(w=>w.id!=id);
    expandedW.delete(id); saveD(); renderWeekly(); toast('Week deleted');
  });
}

function updateDaySpend(wid, day, val) {
  const w=D.weekly.find(x=>x.id==wid); if (!w) return;
  if (!w.days) w.days={};
  w.days[day]=parseFloat(val)||0;
  saveD();
}

function renderWeekly() {
  const tBudget=D.weekly.reduce((s,w)=>s+(w.budget||0),0);
  const tSpent=D.weekly.reduce((s,w)=>s+Object.values(w.days||{}).reduce((a,b)=>a+(parseFloat(b)||0),0),0);
  const tRem=tBudget-tSpent;
  document.getElementById('weekly-stats').innerHTML=[
    {label:'Total Budget',val:cur(tBudget),color:'var(--gold)',icon:'bi-wallet2',cls:'gold'},
    {label:'Total Spent',val:cur(tSpent),color:'var(--danger)',icon:'bi-arrow-up-circle-fill',cls:'red'},
    {label:'Remaining',val:cur(tRem),color:tRem>=0?'var(--success)':'var(--danger)',icon:'bi-piggy-bank-fill',cls:tRem>=0?'green':'red'}
  ].map(s=>`
    <div class="stat-card ${s.cls}">
      <div class="stat-icon ${s.cls}"><i class="bi ${s.icon}"></i></div>
      <div class="stat-label">${s.label}</div>
      <div class="stat-value" style="color:${s.color}">${s.val}</div>
    </div>`).join('');

  const DAYS=['mon','tue','wed','thu','fri','sat','sun'];
  const DL=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

  document.getElementById('weekly-tbody').innerHTML=D.weekly.length?D.weekly.map(w=>{
    const spent=Object.values(w.days||{}).reduce((a,b)=>a+(parseFloat(b)||0),0);
    const rem=(w.budget||0)-spent;
    const pct=w.budget>0?Math.min(100,Math.round(spent/w.budget*100)):0;
    const isExp=expandedW.has(w.id);
    return `
      <tr>
        <td class="fw7 fs15">${w.name}</td>
        <td class="fw6">${cur(w.budget||0)}</td>
        <td class="tm">${cur(w.targetSave||0)}</td>
        <td class="fw7 td">${cur(spent)}</td>
        <td class="fw7" style="color:${rem>=0?'var(--success)':'var(--danger)'}">${cur(rem)}</td>
        <td style="min-width:140px;">
          <div class="prog-wrap" style="height:8px;"><div class="prog-fill" style="width:${pct}%;height:8px;background:${pct>=100?'var(--danger)':'var(--gold)'}"></div></div>
          <div class="fs11 tm mt8">${pct}% used</div>
        </td>
        <td>
          <div class="df g8">
            <button class="btn-icon" onclick="toggleWExp('${w.id}')" title="Daily breakdown"><i class="bi bi-chevron-${isExp?'up':'down'}"></i></button>
            <button class="btn-icon" onclick="editWeek('${w.id}')"><i class="bi bi-pencil"></i></button>
            <button class="btn-icon" onclick="delWeek('${w.id}')" style="color:var(--danger)"><i class="bi bi-trash3"></i></button>
          </div>
        </td>
      </tr>
      ${isExp?`
      <tr class="week-expanded">
        <td colspan="7">
          <div class="day-inputs-grid">
            ${DAYS.map((d,i)=>`
              <div class="day-input-item">
                <label>${DL[i]}</label>
                <input type="number" value="${w.days?.[d]||''}" min="0" step="0.01" placeholder="0"
                  oninput="updateDaySpend('${w.id}','${d}',this.value)">
              </div>`).join('')}
          </div>
        </td>
      </tr>`:''}`;
  }).join(''):`<tr><td colspan="7"><div class="empty"><span class="empty-icon">📆</span><div class="empty-title">No weeks yet</div><div class="empty-sub">Add your first weekly budget to start tracking.</div></div></td></tr>`;
}

function toggleWExp(id) {
  if (expandedW.has(id)) expandedW.delete(id); else expandedW.add(id);
  renderWeekly();
}

// ── MONTHLY ──────────────────────────────────────────────────
function renderMonthly() {
  const y=thisY(), curM=thisM();
  let tPlanned=0, tActual=0;
  const cards=Array.from({length:12},(_,i)=>{
    const planned=D.monthly.planned[i]||0;
    const actual=mExp(i,y);
    tPlanned+=planned; tActual+=actual;
    const pct=planned>0?Math.min(100,Math.round(actual/planned*100)):0;
    const variance=planned-actual;
    return `
      <div class="month-card ${i===curM?'current-month':''}">
        <div class="df aic jb mb4">
          <div class="month-name-big">${fullMonthName(i)}</div>
          ${i===curM?'<span class="chip chip-gold" style="font-size:11px;">Current</span>':''}
        </div>
        <div class="month-year tm fs12 mb16">${y}</div>
        <div class="form-group month-planned-input">
          <label class="form-label">Planned Budget</label>
          <input type="number" class="form-input" value="${planned}" min="0" step="0.01"
            oninput="updateMonthPlan(${i},this.value)" placeholder="0.00">
        </div>
        <div class="df jb mb8 mt12"><span class="fs13 tm">Actual Spent</span><span class="fw8 td">${cur(actual)}</span></div>
        <div class="df jb mb12"><span class="fs13 tm">Variance</span><span class="fw7" style="color:${variance>=0?'var(--success)':'var(--danger)'}">${variance>=0?'+':''}${cur(variance)}</span></div>
        <div class="prog-wrap" style="height:8px;"><div class="prog-fill" style="width:${pct}%;height:8px;background:${pct>=100?'var(--danger)':'var(--gold)'}"></div></div>
        <div class="fs12 tm mt8">${pct}% used</div>
      </div>`;
  });

  const usedPct=tPlanned>0?Math.round(tActual/tPlanned*100):0;
  const variance=tPlanned-tActual;
  document.getElementById('monthly-stats').innerHTML=[
    {label:'Total Planned',val:cur(tPlanned),color:'var(--gold)',icon:'bi-calendar-check-fill',cls:'gold'},
    {label:'Total Actual',val:cur(tActual),color:'var(--danger)',icon:'bi-receipt',cls:'red'},
    {label:'Variance',val:(variance>=0?'+':'')+cur(variance),color:variance>=0?'var(--success)':'var(--danger)',icon:'bi-arrow-left-right',cls:variance>=0?'green':'red'},
    {label:'Used',val:usedPct+'%',color:'var(--info)',icon:'bi-percent',cls:'blue'}
  ].map(s=>`
    <div class="stat-card ${s.cls}">
      <div class="stat-icon ${s.cls}"><i class="bi ${s.icon}"></i></div>
      <div class="stat-label">${s.label}</div>
      <div class="stat-value" style="color:${s.color}">${s.val}</div>
    </div>`).join('');
  document.getElementById('monthly-grid').innerHTML=cards.join('');
}

function updateMonthPlan(i,v) {
  D.monthly.planned[i]=parseFloat(v)||0; saveD();
}

// ── ANALYTICS ─────────────────────────────────────────────────
const charts={};
function destroyCt(id){if(charts[id]){charts[id].destroy();delete charts[id];}}

function renderAnalytics() {
  const y=thisY();
  const mData=Array.from({length:12},(_,i)=>mExp(i,y));
  const iData=Array.from({length:12},(_,i)=>mInc(i,y));
  const mLabels=Array.from({length:12},(_,i)=>monthName(i));
  const bc={};
  D.expenses.forEach(e=>{bc[e.category]=(bc[e.category]||0)+e.amount;});
  const catL=Object.keys(bc), catV=Object.values(bc), catC=catL.map(c=>cc(c));
  const yrLabels=Array.from({length:5},(_,i)=>String(thisY()-4+i));
  const yrData=yrLabels.map(yr=>D.expenses.filter(e=>e.date.startsWith(yr)).reduce((s,e)=>s+e.amount,0));

  const chartDefaults={responsive:true,maintainAspectRatio:false};
  const scaleDef={x:{grid:{display:false},ticks:{font:{size:11},color:'#999'}},y:{grid:{color:'rgba(0,0,0,0.04)'},ticks:{font:{size:11},color:'#999'}}};

  destroyCt('chart-ms');
  charts['chart-ms']=new Chart(document.getElementById('chart-ms'),{
    type:'bar',data:{labels:mLabels,datasets:[{label:'Expenses',data:mData,backgroundColor:'rgba(245,166,35,0.7)',borderColor:'#F5A623',borderWidth:1.5,borderRadius:6}]},
    options:{...chartDefaults,plugins:{legend:{display:false}},scales:scaleDef}
  });
  destroyCt('chart-ie');
  charts['chart-ie']=new Chart(document.getElementById('chart-ie'),{
    type:'bar',data:{labels:mLabels,datasets:[
      {label:'Income',data:iData,backgroundColor:'rgba(0,200,150,0.7)',borderColor:'#00C896',borderWidth:1.5,borderRadius:6},
      {label:'Expenses',data:mData,backgroundColor:'rgba(255,77,106,0.7)',borderColor:'#FF4D6A',borderWidth:1.5,borderRadius:6}
    ]},
    options:{...chartDefaults,scales:scaleDef}
  });
  destroyCt('chart-cf');
  if (catL.length) {
    charts['chart-cf']=new Chart(document.getElementById('chart-cf'),{
      type:'doughnut',data:{labels:catL,datasets:[{data:catV,backgroundColor:catC,borderWidth:0,hoverBorderWidth:3,hoverBorderColor:'#FFF'}]},
      options:{...chartDefaults,cutout:'60%',plugins:{legend:{position:'bottom',labels:{font:{size:11},padding:10}}}}
    });
  }
  destroyCt('chart-yr');
  charts['chart-yr']=new Chart(document.getElementById('chart-yr'),{
    type:'bar',data:{labels:yrLabels,datasets:[{label:'Total',data:yrData,backgroundColor:'rgba(74,159,255,0.7)',borderColor:'#4A9FFF',borderWidth:1.5,borderRadius:8}]},
    options:{...chartDefaults,plugins:{legend:{display:false}},scales:scaleDef}
  });
}

// ── REPORTS ───────────────────────────────────────────────────
function renderReports() {
  const tInc=D.income.reduce((s,i)=>s+i.amount,0);
  const tExp=D.expenses.reduce((s,e)=>s+e.amount,0);
  const net=tInc-tExp;
  const rate=tInc>0?(net/tInc*100).toFixed(1):0;
  const days=[...new Set(D.expenses.map(e=>e.date))].length||1;
  const avgD=tExp/days;
  const biggest=D.expenses.reduce((mx,e)=>e.amount>(mx?.amount||0)?e:mx,null);
  const bc={};
  D.expenses.forEach(e=>{bc[e.category]=(bc[e.category]||0)+e.amount;});

  document.getElementById('report-stats').innerHTML=[
    {label:'Total Income',val:cur(tInc),color:'var(--success)',icon:'bi-arrow-down-circle-fill',cls:'green'},
    {label:'Total Expenses',val:cur(tExp),color:'var(--danger)',icon:'bi-arrow-up-circle-fill',cls:'red'},
    {label:'Net Savings',val:cur(net),color:net>=0?'var(--success)':'var(--danger)',icon:'bi-piggy-bank-fill',cls:'green'},
    {label:'Savings Rate',val:rate+'%',color:'var(--gold)',icon:'bi-percent',cls:'gold'}
  ].map(s=>`
    <div class="stat-card ${s.cls}">
      <div class="stat-icon ${s.cls}"><i class="bi ${s.icon}"></i></div>
      <div class="stat-label">${s.label}</div>
      <div class="stat-value" style="color:${s.color}">${s.val}</div>
    </div>`).join('');

  const hs=Math.min(100,Math.max(0,parseFloat(rate)+50));
  document.getElementById('report-health').innerHTML=`
    <div class="card-title mb20">Financial Health</div>
    <div class="df aic jb mb8">
      <span class="fs14 tm">Health Score</span>
      <span class="fw9" style="font-size:36px;color:${hs>=70?'var(--success)':hs>=40?'var(--warning)':'var(--danger)'}">${Math.round(hs)}</span>
    </div>
    <div class="prog-wrap mb20" style="height:12px;"><div class="prog-fill" style="width:${hs}%;height:12px;background:${hs>=70?'var(--success)':hs>=40?'var(--warning)':'var(--danger)'};border-radius:99px"></div></div>
    <div class="df jb mb10"><span class="fs14 tm">Avg Daily Spending</span><span class="fw7">${cur(avgD)}</span></div>
    <div class="df jb"><span class="fs14 tm">Biggest Expense</span><span class="fw7">${biggest?cur(biggest.amount)+' — '+(biggest.description||biggest.category):'—'}</span></div>`;

  document.getElementById('report-topcat').innerHTML=`
    <div class="card-title mb20">Top Spending Categories</div>
    ${Object.entries(bc).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([cat,amt])=>{
      const pct=tExp>0?Math.round(amt/tExp*100):0;
      return `
        <div class="mb16">
          <div class="df aic jb mb6">
            <div class="df aic g8"><i class="bi ${ci(cat)}" style="color:${cc(cat)};font-size:16px"></i><span class="fw7">${cat}</span></div>
            <span class="fw8">${cur(amt)} <span class="tm fw5 fs12">${pct}%</span></span>
          </div>
          <div class="prog-wrap" style="height:6px;"><div class="prog-fill" style="width:${pct}%;height:6px;background:${cc(cat)}"></div></div>
        </div>`}).join('')||'<div class="empty" style="padding:30px 0"><span class="empty-icon" style="font-size:32px">📊</span><p class="tm">No data yet</p></div>'}`;
}

// ── SETTINGS ─────────────────────────────────────────────────
function renderSettings() {
  document.getElementById('set-currency').value=D.settings.currency;
  document.getElementById('set-weekstart').value=D.settings.weekStart;
  applyTheme();
  const raw=localStorage.getItem(SK)||'';
  const kb=(new Blob([raw]).size/1024).toFixed(2);
  document.getElementById('storage-info').innerHTML=`
    <div class="df jb mb8"><span class="fs14 tm">Used</span><span class="fw7">${kb} KB</span></div>
    <div class="prog-wrap" style="height:8px;"><div class="prog-fill" style="width:${Math.min(100,kb/5000*100)}%;height:8px;background:var(--gold)"></div></div>
    <div class="fs12 tm mt8">${kb} KB of ~5,000 KB</div>`;
}

function saveSetting(k,v) {
  D.settings[k]=v; saveD(); toast('Setting saved','i');
  if (k==='currency') updateSidebarBalance();
}

function updateSidebarBalance() {
  const m=thisM(),y=thisY();
  const bal=mInc(m,y)-mExp(m,y);
  const el=document.getElementById('sidebar-balance');
  if (el) el.textContent=cur(bal);
}

function confirmReset() {
  showConfirm('Reset All Data','This will permanently delete ALL your data. This action cannot be undone!',()=>{
    D=JSON.parse(JSON.stringify(DFLT)); saveD(); renderPage(curPage);
    toast('All data has been reset','i');
  });
}

// ── EXPORT/IMPORT ─────────────────────────────────────────────
function exportJSON() {
  const blob=new Blob([JSON.stringify(D,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`moneypilot-${today()}.json`;
  a.click(); toast('Data exported!','s');
}
function exportCSV() {
  const rows=[['Date','Time','Session','Category','Description','Amount','Method','Notes']];
  D.expenses.forEach(e=>rows.push([e.date,e.time,e.session,e.category,e.description,e.amount,e.method,e.notes]));
  const csv=rows.map(r=>r.map(c=>`"${(c||'').toString().replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob=new Blob([csv],{type:'text/csv'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download=`moneypilot-expenses-${today()}.csv`; a.click();
  toast('CSV exported!','s');
}
function importJSON(ev) {
  const f=ev.target.files[0]; if (!f) return;
  const r=new FileReader();
  r.onload=e=>{
    try {
      const imp=JSON.parse(e.target.result);
      if (!imp.expenses&&!imp.income) throw new Error();
      D=imp; saveD(); applyTheme(); renderPage(curPage);
      toast('Data imported!','s');
    } catch { toast('Invalid JSON file','e'); }
  };
  r.readAsText(f); ev.target.value='';
}

// ── INIT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', ()=>{
  loadD(); applyTheme();

  document.getElementById('topbar-date').textContent =
    new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});

  // Sidebar nav
  document.querySelectorAll('.nav-item').forEach(n=>{
    n.addEventListener('click',()=>navigate(n.dataset.page));
  });

  // Mobile sidebar
  const sidebarEl=document.getElementById('sidebar');
  const overlayEl=document.getElementById('sidebar-overlay');
  document.getElementById('sidebar-toggle').addEventListener('click',()=>{
    sidebarEl.classList.toggle('open');
    overlayEl.classList.toggle('on');
  });
  overlayEl.addEventListener('click',closeSidebar);

  // Quick add
  document.getElementById('quick-add-btn').addEventListener('click', openExpModal);
  document.getElementById('tl-add-btn').addEventListener('click', openExpModal);
  document.getElementById('week-add-btn').addEventListener('click', openWeekModal);
  document.getElementById('inc-add-btn').addEventListener('click', openIncModal);
  document.getElementById('goal-add-btn').addEventListener('click', openGoalModal);

  // Timeline filter
  document.getElementById('tl-date-filter').addEventListener('change', renderTimeline);

  renderDashboard();
});
