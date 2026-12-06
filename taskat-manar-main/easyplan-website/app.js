/* =========================================================
   EasyPlan — simple project management
   Data is stored in SQLite via server.py (with localStorage fallback).
   ========================================================= */

const DB_KEY = 'easyplan_db';
const SESSION_KEY = 'easyplan_user';

/* ---------- small helpers ---------- */
const $ = (sel) => document.querySelector(sel);
const uid = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const money = (n) => Number(n).toLocaleString();

/* ---------- inline SVG icons (no emoji) ---------- */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  projects:  '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  tasks:     '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>',
  members:   '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  money:     '<rect x="2" y="5" width="20" height="15" rx="3"/><path d="M2 10h20"/><path d="M16 15h3"/>',
  chats:     '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  doc:       '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  lock:      '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  user:      '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/>',
  star:      '<polygon points="12 2 15 9 22 9 17 14 19 21 12 17 5 21 7 14 2 9 9 9"/>'
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------- data ---------- */
function seedDB() {
  return {
    company: { name: 'EasyPlan Demo Co.' },
    members: [
      { id: 'm1', name: 'Owner', email: 'owner@easyplan.com', password: '1234', role: 'owner' },
      { id: 'm2', name: 'Ahmed', email: 'ahmed@easyplan.com', password: '1234', role: 'staff' },
      { id: 'm3', name: 'Sara',  email: 'sara@easyplan.com',  password: '1234', role: 'staff' }
    ],
    projects: [
      { id: 'p1', name: 'Website Redesign', status: 'Active' },
      { id: 'p2', name: 'Mobile App', status: 'Active' }
    ],
    tasks: [
      { id: 't1', projectId: 'p1', assignedMemberId: 'm2', title: 'Design homepage', status: 'Doing', priority: 'High', dueDate: '2026-01-15', comments: [] },
      { id: 't2', projectId: 'p1', assignedMemberId: 'm3', title: 'Write website content', status: 'To Do', priority: 'Medium', dueDate: '2026-12-20', comments: [] },
      { id: 't3', projectId: 'p2', assignedMemberId: 'm2', title: 'Setup project repo', status: 'Done', priority: 'Low', dueDate: '2026-01-05', comments: [] }
    ],
    purchases: [
      { id: 'b1', projectId: 'p1', item: 'Stock photos', amount: 1000 },
      { id: 'b2', projectId: 'p2', item: 'Cloud hosting', amount: 300 }
    ],
    payments: [
      { id: 'pay1', purchaseId: 'b1', name: 'Initial deposit', amount: 600, date: '2026-01-10' }
    ],
    messages: [
      { id: 'msg1', channelId: 'group', senderId: 'm1', text: 'Welcome to the team group chat!', time: '2026-01-10T09:00:00.000Z' },
      { id: 'msg2', channelId: 'm1__m2', senderId: 'm1', text: 'Hi Ahmed, how is the homepage design going?', time: '2026-01-10T09:15:00.000Z' }
    ]
  };
}

function loadDB() {
  let raw = localStorage.getItem(DB_KEY);
  if (!raw) { raw = JSON.stringify(seedDB()); localStorage.setItem(DB_KEY, raw); }
  try { return JSON.parse(raw); } catch { return seedDB(); }
}
let db = loadDB();
const save = () => {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  if (location.protocol.startsWith('http')) {
    fetch('/api/db', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(db)
    }).catch((err) => console.error('Failed to save to database:', err));
  }
};

/* current logged-in user (email stored in session) */
let currentUser = null;
function restoreSession() {
  const email = sessionStorage.getItem(SESSION_KEY);
  if (email) currentUser = db.members.find((m) => m.email === email) || null;
}
restoreSession();

/* ---------- calculations ---------- */
const paidFor = (purchaseId) => db.payments
  .filter((p) => p.purchaseId === purchaseId)
  .reduce((s, p) => s + Number(p.amount), 0);
const remainingFor = (purchase) => Number(purchase.amount) - paidFor(purchase.id);
const totals = () => {
  const purchaseTotal = db.purchases.reduce((s, p) => s + Number(p.amount), 0);
  const paidTotal = db.payments.reduce((s, p) => s + Number(p.amount), 0);
  return { purchaseTotal, paidTotal, remaining: purchaseTotal - paidTotal };
};

/* ---------- routing ---------- */
const OWNER_ROUTES = ['dashboard', 'projects', 'tasks', 'members', 'money', 'chats'];
function route() {
  let r = location.hash.replace('#', '') || '';
  if (!r) r = currentUser.role === 'owner' ? 'dashboard' : 'tasks';
  return r;
}
function goDefault() {
  location.hash = currentUser.role === 'owner' ? '#dashboard' : '#tasks';
}

/* ---------- notification ---------- */
function notify(text, type = 'error') {
  const f = $('#flash');
  if (!f) return;
  f.textContent = text;
  f.className = 'flash ' + type;
  f.hidden = false;
}

/* =========================================================
   RENDER
   ========================================================= */
function render() {
  const app = $('#app');
  if (!currentUser) { app.innerHTML = loginView(); return; }
  const r = route();
  // access control: staff may use Tasks and Chats pages
  const allowed = currentUser.role === 'owner' ? OWNER_ROUTES.includes(r) : (r === 'tasks' || r === 'chats');
  app.innerHTML = shellView(allowed ? r : 'denied');
}

/* ---------- login ---------- */
function loginView() {
  return `
  <div class="login-wrap">
    <div class="login-card">
      <div class="login-head">
        <img class="login-logo" src="logo.svg" alt="EasyPlan" />
        <p>Simple project &amp; spending management</p>
      </div>
      <div class="login-body">
        <form data-form="login">
          <div class="field">
            <label>Email</label>
            <input type="email" name="email" placeholder="you@company.com" required />
          </div>
          <div class="field">
            <label>Password</label>
            <input type="password" name="password" placeholder="••••" required />
          </div>
          <div id="flash" class="flash error" hidden></div>
          <button class="btn block" type="submit">Log in</button>
        </form>
        <div class="hint">
          <p>Demo accounts (password: <b>1234</b>)</p>
          <div class="quick">
            <button type="button" data-action="quick" data-email="owner@easyplan.com">${icon('star')} Owner</button>
            <button type="button" data-action="quick" data-email="ahmed@easyplan.com">${icon('user')} Staff – Ahmed</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- shell ---------- */
function shellView(page) {
  const isOwner = currentUser.role === 'owner';
  const nav = isOwner ? [
    ['dashboard', 'dashboard', 'Dashboard'],
    ['projects', 'projects', 'Projects'],
    ['tasks', 'tasks', 'Tasks'],
    ['members', 'members', 'Members'],
    ['money', 'money', 'Money'],
    ['chats', 'chats', 'Chats']
  ] : [['tasks', 'tasks', 'My Tasks'], ['chats', 'chats', 'Chats']];

  const titles = { dashboard: 'Dashboard', projects: 'Projects', tasks: 'Tasks',
    members: 'Members', money: 'Money', chats: 'Chats', denied: 'Access Denied' };

  const active = page === 'denied' ? '' : page;
  let body = '';
  switch (page) {
    case 'dashboard': body = dashboardView(); break;
    case 'projects':  body = projectsView();  break;
    case 'tasks':     body = tasksView();     break;
    case 'members':   body = membersView();   break;
    case 'money':     body = moneyView();     break;
    case 'chats':     body = chatsView();     break;
    case 'denied':    body = deniedView();    break;
  }

  return `
  <div class="layout">
    <aside class="sidebar">
      <div class="brand"><img class="brand-logo" src="logo.svg" alt="EasyPlan" /><span>${esc(db.company.name)}</span></div>
      <nav class="nav">
        ${nav.map(([r, i, label]) => `
          <a href="#${r}" class="${active === r ? 'active' : ''}">
            ${icon(i)}<span>${label}</span>
          </a>`).join('')}
      </nav>
      <div class="side-foot">
        Signed in as <b>${esc(currentUser.name)}</b>
        <span class="badge-role">${currentUser.role}</span>
      </div>
    </aside>
    <div class="main">
      <div class="topbar">
        <h2>${titles[page]}</h2>
        <div class="user">
          <span>${esc(currentUser.email)}</span>
          <span class="badge-role">${currentUser.role}</span>
          <button class="btn light small" data-action="logout">Log out</button>
        </div>
      </div>
      <div class="content">
        <div id="flash" class="flash" hidden></div>
        ${body}
      </div>
    </div>
  </div>`;
}

/* ---------- dashboard (owner) ---------- */
function dashboardView() {
  const t = totals();
  const counts = {
    todo: db.tasks.filter((x) => x.status === 'To Do').length,
    doing: db.tasks.filter((x) => x.status === 'Doing').length,
    done: db.tasks.filter((x) => x.status === 'Done').length
  };
  // spending per project
  const perProject = db.projects.map((p) => {
    const sum = db.purchases.filter((b) => b.projectId === p.id)
      .reduce((s, b) => s + Number(b.amount), 0);
    return { name: p.name, sum };
  });
  const max = Math.max(1, ...perProject.map((x) => x.sum));

  const projectProgress = db.projects.map((p) => {
    const pt = db.tasks.filter((t) => t.projectId === p.id);
    const done = pt.filter((t) => t.status === 'Done').length;
    const pct = pt.length ? Math.round((done / pt.length) * 100) : 0;
    return { name: p.name, total: pt.length, done, pct };
  });

  const staffWorkload = db.members.filter((m) => m.role === 'staff').map((m) => {
    const mt = db.tasks.filter((t) => t.assignedMemberId === m.id);
    return {
      name: m.name,
      todo: mt.filter((t) => t.status === 'To Do').length,
      doing: mt.filter((t) => t.status === 'Doing').length,
      done: mt.filter((t) => t.status === 'Done').length
    };
  });

  return `
  <div class="page-head">
    <div><h2>Welcome, ${esc(currentUser.name)}</h2>
    <p>Here is a quick summary of your company.</p></div>
  </div>
  <div class="grid">
    <div class="card stat"><div class="num">${db.projects.length}</div><div class="label">Projects</div>
      <div class="sub">${db.members.filter(m => m.role === 'staff').length} staff members</div></div>
    <div class="card stat"><div class="num">${db.tasks.length}</div><div class="label">Tasks</div>
      <div class="sub"><span class="status todo">${counts.todo} To Do</span>
      <span class="status doing">${counts.doing} Doing</span>
      <span class="status done">${counts.done} Done</span></div></div>
    <div class="card stat"><div class="num">${money(t.purchaseTotal)}</div><div class="label">Purchase total</div>
      <div class="sub">${db.purchases.length} purchases</div></div>
    <div class="card stat"><div class="num positive">${money(t.paidTotal)}</div><div class="label">Paid</div>
      <div class="sub remaining">${money(t.remaining)} remaining</div></div>
  </div>
  <div class="card" style="margin-top:16px">
    <h3>Spending by project</h3>
    ${perProject.length ? perProject.map((p) => `
      <div class="bar-row">
        <div class="bar-label"><span>${esc(p.name)}</span><b>${money(p.sum)}</b></div>
        <div class="bar-track"><div class="bar-fill" style="width:${(p.sum / max) * 100}%"></div></div>
      </div>`).join('') : '<div class="empty">No projects yet.</div>'}
  </div>
  <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:16px">
    <div class="card">
      <h3>Project progress</h3>
      ${projectProgress.length ? projectProgress.map((p) => `
        <div class="bar-row">
          <div class="bar-label"><span>${esc(p.name)}</span><b>${p.done}/${p.total} (${p.pct}%)</b></div>
          <div class="bar-track"><div class="bar-fill" style="width:${p.pct}%"></div></div>
        </div>`).join('') : '<div class="empty">No projects yet.</div>'}
    </div>
    <div class="card">
      <h3>Staff workload</h3>
      ${staffWorkload.length ? staffWorkload.map((s) => `
        <div class="row" style="padding:8px 0;border-bottom:1px solid var(--border, #e2e8f0)">
          <span style="font-weight:500">${esc(s.name)}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="status todo">${s.todo} To Do</span>
            <span class="status doing">${s.doing} Doing</span>
            <span class="status done">${s.done} Done</span>
          </div>
        </div>`).join('') : '<div class="empty">No staff members yet.</div>'}
    </div>
  </div>`;
}

/* ---------- projects (owner) ---------- */
function projectsView() {
  const rows = db.projects.map((p) => {
    const pt = db.tasks.filter((t) => t.projectId === p.id);
    const taskCount = pt.length;
    const doneCount = pt.filter((t) => t.status === 'Done').length;
    const pct = taskCount ? Math.round((doneCount / taskCount) * 100) : 0;
    const spend = db.purchases.filter((b) => b.projectId === p.id)
      .reduce((s, b) => s + Number(b.amount), 0);
    return `<div class="item"><div class="row">
      <div><div class="title">${icon('projects')} ${esc(p.name)}</div>
        <div class="meta">${doneCount}/${taskCount} tasks done (${pct}%) · ${money(spend)} spent</div></div>
      <span class="status done">${esc(p.status)}</span>
    </div>
    <div class="bar-track" style="margin-top:10px"><div class="bar-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');

  return `
  <div class="page-head"><div><h2>Projects</h2><p>Create and view company projects.</p></div></div>
  <div class="grid" style="grid-template-columns:1fr 320px">
    <div class="list">${rows || '<div class="empty">No projects yet. Add your first one.</div>'}</div>
    <div class="card">
      <h3>New project</h3>
      <form data-form="add-project">
        <div class="field"><label>Project name</label><input name="name" required placeholder="e.g. Website Redesign" /></div>
        <button class="btn block" type="submit">Create project</button>
      </form>
    </div>
  </div>`;
}

/* ---------- tasks (owner + staff) ---------- */
let reviewingTaskId = null;
let openCommentsTaskId = null;
const taskFilter = { search: '', projectId: '', status: '', memberId: '' };

function addTaskActivity(task, text) {
  task.comments = task.comments || [];
  task.comments.push({
    id: uid('c'),
    authorId: currentUser.id,
    text,
    time: new Date().toISOString(),
    type: 'activity'
  });
}

function tasksView() {
  const isOwner = currentUser.role === 'owner';
  const today = new Date().toISOString().slice(0, 10);
  let tasks = isOwner ? db.tasks
    : db.tasks.filter((t) => t.assignedMemberId === currentUser.id);

  tasks = tasks.filter((t) => {
    if (taskFilter.search && !t.title.toLowerCase().includes(taskFilter.search.toLowerCase())) return false;
    if (taskFilter.projectId && t.projectId !== taskFilter.projectId) return false;
    if (taskFilter.status && t.status !== taskFilter.status) return false;
    if (isOwner && taskFilter.memberId && t.assignedMemberId !== taskFilter.memberId) return false;
    return true;
  });

  const statusSelect = (t) => `
    <select data-change="task-status" data-id="${t.id}" style="padding:7px 10px;border-radius:8px;border:1px solid var(--line)">
      ${['To Do', 'Doing', 'Done'].map((s) =>
        `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}
    </select>`;

  const rows = tasks.map((t) => {
    const project = db.projects.find((p) => p.id === t.projectId);
    const member = db.members.find((m) => m.id === t.assignedMemberId);
    const cls = t.status === 'Done' ? 'done' : t.status === 'Doing' ? 'doing' : 'todo';
    const canReview = isOwner && t.status === 'Done' && !t.reviewed;
    const isReviewing = reviewingTaskId === t.id;
    const priority = t.priority || 'Medium';
    const prioColor = priority === 'High' ? '#b91c1c' : priority === 'Low' ? '#475569' : '#b45309';
    const isOverdue = Boolean(t.dueDate && t.status !== 'Done' && t.dueDate < today);
    const comments = t.comments || [];
    const showComments = openCommentsTaskId === t.id;

    return `<div class="item"><div class="row">
      <div><div class="title">${esc(t.title)}
        <span style="font-size:11px;font-weight:600;color:${prioColor};margin-left:6px">[${esc(priority)}]</span>
        ${isOverdue ? `<span style="font-size:11px;font-weight:600;color:#fff;background:#dc2626;padding:1px 6px;border-radius:4px;margin-left:6px">Overdue</span>` : ''}
      </div>
        <div class="meta">${esc(project ? project.name : '—')} · Assigned to ${esc(member ? member.name : '—')}${t.dueDate ? ` · Due ${esc(t.dueDate)}` : ''}</div>
        ${t.declineReason && t.status !== 'Done' ? `<div class="meta" style="color:#b91c1c;margin-top:4px">Declined: ${esc(t.declineReason)}</div>` : ''}
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="status ${cls}">${esc(t.status)}</span>
        ${statusSelect(t)}
        <button type="button" class="btn light small" data-action="toggle-comments" data-id="${t.id}">Comments (${comments.length})</button>
        ${canReview ? `<button type="button" class="btn small" data-action="review-task" data-id="${t.id}">Review</button>` : ''}
        ${isOwner && t.status === 'Done' && t.reviewed ? `<span class="meta" style="color:#0f766e;font-weight:600">Accepted</span>` : ''}
      </div>
    </div>
    ${isReviewing ? `
      <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border, #e2e8f0);display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn small" data-action="accept-task" data-id="${t.id}">Accept</button>
        <form data-form="decline-task" style="display:flex;gap:8px;flex:1;min-width:220px">
          <input type="hidden" name="taskId" value="${t.id}" />
          <input type="text" name="reason" required placeholder="Reason for decline..." style="flex:1" />
          <button type="submit" class="btn light small" style="color:#b91c1c;border-color:#fecaca">Decline</button>
        </form>
        <button type="button" class="btn light small" data-action="cancel-review">Cancel</button>
      </div>` : ''}
    ${showComments ? `
      <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border, #e2e8f0)">
        <div style="font-size:12px;font-weight:600;margin-bottom:8px">Comments & Activity</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;max-height:180px;overflow-y:auto">
          ${comments.length ? comments.map((c) => {
            const author = db.members.find((m) => m.id === c.authorId);
            const timeStr = c.time ? new Date(c.time).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
            return `<div style="font-size:12px;padding:6px 8px;border-radius:6px;background:${c.type === 'activity' ? '#f8fafc' : '#f1f5f9'}">
              <span style="font-weight:600">${esc(author ? author.name : 'System')}</span>
              <span style="color:var(--muted);margin-left:6px">${esc(timeStr)}</span>
              <div style="margin-top:2px;${c.type === 'activity' ? 'font-style:italic;color:var(--muted)' : ''}">${esc(c.text)}</div>
            </div>`;
          }).join('') : '<div class="meta">No comments or activity yet.</div>'}
        </div>
        <form data-form="add-comment" style="display:flex;gap:8px">
          <input type="hidden" name="taskId" value="${t.id}" />
          <input type="text" name="text" required placeholder="Write a comment..." style="flex:1" autocomplete="off" />
          <button type="submit" class="btn small">Post</button>
        </form>
      </div>` : ''}
    </div>`;
  }).join('');

  const createForm = isOwner ? `
    <div class="card" style="margin-top:16px">
      <h3>Assign a new task</h3>
      <form data-form="add-task">
        <div class="field"><label>Task title</label><input name="title" required placeholder="e.g. Design logo" /></div>
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div class="field"><label>Project</label>
            <select name="projectId" required>${db.projects.map((p) =>
              `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
          <div class="field"><label>Assign to</label>
            <select name="memberId" required>${db.members.filter((m) => m.role === 'staff').map((m) =>
              `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
          <div class="field"><label>Priority</label>
            <select name="priority">
              <option value="Low">Low</option>
              <option value="Medium" selected>Medium</option>
              <option value="High">High</option>
            </select></div>
          <div class="field"><label>Due date</label>
            <input type="date" name="dueDate" /></div>
        </div>
        <button class="btn" type="submit">Add task</button>
      </form>
    </div>` : '';

  const filterBar = `
    <div class="card" style="margin-bottom:14px;padding:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" data-filter="search" value="${esc(taskFilter.search)}" placeholder="Search tasks..." style="flex:1;min-width:160px" />
      <select data-filter="projectId" style="min-width:140px">
        <option value="">All projects</option>
        ${db.projects.map((p) => `<option value="${p.id}" ${taskFilter.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
      </select>
      <select data-filter="status" style="min-width:120px">
        <option value="">All statuses</option>
        ${['To Do', 'Doing', 'Done'].map((s) => `<option value="${s}" ${taskFilter.status === s ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
      ${isOwner ? `
      <select data-filter="memberId" style="min-width:140px">
        <option value="">All staff</option>
        ${db.members.filter((m) => m.role === 'staff').map((m) => `<option value="${m.id}" ${taskFilter.memberId === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
      </select>` : ''}
    </div>`;

  return `
  <div class="page-head"><div><h2>${isOwner ? 'Tasks' : 'My Tasks'}</h2>
    <p>${isOwner ? 'Create tasks and assign them to staff.' : 'Update the status of tasks assigned to you.'}</p></div>
    ${isOwner ? `<div class="chips"><span class="chip">${db.tasks.filter(t=>t.status==='To Do').length} To Do</span>
      <span class="chip">${db.tasks.filter(t=>t.status==='Doing').length} Doing</span>
      <span class="chip">${db.tasks.filter(t=>t.status==='Done').length} Done</span></div>` : ''}
  </div>
  ${filterBar}
  <div class="list">${rows || '<div class="empty">No matching tasks found.</div>'}</div>
  ${createForm}`;
}

/* ---------- members (owner) ---------- */
function membersView() {
  const rows = db.members.map((m) => `
    <tr>
      <td>${esc(m.name)}</td>
      <td>${esc(m.email)}</td>
      <td><span class="status ${m.role === 'owner' ? 'done' : 'doing'}">${m.role}</span></td>
    </tr>`).join('');

  return `
  <div class="page-head"><div><h2>Members</h2><p>Invite staff to join your company.</p></div></div>
  <div class="grid" style="grid-template-columns:1fr 320px">
    <div class="card"><table>
      <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="card">
      <h3>Invite staff</h3>
      <form data-form="invite">
        <div class="field"><label>Name</label><input name="name" required placeholder="Staff name" /></div>
        <div class="field"><label>Email</label><input type="email" name="email" required placeholder="staff@company.com" /></div>
        <button class="btn block" type="submit">Send invitation</button>
      </form>
      <p style="font-size:12px;color:var(--muted);margin-top:10px">
        Demo: the invited staff can log in immediately with password <b>1234</b>.</p>
    </div>
  </div>`;
}

/* ---------- money (owner only) ---------- */
function moneyView() {
  const t = totals();
  const purchaseRows = db.purchases.map((b) => {
    const project = db.projects.find((p) => p.id === b.projectId);
    const paid = paidFor(b.id);
    const rem = remainingFor(b);
    const payments = db.payments.filter((p) => p.purchaseId === b.id);
    return `<div class="item">
      <div class="row">
        <div><div class="title">${icon('doc')} ${esc(b.item)}</div>
          <div class="meta">${esc(project ? project.name : '—')}</div></div>
        <div style="text-align:right">
          <div class="amount">${money(b.amount)}</div>
          <div class="meta">paid ${money(paid)} · <span class="remaining">${money(rem)} left</span></div>
        </div>
      </div>
      ${payments.length ? `<div style="margin-top:10px;font-size:12px;color:var(--muted)">
        Payments: ${payments.map((p) => `${p.name ? `${esc(p.name)}: ` : ''}${money(p.amount)} (${esc(p.date)})`).join(' · ')}</div>` : ''}
      <form data-form="add-payment" style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
        <input type="hidden" name="purchaseId" value="${b.id}" />
        <div class="field" style="margin:0;flex:1;min-width:140px"><label>Payment name</label>
          <input type="text" name="name" required placeholder="e.g. hosting" ${rem <= 0 ? 'disabled' : ''} /></div>
        <div class="field" style="margin:0;flex:1;min-width:120px"><label>Amount</label>
          <input type="number" name="amount" min="1" max="${rem}" step="1" required placeholder="0" ${rem <= 0 ? 'disabled' : ''} /></div>
        <button class="btn small" type="submit" ${rem <= 0 ? 'disabled' : ''}>Record payment</button>
      </form>
    </div>`;
  }).join('');

  return `
  <div class="page-head"><div><h2>Money</h2><p>Track purchases and payments (owner only).</p></div></div>
  <div class="grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:18px">
    <div class="card stat"><div class="num">${money(t.purchaseTotal)}</div><div class="label">Purchase total</div></div>
    <div class="card stat"><div class="num positive">${money(t.paidTotal)}</div><div class="label">Paid amount</div></div>
    <div class="card stat"><div class="num remaining">${money(t.remaining)}</div><div class="label">Remaining</div></div>
  </div>
  <div class="grid" style="grid-template-columns:1fr 320px">
    <div class="list">${purchaseRows || '<div class="empty">No purchases yet.</div>'}</div>
    <div class="card">
      <h3>Add purchase</h3>
      <form data-form="add-purchase">
        <div class="field"><label>Item</label><input name="item" required placeholder="e.g. Design software" /></div>
        <div class="field"><label>Project</label>
          <select name="projectId" required>${db.projects.map((p) =>
            `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Amount</label><input type="number" name="amount" min="1" step="1" required placeholder="0" /></div>
        <button class="btn block" type="submit">Add purchase</button>
      </form>
    </div>
  </div>`;
}

/* ---------- chats (all members) ---------- */
let activeChat = 'group'; // 'group' or memberId
const dmChannelId = (a, b) => [a, b].sort().join('__');

function chatsView() {
  db.messages = db.messages || [];
  const others = db.members.filter((m) => m.id !== currentUser.id);
  const selectedMember = activeChat === 'group' ? null : others.find((m) => m.id === activeChat);
  if (activeChat !== 'group' && !selectedMember) activeChat = 'group';

  const channelId = activeChat === 'group' ? 'group' : dmChannelId(currentUser.id, activeChat);
  const msgs = db.messages.filter((m) => m.channelId === channelId);

  const chatTitle = activeChat === 'group'
    ? 'Team Group Chat'
    : selectedMember.name;
  const chatSubtitle = activeChat === 'group'
    ? `All staff & admin (${db.members.length} members)`
    : `${selectedMember.role} · ${selectedMember.email}`;

  const msgHtml = msgs.length ? msgs.map((m) => {
    const sender = db.members.find((x) => x.id === m.senderId);
    const mine = m.senderId === currentUser.id;
    const timeStr = m.time ? new Date(m.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    return `<div style="display:flex;flex-direction:column;align-items:${mine ? 'flex-end' : 'flex-start'};margin-bottom:10px">
      <div style="font-size:11px;color:var(--muted);margin-bottom:3px">
        ${mine ? 'You' : esc(sender ? sender.name : 'Unknown')} · ${esc(timeStr)}
      </div>
      <div style="max-width:75%;padding:8px 12px;border-radius:10px;font-size:14px;line-height:1.4;
        background:${mine ? 'var(--primary, #0f766e)' : '#f1f5f9'};
        color:${mine ? '#fff' : 'inherit'}">${esc(m.text)}</div>
    </div>`;
  }).join('') : '<div class="empty" style="margin:auto">No messages yet. Say hello!</div>';

  return `
  <div class="page-head"><div><h2>Chats</h2><p>Direct messages and team group chat.</p></div></div>
  <div class="grid" style="grid-template-columns:260px 1fr;align-items:start">
    <div class="card" style="padding:12px">
      <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--muted);padding:4px 8px">Group</div>
      <button type="button" data-action="select-chat" data-chat="group"
        class="btn ${activeChat === 'group' ? '' : 'light'} block"
        style="justify-content:flex-start;text-align:left;margin-top:4px;margin-bottom:12px">
        Team Group Chat
      </button>
      <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--muted);padding:4px 8px">Direct Messages</div>
      <div style="display:flex;flex-direction:column;gap:4px;margin-top:4px">
        ${others.map((m) => `
          <button type="button" data-action="select-chat" data-chat="${m.id}"
            class="btn ${activeChat === m.id ? '' : 'light'} block"
            style="display:flex;justify-content:space-between;align-items:center;text-align:left">
            <span>${esc(m.name)}</span>
            <span class="badge-role" style="font-size:10px">${esc(m.role)}</span>
          </button>`).join('') || '<div class="meta" style="padding:8px">No other members yet.</div>'}
      </div>
    </div>
    <div class="card" style="display:flex;flex-direction:column;height:480px;padding:0;overflow:hidden">
      <div style="padding:14px 18px;border-bottom:1px solid var(--border, #e2e8f0)">
        <div style="font-weight:600">${esc(chatTitle)}</div>
        <div class="meta">${esc(chatSubtitle)}</div>
      </div>
      <div id="chat-messages" style="flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column">
        ${msgHtml}
      </div>
      <form data-form="send-message" style="padding:12px 16px;border-top:1px solid var(--border, #e2e8f0);display:flex;gap:8px">
        <input type="hidden" name="channelId" value="${esc(channelId)}" />
        <input type="text" name="text" required placeholder="Type a message..." style="flex:1" autocomplete="off" />
        <button class="btn small" type="submit">Send</button>
      </form>
    </div>
  </div>`;
}

/* ---------- access denied ---------- */
function deniedView() {
  return `<div class="card denied"><div class="lock">${icon('lock')}</div>
    <h2>Access denied</h2>
    <p style="color:var(--muted)">You do not have permission to view this page. Only the owner can see purchases and payments.</p>
    <a href="#tasks" class="btn" style="display:inline-block;margin-top:18px">Back to my tasks</a></div>`;
}

/* =========================================================
   EVENTS
   ========================================================= */
window.addEventListener('hashchange', render);

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const action = t.dataset.action;

  if (action === 'quick') {
    const form = document.querySelector('[data-form="login"]');
    form.email.value = t.dataset.email;
    form.password.value = '1234';
  }
  if (action === 'logout') {
    currentUser = null;
    sessionStorage.removeItem(SESSION_KEY);
    location.hash = '';
    render();
  }
  if (action === 'select-chat') {
    activeChat = t.dataset.chat;
    render();
    const box = document.getElementById('chat-messages');
    if (box) box.scrollTop = box.scrollHeight;
  }
  if (action === 'review-task') {
    reviewingTaskId = t.dataset.id;
    render();
  }
  if (action === 'cancel-review') {
    reviewingTaskId = null;
    render();
  }
  if (action === 'accept-task') {
    const task = db.tasks.find((x) => x.id === t.dataset.id);
    if (!task) return;
    task.reviewed = true;
    addTaskActivity(task, 'Accepted task');
    reviewingTaskId = null;
    save(); render();
    notify('Task accepted.', 'success');
  }
  if (action === 'toggle-comments') {
    openCommentsTaskId = openCommentsTaskId === t.dataset.id ? null : t.dataset.id;
    render();
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const type = form.dataset.form;
  // namedItem avoids collisions with built-in form methods like elements.item()
  const v = (name) => {
    const el = form.elements.namedItem(name);
    return el ? String(el.value).trim() : '';
  };

  /* --- login --- */
  if (type === 'login') {
    const member = db.members.find((m) => m.email.toLowerCase() === v('email').toLowerCase()
      && m.password === v('password'));
    if (!member) { notify('Wrong email or password.'); return; }
    currentUser = member;
    sessionStorage.setItem(SESSION_KEY, member.email);
    goDefault();
    render();
    return;
  }

  /* --- owner actions --- */
  if (type === 'add-project') {
    if (!v('name')) return;
    db.projects.push({ id: uid('p'), name: v('name'), status: 'Active' });
    save(); render(); return;
  }
  if (type === 'add-task') {
    if (!db.members.some(m => m.id === v('memberId') && m.role === 'staff')) {
      notify('Choose a staff member.'); return;
    }
    db.tasks.push({ id: uid('t'), projectId: v('projectId'),
      assignedMemberId: v('memberId'), title: v('title'), status: 'To Do',
      priority: v('priority') || 'Medium', dueDate: v('dueDate') || '', comments: [] });
    save(); render(); return;
  }
  if (type === 'invite') {
    if (db.members.some(m => m.email.toLowerCase() === v('email').toLowerCase())) {
      notify('A member with this email already exists.'); return;
    }
    db.members.push({ id: uid('m'), name: v('name'), email: v('email'),
      password: '1234', role: 'staff' });
    save(); render();
    notify('Invitation sent — staff can log in with password 1234.', 'success');
    return;
  }
  if (type === 'add-purchase') {
    const amount = Number(v('amount'));
    if (!(amount > 0)) { notify('Amount must be greater than 0.'); return; }
    db.purchases.push({ id: uid('b'), projectId: v('projectId'),
      item: v('item'), amount });
    save(); render(); return;
  }
  if (type === 'add-payment') {
    const purchase = db.purchases.find(b => b.id === v('purchaseId'));
    if (!purchase) return;
    const name = v('name');
    const amount = Number(v('amount'));
    const rem = remainingFor(purchase);
    if (!name) { notify('Payment name is required.'); return; }
    if (!(amount > 0)) { notify('Amount must be greater than 0.'); return; }
    if (amount > rem) { notify(`Payment cannot be more than the remaining ${money(rem)}.`); return; }
    db.payments.push({ id: uid('pay'), purchaseId: purchase.id, name, amount,
      date: new Date().toISOString().slice(0, 10) });
    save(); render();
    notify('Payment recorded.', 'success');
    return;
  }
  if (type === 'send-message') {
    const channelId = v('channelId');
    const text = v('text');
    if (!text) return;
    db.messages = db.messages || [];
    db.messages.push({
      id: uid('msg'),
      channelId,
      senderId: currentUser.id,
      text,
      time: new Date().toISOString()
    });
    save(); render();
    const box = document.getElementById('chat-messages');
    if (box) box.scrollTop = box.scrollHeight;
    return;
  }
  if (type === 'decline-task') {
    const task = db.tasks.find((x) => x.id === v('taskId'));
    const reason = v('reason');
    if (!task || !reason) return;
    task.status = 'To Do';
    task.declineReason = reason;
    task.reviewed = false;
    addTaskActivity(task, `Declined task: ${reason}`);
    reviewingTaskId = null;
    save(); render();
    notify('Task declined and re-assigned to staff.', 'success');
    return;
  }
  if (type === 'add-comment') {
    const task = db.tasks.find((x) => x.id === v('taskId'));
    const text = v('text');
    if (!task || !text) return;
    task.comments = task.comments || [];
    task.comments.push({
      id: uid('c'),
      authorId: currentUser.id,
      text,
      time: new Date().toISOString(),
      type: 'comment'
    });
    save(); render();
    return;
  }
});

/* staff may update status only on tasks assigned to them; owner on any task */
document.addEventListener('change', (e) => {
  const t = e.target.closest('[data-change="task-status"]');
  if (!t) return;
  const task = db.tasks.find(x => x.id === t.dataset.id);
  if (!task) return;
  if (currentUser.role !== 'owner' && task.assignedMemberId !== currentUser.id) {
    notify('You can only update tasks assigned to you.'); render(); return;
  }
  task.status = t.value;
  if (t.value !== 'Done') task.reviewed = false;
  addTaskActivity(task, `Changed status to ${t.value}`);
  save(); render();
  notify('Task status updated.', 'success');
});

document.addEventListener('input', (e) => {
  const f = e.target.closest('[data-filter]');
  if (!f || f.dataset.filter !== 'search') return;
  taskFilter.search = f.value;
  render();
  const el = document.querySelector('[data-filter="search"]');
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
});

document.addEventListener('change', (e) => {
  const f = e.target.closest('[data-filter]');
  if (!f || f.dataset.filter === 'search') return;
  taskFilter[f.dataset.filter] = f.value;
  render();
});

/* ---------- start ---------- */
async function startApp() {
  if (location.protocol.startsWith('http')) {
    try {
      const res = await fetch('/api/db', { cache: 'no-store' });
      if (res.ok) {
        db = await res.json();
        localStorage.setItem(DB_KEY, JSON.stringify(db));
        restoreSession();
      }
    } catch (err) {
      console.warn('Using localStorage fallback:', err);
    }
  }
  render();
}
startApp();
