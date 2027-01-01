(() => {
'use strict';

// ---- Plan: dates, focus titles and the three cards for each day ----
const START = new Date(2026, 11, 29), END = new Date(2027, 0, 31);
const LAST_ACTIVE = '2027-01-31'; // later days show on the calendar but cannot be opened yet
const SERIES = [
  {id:'newyear', name:'Creating 2027', from:'2026-12-29', to:'2026-12-31',
   verse:'Thou shalt also decree a thing, and it shall be established unto thee: and the light shall shine upon thy ways.', ref:'Job 22:28 (KJV)'},
  {id:'firstfruit', name:'First fruit', from:'2027-01-01', to:'2027-01-01', greet:'Happy New Year',
   blurb:'The first of everything belongs to God.'},
  {id:'love', name:'The love of God', from:'2027-01-02', to:'2027-01-11',
   blurb:'Knowing how God loves you, and living from that love.'},
  {id:'newcreation', name:'New creation in Christ Jesus', from:'2027-01-12', to:'2027-01-21',
   blurb:'Who you are now that you are in Christ.'},
  {id:'faith', name:'Walking in faith', from:'2027-01-22', to:'2027-01-28',
   blurb:'What faith is and why we walk by it.'},
  {id:'works', name:'Faith without works is dead', from:'2027-01-29', to:'2027-01-31',
   blurb:'Putting your faith to work.'}
];
const ART = {
  book:'<path d="M26 16c-4.500-3.200-10-4.500-17-4.500v26c7 0 12.500 1.300 17 4.500 4.500-3.200 10-4.500 17-4.500v-26c-7 0-12.500 1.300-17 4.500z"/><path d="M26 16v26"/><path d="M14 19c3 .200 5.500.800 7.500 1.800M14 25c3 .200 5.500.800 7.500 1.800"/>',
  sunrise:'<path d="M6 36h40"/><path d="M15 36a11 11 0 0 1 22 0"/><path d="M26 12v6M11.500 19.500l4.200 4.200M40.500 19.500l-4.200 4.200"/><path d="M16 43h20"/>',
  listen:'<path d="M10 32v-5a16 16 0 0 1 32 0v5"/><rect x="8" y="30" width="8" height="13" rx="3.500"/><rect x="36" y="30" width="8" height="13" rx="3.500"/>',
  page:'<rect x="13" y="8" width="26" height="36" rx="4"/><path d="M19 18h14M19 25h14M19 32h8"/>',
  candle:'<path d="M26 7c3.500 4.500 5 7 5 9.500a5 5 0 0 1-10 0c0-2.500 1.500-5 5-9.500z"/><rect x="20" y="25" width="12" height="18" rx="2.500"/><path d="M14 43h24"/>'
};
const TASKS = {
  newyear: [
    {id:'quiet', t:'Quiet time', s:'Be still before God', art:'book'},
    {id:'speak', t:'Speak into your day', s:'Prophesy into the year ahead', art:'sunrise'},
    {id:'sermon', t:'Listen to the sermon', s:'Today\u2019s message', art:'listen', heading:'Summary'}
  ],
  daily: [
    {id:'quiet', t:'Quiet time', s:'Be still before God', art:'book'},
    {id:'scripture', t:'Read the scripture', s:'Today\u2019s passage', art:'page'},
    {id:'pray', t:'Pray', s:'Today\u2019s prayer direction', art:'candle'}
  ]
};
const TASK_IDS = ['quiet', 'speak', 'sermon', 'scripture', 'pray'];
// ---- End of plan ----

const VERSION = 4, UPDATE_NOTE = 'Meno was just updated.'; // raise VERSION here and in version.json with each release
const cfg = window.APP_CONFIG || {};
const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.SUPABASE_URL || '') && !/YOUR-/.test(cfg.SUPABASE_URL) && (cfg.SUPABASE_KEY || '').length > 20;
const sb = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY) : null;

const pad = n => String(n).padStart(2, '0');
const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (d, o) => d.toLocaleDateString('en-US', o);
const days = [], byKey = {};
for (let d = new Date(START), n = 1; d <= END; d.setDate(d.getDate() + 1), n++) {
  const key = keyOf(d), s = SERIES.find(x => key >= x.from && key <= x.to);
  byKey[key] = {key, date: new Date(d), n, s}; days.push(byKey[key]);
}
const tasksFor = day => TASKS.newyear; // every day uses the same three cards for now

// ---- State ----
let booted = false, user = null, admin = false, store = {}, content = {}, msg = '';
let signStep = 'email', signEmail = '', busy = false;
let wantSignin = false, anonTried = false, anonFailed = false;
let adminRows = null, adminDay = null;
const todayKey = keyOf(new Date());
let selected = todayKey < days[0].key ? days[0].key : todayKey > LAST_ACTIVE ? LAST_ACTIVE : todayKey;
let view = 'today', item = null, speaking = false;
const app = document.getElementById('app'), root = document.documentElement;
const isAdmin = () => !!(user && admin); // decided by the database, so the admin's email is never in this public code
const doneCount = day => tasksFor(day).filter(t => store[day.key] && store[day.key][t.id]).length;
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
try { const th = localStorage.getItem('quiet-time-theme'); if (th === 'dark' || th === 'light') root.dataset.theme = th; } catch (e) {}

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.200 3.200L13 4.800"/></svg>';
const BACK = '<button type="button" class="back" id="back"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.500L5.500 8l4.500 4.500"/></svg>Back</button>';
const SUN = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.500"/><path d="M9 1.500v2M9 14.500v2M1.500 9h2M14.500 9h2M3.700 3.700l1.400 1.400M12.900 12.900l1.400 1.400M3.700 14.300l1.400-1.400M12.900 5.100l1.400-1.400"/></svg>';
const MOON = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M15 10.500A6.500 6.500 0 1 1 7.500 3a5 5 0 0 0 7.500 7.500z"/></svg>';
const CAL = '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2.5" y="3.5" width="13" height="12" rx="2.5"/><path d="M2.5 7.5h13M6 2v3M12 2v3"/></svg>';
const BELL = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 12.5V8a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5H3z"/><path d="M7.5 16h3"/></svg>';
const artSvg = name => '<svg class="art" viewBox="0 0 52 52" aria-hidden="true">' + ART[name] + '</svg>';
const note = () => msg ? '<p class="msg" role="status">' + esc(msg) + '</p>' : '';
const paras = text => String(text || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
// Content formatting: "# Title", "> Reference" then the verse on the next lines,
// and [[words|Reference|verse]] for words that show a scripture on hover or tap.
const REF = /\[\[([^|\]]+)\|([^|\]]+)\|([^\]]+)\]\]/g;
const plain = text => String(text || '').replace(REF, '$1').replace(/^[#>] /gm, '');
const rich = text => esc(text).replace(REF, (m, words, ref, verse) => '<span class="ref" tabindex="0" role="button" data-ref="' + ref + '" data-verse="' + verse + '">' + words + '</span>');
const block = p => p.startsWith('# ') ? '<h2>' + esc(p.slice(2)) + '</h2>'
  : p.startsWith('> ') ? '<blockquote><cite>' + esc(p.slice(2).split('\n')[0]) + '</cite>' + esc(p.slice(2).split('\n').slice(1).join('\n')) + '</blockquote>'
  : '<p>' + rich(p) + '</p>';

// ---- Screens ----
function renderSetup() {
  app.innerHTML = '<section class="sign">' + artSvg('book') + '<div><h1>Meno</h1></div>' +
    '<p>This app is not connected yet. Add the Supabase project URL and publishable key to config.js, then push.</p></section>';
}

function renderSignin() {
  let h = '<section class="sign">' + artSvg('book') + '<div><h1>Meno</h1></div>';
  if (signStep === 'email') {
    h += '<p>Admin sign-in. Everyone else can use Meno without signing in.</p><form id="f-pass"><label class="eyebrow" for="email">Email</label>' +
      '<input id="email" type="email" inputmode="email" autocomplete="username" required value="' + esc(signEmail) + '">' +
      '<label class="eyebrow" for="password">Password</label><input id="password" type="password" autocomplete="current-password" required>' +
      '<button class="primary" type="submit"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Signing in\u2026' : 'Sign in') + '</button></form>' +
      '<button type="button" class="link" id="by-email">Email me a sign-in link instead</button>';
  } else {
    h += '<p>We sent an email to ' + esc(signEmail) + '. Open the link in it on this device. If the email shows a code, enter it here.</p><form id="f-code"><label class="eyebrow" for="code">Code</label>' +
      '<input id="code" inputmode="numeric" autocomplete="one-time-code" required>' +
      '<button class="primary" type="submit"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Checking\u2026' : 'Sign in') + '</button></form>' +
      '<button type="button" class="link" id="restart">Use a different email</button>';
  }
  app.innerHTML = h + (user ? '<button type="button" class="link" id="nosign">Back to the app</button>' : '') + note() + '</section>';
}

function renderToday() {
  const day = byKey[selected], tasks = tasksFor(day), s = day.s, c = (content[day.key] || {}).focus || {};
  let h = '<div class="bar"><span class="brand">Meno</span><span class="tools"><button type="button" class="themebtn' + (pushOn ? ' on' : '') + '" id="bell" aria-label="' + (pushOn ? 'Reminders are on' : 'Turn on reminders') + '">' + BELL + '</button><button type="button" class="themebtn" id="cal" aria-label="Open calendar">' + CAL + '</button><button type="button" class="themebtn" id="theme" aria-label="Switch to ' + (isDark() ? 'light' : 'dark') + ' mode">' + (isDark() ? SUN : MOON) + '</button></span></div><div class="top"><button type="button" class="date" id="date" aria-label="' + fmt(day.date, {weekday:'long', month:'long', day:'numeric'}) + '. Open calendar">' +
    '<div class="eyebrow">' + fmt(day.date, {weekday:'long'}) + '</div><h1>' + fmt(day.date, {month:'long', day:'numeric'}) +
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 6l4.500 4.500L12.500 6"/></svg></h1>' +
    (isAdmin() ? '<div class="mine">Only you see this \u00b7 Day ' + day.n + ' of ' + days.length + '</div>' : '') + '</button></div>';
  if (day.date.getMonth() === 0) h += '<div class="chip"><i></i>Fasting today</div>';
  const body = (c.body || '').trim();
  h += '<section class="focus">' + (s.greet ? '<div class="greet">' + s.greet + '</div>' : '') +
    '<div class="eyebrow accent">Today\u2019s focus</div><h2>' + esc((c.title || '').trim() || s.name) + '</h2>' +
    (body ? '<p>' + esc(body) + '</p>' : s.verse ? '<p>' + s.verse + '<cite>' + s.ref + '</cite></p>' : '<p>' + s.blurb + '</p>') + '</section>';
  h += '<div class="cards">' + tasks.map(t => {
    const on = !!(store[day.key] && store[day.key][t.id]);
    return '<button type="button" class="card' + (on ? ' done' : '') + '" data-open="' + t.id + '" aria-label="' + t.t + (on ? ', done' : '') + '">' +
      artSvg(t.art) + '<span class="txt"><span class="t">' + t.t + '</span><span class="s">' + t.s + '</span></span>' +
      '<span class="tick">' + CHECK + '</span></button>';
  }).join('') + '</div>' + note();
  const at = days.indexOf(day);
  h += '<nav class="daynav" aria-label="Other days"><button type="button" class="link" id="prev"' + (at === 0 ? ' disabled' : '') + '>\u2039 Previous day</button>' +
    (byKey[todayKey] && todayKey <= LAST_ACTIVE && selected !== todayKey ? '<button type="button" class="link" id="totoday">Today</button>' : '') +
    '<button type="button" class="link" id="next"' + (at === days.length - 1 || days[at + 1].key > LAST_ACTIVE ? ' disabled' : '') + '>Next day \u203a</button></nav>';
  app.innerHTML = h;
}

function renderItem() {
  const day = byKey[selected], t = tasksFor(day).find(x => x.id === item);
  if (!t) { view = 'today'; return renderToday(); }
  const c = (content[day.key] || {})[t.id] || {}, ps = paras(c.body), on = !!(store[day.key] && store[day.key][t.id]);
  const link = /^https:\/\//i.test((c.link || '').trim()) ? c.link.trim() : '';
  const canSpeak = !!c.audio;
  app.innerHTML = BACK + '<section class="item">' + artSvg(t.art) +
    '<div><div class="eyebrow">' + esc(day.s.name) + '</div><h1>' + t.t + '</h1></div>' +
    (link || canSpeak ? '<div class="actions">' +
      (link ? '<a class="listen alt" href="' + esc(link) + '" target="_blank" rel="noopener">Open the sermon</a>' : '') +
      (canSpeak ? '<button type="button" class="listen" id="listen" data-label="' + (t.heading ? 'Listen to summary' : 'Listen') + '"><svg viewBox="0 0 16 16" aria-hidden="true"></svg><span></span></button>' : '') + '</div>' : '') +
    '<div class="read">' + (t.heading && ps.length ? '<h3>' + t.heading + '</h3>' : '') +
      (ps.length ? ps.map(block).join('') : link ? '' : '<p class="soon">Today\u2019s content is on its way.</p>') + '</div>' +
    '<button type="button" class="donebtn' + (on ? ' done' : '') + '" id="done" aria-pressed="' + on + '">' + (on ? 'Done' : 'Mark as done') + '</button>' + note() + '</section>';
  listenLabel();
  if (c.audio) fetchAudio(c.audio).catch(() => {});
}

function renderMonth() {
  let h = BACK + '<div class="months">';
  [[2026, 11], [2027, 0]].forEach(([y, m]) => {
    const first = new Date(y, m, 1), len = new Date(y, m + 1, 0).getDate(), cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(null);
    for (let d = 1; d <= len; d++) cells.push(new Date(y, m, d));
    while (cells.length % 7) cells.push(null);
    let rows = '';
    for (let i = 0; i < cells.length; i += 7) {
      const week = cells.slice(i, i + 7);
      if (!week.some(c => c && byKey[keyOf(c)])) continue;
      rows += week.map(c => {
        if (!c) return '<span></span>';
        const k = keyOf(c), day = byKey[k];
        if (!day || k > LAST_ACTIVE) return '<span class="cell off"><span class="n">' + c.getDate() + '</span></span>';
        return '<button type="button" class="cell' + (k === selected ? ' sel' : '') + (k === todayKey ? ' today' : '') +
          (doneCount(day) === tasksFor(day).length ? ' full' : '') + '" data-day="' + k + '" aria-label="' +
          fmt(c, {weekday:'long', month:'long', day:'numeric'}) + '"><span class="n">' + c.getDate() + '</span></button>';
      }).join('');
    }
    h += '<section class="month"><h2>' + fmt(first, {month:'long', year:'numeric'}) + '</h2><div class="grid">' +
      ['S','M','T','W','T','F','S'].map(w => '<span class="wd">' + w + '</span>').join('') + rows + '</div></section>';
  });
  h += '</div><div class="foot">' + (user.email ? '<span>Signed in as ' + esc(user.email) + '</span>' : '') + '<div class="row">' +
    (isAdmin() ? '<button type="button" class="link" id="to-admin">Admin</button>' : '') +
    (user.email ? '<button type="button" class="link" id="signout">Sign out</button>' : '<button type="button" class="link" id="signin">Admin sign in</button>') + '</div></div>';
  app.innerHTML = h;
}

function renderAdmin() {
  if (!isAdmin()) { view = 'today'; return renderToday(); }
  const due = days.filter(d => d.key <= todayKey).length;
  let people = '<p class="msg">Loading\u2026</p>';
  if (adminRows) {
    const by = {};
    adminRows.forEach(r => { const p = by[r.email] = by[r.email] || {}; (p[r.day] = p[r.day] || new Set()).add(r.task); });
    const names = Object.keys(by).sort();
    people = names.length ? '<div class="people">' + names.map(e => {
      const full = Object.keys(by[e]).filter(k => byKey[k] && tasksFor(byKey[k]).every(t => by[e][k].has(t.id))).length;
      return '<div class="person"><b>' + esc(e) + '</b><span>' + full + ' of ' + due + ' days complete</span></div>';
    }).join('') + '</div>' : '<p class="msg">No one has marked anything done yet.</p>';
  }
  const day = byKey[adminDay] || byKey[selected], dc = content[day.key] || {}, f = dc.focus || {};
  let form = '<form id="f-content"><label class="eyebrow" for="adm-day">Day</label><select id="adm-day">' +
    days.map(d => '<option value="' + d.key + '"' + (d.key === day.key ? ' selected' : '') + '>' + fmt(d.date, {weekday:'short', month:'short', day:'numeric'}) + ' \u00b7 ' + esc(d.s.name) + '</option>').join('') + '</select>' +
    '<label class="eyebrow" for="adm-focus-title">Focus title</label><input id="adm-focus-title" value="' + esc(f.title) + '" placeholder="' + esc(day.s.name) + '">' +
    '<label class="eyebrow" for="adm-focus-body">Text under the title</label><textarea id="adm-focus-body">' + esc(f.body) + '</textarea>';
  tasksFor(day).forEach(t => {
    const c = dc[t.id] || {};
    if (t.id === 'sermon') form += '<label class="eyebrow" for="adm-link-sermon">Sermon link</label><input id="adm-link-sermon" type="url" inputmode="url" placeholder="https://" value="' + esc(c.link) + '">';
    form += '<label class="eyebrow" for="adm-body-' + t.id + '">' + t.t + (t.heading ? ' \u00b7 ' + t.heading.toLowerCase() : '') + '</label><textarea id="adm-body-' + t.id + '">' + esc(c.body) + '</textarea>';
  });
  form += '<button class="primary" type="submit"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Saving\u2026' : 'Save this day') + '</button></form>';
  app.innerHTML = BACK + '<section class="admin"><div><div class="eyebrow">Only you see this</div><h1>Admin</h1></div>' +
    '<section><h2>Progress</h2>' + people + '</section><section><h2>Content</h2><p class="hint">A blank line starts a new paragraph. Start a paragraph with # for a title, or with > and a reference, then the verse on the next lines. [[words|Reference|verse]] shows a scripture when the words are hovered or tapped.</p>' + form + '</section><section><h2>Audio</h2><p class="hint">Save the day\u2019s text first, then make its audio here. The first time takes a few minutes while the voice downloads, so do this on a computer and keep this page open.</p><button type="button" class="donebtn" id="make-audio">Make audio for this day</button><p class="hint" id="audio-status"></p><p class="hint">Or add your own recordings: choose audio files named with the day and the card, for example 2026-12-30-quiet.mp3.</p><label class="eyebrow" for="adm-audio">Audio files</label><input id="adm-audio" type="file" accept="audio/*" multiple></section><section><h2>Reminders</h2><p class="hint">Reminders go out at 8 a.m. Pacific, and again at 8 p.m. to anyone who has not ticked a card that day. Each person turns them on with the bell on the home screen.</p><button type="button" class="donebtn" id="test-push">Send a test to my devices</button>' + note() + '</section></section>';
}

function render() {
  if (!sb) return renderSetup();
  if (!booted) { app.innerHTML = ''; return; }
  if (wantSignin || (!user && anonFailed)) return renderSignin();
  if (!user) { app.innerHTML = ''; return; }
  ({month: renderMonth, item: renderItem, admin: renderAdmin}[view] || renderToday)();
}

// ---- Routing: every screen has its own address so Back works ----
const fromHash = () => {
  const h = location.hash.slice(1);
  return h === 'month' || h === 'admin' ? {view: h} : TASK_IDS.includes(h) ? {view: 'item', item: h} : {view: 'today'};
};
let player = null;
function stopSpeaking() { if (player) { player.pause(); player = null; } speaking = false; }
function go(v) {
  stopSpeaking(); hideTip(); msg = '';
  view = v;
  try { location.hash = v === 'item' ? '#' + item : '#' + v; } catch (e) {}
  if (v === 'admin') { adminDay = adminDay || selected; loadAdmin(); }
  render(); window.scrollTo(0, 0);
}
addEventListener('hashchange', () => {
  const r = fromHash();
  if (r.view === view && (r.view !== 'item' || r.item === item)) return;
  stopSpeaking(); msg = '';
  view = r.view; if (r.item) item = r.item;
  if (view === 'admin' && user) { adminDay = adminDay || selected; loadAdmin(); }
  render();
});

// ---- Listening: plays the recorded audio saved for the card (never the device's own voice) ----
const audioUrls = {}, audioLoads = {};
function fetchAudio(path) {
  return audioLoads[path] || (audioLoads[path] = sb.storage.from('audio').download(path).then(({data, error}) => {
    if (error) throw error;
    return audioUrls[path] = URL.createObjectURL(data);
  }).catch(e => { delete audioLoads[path]; throw e; }));
}
function listenLabel() {
  const b = document.getElementById('listen'); if (!b) return;
  b.querySelector('span').textContent = speaking ? 'Stop' : b.dataset.label;
  b.querySelector('svg').innerHTML = speaking ? '<rect x="3" y="3" width="10" height="10" rx="2"/>' : '<path d="M4 2.500v11l9.500-5.500z"/>';
}
async function toggleSpeak() {
  if (speaking) { stopSpeaking(); return listenLabel(); }
  const day = byKey[selected], c = (content[day.key] || {})[item] || {};
  if (!c.audio) return;
  const a = player = new Audio();
  a.onended = a.onerror = () => { if (player === a) { player = null; speaking = false; listenLabel(); } };
  speaking = true; msg = ''; listenLabel();
  try {
    if (!audioUrls[c.audio]) await fetchAudio(c.audio);
    if (player !== a) return;
    a.src = audioUrls[c.audio];
    await a.play();
  } catch (e) {
    if (player !== a) return;
    player = null; speaking = false;
    msg = 'The audio did not start. Tap Listen again.';
    if (view === 'item') renderItem();
  }
}

// ---- Data ----
async function load() {
  const [p, c, a] = await Promise.all([
    sb.from('progress').select('day,task').eq('user_id', user.id),
    sb.from('content').select('day,task,title,body,link,audio'),
    sb.rpc('is_admin')
  ]);
  admin = a.data === true;
  store = {}; (p.data || []).forEach(r => { (store[r.day] = store[r.day] || {})[r.task] = true; });
  content = {}; (c.data || []).forEach(r => { (content[r.day] = content[r.day] || {})[r.task] = r; });
  msg = p.error || c.error ? 'Could not load everything. Check your connection and reopen the app.' : '';
  lastLoad = Date.now();
  if (justUpdated && !msg) { justUpdated = false; msg = UPDATE_NOTE; }
  if (view === 'admin' && isAdmin()) loadAdmin();
  render();
  checkPush();
}
async function loadAdmin() {
  if (!isAdmin()) return;
  const {data, error} = await sb.from('progress').select('email,day,task');
  adminRows = data || [];
  if (error) msg = 'Could not load progress.';
  if (view === 'admin') renderAdmin();
}
async function toggleDone() {
  const day = selected, task = item, was = !!(store[day] && store[day][task]);
  (store[day] = store[day] || {})[task] = !was; msg = ''; renderItem();
  const again = document.getElementById('done'); if (again) again.focus({preventScroll: true});
  const q = was ? sb.from('progress').delete().eq('user_id', user.id).eq('day', day).eq('task', task)
                : sb.from('progress').upsert({user_id: user.id, day, task});
  const {error} = await q;
  if (error) { store[day][task] = was; msg = 'That did not save. Check your connection and try again.'; if (view === 'item') renderItem(); }
}
async function saveContent() {
  const day = byKey[adminDay] || byKey[selected], val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  const now = new Date().toISOString();
  const rows = [{day: day.key, task: 'focus', title: val('adm-focus-title') || null, body: val('adm-focus-body') || null, link: null, updated_at: now}]
    .concat(tasksFor(day).map(t => ({day: day.key, task: t.id, title: null, body: val('adm-body-' + t.id) || null, link: t.id === 'sermon' ? (val('adm-link-sermon') || null) : null, updated_at: now})));
  busy = true; const btn = app.querySelector('#f-content .primary'); if (btn) { btn.disabled = true; btn.textContent = 'Saving\u2026'; }
  const {error} = await sb.from('content').upsert(rows);
  busy = false;
  if (!error) { const old = content[day.key] || {}; content[day.key] = {}; rows.forEach(r => { content[day.key][r.task] = Object.assign({}, old[r.task], r); }); }
  msg = error ? 'That did not save: ' + error.message : 'Saved. It is live for ' + fmt(day.date, {month:'long', day:'numeric'}) + '.';
  if (view === 'admin') renderAdmin();
}

// ---- Scripture pop-up for highlighted words ----
const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.appendChild(tip);
let tipFor = null;
function showTip(el) {
  tipFor = el; tip.innerHTML = '<b>' + esc(el.dataset.ref) + '</b>' + esc(el.dataset.verse); tip.hidden = false;
  const r = el.getClientRects()[0] || el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + 'px';
  tip.style.top = (r.bottom + 8 + h > innerHeight ? Math.max(12, r.top - h - 8) : r.bottom + 8) + 'px';
}
function hideTip() { tipFor = null; tip.hidden = true; }
app.addEventListener('mouseover', e => { const el = e.target.closest('.ref'); if (el && el !== tipFor) showTip(el); });
app.addEventListener('mouseout', e => { if (e.target.closest('.ref')) hideTip(); });
app.addEventListener('focusin', e => { const el = e.target.closest('.ref'); if (el) showTip(el); });
app.addEventListener('focusout', hideTip);
addEventListener('scroll', hideTip, true);

// ---- Reminders: each person turns them on per device with the bell ----
const CANPUSH = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let pushOn = false;
const b64 = s => { const p = (s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(p), c => c.charCodeAt(0)); };
const saveSub = sub => { const j = sub.toJSON(); return sb.from('push_subs').upsert({endpoint: j.endpoint, user_id: user.id, p256dh: j.keys.p256dh, auth: j.keys.auth}); };
async function checkPush() {
  if (!CANPUSH || !user) return;
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    pushOn = !!sub && Notification.permission === 'granted';
    if (pushOn) saveSub(sub).then(() => {});
    if (view === 'today') renderToday();
  } catch (e) {}
}
async function enablePush() {
  if (pushOn) { msg = 'Reminders are on for this device.'; return renderToday(); }
  if (!CANPUSH) { msg = 'To get reminders, add Meno to your Home Screen, then open it from there and tap the bell.'; return renderToday(); }
  try {
    if (await Notification.requestPermission() !== 'granted') { msg = 'Notifications are turned off for Meno in this device\u2019s settings.'; return renderToday(); }
    const {data, error} = await sb.functions.invoke('remind', {body: {action: 'key'}});
    if (error || !data || !data.publicKey) throw error || new Error('no key');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(data.publicKey)});
    const r = await saveSub(sub);
    if (r.error) throw r.error;
    pushOn = true; msg = 'Reminders are on. You will get one at 8 a.m.';
  } catch (e) { msg = 'Reminders could not be turned on. Check your connection and tap the bell again.'; }
  if (view === 'today') renderToday();
}
async function testPush() {
  msg = 'Sending\u2026'; renderAdmin();
  const {data, error} = await sb.functions.invoke('remind', {body: {action: 'test'}});
  msg = error || !data ? 'The test could not be sent.' : data.devices ? 'Test sent to ' + data.sent + ' of your ' + data.devices + ' device' + (data.devices === 1 ? '' : 's') + '.' : 'Turn on reminders on this device first: go back and tap the bell.';
  if (view === 'admin') renderAdmin();
}

// Makes the Listen audio for every card of the chosen day that has text, in the admin's browser.
async function makeAudio() {
  const day = byKey[adminDay] || byKey[selected];
  const todo = tasksFor(day).filter(t => paras(((content[day.key] || {})[t.id] || {}).body).length);
  if (!todo.length) { msg = 'Save some text for this day first.'; return renderAdmin(); }
  const say = m => { const el = document.getElementById('audio-status'); if (el) el.textContent = m; };
  busy = true; msg = ''; let n = 0;
  try {
    say('Starting\u2026');
    const maker = await import('./audio-maker.js');
    for (const t of todo) {
      n++;
      const blob = await maker.make(content[day.key][t.id].body, m => say('Audio ' + n + ' of ' + todo.length + ', ' + t.t + ': ' + m + '\u2026'));
      const path = day.key + '/' + t.id + '.mp3';
      const up = await sb.storage.from('audio').upload(path, blob, {upsert: true, contentType: 'audio/mpeg', cacheControl: '300'});
      if (up.error) throw up.error;
      const row = await sb.from('content').upsert({day: day.key, task: t.id, audio: path, updated_at: new Date().toISOString()});
      if (row.error) throw row.error;
      content[day.key][t.id] = Object.assign({}, content[day.key][t.id], {audio: path});
      delete audioUrls[path]; delete audioLoads[path];
    }
    msg = 'Audio is ready for ' + n + ' card' + (n === 1 ? '' : 's') + ' on ' + fmt(day.date, {month: 'long', day: 'numeric'}) + '.';
  } catch (e) { msg = 'The audio could not be made: ' + (e && e.message || e); }
  busy = false;
  if (view === 'admin') renderAdmin();
}

async function uploadAudio(files) {
  const done = [], bad = [];
  msg = 'Uploading\u2026'; renderAdmin();
  for (const f of Array.from(files)) {
    const m = /^(\d{4}-\d{2}-\d{2})-(quiet|speak|sermon|scripture|pray)\.([a-z0-9]+)$/i.exec(f.name);
    if (!m || !byKey[m[1]]) { bad.push(f.name); continue; }
    const day = m[1], task = m[2].toLowerCase(), path = day + '/' + task + '.' + m[3].toLowerCase();
    const up = await sb.storage.from('audio').upload(path, f, {upsert: true, contentType: f.type || 'audio/mpeg'});
    const row = up.error ? up : await sb.from('content').upsert({day, task, audio: path, updated_at: new Date().toISOString()});
    if (row.error) { bad.push(f.name); continue; }
    content[day] = content[day] || {};
    content[day][task] = Object.assign({day, task}, content[day][task], {audio: path});
    delete audioUrls[path]; delete audioLoads[path]; done.push(f.name);
  }
  msg = (done.length ? done.length + ' audio file' + (done.length === 1 ? '' : 's') + ' added. ' : '') + (bad.length ? 'Not added: ' + bad.join(', ') + '. Check the file names and try again.' : '');
  if (view === 'admin') renderAdmin();
}

// ---- Events ----
async function sendLink() {
  busy = true; msg = ''; renderSignin();
  const {error} = await sb.auth.signInWithOtp({email: signEmail, options: {emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false}});
  busy = false; if (error) msg = 'The sign-in email could not be sent to that address. Use your password instead.'; else signStep = 'code';
  renderSignin();
}
app.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  if (e.target.id === 'f-pass') {
    signEmail = document.getElementById('email').value.trim(); const password = document.getElementById('password').value;
    busy = true; msg = ''; renderSignin();
    const {error} = await sb.auth.signInWithPassword({email: signEmail, password});
    busy = false; if (error) { msg = 'That email and password did not match. Check them and try again.'; renderSignin(); }
  } else if (e.target.id === 'f-code') {
    const token = document.getElementById('code').value.replace(/\s/g, ''); busy = true; msg = ''; renderSignin();
    const {error} = await sb.auth.verifyOtp({email: signEmail, token, type: 'email'});
    busy = false; if (error) { msg = 'That code did not work. Check it, or ask for a new one.'; renderSignin(); }
  } else if (e.target.id === 'f-content') saveContent();
});
app.addEventListener('change', e => { if (e.target.id === 'adm-day') { adminDay = e.target.value; msg = ''; renderAdmin(); } else if (e.target.id === 'adm-audio' && e.target.files.length) uploadAudio(e.target.files); });
app.addEventListener('click', e => {
  const hit = s => e.target.closest(s), open = hit('[data-open]'), dayBtn = hit('[data-day]');
  const refEl = hit('.ref');
  if (refEl) { showTip(refEl); return; }
  hideTip();
  if (open) { item = open.dataset.open; go('item'); }
  else if (hit('#theme')) {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('quiet-time-theme', root.dataset.theme); } catch (err) {}
    renderToday(); const tb = document.getElementById('theme'); if (tb) tb.focus({preventScroll: true});
  }
  else if (hit('#bell')) enablePush();
  else if (hit('#test-push')) testPush();
  else if (hit('#make-audio') && !busy) makeAudio();
  else if (hit('#listen')) toggleSpeak();
  else if (hit('#done')) toggleDone();
  else if (dayBtn) { selected = dayBtn.dataset.day; go('today'); }
  else if (hit('#back')) go(view === 'admin' ? 'month' : 'today');
  else if (hit('#date') || hit('#cal')) go('month');
  else if (hit('#prev') || hit('#next')) { const to = days[days.findIndex(d => d.key === selected) + (hit('#next') ? 1 : -1)]; if (to && to.key <= LAST_ACTIVE) { selected = to.key; go('today'); } }
  else if (hit('#totoday')) { selected = todayKey; go('today'); }
  else if (hit('#to-admin')) go('admin');
  else if (hit('#restart')) { signStep = 'email'; msg = ''; renderSignin(); }
  else if (hit('#by-email') && !busy) { const el = document.getElementById('email'); signEmail = el ? el.value.trim() : ''; if (signEmail) sendLink(); else { msg = 'Enter your email first.'; renderSignin(); } }
  else if (hit('#signout')) { anonTried = false; sb.auth.signOut(); }
  else if (hit('#signin')) { wantSignin = true; signStep = 'email'; msg = ''; render(); window.scrollTo(0, 0); }
  else if (hit('#nosign')) { wantSignin = false; msg = ''; render(); }
});

// ---- Updates: an installed copy refreshes itself and says so ----
let lastLoad = 0, justUpdated = false;
try {
  const seen = localStorage.getItem('meno-version'), returning = Object.keys(localStorage).some(k => k.indexOf('sb-') === 0);
  justUpdated = seen !== null ? Number(seen) < VERSION : returning;
  localStorage.setItem('meno-version', String(VERSION));
} catch (e) {}
async function checkVersion() {
  try {
    const j = await (await fetch('version.json?t=' + Date.now(), {cache: 'no-store'})).json();
    if (!j || !(j.v > VERSION)) return;
    let tried = null; try { tried = sessionStorage.getItem('meno-reload'); } catch (e) {}
    if (tried === String(j.v)) return;
    try { sessionStorage.setItem('meno-reload', String(j.v)); } catch (e) {}
    await Promise.all(['./', 'index.html', 'app.js', 'config.js'].map(u => fetch(u, {cache: 'reload'}).catch(() => {})));
    location.reload();
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkVersion();
  if (user && sb && Date.now() - lastLoad > 60000 && view !== 'admin' && !wantSignin && !speaking) load();
});
checkVersion();

// ---- Start ----
if (sb) {
  sb.auth.onAuthStateChange((_event, session) => {
    const u = session ? session.user : null, changed = (u && u.id) !== (user && user.id);
    booted = true;
    if (!u && !wantSignin && !anonTried) {
      // Nobody has to sign in: each device quietly gets its own identity so its ticks and reminders are saved.
      anonTried = true;
      setTimeout(() => sb.auth.signInAnonymously().then(({error}) => { if (error) { anonFailed = true; render(); } }), 0);
    }
    if (u) { wantSignin = false; anonFailed = false; }
    if (!changed) { if (!user) render(); return; }
    user = u; signStep = 'email'; busy = false; msg = '';
    if (user) { const r = fromHash(); view = r.view; if (r.item) item = r.item; render(); setTimeout(load, 0); }
    else { admin = false; store = {}; content = {}; adminRows = null; view = 'today'; render(); }
  });
}
render();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
