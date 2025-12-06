// Simple expense tracker logic
const form = document.getElementById('expense-form');
const dateInput = document.getElementById('date');
const amountInput = document.getElementById('amount');
const descInput = document.getElementById('desc');
const catInput = document.getElementById('category');
const listEl = document.getElementById('expense-list');
const exportBtn = document.getElementById('export-csv');
const clearAllBtn = document.getElementById('clear-all');
const clearFormBtn = document.getElementById('clear-form');
const monthLabel = document.getElementById('month-label');
const monthlyTotalEl = document.getElementById('monthly-total');
const prevBtn = document.getElementById('prev-month');
const nextBtn = document.getElementById('next-month');
const canvas = document.getElementById('chart');
const ctx = canvas.getContext('2d');

const STORAGE_KEY = 'simple_expenses_v1';
let expenses = loadExpenses();

// current month being viewed (year,month)
let viewDate = new Date();
viewDate.setDate(1);

// initialize
dateInput.valueAsDate = new Date();
render();

form.addEventListener('submit', (e)=>{
  e.preventDefault();
  addExpense();
});
clearFormBtn.addEventListener('click', ()=>{ form.reset(); dateInput.valueAsDate = new Date(); });
exportBtn.addEventListener('click', exportCSV);
clearAllBtn.addEventListener('click', ()=>{ if(confirm('Clear all saved expenses?')){ expenses=[]; saveExpenses(); render(); }});
prevBtn.addEventListener('click', ()=>{ viewDate.setMonth(viewDate.getMonth()-1); render(); });
nextBtn.addEventListener('click', ()=>{ viewDate.setMonth(viewDate.getMonth()+1); render(); });

function loadExpenses(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw? JSON.parse(raw): [];
  }catch(e){ return []; }
}
function saveExpenses(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses)); }

// ⭐ NEW — ID generator YYYY-MM-DD-category
function generateId(date, category){
  let parts = date.split("-");
  let formatted = `${parts[0]}-${parts[1]}-${parts[2]}`; // already yyyy-mm-dd
  return `${formatted}-${category}`;
}

function addExpense(){
  const date = dateInput.value;
  const amt = parseFloat(amountInput.value);
  if(!date || !amt || isNaN(amt)) return alert('Please provide date and amount');

  const id = generateId(date, catInput.value); // ⭐ USE NEW ID FORMAT

  const item = { 
    id,
    date, 
    amount: amt, 
    desc: descInput.value||'', 
    category: catInput.value 
  };

  expenses.push(item);
  saveExpenses();
  form.reset(); 
  dateInput.valueAsDate = new Date();
  render();
}

function removeExpense(id){
  expenses = expenses.filter(e=>e.id!==id);
  saveExpenses();
  render();
}

function render(){
  renderList();
  renderSummary();
  renderChart();
}

function renderList(){
  const sorted = expenses.slice().sort((a,b)=> String(b.id).localeCompare(String(a.id)));
  listEl.innerHTML = '';
  if(sorted.length===0){ 
    listEl.innerHTML = '<div class="muted" style="padding:12px">No expenses yet.</div>'; 
    return;
  }
  for(const e of sorted){
    const d = new Date(e.date);
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = `
      <div>
        <div><strong>₹${e.amount.toFixed(2)}</strong> <span class="muted">— ${escapeHtml(e.desc)}</span></div>
        <div class="muted">${d.toLocaleDateString()} • ${escapeHtml(e.category)}</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="secondary" onclick="editExpense('${e.id}')">Edit</button>
        <button style="background:var(--danger);color:#fff;border:0;padding:8px;border-radius:8px" onclick="removeExpense('${e.id}')">Delete</button>
      </div>
    `;
    listEl.appendChild(el);
  }
}

function escapeHtml(s){ 
  return String(s||'').replace(/[&<>\"']/g, c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"
  }[c])); 
}

function editExpense(id){
  const e = expenses.find(x=>x.id===id);
  if(!e) return;
  dateInput.value = e.date;
  amountInput.value = e.amount;
  descInput.value = e.desc;
  catInput.value = e.category;
  removeExpense(id);
  window.scrollTo({top:0,behavior:'smooth'});
}

function renderSummary(){
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthName = viewDate.toLocaleString(undefined,{month:'long',year:'numeric'});
  monthLabel.textContent = monthName;

  const monthExpenses = expenses.filter(e=>{
    const d = new Date(e.date);
    return d.getFullYear()===year && d.getMonth()===month;
  });
  const total = monthExpenses.reduce((s,e)=>s+Number(e.amount),0);
  monthlyTotalEl.innerHTML = `<strong>₹${total.toFixed(2)}</strong>`;
}

function renderChart(){
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const days = new Date(year, month+1, 0).getDate();
  const daily = new Array(days).fill(0);

  for(const e of expenses){
    const d = new Date(e.date);
    if(d.getFullYear()===year && d.getMonth()===month){
      daily[d.getDate()-1] += Number(e.amount);
    }
  }
  drawBarChart(daily);
}

function drawBarChart(data){
  const w = canvas.width; const h = canvas.height; ctx.clearRect(0,0,w,h);
  const pad = 28; const chartW = w - pad*2; const chartH = h - pad*2;
  const max = Math.max(...data,1);
  const barW = chartW / data.length * 0.7;
  const gap = (chartW - (barW*data.length)) / Math.max(1,data.length-1);

  ctx.font = '12px Arial'; ctx.fillStyle = '#334155';
  ctx.textAlign = 'left'; ctx.fillText('Daily spend', pad, 16);

  for(let i=0;i<data.length;i++){
    const val = data[i];
    const x = pad + i*(barW+gap);
    const hBar = (val/max) * chartH;
    const y = h - pad - hBar;

    const grad = ctx.createLinearGradient(x,y,x,y+hBar);
    grad.addColorStop(0,'rgba(37,99,235,0.95)');
    grad.addColorStop(1,'rgba(59,130,246,0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, barW, hBar);

    ctx.fillStyle = '#475569'; ctx.font = '10px Arial'; ctx.textAlign = 'center';
    if(data.length<=15 || (i%Math.ceil(data.length/10)===0)){
      ctx.fillText(String(i+1), x + barW/2, h - pad + 12);
    }
  }

  ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'right'; ctx.font = '11px Arial';
  for(let t=0;t<=3;t++){
    const val = (max * t/3);
    const y = h - pad - (chartH * t/3);
    ctx.fillText('₹'+val.toFixed(0), pad-6, y+4);
    ctx.strokeStyle = 'rgba(15,23,42,0.06)';
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w-pad, y); ctx.stroke();
  }
}

function exportCSV(){
  if(!expenses.length) return alert('No data to export');
  const header = ['id','date','amount','description','category'];
  const rows = expenses.map(e=>[
    e.id,e.date,e.amount,`"${String(e.desc).replace(/"/g,'""')}"`,e.category
  ]);
  const csv = [header.join(','), ...rows.map(r=>r.join(','))].join('\n');
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); 
  a.href = url; 
  a.download = 'expenses.csv'; 
  a.click(); 
  URL.revokeObjectURL(url);
}

// expose inline onclicks
window.removeExpense = removeExpense;
window.editExpense = editExpense;
