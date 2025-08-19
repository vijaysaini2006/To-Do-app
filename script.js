// To-Do (Pro): Due date, Reminders, Drag & Drop, CSV Export + localStorage
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const listEl = $('#list');
const inputEl = $('#taskInput');
const dueEl = $('#dueInput');
const remindToggle = $('#remindToggle');
const addBtn = $('#addBtn');
const countEl = $('#count');
const clearDoneBtn = $('#clearDone');
const filterBtns = $$('.chip');
const notifyBtn = $('#notifyBtn');
const exportBtn = $('#exportCsv');
const tpl = $('#itemTpl');

const STORE_KEY = 'todo_pro_v1';
let tasks = load();
let filter = 'all'; // all | active | done | due
let dragSrcId = null;

function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function load(){ try{ return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }catch(e){ return []; } }
function save(){ localStorage.setItem(STORE_KEY, JSON.stringify(tasks)); }

function addTask(title, dueISO=null, remind=false){
  if(!title.trim()) return;
  tasks.unshift({ id: uid(), title: title.trim(), done:false, created: Date.now(), updated: Date.now(), due: dueISO, remind, notified:false });
  save(); render();
}
function updateTask(id, patch){
  const i = tasks.findIndex(t=> t.id===id);
  if(i>-1){ tasks[i] = {...tasks[i], ...patch, updated: Date.now()}; save(); render(); }
}
function removeTask(id){
  const node = listEl.querySelector(`[data-id="${id}"]`);
  if(node){ node.classList.add('removing'); setTimeout(()=>{ tasks = tasks.filter(t=> t.id!==id); save(); render(); },180); }
  else { tasks = tasks.filter(t=> t.id!==id); save(); render(); }
}

function filtered(){
  if(filter==='active') return tasks.filter(t=> !t.done);
  if(filter==='done') return tasks.filter(t=> t.done);
  if(filter==='due') {
    const now = Date.now();
    const soon = now + 48*60*60*1000;
    return tasks.filter(t=> t.due && new Date(t.due).getTime() <= soon && !t.done);
  }
  return tasks;
}

function render(){
  listEl.innerHTML = '';
  const list = filtered();
  if(!list.length){
    listEl.innerHTML = `<div class="item" style="justify-content:center;color:#9fb3cc">No tasks</div>`;
  } else {
    for(const t of list) listEl.appendChild(renderItem(t));
  }
  const left = tasks.filter(t=> !t.done).length;
  countEl.textContent = `${tasks.length} item${tasks.length!==1?'s':''} • ${left} left`;
  filterBtns.forEach(b=>{
    b.classList.toggle('active', b.dataset.filter===filter);
    b.setAttribute('aria-selected', b.dataset.filter===filter ? 'true' : 'false');
  });
}

function renderItem(t){
  const node = tpl.content.cloneNode(true);
  const art = node.querySelector('.item');
  const text = node.querySelector('.text');
  const done = node.querySelector('.done');
  const editBtn = node.querySelector('.edit');
  const saveBtn = node.querySelector('.save');
  const delBtn = node.querySelector('.del');
  const created = node.querySelector('.created');
  const badgeDue = node.querySelector('.badge.due');
  const badgeBell = node.querySelector('.badge.bell');
  const handle = node.querySelector('.drag-handle');

  art.dataset.id = t.id;
  art.draggable = true;
  text.textContent = t.title;
  done.checked = t.done;
  created.textContent = `Created: ${new Date(t.created).toLocaleString()}`;

  // due badge + visual hints
  if(t.due){
    const d = new Date(t.due);
    badgeDue.textContent = `Due: ${d.toLocaleString()}`;
    badgeDue.classList.remove('hidden');
    const ms = d.getTime() - Date.now();
    if(!t.done && ms < 0) art.classList.add('due-over');
    else if(!t.done && ms <= 24*60*60*1000) art.classList.add('due-soon');
  } else { badgeDue.classList.add('hidden'); }

  // reminder badge
  if(t.remind && t.due) badgeBell.classList.remove('hidden'); else badgeBell.classList.add('hidden');

  done.addEventListener('change', ()=> updateTask(t.id, {done: done.checked}));
  delBtn.addEventListener('click', ()=> removeTask(t.id));

  editBtn.addEventListener('click', ()=>{
    text.setAttribute('contenteditable','true'); text.focus();
    document.getSelection()?.collapse(text, text.childNodes.length);
    editBtn.classList.add('hidden'); saveBtn.classList.remove('hidden');
  });
  function saveEdit(){
    const newVal = text.textContent.trim();
    text.setAttribute('contenteditable','false');
    editBtn.classList.remove('hidden'); saveBtn.classList.add('hidden');
    if(newVal && newVal !== t.title) updateTask(t.id, {title:newVal});
    else render();
  }
  saveBtn.addEventListener('click', saveEdit);
  text.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); saveEdit(); } if(e.key==='Escape'){ e.preventDefault(); render(); } });
  text.addEventListener('blur', ()=> { if(text.getAttribute('contenteditable')==='true') saveEdit(); });

  // drag & drop
  art.addEventListener('dragstart', e=>{ dragSrcId = t.id; art.classList.add('dragging'); e.dataTransfer.effectAllowed='move'; });
  art.addEventListener('dragend', ()=> art.classList.remove('dragging'));
  art.addEventListener('dragover', e=>{ e.preventDefault(); e.dataTransfer.dropEffect='move'; });
  art.addEventListener('drop', e=>{
    e.preventDefault();
    const fromId = dragSrcId;
    const toId = t.id;
    if(!fromId || fromId===toId) return;
    const fromIdx = tasks.findIndex(x=> x.id===fromId);
    const toIdx = tasks.findIndex(x=> x.id===toId);
    const [moved] = tasks.splice(fromIdx,1);
    tasks.splice(toIdx,0,moved);
    save(); render();
  });

  // allow grabbing only on handle in some browsers
  handle.addEventListener('mousedown', ()=> art.draggable = true);

  return node;
}

/* Add task */
addBtn.addEventListener('click', ()=>{
  const title = inputEl.value;
  const dueISO = dueEl.value ? new Date(dueEl.value).toISOString() : null;
  const remind = !!remindToggle.checked && !!dueISO;
  addTask(title, dueISO, remind);
  inputEl.value=''; dueEl.value=''; remindToggle.checked=false;
});
inputEl.addEventListener('keydown', e=> { if(e.key==='Enter'){ addBtn.click(); } });

/* Clear completed */
clearDoneBtn.addEventListener('click', ()=>{
  if(!tasks.some(t=>t.done)) return;
  if(confirm('Clear all completed tasks?')){
    tasks = tasks.filter(t=> !t.done);
    save(); render();
  }
});

/* Filters */
filterBtns.forEach(btn=>{
  btn.addEventListener('click', ()=>{ filter = btn.dataset.filter; render(); });
});

/* Notifications */
notifyBtn.addEventListener('click', async ()=>{
  if(!('Notification' in window)) return alert('Notifications not supported in this browser.');
  if(Notification.permission === 'granted') return alert('Reminders already enabled.');
  const res = await Notification.requestPermission();
  if(res==='granted') alert('Reminders enabled! Keep this tab open for alerts.');
  else alert('Permission denied. I will use alerts as fallback.');
});

/* Reminder scheduler (tab must be open) */
setInterval(()=> {
  const now = Date.now();
  tasks.forEach(t=>{
    if(!t.remind || t.notified || t.done || !t.due) return;
    const when = new Date(t.due).getTime();
    if(when <= now){
      t.notified = true; save();
      const msg = `Time's up: "${t.title}"`;
      if('Notification' in window && Notification.permission==='granted'){
        new Notification('⏰ Reminder', { body: msg });
      } else {
        alert(msg);
      }
      render();
    }
  });
}, 15000); // check every 15s

/* CSV Export */
exportBtn.addEventListener('click', ()=>{
  const header = ['id','title','done','due','remind','created','updated'];
  const rows = tasks.map(t=> [
    t.id,
    escapeCsv(t.title),
    t.done ? 1 : 0,
    t.due || '',
    t.remind ? 1 : 0,
    new Date(t.created).toISOString(),
    new Date(t.updated).toISOString()
  ]);
  const csv = [header, ...rows].map(r=> r.join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `todo_export_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});
function escapeCsv(s){
  const needs = /[",\n]/.test(s);
  return needs ? `"${s.replace(/"/g,'""')}"` : s;
}

/* Seed demo for first time */
if(tasks.length===0){
  addTask('Finish portfolio section', new Date(Date.now()+3*60*60*1000).toISOString(), true);
  addTask('Email HR about internship', null, false);
  addTask('Practice JS array methods', new Date(Date.now()+36*60*60*1000).toISOString(), false);
}

/* Initial render */
render();
