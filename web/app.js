/* ══════════════════════════════════════════════════
   DSPL Automata Lab — Frontend Controller (full)
   ══════════════════════════════════════════════════ */

let sessionId = null, lastResult = null, activeTab = 'tokens';
const $ = id => document.getElementById(id);

/* ── VIEW ROUTER ─────────────────────────────────── */
const VIEWS = ['home', 'lab', 'learn', 'docs'];

function showView(name){
  if(!VIEWS.includes(name)) name = 'home';

  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + name);
  if(target) target.classList.add('active');

  document.querySelectorAll('.nav-link').forEach(a => {
    a.classList.toggle('active', a.dataset.view === name);
  });

  const nav = document.getElementById('mainNav');
  if(nav) nav.classList.remove('open');

  window.scrollTo({top:0, behavior:'instant'});
}

document.addEventListener('click', e => {
  const link = e.target.closest('[data-view]');
  if(!link) return;
  e.preventDefault();
  const v = link.dataset.view;
  showView(v);
  history.replaceState(null, '', '#' + v);
});

function initRouter(){
  const hash = (location.hash || '#home').slice(1);
  if(hash.startsWith('sec-')){
    showView('learn');
    setTimeout(() => {
      const el = document.getElementById(hash);
      if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
    }, 60);
    return;
  }
  showView(VIEWS.includes(hash) ? hash : 'home');
}

window.addEventListener('hashchange', () => {
  const hash = (location.hash || '#home').slice(1);
  if(hash.startsWith('sec-')){
    showView('learn');
    setTimeout(() => {
      const el = document.getElementById(hash);
      if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
    }, 60);
    return;
  }
  showView(VIEWS.includes(hash) ? hash : 'home');
});

window.addEventListener('DOMContentLoaded', initRouter);

document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('navToggle');
  const nav = document.getElementById('mainNav');
  if(toggle && nav){
    toggle.onclick = () => nav.classList.toggle('open');
  }
});

/* ── LEARN TOC: smooth scroll inside Learn view ──── */
document.querySelectorAll('.toc-link').forEach(link => {
  link.addEventListener('click', e => {
    const href = link.getAttribute('href') || '';
    if(!href.startsWith('#')) return;
    const el = document.getElementById(href.slice(1));
    if(!el) return;
    e.preventDefault();
    el.scrollIntoView({behavior:'smooth', block:'start'});
    history.replaceState(null, '', '#learn');
  });
});

/* ── EXAMPLE PROGRAM ─────────────────────────────── */
const example = `DATASET employees;

CLEAN {
    REMOVE_DUPLICATES;
    HANDLE_MISSING age USING MEDIAN;
}

TRANSFORM {
    NORMALIZE salary USING MINMAX;
}

VISUALIZE {
    HISTOGRAM salary;
    BAR department;
}`;

/* ── HELPERS ─────────────────────────────────────── */
function esc(v){
  return String(v ?? '').replace(/[&<>"']/g, c => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
  ));
}

function notice(msg, type=''){
  const n = $('notice');
  if(!n) return;
  n.textContent = msg;
  n.className = 'notice' + (type ? ' ' + type : '');
}

/* ── PIPELINE PROGRESS ───────────────────────────── */
function setPipeline(pct){
  const pctEl = $('pipePct');
  const fillEl = $('pipeFill');
  if(pctEl) pctEl.textContent = pct + '%';
  if(fillEl) fillEl.style.width = pct + '%';
  const step = Math.ceil(pct / 25) || 1;
  document.querySelectorAll('.rail-step').forEach(el => {
    if(el.classList.contains('rail-locked')) return;
    el.classList.toggle('active', Number(el.dataset.step) === Math.max(1, step));
  });
}

/* ── FILE UPLOAD ─────────────────────────────────── */
$('fileInput').onchange = async e => {
  const f = e.target.files[0];
  if(!f) return;
  $('fileName').textContent = f.name;
  notice('Uploading and profiling dataset…');
  const fd = new FormData();
  fd.append('file', f);
  try{
    const r = await fetch('/api/upload', {method:'POST', body: fd});
    const d = await r.json();
    if(!r.ok) throw Error(d.detail || 'Upload failed');
    sessionId = d.session_id;
    const prof = d.profile || {};
    $('results').classList.remove('hidden');
    renderProfile(prof);

    $('uploadMeta').innerHTML = `<div class="stat-row">
      <span class="chip">${prof.rows ?? 0} rows</span>
      <span class="chip">${prof.columns ?? 0} cols</span>
      <span class="chip">${prof.missing_cells ?? 0} missing</span>
    </div>`;

    // unlock the Formal Core rail step visually (still admin-gated on click)
    if($('railCore')) $('railCore').classList.remove('rail-locked');

    notice(`Dataset ready: ${d.filename}. Review the profile, then execute a DSPL program.`, 'ok');
    setPipeline(25);
  }catch(err){
    notice(err.message, 'error');
  }
};

/* ── DRAG & DROP ─────────────────────────────────── */
const drop = $('uploadDrop');
if(drop){
  ['dragover','dragenter'].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault(); drop.classList.add('drag');
  }));
  ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault(); drop.classList.remove('drag');
  }));
  drop.addEventListener('drop', e => {
    const f = e.dataTransfer.files[0];
    if(f){ $('fileInput').files = e.dataTransfer.files; $('fileInput').dispatchEvent(new Event('change')); }
  });
}

/* ── PROFILE RENDER (guarded) ────────────────────── */
function renderProfile(p){
  p = p || {};
  const mbc = p.missing_by_column || {};
  const statsEl = $('stats');
  if(statsEl){
    statsEl.innerHTML = [
      ['ROWS', p.rows ?? 0],
      ['COLUMNS', p.columns ?? 0],
      ['MISSING CELLS', p.missing_cells ?? 0],
      ['DUPLICATE ROWS', p.duplicate_rows ?? 0]
    ].map(x => `<div class="stat"><strong>${x[1]}</strong><span>${x[0]}</span></div>`).join('');
  }
  const qEl = $('quality');
  if(qEl){
    qEl.innerHTML =
      Object.entries(mbc).map(([c, n]) =>
        `<div class="quality-row"><span>${esc(c)}</span><b>${n}</b></div>`
      ).join('') +
      `<div class="quality-row"><span>Affected rows</span><b>${p.affected_rows ?? 0}</b></div>`;
  }
}

/* ── EXECUTE ─────────────────────────────────────── */
$('runBtn').onclick = async () => {
  if(!sessionId){ notice('Upload a dataset first.', 'error'); return; }
  $('runBtn').disabled = true;
  $('runBtn').textContent = 'RUNNING…';
  notice('Compiling DSPL and executing the automata-controlled pipeline…');
  setPipeline(40);
  try{
    const r = await fetch('/api/run', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({session_id: sessionId, program: $('program').value})
    });
    const d = await r.json();
    if(!r.ok) throw Error(d.detail || 'Execution failed');
    lastResult = d;
    renderResult(d);
    renderMonitor(d);
    notice('Program accepted and execution completed. Inspect the automata trace below.', 'ok');
    setPipeline(100);
  }catch(err){
    notice(err.message, 'error');
    setPipeline(0);
  }finally{
    $('runBtn').disabled = false;
    $('runBtn').textContent = '▶ Execute program';
  }
};

/* ── RESULTS RENDER (guarded) ────────────────────── */
function renderResult(d){
  d = d || {};
  const p = d.profile || {};
  const mbc = p.missing_by_column || {};

  $('results').classList.remove('hidden');

  $('stats').innerHTML = [
    ['ROWS AFTER', p.rows ?? 0],
    ['COLUMNS AFTER', p.columns ?? 0],
    ['MISSING CELLS', p.missing_cells ?? 0],
    ['DUPLICATE ROWS', p.duplicate_rows ?? 0]
  ].map(x => `<div class="stat"><strong>${x[1]}</strong><span>${x[0]}</span></div>`).join('');

  $('quality').innerHTML =
    Object.entries(mbc).map(([c, n]) =>
      `<div class="quality-row"><span>${esc(c)}</span><b>${n}</b></div>`
    ).join('') +
    `<div class="quality-row"><span>Affected rows</span><b>${p.affected_rows ?? 0}</b></div>`;

  const wf = d.workflow_trace || [];
  $('workflow').innerHTML = wf.map((t, i) =>
    `<div class="wf-node ${t.accepted ? 'done' : 'blocked'}">${esc(t.to)}<small>${esc(t.event)}</small></div>` +
    (i < wf.length - 1 ? '<span class="wf-arrow">→</span>' : '')
  ).join('');

  $('events').innerHTML = (d.events || []).map(e =>
    `<div class="event ${e.status === 'error' ? 'error' : ''}">
       <small>${esc(e.state)} / ${esc(e.status)}</small>${esc(e.message)}
     </div>`
  ).join('');

  const cols = d.columns || [];
  const prev = d.preview || [];
  $('preview').innerHTML =
    '<thead><tr>' + cols.map(c => `<th>${esc(c)}</th>`).join('') + '</tr></thead>' +
    '<tbody>' + prev.map(row =>
      '<tr>' + cols.map(c => `<td>${esc(row[c] ?? '')}</td>`).join('') + '</tr>'
    ).join('') + '</tbody>';

  if(sessionId){
    $('downloadCsv').href  = `/api/download/${sessionId}?format=csv`;
    $('downloadXlsx').href = `/api/download/${sessionId}?format=xlsx`;
  }

  showTab(activeTab);
}

/* ══════════════ AUTOMATA MONITOR ══════════════ */
function renderMonitor(d){
  if(!$('monitor')) return;
  $('monitor').classList.remove('hidden');
  renderFsmMonitor(d.workflow_trace || []);
  renderPdaMonitor(d.pda_trace);
  renderDfaMonitor();
}

/* FSM live diagram */
function renderFsmMonitor(trace){
  if(!trace.length){
    $('fsmDiagram').innerHTML = '<span style="color:var(--muted);font-size:10px">No transitions</span>';
    return;
  }
  $('fsmDiagram').innerHTML = trace.map((t,i) =>
    `<div class="fsm-node ${t.accepted?'':'blocked'} ${i===trace.length-1?'active':''}">
       ${esc(t.to)}<small>${esc(t.event)}</small>
     </div>` +
    (i < trace.length-1 ? '<span class="fsm-arrow">→</span>' : '')
  ).join('');
  $('fsmLegend').innerHTML =
    '<span><i style="background:var(--green)"></i>accepted</span>' +
    '<span><i style="background:var(--red)"></i>rejected</span>' +
    '<span><i style="background:var(--cyan)"></i>current</span>';
}

/* PDA stack animation (guarded) */
function renderPdaMonitor(pda){
  if(!pda || !pda.steps || !pda.steps.length){
    $('pdaStack').innerHTML = '<span style="color:var(--muted);font-size:10px">No stack trace</span>';
    return;
  }
  const last = pda.steps[pda.steps.length - 1];
  const cells = (last.stack_after || '').split(' ').filter(Boolean);
  $('pdaStack').innerHTML = cells.map((c, i) =>
    `<div class="pda-cell ${i === 0 ? 'bottom' : ''}">${esc(c)}</div>`
  ).join('');
  $('pdaState').textContent = last.state || '—';
  const st = $('pdaStatus');
  st.textContent = pda.status || '—';
  st.className = 'pda-status ' + (pda.status === 'accepted' ? 'accepted' : 'rejected');
}

/* DFA recognizer (compact, in monitor) */
const MISSING_WORDS = ['','null','none','nan','na','n/a','n.a.','<na>','nil','missing'];
let dfaTrie = null;

function buildDfaTrieSimple(){
  if(dfaTrie) return dfaTrie;
  const root = {children:{}, accepting:false};
  for(const w of MISSING_WORDS){
    let node = root;
    for(const ch of w){
      if(!node.children[ch]) node.children[ch] = {children:{}, accepting:false};
      node = node.children[ch];
    }
    node.accepting = true;
  }
  dfaTrie = root;
  return root;
}

function renderDfaMonitor(){
  const root = buildDfaTrieSimple();
  const entries = Object.entries(root.children).slice(0,12);
  const nodes = [];
  entries.forEach(([ch, node], i) => {
    nodes.push(`<div class="dfa-node ${node.accepting?'accepting':''}">${esc(ch)}</div>`);
    if(i < entries.length-1) nodes.push('<span class="dfa-arrow">→</span>');
  });
  if(Object.keys(root.children).length > 12)
    nodes.push(`<span style="color:var(--muted);font-size:9px">+${Object.keys(root.children).length-12} more</span>`);
  $('dfaDiagram').innerHTML = nodes.join('');
}

function dfaProbe(text){
  const root = buildDfaTrieSimple();
  let node = root;
  for(const ch of text){
    if(!node.children[ch]) return {ok:false};
    node = node.children[ch];
  }
  return {ok: node.accepting};
}

$('dfaProbeBtn').onclick = () => {
  const val = $('dfaProbeInput').value;
  const res = dfaProbe(val.trim().toLowerCase());
  const r = $('dfaProbeResult');
  r.textContent = res.ok ? '✓ accepted · missing value' : '✗ rejected · regular value';
  r.className = 'probe-result ' + (res.ok ? 'accept' : 'reject');
};
$('dfaProbeInput').addEventListener('keydown', e => {
  if(e.key === 'Enter') $('dfaProbeBtn').click();
});

/* ── TRACE / MONITOR TOGGLES ─────────────────────── */
$('traceToggle').onclick = () => {
  const p = $('tracePanel');
  p.classList.toggle('hidden');
  $('traceToggle').textContent = p.classList.contains('hidden') ? 'Show automata trace' : 'Hide automata trace';
};
$('monitorToggle').onclick = () => {
  const m = $('monitor');
  m.classList.toggle('hidden');
  $('monitorToggle').textContent = m.classList.contains('hidden') ? 'Show monitor' : 'Hide monitor';
};

/* ── TRACE TABS ──────────────────────────────────── */
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  activeTab = b.dataset.tab;
  showTab(activeTab);
});

function showTab(tab){
  if(!lastResult) return;
  const d = lastResult;

  if(tab === 'chart'){ renderCharts(d.chart_data || []); return; }

  let rows = [], heads = [];
  if(tab === 'tokens'){
    heads = ['#','Token type','Lexeme','Position'];
    rows = (d.tokens || []).map((t,i) => [i+1, t.type, t.value, `${t.line}:${t.column}`]);
  } else if(tab === 'parser'){
    heads = ['#','Grammar action','Symbol','Position'];
    rows = (d.parse_trace || []).map((t,i) => [i+1, t.rule, t.symbol, t.position || '—']);
  } else if(tab === 'pda'){
    heads = ['Step','State','Input','Stack before','Action','Stack after'];
    rows = ((d.pda_trace && d.pda_trace.steps) || []).map(t => [
      t.step, t.state, t.input, t.stack_before, t.action, t.stack_after
    ]);
  } else {
    heads = ['Instruction','Column / target','Details'];
    rows = (d.visualization || []).map(v => [v.op, v.column || v.x || '—', v.method || v.y || '']);
  }

  $('traceContent').innerHTML = rows.length
    ? '<table class="trace-table"><thead><tr>' +
      heads.map(h => `<th>${h}</th>`).join('') +
      '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map(v => `<td>${esc(v ?? '')}</td>`).join('') + '</tr>').join('') +
      '</tbody></table>'
    : `<p style="color:var(--muted);font-size:11px">No ${tab} records available.</p>`;
}

/* ── CHARTS ──────────────────────────────────────── */
function renderCharts(charts){
  if(!charts.length){
    $('traceContent').innerHTML = '<p style="color:var(--muted);font-size:11px">No visualization instructions were included. Add HISTOGRAM, BAR, SCATTER or CORRELATION to a VISUALIZE block.</p>';
    return;
  }
  $('traceContent').innerHTML = '<div class="chart-grid">' +
    charts.map(c =>
      `<div class="chart-box"><h4>${esc(c.title)}</h4>${
        c.type === 'matrix' ? matrixHtml(c)
        : c.type === 'scatter' ? scatterHtml(c)
        : barHtml(c)
      }</div>`
    ).join('') + '</div>';
}

function barHtml(c){
  const max = Math.max(1, ...(c.values || []));
  return '<div class="bars">' + (c.values || []).map((v,i) =>
    `<div class="bar-row">
       <span title="${esc((c.labels||[])[i])}">${esc((c.labels||[])[i])}</span>
       <div class="bar-track"><i style="width:${Math.max(2, v/max*100)}%"></i></div>
       <b>${v}</b>
     </div>`
  ).join('') + '</div>';
}

function matrixHtml(c){
  return '<div class="table-wrap"><table><thead><tr><th></th>' +
    (c.labels || []).map(x => `<th>${esc(x)}</th>`).join('') +
    '</tr></thead><tbody>' +
    (c.values || []).map((r,i) =>
      '<tr><th>' + esc((c.labels||[])[i]) + '</th>' +
      r.map(v => `<td style="color:${v>=0?'var(--cyan)':'var(--gold)'}">${Number(v).toFixed(2)}</td>`).join('') +
      '</tr>'
    ).join('') + '</tbody></table></div>';
}

function scatterHtml(c){
  const pts = c.points || [];
  if(!pts.length) return '<p>No numeric pairs.</p>';
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymin = Math.min(...ys), ymax = Math.max(...ys);
  const dots = pts.map(p =>
    `<circle cx="${35+(p[0]-xmin)/(xmax-xmin||1)*310}"
             cy="${175-(p[1]-ymin)/(ymax-ymin||1)*145}"
             r="3" fill="#65d9d0" opacity=".75"/>`
  ).join('');
  return `<svg viewBox="0 0 370 205" width="100%" role="img" aria-label="Scatter plot">
    <path d="M30 12V178H355" stroke="#526b80" fill="none"/>${dots}
    <text x="190" y="200" fill="#8fa2b7" font-size="9" text-anchor="middle">${esc(c.x_label)}</text>
    <text x="9" y="95" fill="#8fa2b7" font-size="9" transform="rotate(-90 9 95)">${esc(c.y_label)}</text>
  </svg>`;
}

/* ── EXAMPLE / CLEAR ─────────────────────────────── */
$('exampleBtn').onclick = () => $('program').value = example;
$('clearBtn').onclick = () => $('program').value = '';

/* ══════════════════════════════════════════════════
   FORMAL CORE — CFG + DFA + PDA deep visualization
   Admin-gated. Appears after dataset upload.
   ══════════════════════════════════════════════════ */

const CFG_RULES = [
  { id: 1,  nt: 'Program',     rhs: 'DATASET identifier ; Stmt+',                    desc: 'Every program starts with dataset declaration, then one or more statement blocks.' },
  { id: 2,  nt: 'Stmt',        rhs: 'Block',                                          desc: 'A statement is one of the three block kinds.' },
  { id: 3,  nt: 'Block',       rhs: 'Clean | Transform | Visualize',                  desc: 'Three block categories.' },
  { id: 4,  nt: 'Clean',       rhs: "'CLEAN' '{' CleanOp* '}'",                       desc: 'CLEAN block containing zero or more cleaning operations.' },
  { id: 5,  nt: 'Transform',   rhs: "'TRANSFORM' '{' TransformOp* '}'",               desc: 'TRANSFORM block containing zero or more transformation operations.' },
  { id: 6,  nt: 'Visualize',   rhs: "'VISUALIZE' '{' VisualizeOp* '}'",               desc: 'VISUALIZE block containing zero or more chart instructions.' },
  { id: 7,  nt: 'CleanOp',     rhs: "'REMOVE_DUPLICATES' ';'",                        desc: 'Removes exact duplicate rows.' },
  { id: 8,  nt: 'CleanOp',     rhs: "'HANDLE_MISSING' identifier 'USING' Strategy ';'", desc: 'Fills or drops missing values in a column.' },
  { id: 9,  nt: 'Strategy',    rhs: "'MEAN' | 'MEDIAN' | 'MODE' | 'DROP'",            desc: 'Supported imputation strategies.' },
  { id: 10, nt: 'TransformOp', rhs: "'NORMALIZE' identifier 'USING' NormMethod ';'", desc: 'Scales a numeric column.' },
  { id: 11, nt: 'NormMethod',  rhs: "'MINMAX' | 'STANDARD'",                          desc: 'Min-max or z-score normalization.' },
  { id: 12, nt: 'TransformOp', rhs: "'ENCODE' identifier 'USING' EncMethod ';'",     desc: 'Encodes a categorical column.' },
  { id: 13, nt: 'EncMethod',   rhs: "'LABEL' | 'ONEHOT'",                             desc: 'Label or one-hot encoding.' },
  { id: 14, nt: 'TransformOp', rhs: "'FILTER' identifier Comp NUMBER ';'",           desc: 'Filters rows by numeric comparison.' },
  { id: 15, nt: 'Comp',        rhs: "'GREATER_THAN' | 'LESS_THAN'",                   desc: 'Filter comparison operators.' },
  { id: 16, nt: 'TransformOp', rhs: "'SELECT' identifier (',' identifier)* ';'",     desc: 'Keeps only the listed columns.' },
  { id: 17, nt: 'TransformOp', rhs: "'CREATE' identifier 'AS' identifier '*' identifier ';'", desc: 'Creates a new column as product of two numeric columns.' },
  { id: 18, nt: 'VisualizeOp', rhs: "'HISTOGRAM' identifier ';'",                    desc: 'Histogram of a numeric column.' },
  { id: 19, nt: 'VisualizeOp', rhs: "'BAR' identifier ';'",                          desc: 'Bar chart of a categorical column.' },
  { id: 20, nt: 'VisualizeOp', rhs: "'SCATTER' identifier 'VS' identifier ';'",      desc: 'Scatter plot of two numeric columns.' },
  { id: 21, nt: 'VisualizeOp', rhs: "'CORRELATION' ';'",                             desc: 'Correlation matrix of all numeric columns.' },
];

const MISSING_SET = ['', 'null', 'none', 'nan', 'na', 'n/a', 'n.a.', '<na>', 'nil', 'missing'];

let formalUnlocked = false;
let formalData = null;
let pdaStepIndex = 0;
let pdaPlayTimer = null;

/* ── CFG TABLE ───────────────────────────────────── */
function renderCfgTable(){
  $('cfgTableBody').innerHTML = CFG_RULES.map(r =>
    `<tr>
       <td>${r.id}</td>
       <td>${esc(r.nt)}</td>
       <td>${esc(r.rhs)}</td>
       <td>${esc(r.desc)}</td>
     </tr>`
  ).join('');
}

/* ── CFG PARSE TREE (indented HTML tree, no SVG overlap) ── */
function renderCfgTree(parseTrace, ast){
  const el = $('cfgTree');
  if(!el) return;
  if(!parseTrace || !parseTrace.length){
    el.innerHTML = '<p style="color:var(--muted);font-size:11px">No parse trace yet — run a program first.</p>';
    return;
  }

  const groups = [];
  let curGroup = null;

  parseTrace.forEach(t => {
    const rule = t.rule || '';
    if(rule.startsWith('Program')){
      curGroup = { head: 'Program', children: [] };
      groups.push(curGroup);
    } else if(rule.includes('→')){
      const head = rule.split('→')[0].trim();
      if(curGroup){
        curGroup.children.push({ head, symbols: [] });
      } else {
        curGroup = { head: 'Program', children: [{ head, symbols: [] }] };
        groups.push(curGroup);
      }
    } else if(t.symbol && curGroup && curGroup.children.length){
      const last = curGroup.children[curGroup.children.length - 1];
      last.symbols.push({ value: t.symbol });
    }
  });

  if(!groups.length){
    el.innerHTML = '<p style="color:var(--muted);font-size:11px">No parse trace available.</p>';
    return;
  }

  const g = groups[0];
  const renderBlock = (b) => {
    const syms = b.symbols.map(s => {
      const isNT = /^[A-Z][A-Z_]+$/.test(s.value) && s.value !== 'EOF';
      return `<span class="tn ${isNT ? 'tn-nt' : 'tn-term'}">${esc(s.value)}</span>`;
    }).join('');
    return `
      <div class="tree-block">
        <div class="tree-block-head">
          <span class="tn tn-root">${esc(b.head)}</span>
          <span class="tree-brace">→</span>
          <span class="tree-arrow">block</span>
        </div>
        <div class="tree-symbols">${syms || '<span class="tn tn-empty">ε</span>'}</div>
      </div>`;
  };

  el.innerHTML = `
    <div class="tree-root">
      <div class="tree-root-label">S (start)</div>
      <div class="tree-root-node">${esc(g.head)}</div>
      <div class="tree-children">${g.children.map(renderBlock).join('')}</div>
    </div>`;
}

/* ── DFA TRIE (horizontal layered SVG) ───────────── */
function buildDfaTrie(){
  const root = { id: 0, ch: '', accepting: false, children: {} };
  const nodes = [root];
  let nextId = 1;

  MISSING_SET.forEach(word => {
    let node = root;
    for(const ch of word){
      if(!node.children[ch]){
        node.children[ch] = { id: nextId++, ch, accepting: false, children: {} };
        nodes.push(node.children[ch]);
      }
      node = node.children[ch];
    }
    node.accepting = true;
  });

  return { root, nodes };
}

function layoutDfa(){
  const { root, nodes } = buildDfaTrie();
  const depth = new Map();
  const queue = [{ node: root, d: 0 }];
  while(queue.length){
    const { node, d } = queue.shift();
    if(!depth.has(d)) depth.set(d, []);
    depth.get(d).push(node);
    Object.values(node.children).forEach(c => queue.push({ node: c, d: d + 1 }));
  }
  const maxD = Math.max(...depth.keys());

  const colW = 130, rowH = 62, padX = 40, padY = 30;
  const colCount = maxD + 1;
  const W = padX * 2 + (colCount - 1) * colW + 90;
  const maxRows = Math.max(...[...depth.values()].map(a => a.length));
  const H = padY * 2 + (maxRows - 1) * rowH + 60;

  const pos = {};
  depth.forEach((arr, d) => {
    const x = padX + d * colW;
    const totalH = (arr.length - 1) * rowH;
    const startY = (H - totalH) / 2;
    arr.forEach((n, i) => {
      pos[n.id] = { x, y: startY + i * rowH };
    });
  });

  return { root, nodes, pos, W, H };
}

function renderDfaDiagram(){
  const el = $('dfaCanvas');
  if(!el) return;
  const { root, nodes, pos, W, H } = layoutDfa();
  const svgParts = [];

  nodes.forEach(n => {
    Object.entries(n.children).forEach(([ch, c]) => {
      const a = pos[n.id], b = pos[c.id];
      if(!a || !b) return;
      const midX = (a.x + b.x) / 2;
      const path = `M${a.x + 22},${a.y} C${midX},${a.y} ${midX},${b.y} ${b.x - 22},${b.y}`;
      svgParts.push(`<path d="${path}" stroke="#3b5670" stroke-width="1.2" fill="none"/>`);
      const lx = (a.x + b.x) / 2;
      const ly = (a.y + b.y) / 2 - 6;
      svgParts.push(
        `<rect x="${lx - 9}" y="${ly - 9}" width="18" height="14" rx="3"
           fill="#0b1420" stroke="#2c4860"/>`,
        `<text x="${lx}" y="${ly + 3}" fill="#65d9d0" font-family="DM Mono,monospace"
           font-size="9" text-anchor="middle">${esc(ch)}</text>`
      );
    });
  });

  nodes.forEach(n => {
    const p = pos[n.id];
    if(!p) return;
    const label = n.ch || 'q0';
    const r = 18;
    const isRoot = n.id === 0;
    const acc = n.accepting;
    svgParts.push(
      `<circle cx="${p.x}" cy="${p.y}" r="${r}"
         fill="${acc ? '#122a1e' : (isRoot ? '#102532' : '#132238')}"
         stroke="${acc ? '#75d7a5' : (isRoot ? '#e4b96b' : '#65d9d0')}"
         stroke-width="${isRoot || acc ? 2 : 1.2}"/>`,
      `<text x="${p.x}" y="${p.y + 3}" fill="${acc ? '#75d7a5' : (isRoot ? '#e4b96b' : '#65d9d0')}"
         font-family="DM Mono,monospace" font-size="9" text-anchor="middle">${esc(label)}</text>`
    );
    if(isRoot){
      svgParts.push(
        `<text x="${p.x}" y="${p.y - 26}" fill="#e4b96b"
           font-family="DM Mono,monospace" font-size="8"
           text-anchor="middle">start</text>`
      );
    }
  });

  el.innerHTML =
    `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${svgParts.join('')}</svg>`;
}

/* ── DFA TABLE ───────────────────────────────────── */
function renderDfaTable(){
  const el = $('dfaTableBody');
  if(!el) return;
  el.innerHTML = MISSING_SET.map(w => {
    const label = w === '' ? '(empty)' : w;
    return `<tr>
      <td>${esc(label)}</td>
      <td>${w.includes('n') ? '→' : '·'}</td>
      <td>${w.includes('a') ? '→' : '·'}</td>
      <td>${w.includes('/') ? '→' : '·'}</td>
      <td class="accept">yes</td>
    </tr>`;
  }).join('');
}

/* ── DFA STEP-THROUGH TRACE ──────────────────────── */
function dfaAnimate(value){
  const text = (value || '').trim().toLowerCase();
  const { root } = buildDfaTrie();

  const trace = [];
  let node = root;
  let dead = false;

  trace.push({ ch: '∅', state: 'q0', ok: true, note: 'start' });

  for(const ch of text){
    if(dead || !node.children[ch]){
      trace.push({ ch, state: 'q_dead', ok: false, note: 'no transition — reject' });
      dead = true;
      node = null;
      break;
    }
    node = node.children[ch];
    const acc = node.accepting;
    trace.push({
      ch,
      state: acc ? 'q_accept' : 'q_inner',
      ok: acc,
      note: acc ? 'accepting state' : 'continue',
    });
  }

  const finalOk = node && node.accepting;

  $('coreDfaTrace').innerHTML = trace.map(t =>
    `<div class="dt-row">
       <span class="dt-ch">${esc(t.ch)}</span>
       <span class="dt-arrow">→</span>
       <span class="dt-state">${esc(t.state)}</span>
       <span class="${t.ok ? 'dt-ok' : 'dt-bad'}">${esc(t.note)}</span>
     </div>`
  ).join('') +
    `<div class="dt-row dt-result">
       <span class="dt-ch">RESULT</span>
       <span class="dt-arrow">→</span>
       <span class="${finalOk ? 'dt-ok' : 'dt-bad'}">
         ${finalOk ? 'ACCEPTED as missing value' : 'REJECTED — regular value'}
       </span>
     </div>`;
}

/* ── PDA STEP-THROUGH (guarded) ──────────────────── */
function renderPdaStep(step){
  const pda = formalData && formalData.pda_trace;
  if(!pda || !pda.steps || !pda.steps.length){
    $('pdaStackVisual').innerHTML =
      '<span style="color:var(--muted);font-size:10px">No stack trace</span>';
    return;
  }
  const s = pda.steps[step] || pda.steps[pda.steps.length - 1];

  $('pdaBigState').textContent = s.state || '—';

  const cells = (s.stack_after || '').split(' ').filter(Boolean);
  const topFirst = cells.slice().reverse();
  $('pdaStackVisual').innerHTML = topFirst.map((c, i) => {
    const isBottom = i === topFirst.length - 1;
    const isTop = i === 0;
    return `<div class="cell ${isBottom ? 'bottom' : ''} ${isTop ? 'highlight' : ''}">${esc(c)}</div>`;
  }).join('');

  $('pdaInputSym').textContent = s.input === 'ε' ? 'ε' : (s.input || '—');
  $('pdaAction').textContent = s.action || '—';
  $('pdaBefore').textContent = s.stack_before || '—';
  $('pdaAfter').textContent = s.stack_after || '—';

  $('pdaStepLabel').textContent = `Step ${step} / ${pda.steps.length - 1}`;
}

function pdaGo(dir){
  const pda = formalData && formalData.pda_trace;
  if(!pda) return;
  const max = pda.steps.length - 1;
  pdaStepIndex = Math.max(0, Math.min(max, pdaStepIndex + dir));
  renderPdaStep(pdaStepIndex);
}

function pdaPlay(){
  if(pdaPlayTimer){
    clearInterval(pdaPlayTimer);
    pdaPlayTimer = null;
    $('pdaPlay').classList.remove('active');
    return;
  }
  const pda = formalData && formalData.pda_trace;
  if(!pda) return;
  $('pdaPlay').classList.add('active');
  pdaStepIndex = 0;
  renderPdaStep(0);
  pdaPlayTimer = setInterval(() => {
    const max = pda.steps.length - 1;
    if(pdaStepIndex >= max){
      clearInterval(pdaPlayTimer);
      pdaPlayTimer = null;
      $('pdaPlay').classList.remove('active');
      return;
    }
    pdaStepIndex++;
    renderPdaStep(pdaStepIndex);
  }, 650);
}

/* ── ADMIN LOGIN MODAL ───────────────────────────── */
function openAdminModal(){
  if(document.getElementById('adminModal')) return;
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.id = 'adminModal';
  wrap.innerHTML = `
    <div class="modal">
      <div class="eyebrow">ADMIN ACCESS · FORMAL CORE</div>
      <h3>Unlock the formal core</h3>
      <p>The CFG production rules, DFA step-through and PDA stack visualization are gated. Enter admin credentials to continue.</p>
      <div class="modal-error" id="adminErr">Invalid credentials. Try again.</div>
      <div class="modal-field">
        <label for="adminUser">Username</label>
        <input id="adminUser" type="text" autocomplete="off" placeholder="admin">
      </div>
      <div class="modal-field">
        <label for="adminPass">Password</label>
        <input id="adminPass" type="password" autocomplete="off" placeholder="••••••••">
      </div>
      <div class="modal-actions">
        <button class="tiny-btn" id="adminCancel">Cancel</button>
        <button class="run-btn" id="adminLogin" style="padding:11px 16px;font-size:11px">Unlock</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  const close = () => wrap.remove();
  $('adminCancel').onclick = close;
  wrap.onclick = e => { if(e.target === wrap) close(); };
  $('adminUser').focus();

  const tryLogin = async () => {
    const u = $('adminUser').value.trim();
    const p = $('adminPass').value;
    try{
      const r = await fetch('/api/admin/login', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({username: u, password: p})
      });
      const d = await r.json();
      if(!r.ok || !d.ok) throw new Error('invalid');
      close();
      unlockFormalCore();
    }catch(err){
      $('adminErr').classList.add('show');
    }
  };
  $('adminLogin').onclick = tryLogin;
  $('adminPass').addEventListener('keydown', e => { if(e.key === 'Enter') tryLogin(); });
}

/* ── UNLOCK ──────────────────────────────────────── */
function unlockFormalCore(){
  if(!formalData){
    alert('Run a DSPL program first — the formal core needs parse & stack data.');
    return;
  }
  formalUnlocked = true;
  $('railCore').classList.add('unlocked', 'rail-unlocked-glow');
  $('railCore').title = 'Formal core unlocked';
  $('formalCore').classList.remove('hidden');

  renderCfgTable();
  renderCfgTree(formalData.parse_trace, formalData.ast);
  renderDfaDiagram();
  renderDfaTable();
  pdaStepIndex = 0;
  renderPdaStep(0);

  $('formalCore').scrollIntoView({behavior:'smooth', block:'start'});
}

/* ── RAIL CLICK ──────────────────────────────────── */
const railCore = $('railCore');
if(railCore){
  railCore.addEventListener('click', () => {
    if(!sessionId){
      notice('Upload a dataset first.', 'error');
      return;
    }
    if(formalUnlocked){
      $('formalCore').scrollIntoView({behavior:'smooth', block:'start'});
      return;
    }
    openAdminModal();
  });
}

/* ── CLOSE ───────────────────────────────────────── */
const coreCloseBtn = $('coreCloseBtn');
if(coreCloseBtn) coreCloseBtn.onclick = () => $('formalCore').classList.add('hidden');

/* ── DFA PROBE (formal core) ─────────────────────── */
const coreDfaRun = $('coreDfaRun');
if(coreDfaRun) coreDfaRun.onclick = () => dfaAnimate($('coreDfaInput').value);
const coreDfaReset = $('coreDfaReset');
if(coreDfaReset) coreDfaReset.onclick = () => {
  $('coreDfaInput').value = '';
  $('coreDfaTrace').innerHTML = '';
};
const coreDfaInput = $('coreDfaInput');
if(coreDfaInput) coreDfaInput.addEventListener('keydown', e => {
  if(e.key === 'Enter') coreDfaRun.click();
});

/* ── PDA CONTROLS ────────────────────────────────── */
const pdaPrev = $('pdaPrev');
const pdaNext = $('pdaNext');
const pdaPlayBtn = $('pdaPlay');
const pdaRestart = $('pdaRestart');
if(pdaPrev) pdaPrev.onclick = () => pdaGo(-1);
if(pdaNext) pdaNext.onclick = () => pdaGo(1);
if(pdaPlayBtn) pdaPlayBtn.onclick = pdaPlay;
if(pdaRestart) pdaRestart.onclick = () => {
  if(pdaPlayTimer){ clearInterval(pdaPlayTimer); pdaPlayTimer = null; pdaPlayBtn.classList.remove('active'); }
  pdaStepIndex = 0;
  renderPdaStep(0);
};

/* ── Hook renderResult → feed formalData ─────────── */
const _origRenderResult = renderResult;
renderResult = function(d){
  _origRenderResult(d);
  formalData = d;
  if($('railCore')) $('railCore').classList.remove('rail-locked');
  if(formalUnlocked){
    renderCfgTree(d.parse_trace, d.ast);
    pdaStepIndex = 0;
    renderPdaStep(0);
  }
};
