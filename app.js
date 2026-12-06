/* GEO-DATA HUB – giao diện và điều hướng */
(function () {
  const G = window.GDH;
  const R = window.GDHRemote; // null = chế độ dữ liệu mẫu
  const REMOTE = !!R;
  if (!REMOTE) G.load();
  const db = () => G.db;

  // ---------- phân quyền ----------
  const PERMS = {
    finance: 'Xem giá trị hợp đồng, tạm ứng, lợi nhuận',
    cost: 'Xem chi phí và tiền lương',
    report: 'Xem dashboard báo cáo',
    log: 'Ghi nhật ký khoan',
    attendance: 'Chấm công',
    expense: 'Nhập vật tư, nhiên liệu, chi phí khác',
    issue: 'Báo và xử lý sự cố',
    advance: 'Ghi tạm ứng, thanh toán',
    users: 'Quản lý tài khoản và phân quyền',
    reset: 'Khôi phục dữ liệu hệ thống',
  };
  const ROLES = {
    owner: { label: 'Toàn quyền', desc: 'Mọi quyền: xem, nhập liệu, tài chính, tài khoản', scope: 'all', perms: ['finance', 'cost', 'report', 'log', 'attendance', 'expense', 'issue', 'advance', 'users', 'reset'] },
    director: { label: 'Ban giám đốc', desc: 'Xem tất cả dự án, tài chính', scope: 'all', perms: ['finance', 'cost', 'report'] },
    pm: { label: 'Quản lý dự án', desc: 'Quản lý dự án và chi phí', scope: 'projects', perms: ['finance', 'cost', 'report', 'log', 'attendance', 'expense', 'issue'] },
    tech: { label: 'Kỹ thuật hiện trường', desc: 'Nhập nhật ký khoan', scope: 'projects', perms: ['log', 'issue'] },
    leader: { label: 'Đội trưởng tổ khoan', desc: 'Chấm công, báo cáo thi công', scope: 'team', perms: ['log', 'attendance', 'expense', 'issue'] },
    accountant: { label: 'Kế toán', desc: 'Quản lý lương, chi phí, tạm ứng', scope: 'all', perms: ['finance', 'cost', 'report', 'advance'] },
    admin: { label: 'Quản trị hệ thống', desc: 'Quản lý tài khoản và phân quyền', scope: 'all', perms: ['users', 'reset'] },
  };
  const USER_KEY = 'gdh-user';
  let me = null;
  function loadMe() {
    if (REMOTE) { me = (G.db && R.uid && G.db.users.find((u) => u.id === R.uid && u.active)) || null; return; }
    try { const id = localStorage.getItem(USER_KEY); me = db().users.find((u) => u.id === id && u.active) || null; } catch (_) { me = null; }
  }
  if (!REMOTE) loadMe();
  const can = (p) => !!me && ROLES[me.role].perms.includes(p);
  function seeProject(pid) {
    if (!me) return false; const s = me.scope;
    if (s === 'all') return true;
    if (Array.isArray(s)) return s.includes(pid);
    if (s && s.team) return db().boreholes.some((b) => b.projectId === pid && b.teamId === s.team);
    return false;
  }
  const seeHole = (b) => (me && me.scope && me.scope.team ? b.teamId === me.scope.team : seeProject(b.projectId));
  const myProjects = () => db().projects.filter((p) => seeProject(p.id));
  const myHoles = () => db().boreholes.filter(seeHole);
  function scopeText(u) {
    if (u.scope === 'all') return 'Tất cả dự án';
    if (Array.isArray(u.scope)) return u.scope.length ? u.scope.map((id) => db().projects.find((p) => p.id === id)?.code).filter(Boolean).join(', ') : 'Chưa giao dự án';
    if (u.scope && u.scope.team) return db().teams.find((t) => t.id === u.scope.team)?.name || 'Chưa giao tổ';
    return '—';
  }
  function signIn(id) { try { localStorage.setItem(USER_KEY, id); } catch (_) {} loadMe(); }
  function signOut() { try { localStorage.removeItem(USER_KEY); } catch (_) {} me = null; if (REMOTE) R.signOut(); }

  // ---------- định dạng ----------
  const nf = (v, d = 0) => (+v).toLocaleString('vi-VN', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const money = (v) => { const a = Math.abs(v); if (a >= 1e9) return nf(v / 1e9, 2) + ' tỷ'; if (a >= 1e6) return nf(v / 1e6, 1) + ' tr'; return nf(v) + ' đ'; };
  const moneyFull = (v) => nf(Math.round(v)) + ' đ';
  const m = (v) => nf(v, 1) + ' m';
  const pct = (v) => nf(v * 100, 0) + '%';
  const date = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—');
  const dshort = (s) => s.slice(8, 10) + '/' + s.slice(5, 7);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const STATUS = {
    done: { label: 'Hoàn thành', color: '--done' },
    active: { label: 'Đang thi công', color: '--active' },
    planned: { label: 'Chưa thi công', color: '--issue' },
    issue: { label: 'Có vấn đề', color: '--issue' },
  };
  const badge = (s) => `<span class="status st-${s}">${STATUS[s].label}</span>`;
  const bar = (v, s = '') => `<div class="bar ${s ? 'st-' + s : ''}" role="progressbar" aria-valuenow="${Math.round(v * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, v * 100).toFixed(1)}%"></i></div>`;
  const kpi = (k, v, s = '', cls = '') => `<div class="kpi ${cls}"><div class="k">${k}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;

  const ICON = {
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    project: '<path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    bore: '<path d="M12 3v12"/><path d="M8.5 15h7L12 21z"/><path d="M7 7h10"/><path d="M8 11h8"/>',
    cost: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M16 14.5h1"/>',
    report: '<path d="M4 20V11M10 20V5M16 20v-6M3 20h18"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  };
  const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  // ---------- điều hướng ----------
  const NAV = [
    { href: '#/map', label: 'Bản đồ', icon: 'map', key: 'map' },
    { href: '#/projects', label: 'Dự án', icon: 'project', key: 'project' },
    { href: '#/boreholes', label: 'Hố khoan', icon: 'bore', key: 'borehole' },
    { href: '#/costs', label: 'Chi phí', icon: 'cost', key: 'costs', perm: 'cost' },
    { href: '#/reports', label: 'Báo cáo', icon: 'report', key: 'reports', perm: 'report' },
    { href: '#/users', label: 'Tài khoản', icon: 'users', key: 'users', perm: 'users' },
  ];
  function buildNav() {
    const items = NAV.filter((n) => !n.perm || can(n.perm));
    $('#nav').innerHTML = items.map((n) => `<a href="${n.href}" data-key="${n.key}">${icon(n.icon)}<span>${n.label}</span></a>`).join('');
    $('#nav').style.setProperty('--n', items.length);
    const ub = $('#userBtn');
    ub.textContent = me ? initials(me.name) : '';
    ub.setAttribute('aria-label', me ? `Tài khoản: ${me.name}, ${ROLES[me.role].label}` : 'Tài khoản');
  }
  $('#backBtn').innerHTML = icon('back');
  $('#backBtn').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = '#/map'; });

  let charts = [];
  let leaflet = null;
  function cleanup() { charts.forEach((c) => c.destroy()); charts = []; if (leaflet) { leaflet.remove(); leaflet = null; } }

  const routes = [
    [/^\/login$/, viewLogin],
    [/^\/map$/, viewMap],
    [/^\/projects$/, viewProjects],
    [/^\/project\/(\w+)$/, viewProject],
    [/^\/boreholes$/, viewBoreholes],
    [/^\/borehole\/(\w+)$/, viewBorehole],
    [/^\/borehole\/(\w+)\/log$/, viewLogForm, 'log'],
    [/^\/costs$/, viewCosts, 'cost'],
    [/^\/reports$/, viewReports, 'report'],
    [/^\/users$/, viewUsers, 'users'],
  ];
  function forbidden(what) {
    return { title: 'Không có quyền truy cập', back: true, html: `<div class="card empty">${icon('lock')}<h2 class="mt-s">Tài khoản của bạn không được xem ${what}</h2>
      <p>Bạn đang đăng nhập với vai trò <b>${esc(ROLES[me.role].label)}</b>. Liên hệ quản trị hệ thống nếu cần được cấp thêm quyền.</p><a class="btn" href="#/map">Về bản đồ</a></div>` };
  }
  function render() {
    let path = location.hash.replace(/^#/, '') || '/map';
    if (!me && path !== '/login') { location.replace('#/login'); return; }
    if (me && path === '/login') { location.replace('#/map'); return; }
    let v = null;
    for (const [re, fn, perm] of routes) { const mm = path.match(re); if (mm) { v = perm && !can(perm) ? forbidden('mục này') : fn(...mm.slice(1)); break; } }
    if (!v) { location.hash = '#/map'; return; }
    cleanup();
    document.body.classList.toggle('bare', !!v.bare);
    buildNav();
    const view = $('#view');
    view.className = v.full ? 'full' : '';
    view.innerHTML = v.html;
    $('#title').textContent = v.title;
    document.title = v.title + ' – GEOSIMCO Data Hub';
    $('#backBtn').hidden = !v.back;
    $('#topLogo').hidden = !!v.back;
    $$('#nav a').forEach((a) => { if (a.dataset.key === v.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (v.mount) v.mount(view);
  }
  window.addEventListener('hashchange', render);

  // ---------- sheet / toast ----------
  function openSheet(html, mount) {
    const s = $('#sheet'); const p = $('.sheet-panel', s);
    p.innerHTML = html; s.hidden = false;
    const f = p.querySelector('button, a, input, select'); if (f) f.focus({ preventScroll: true });
    if (mount) mount(p);
  }
  function closeSheet() { $('#sheet').hidden = true; }
  $('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

  // ---------- trạng thái mạng & đồng bộ ----------
  function updateNet() {
    const b = $('#netBtn'); const on = navigator.onLine; const n = G.pendingCount();
    b.classList.toggle('off', !on);
    b.innerHTML = `<span class="dot"></span>${on ? (n ? `${n} chờ đồng bộ` : 'Đã đồng bộ') : `Ngoại tuyến${n ? `, ${n} chờ` : ''}`}`;
    b.setAttribute('aria-label', 'Trạng thái đồng bộ và cài đặt');
  }
  window.addEventListener('online', () => { updateNet(); G.syncAll().then((n) => { updateNet(); if (n) toast(`Đã có mạng, đã gửi ${n} thay đổi lên máy chủ`); if (REMOTE) refresh(); }); });
  window.addEventListener('offline', () => { updateNet(); toast('Mất kết nối. Nhật ký vẫn được lưu trên máy'); });
  $('#netBtn').addEventListener('click', () => {
    const on = navigator.onLine; const n = G.pendingCount();
    const theme = document.documentElement.dataset.theme || 'auto';
    openSheet(`
      <h2 id="sheetTitle">Đồng bộ và cài đặt</h2>
      <p class="muted">${on ? 'Đang có kết nối Internet.' : 'Không có kết nối. Dữ liệu nhập mới được lưu trên thiết bị và tự đồng bộ khi có mạng.'}
      ${n ? `Có ${n} nhật ký chưa đồng bộ.` : 'Mọi nhật ký đã được đồng bộ.'}</p>
      <button class="btn primary block" id="syncNow" ${!on || (!n && !REMOTE) ? 'disabled' : ''}>${REMOTE ? 'Đồng bộ và tải dữ liệu mới' : 'Đồng bộ ngay'}</button>
      <div class="field mt"><label for="themeSel">Giao diện</label>
        <select id="themeSel"><option value="auto">Theo hệ thống</option><option value="light">Sáng</option><option value="dark">Tối</option></select></div>
      ${can('reset') && !REMOTE ? '<button class="btn danger block" id="resetData">Khôi phục dữ liệu mẫu</button>' : ''}
      <p class="small muted">${REMOTE ? 'Dữ liệu lưu trên máy chủ Supabase. Khi mất mạng, thay đổi được giữ trên máy và tự gửi khi có mạng.' : 'Bản mẫu lưu dữ liệu trong trình duyệt này. Điền config.js để kết nối Supabase.'}</p>`, (p) => {
      $('#themeSel', p).value = theme;
      $('#themeSel', p).addEventListener('change', (e) => { const v = e.target.value; if (v === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v; try { localStorage.setItem('gdh-theme', v); } catch (_) {} render(); });
      $('#syncNow', p).addEventListener('click', () => { closeSheet(); G.syncAll().then((k) => { updateNet(); toast(`Đã đồng bộ ${k} thay đổi`); if (REMOTE) refresh(); else render(); }); });
      const rs = $('#resetData', p);
      if (rs) rs.addEventListener('click', () => { if (confirm('Xoá mọi dữ liệu đã nhập và tạo lại dữ liệu mẫu?')) { G.reset(); loadMe(); closeSheet(); updateNet(); render(); toast('Đã khôi phục dữ liệu mẫu'); } });
    });
  });
  $('#userBtn').addEventListener('click', () => {
    if (!me) return;
    const r = ROLES[me.role];
    openSheet(`<h2 id="sheetTitle">${esc(me.name)}</h2><p class="muted small" style="margin:2px 0 12px">${esc(me.username)}</p>
      <dl class="dl"><dt>Vai trò</dt><dd>${esc(r.label)}</dd><dt>Phạm vi</dt><dd>${esc(scopeText(me))}</dd></dl>
      <h3 class="mt">Quyền của bạn</h3><ul class="perm-list">${Object.entries(PERMS).map(([k, l]) => `<li class="${r.perms.includes(k) ? 'yes' : 'no'}">${l}</li>`).join('')}</ul>
      ${REMOTE ? '<button class="btn block mt" id="changePw">Đổi mật khẩu</button>' : ''}
      <button class="btn block ${REMOTE ? 'mt-s' : 'mt'}" id="signOut">Đăng xuất</button>`, (p) => {
      const cp = $('#changePw', p);
      if (cp) cp.addEventListener('click', () => askNewPassword());
      $('#signOut', p).addEventListener('click', () => { signOut(); closeSheet(); location.hash = '#/login'; render(); });
    });
  });
  try { const t = localStorage.getItem('gdh-theme'); if (t && t !== 'auto') document.documentElement.dataset.theme = t; } catch (_) {}

  // ---------- biểu đồ ----------
  function chart(canvas, cfg) {
    if (!canvas) return;
    if (!window.Chart) { canvas.parentElement.innerHTML = '<p class="empty small">Không tải được thư viện biểu đồ (cần Internet lần đầu).</p>'; return; }
    Chart.defaults.font.family = css('--font');
    Chart.defaults.color = css('--ink-2');
    Chart.defaults.borderColor = css('--line');
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 400 } }, cfg.options || {});
    cfg.options.plugins = Object.assign({ legend: { display: false } }, cfg.options.plugins || {});
    charts.push(new Chart(canvas, cfg));
  }
  const moneyAxis = { ticks: { callback: (v) => money(v) } };
  const COST_GROUPS = [
    { key: 'labor', label: 'Lương', var: '--labor' },
    { key: 'material', label: 'Vật tư', var: '--material' },
    { key: 'fuel', label: 'Nhiên liệu', var: '--fuel' },
    { key: 'other', label: 'Chi phí khác', var: '--other' },
  ];
  const legend = (items) => `<div class="legend">${items.map((i) => `<span><i style="--c:${css(i.var)}"></i>${i.label}${i.value != null ? `: <b class="num">${i.value}</b>` : ''}</span>`).join('')}</div>`;

  // ---------- cột địa tầng ----------
  function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
  function boreSvg(bh, depth, status) {
    const H = 300, top = 12, bot = 288, x = 46, w = 30, sc = (bot - top) / bh.designDepth;
    const h = hash(bh.code); const cuts = [0, 0.12 + (h % 10) / 100, 0.38 + (h % 13) / 100, 0.66 + (h % 9) / 100, 1];
    const cols = ['--stratum-1', '--stratum-2', '--stratum-3', '--stratum-4'];
    let layers = '';
    for (let i = 0; i < 4; i++) {
      const y0 = top + cuts[i] * bh.designDepth * sc, y1 = top + cuts[i + 1] * bh.designDepth * sc;
      const dy = top + depth * sc;
      if (dy > y0) layers += `<rect x="${x}" y="${y0}" width="${w}" height="${Math.min(y1, dy) - y0}" fill="${css(cols[i])}"/>`;
    }
    let ticks = '';
    const step = bh.designDepth > 50 ? 10 : 5;
    for (let d = 0; d <= bh.designDepth; d += step) { const y = top + d * sc; ticks += `<line x1="${x - 6}" x2="${x}" y1="${y}" y2="${y}" stroke="${css('--ink-2')}" stroke-width="1"/><text class="tick" x="${x - 9}" y="${y + 3.5}" text-anchor="end">${d}</text>`; }
    const dy = top + depth * sc; const sc2 = css(STATUS[status].color);
    return `<svg viewBox="0 0 112 ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cột hố khoan: đã khoan ${nf(depth, 1)} trên ${bh.designDepth} mét">
      <rect x="${x}" y="${top}" width="${w}" height="${bot - top}" fill="none" stroke="${css('--ink-2')}" stroke-dasharray="3 3" rx="2"/>
      ${layers}
      ${depth > 0 ? `<rect x="${x}" y="${top}" width="${w}" height="${dy - top}" fill="none" stroke="${css('--ink')}" stroke-width="1.2"/>` : ''}
      ${ticks}
      <line x1="${x - 2}" x2="${x + w + 8}" y1="${dy}" y2="${dy}" stroke="${sc2}" stroke-width="2.5"/>
      <path d="M${x + w + 8} ${dy} l9 -6 v12 z" fill="${sc2}"/>
      <text class="tick" x="${x + w + 4}" y="${bot + 0}" dy="-2">${bh.designDepth} m</text>
    </svg>`;
  }

  // ======================================================================
  // MÀN HÌNH 1 – BẢN ĐỒ
  // ======================================================================
  const mapFilter = { project: 'all', status: 'all', time: 'all' };
  function filteredHoles() {
    const lim = mapFilter.time === 'all' ? null : G.addDays(G.iso(G.today()), -(+mapFilter.time));
    return myHoles().map((b) => ({ b, s: G.boreholeStats(b) })).filter(({ b, s }) =>
      (mapFilter.project === 'all' || b.projectId === mapFilter.project) &&
      (mapFilter.status === 'all' || s.status === mapFilter.status) &&
      (!lim || (s.lastDate && s.lastDate >= lim)));
  }
  function viewMap() {
    const opts = myProjects().map((p) => `<option value="${p.id}">${esc(p.code)}, ${esc(p.name)}</option>`).join('');
    const chips = [['all', 'Tất cả'], ['done', 'Hoàn thành'], ['active', 'Đang thi công'], ['planned', 'Chưa thi công'], ['issue', 'Có vấn đề']]
      .map(([k, l]) => `<button class="chip" data-st="${k}" aria-pressed="${mapFilter.status === k}">${k !== 'all' ? `<span class="status st-${k}" aria-hidden="true"></span>` : ''}${l}</button>`).join('');
    return {
      title: 'Bản đồ dự án', nav: 'map', full: true,
      html: `<div class="map-wrap"><div id="map" aria-label="Bản đồ vị trí dự án và hố khoan"></div>
        <div class="map-tools">
          <div class="row"><select id="fProj" aria-label="Lọc theo dự án" style="flex:1"><option value="all">Tất cả dự án</option>${opts}</select>
          <select id="fTime" aria-label="Lọc theo thời gian"><option value="all">Mọi thời điểm</option><option value="1">Hôm nay</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select></div>
          <div class="chips" role="group" aria-label="Lọc theo trạng thái">${chips}</div>
        </div>
        <div class="map-legend" aria-hidden="true">${['done', 'active', 'planned', 'issue'].map((s) => badge(s)).join('')}</div>
        <div class="map-mode" role="group" aria-label="Kiểu nền bản đồ"><button type="button" data-bm="street">Bản đồ</button><button type="button" data-bm="satellite">Vệ tinh</button></div>
        <div class="map-offline alert warn" hidden>Không tải được nền bản đồ. Kiểm tra kết nối Internet, vị trí hố khoan vẫn hiển thị.</div></div>`,
      mount(root) {
        $('#fProj', root).value = mapFilter.project; $('#fTime', root).value = mapFilter.time;
        if (!window.L) { $('#map', root).innerHTML = '<p class="empty">Không tải được thư viện bản đồ. Kiểm tra kết nối Internet rồi tải lại trang.</p>'; return; }
        const map = (leaflet = L.map($('#map', root), { zoomControl: false, attributionControl: true }));
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        addBaseLayer(map);
        const markMode = () => $$('[data-bm]', root).forEach((el) => el.setAttribute('aria-pressed', el.dataset.bm === basemapMode));
        markMode();
        $$('[data-bm]', root).forEach((el) => el.addEventListener('click', () => { setBasemap(map, el.dataset.bm); markMode(); }));
        const projLayer = L.layerGroup().addTo(map); const holeLayer = L.layerGroup().addTo(map);
        function draw(fit) {
          projLayer.clearLayers(); holeLayer.clearLayers();
          const holes = filteredHoles();
          const byProj = {};
          holes.forEach((h) => (byProj[h.b.projectId] = byProj[h.b.projectId] || []).push(h));
          Object.entries(byProj).forEach(([pid, hs]) => {
            const p = db().projects.find((x) => x.id === pid);
            const mk = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: `<div class="pin-proj"><b>${hs.length}</b>${esc(p.code)}</div>`, iconSize: null }), keyboard: true, title: p.name });
            mk.on('click', () => map.fitBounds(L.latLngBounds(hs.map((h) => [h.b.lat, h.b.lng])).pad(0.4), { maxZoom: 15 }));
            projLayer.addLayer(mk);
          });
          holes.forEach(({ b, s }) => {
            const col = css(STATUS[s.status].color);
            const cm = L.circleMarker([b.lat, b.lng], { radius: 9, weight: 3, color: s.status === 'planned' ? col : '#fff', fillColor: s.status === 'planned' ? '#fff' : col, fillOpacity: 1 });
            cm.bindTooltip(b.code, { direction: 'top', offset: [0, -8] });
            cm.on('click', () => holeSheet(b));
            holeLayer.addLayer(cm);
          });
          toggleLayers();
          if (fit) {
            const pts = holes.map((h) => [h.b.lat, h.b.lng]);
            if (mapFilter.project !== 'all' && pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 15 });
            else map.fitBounds([[8.6, 102.2], [23.3, 109.4]]);
          }
        }
        function toggleLayers() { const z = map.getZoom(); if (z >= 12) { map.addLayer(holeLayer); map.removeLayer(projLayer); } else { map.removeLayer(holeLayer); map.addLayer(projLayer); } }
        map.on('zoomend', toggleLayers);
        map.setView([16, 106], 5);
        draw(false);
        // bản đồ chỉ căn vùng chính xác khi khung đã có kích thước thật
        let fitted = false;
        const ro = new ResizeObserver(() => { const el = map.getContainer(); if (!el.isConnected) { ro.disconnect(); return; } map.invalidateSize(); if (!fitted && el.clientHeight > 50) { fitted = true; draw(true); } });
        ro.observe(map.getContainer());
        window.__gdhMap = map;
        $('#fProj', root).addEventListener('change', (e) => { mapFilter.project = e.target.value; draw(true); });
        $('#fTime', root).addEventListener('change', (e) => { mapFilter.time = e.target.value; draw(false); });
        $$('.chip', root).forEach((c) => c.addEventListener('click', () => { mapFilter.status = c.dataset.st; $$('.chip', root).forEach((x) => x.setAttribute('aria-pressed', x === c)); draw(false); }));
      },
    };
  }
  // Nền bản đồ: dùng nguồn không yêu cầu Referer hay API key (chạy được cả khi mở file trực tiếp).
  // Nếu một nguồn lỗi liên tục thì tự chuyển sang nguồn kế tiếp.
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const BASEMAPS = {
    street: [
      { url: ESRI + 'World_Street_Map/MapServer/tile/{z}/{y}/{x}', opt: { maxZoom: 19, attribution: 'Nền bản đồ &copy; Esri' } },
      { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', opt: { maxZoom: 19, attribution: '&copy; OpenStreetMap' } },
    ],
    satellite: [
      { url: ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', opt: { maxZoom: 19, attribution: 'Ảnh vệ tinh &copy; Esri, Maxar' } },
    ],
  };
  let basemapMode = 'street';
  try { basemapMode = localStorage.getItem('gdh-basemap') || 'street'; } catch (_) {}
  function addBaseLayer(map, idx = 0) {
    const list = BASEMAPS[basemapMode]; const bm = list[idx];
    const layer = L.tileLayer(bm.url, bm.opt).addTo(map);
    layer.bringToBack();
    map._gdhBase = layer;
    const note = () => map.getContainer().parentElement.querySelector('.map-offline');
    let ok = 0, bad = 0;
    layer.on('tileload', () => { ok++; const el = note(); if (el) el.hidden = true; });
    layer.on('tileerror', () => {
      bad++;
      if (ok === 0 && bad === 4) {
        if (idx < list.length - 1) { map.removeLayer(layer); addBaseLayer(map, idx + 1); }
        else { const el = note(); if (el) el.hidden = false; }
      }
    });
  }
  function setBasemap(map, mode) {
    basemapMode = mode; try { localStorage.setItem('gdh-basemap', mode); } catch (_) {}
    if (map._gdhBase) map.removeLayer(map._gdhBase);
    addBaseLayer(map);
  }

  function holeSheet(b) {
    const s = G.boreholeStats(b); const t = db().teams.find((x) => x.id === b.teamId); const p = db().projects.find((x) => x.id === b.projectId);
    openSheet(`<div class="row between"><h2 id="sheetTitle">${esc(b.code)}</h2>${badge(s.status)}</div>
      <p class="muted small" style="margin:2px 0 12px">${esc(p.name)}</p>
      <dl class="dl"><dt>Độ sâu thiết kế</dt><dd>${m(b.designDepth)}</dd><dt>Độ sâu thực hiện</dt><dd>${m(s.depth)}</dd>
      <dt>Tiến độ</dt><dd>${pct(s.progress)}</dd><dt>Tổ khoan</dt><dd>${esc(t.name)}</dd><dt>Ngày bắt đầu</dt><dd>${date(b.start)}</dd></dl>
      <div class="mt-s">${bar(s.progress, s.status)}</div>
      ${b.issue ? `<div class="alert mt">${esc(b.issue)}</div>` : ''}
      <div class="row mt"><a class="btn primary" style="flex:1" href="#/borehole/${b.id}">Xem chi tiết</a>${s.status !== 'done' && can('log') ? `<a class="btn" href="#/borehole/${b.id}/log">${icon('plus')}Ghi nhật ký</a>` : ''}</div>`,
      (pn) => $$('a', pn).forEach((a) => a.addEventListener('click', closeSheet)));
  }

  // ======================================================================
  // MÀN HÌNH 2 – DỰ ÁN
  // ======================================================================
  function viewProjects() {
    const cards = myProjects().map((p) => {
      const s = G.projectStats(p);
      return `<a class="card proj-card" href="#/project/${p.id}">
        <div class="row between"><span class="code">${esc(p.code)}, HĐ ${esc(p.contractNo)}</span><span class="small muted">${esc(p.location)}</span></div>
        <h2>${esc(p.name)}</h2>
        <div class="row between small"><span>Tiến độ ${pct(s.progress)}</span><span class="num muted">${m(s.doneTotal)} / ${m(s.designTotal)}</span></div>
        <div class="mt-s">${bar(s.progress)}</div>
        ${can('finance') ? `<div class="grid two mt">
          <div><div class="small muted">Giá trị hợp đồng</div><div class="num"><b>${money(s.contract)}</b></div></div>
          <div><div class="small muted">Đã thực hiện</div><div class="num"><b>${money(s.done)}</b></div></div>
        </div>` : `<div class="small muted mt">${esc(p.client)}</div>`}
        <div class="row wrap mt-s small">${['done', 'active', 'planned', 'issue'].filter((k) => s.counts[k]).map((k) => `<span class="status st-${k}">${s.counts[k]} ${STATUS[k].label.toLowerCase()}</span>`).join('')}</div>
      </a>`;
    }).join('');
    return { title: 'Dự án', nav: 'project', html: cards ? `<div class="grid lg-two">${cards}</div>` : '<div class="card empty">Bạn chưa được giao dự án nào.</div>' };
  }

  function viewProject(id) {
    const p = db().projects.find((x) => x.id === id); if (!p) return null;
    if (!seeProject(p.id)) return forbidden('dự án này');
    const s = G.projectStats(p);
    if (me.scope && me.scope.team) s.holes = s.holes.filter((h) => seeHole(h.bh));
    const fin = can('finance'), cst = can('cost');
    const holes = s.holes.slice().sort((a, b) => a.bh.code.localeCompare(b.bh.code));
    return {
      title: p.code + ', ' + p.name, nav: 'project', back: true,
      html: `
      <div class="grid lg-two">
        <div class="card"><h2>Thông tin chung</h2>
          <dl class="dl"><dt>Tên dự án</dt><dd>${esc(p.name)}</dd><dt>Chủ đầu tư</dt><dd>${esc(p.client)}</dd><dt>Số hợp đồng</dt><dd>${esc(p.contractNo)}</dd>
          ${fin ? `<dt>Giá trị hợp đồng</dt><dd>${moneyFull(s.contract)}</dd>` : ''}<dt>Khối lượng hợp đồng</dt><dd>${m(s.designTotal)}, ${s.holes.length} hố</dd>
          <dt>Địa điểm</dt><dd>${esc(p.location)}</dd><dt>Thời gian</dt><dd>${date(p.start)} đến ${date(p.end)}</dd></dl></div>
        <div class="card"><h2>Tiến độ thực hiện${me.scope && me.scope.team ? ' của tổ' : ' hợp đồng'}</h2>
          <div class="row" style="gap:16px"><div class="chart-box" style="width:150px;height:150px;flex:none"><canvas id="cProg"></canvas></div>
          <div><div class="kpi" style="border:0;padding:0"><div class="v" style="font-size:30px">${pct(s.progress)}</div><div class="s">${m(s.doneTotal)} trên ${m(s.designTotal)}</div></div>
          <div class="small mt-s">${['done', 'active', 'planned', 'issue'].map((k) => `<div class="status st-${k}">${s.counts[k]} ${STATUS[k].label.toLowerCase()}</div>`).join('')}</div></div></div></div>
      </div>
      ${fin ? `<div class="section mt"><h2>Chỉ tiêu tài chính</h2>
        <div class="grid two four">
          ${kpi('Giá trị hợp đồng', money(s.contract), 'Tổng giá trị ký kết', 'lead')}
          ${kpi('Giá trị thực hiện', money(s.done), pct(s.contract ? s.done / s.contract : 0) + ' hợp đồng')}
          ${kpi('Đã tạm ứng', money(s.received), 'Tổng tiền đã nhận')}
          ${kpi('Chuẩn bị tạm ứng', money(s.planned), 'Giá trị dự kiến')}
          ${kpi('Giá trị còn lại', money(s.remaining), 'Chưa thực hiện')}
          ${cst ? kpi('Tổng chi phí', money(s.cost.total), s.doneTotal ? money(s.cost.total / s.doneTotal) + ' mỗi mét' : '') : ''}
          ${cst ? kpi('Lợi nhuận dự kiến', money(s.profit), s.done ? 'Biên ' + pct(s.profit / s.done) : '') : ''}
          ${kpi('Công nợ thực hiện', money(s.done - s.received), 'Thực hiện trừ đã nhận')}
        </div></div>` : ''}
      <div class="grid lg-two mt">
        <div class="card"><h2>Khối lượng thực hiện theo thời gian</h2><div class="chart-box"><canvas id="cVol"></canvas></div></div>
        ${cst ? `<div class="card"><h2>Chi phí theo nhóm</h2><div class="row" style="gap:16px;align-items:center"><div class="chart-box" style="width:160px;height:160px;flex:none"><canvas id="cGroup"></canvas></div>
          <div>${COST_GROUPS.map((g) => `<div class="small"><span class="status" style="--c:${css(g.var)}">${g.label}</span><div class="num" style="margin:0 0 6px 15px"><b>${money(s.cost[g.key])}</b></div></div>`).join('')}</div></div></div>`
          : `<div class="card"><h2>Hố khoan (${holes.length})</h2><ul class="list">${holes.map(({ bh, s: hs }) => holeItem(bh, hs)).join('')}</ul></div>`}
      </div>
      ${fin && cst ? `<div class="card mt"><h2>Giá trị thực hiện so với chi phí, theo hố khoan</h2><div class="chart-box tall"><canvas id="cCmp"></canvas></div>
        ${legend([{ label: 'Giá trị thực hiện', var: '--primary' }, { label: 'Chi phí', var: '--material' }])}</div>` : ''}
      ${fin || cst ? `<div class="grid lg-two mt">
        ${fin ? `<div class="card"><div class="row between"><h2>Tạm ứng và thanh toán</h2>${can('advance') ? `<button class="btn sm" id="addAdv">${icon('plus')}Ghi tạm ứng</button>` : ''}</div>
          <div class="table-wrap"><table class="t"><thead><tr><th>Ngày</th><th>Nội dung</th><th class="r">Số tiền</th></tr></thead><tbody>
          ${s.adv.slice().sort((a, b) => a.date.localeCompare(b.date)).map((a) => `<tr><td>${date(a.date)}</td><td>${esc(a.note)}${a.status === 'planned' ? `<div class="small muted">Dự kiến${can('advance') ? ` <button class="btn sm" data-recv="${a.id}" style="margin-left:6px">Xác nhận đã nhận</button>` : ''}</div>` : ''}</td><td class="r">${moneyFull(a.amount)}</td></tr>`).join('')}
          </tbody></table></div></div>` : ''}
        ${cst ? `<div class="card"><h2>Hố khoan (${holes.length})</h2><ul class="list">${holes.map(({ bh, s: hs }) => holeItem(bh, hs)).join('')}</ul></div>` : ''}
      </div>` : ''}`,
      mount(root) {
        const ab = $('#addAdv', root);
        if (ab) ab.addEventListener('click', () => openSheet(`<h2 id="sheetTitle">Ghi tạm ứng, thanh toán</h2><p class="small muted">${esc(p.code)}, ${esc(p.name)}</p>
          <div class="field"><label for="aNote">Nội dung</label><input id="aNote" value="Thanh toán đợt ${s.adv.length}"></div>
          <div class="grid two"><div class="field"><label for="aAmt">Số tiền (đồng)</label><input id="aAmt" type="number" min="0" step="1000000" inputmode="numeric"></div>
          <div class="field"><label for="aDate">Ngày</label><input id="aDate" type="date" value="${G.iso(G.today())}"></div></div>
          <div class="field"><label for="aSt">Tình trạng</label><select id="aSt"><option value="received">Đã nhận tiền</option><option value="planned">Dự kiến, chuẩn bị tạm ứng</option></select></div>
          <span class="err small" id="aErr" hidden></span>
          <button class="btn primary block" id="aSave">Lưu</button>`, (pn) => {
          $('#aSave', pn).addEventListener('click', () => {
            const amt = +$('#aAmt', pn).value;
            if (!(amt > 0)) { const e = $('#aErr', pn); e.hidden = false; e.textContent = 'Nhập số tiền lớn hơn 0.'; $('#aAmt', pn).focus(); return; }
            G.addAdvance({ projectId: p.id, date: $('#aDate', pn).value, amount: amt, status: $('#aSt', pn).value, note: $('#aNote', pn).value.trim() || 'Tạm ứng', createdBy: me.id });
            closeSheet(); toast('Đã ghi ' + moneyFull(amt)); render();
          });
        }));
        $$('[data-recv]', root).forEach((b) => b.addEventListener('click', () => { G.markAdvanceReceived(b.dataset.recv, G.iso(G.today())); toast('Đã xác nhận nhận tiền'); render(); }));
        chart($('#cProg'), { type: 'doughnut', data: { datasets: [{ data: [s.doneTotal, Math.max(0, s.designTotal - s.doneTotal)], backgroundColor: [css('--primary'), css('--surface-2')], borderWidth: 0 }] }, options: { cutout: '72%', plugins: { tooltip: { enabled: false } } } });
        const ser = G.dailySeries(s.holes.map((h) => h.bh.id)); let acc = 0;
        chart($('#cVol'), { type: 'line', data: { labels: ser.map((d) => dshort(d.date)), datasets: [{ label: 'Lũy kế', data: ser.map((d) => +(acc += d.kl).toFixed(1)), borderColor: css('--primary'), backgroundColor: css('--primary-soft'), fill: true, pointRadius: 0, tension: 0.25 }] },
          options: { scales: { y: { ticks: { callback: (v) => v + ' m' } }, x: { ticks: { maxTicksLimit: 6, maxRotation: 0 } } }, plugins: { tooltip: { callbacks: { label: (c) => 'Lũy kế ' + m(c.raw) } } } } });
        chart($('#cGroup'), { type: 'doughnut', data: { labels: COST_GROUPS.map((g) => g.label), datasets: [{ data: COST_GROUPS.map((g) => s.cost[g.key]), backgroundColor: COST_GROUPS.map((g) => css(g.var)), borderWidth: 2, borderColor: css('--surface') }] }, options: { cutout: '62%', plugins: { tooltip: { callbacks: { label: (c) => c.label + ': ' + money(c.raw) } } } } });
        const act = holes.filter((h) => h.s.depth > 0);
        chart($('#cCmp'), { type: 'bar', data: { labels: act.map((h) => h.bh.code), datasets: [{ label: 'Giá trị thực hiện', data: act.map((h) => h.s.value), backgroundColor: css('--primary') }, { label: 'Chi phí', data: act.map((h) => h.s.total), backgroundColor: css('--material') }] },
          options: { scales: { y: moneyAxis }, plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + money(c.raw) } } } } });
      },
    };
  }
  const holeItem = (bh, s) => `<li><a href="#/borehole/${bh.id}"><div class="row between"><span class="t">${esc(bh.code)}</span>${badge(s.status)}</div>
    <div class="row between small muted mt-s"><span class="num">${m(s.depth)} / ${m(bh.designDepth)}</span><span>${esc(db().teams.find((t) => t.id === bh.teamId).name)}</span></div>
    <div class="mt-s">${bar(s.progress, s.status)}</div></a></li>`;

  // ======================================================================
  // DANH SÁCH HỐ KHOAN
  // ======================================================================
  const holeFilter = { q: '', status: 'all' };
  function viewBoreholes() {
    const chips = [['all', 'Tất cả'], ['active', 'Đang thi công'], ['issue', 'Có vấn đề'], ['planned', 'Chưa thi công'], ['done', 'Hoàn thành']]
      .map(([k, l]) => `<button class="chip" data-st="${k}" aria-pressed="${holeFilter.status === k}">${l}</button>`).join('');
    return {
      title: 'Hố khoan', nav: 'borehole',
      html: `<input class="search" type="search" id="q" placeholder="Tìm mã hố khoan hoặc dự án" aria-label="Tìm hố khoan" value="${esc(holeFilter.q)}">
        <div class="chips" role="group" aria-label="Lọc trạng thái">${chips}</div><div id="holeList" class="mt"></div>`,
      mount(root) {
        const draw = () => {
          const q = holeFilter.q.toLowerCase();
          const groups = myProjects().map((p) => {
            const items = myHoles().filter((b) => b.projectId === p.id).map((b) => ({ b, s: G.boreholeStats(b) }))
              .filter(({ b, s }) => (holeFilter.status === 'all' || s.status === holeFilter.status) && (!q || b.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)));
            return items.length ? `<div class="card"><h2>${esc(p.code)}, ${esc(p.name)}</h2><ul class="list">${items.map(({ b, s }) => holeItem(b, s)).join('')}</ul></div>` : '';
          }).join('');
          $('#holeList', root).innerHTML = groups ? `<div class="grid lg-two">${groups}</div>` : '<p class="empty">Không có hố khoan phù hợp với bộ lọc.</p>';
        };
        draw();
        $('#q', root).addEventListener('input', (e) => { holeFilter.q = e.target.value; draw(); });
        $$('.chip', root).forEach((c) => c.addEventListener('click', () => { holeFilter.status = c.dataset.st; $$('.chip', root).forEach((x) => x.setAttribute('aria-pressed', x === c)); draw(); }));
      },
    };
  }

  // ======================================================================
  // MÀN HÌNH 4, 5, 6 – CHI TIẾT HỐ KHOAN, NHẬT KÝ, CHẤM CÔNG, CHI PHÍ
  // ======================================================================
  let holeTab = 'log';
  function viewBorehole(id) {
    const b = db().boreholes.find((x) => x.id === id); if (!b) return null;
    if (!seeHole(b)) return forbidden('hố khoan này');
    const cst = can('cost');
    if (holeTab === 'cost' && !cst) holeTab = 'log';
    const s = G.boreholeStats(b); const p = db().projects.find((x) => x.id === b.projectId); const t = db().teams.find((x) => x.id === b.teamId);
    const last = s.logs[s.logs.length - 1];
    const workersNow = last ? last.workers.length : db().employees.filter((e) => e.teamId === b.teamId).length;
    const pendingAtt = s.logs.filter((l) => l.attendancePending).length;
    const canLog = can('log') && s.status !== 'done', canIssue = can('issue');
    const actions = canLog || canIssue ? `<div class="row mt wrap">
            ${canLog ? `<a class="btn primary" style="flex:1" href="#/borehole/${b.id}/log">${icon('plus')}Ghi nhật ký hôm nay</a>` : ''}
            ${canIssue ? `<button class="btn ${b.issue ? '' : 'danger'}" id="issueBtn">${b.issue ? 'Đã xử lý sự cố' : 'Báo sự cố'}</button>` : ''}
          </div>` : '';
    return {
      title: b.code, nav: 'borehole', back: true,
      html: `
      ${b.issue ? `<div class="alert" role="alert">${icon('alert')}<div><b>Sự cố:</b> ${esc(b.issue)}</div></div>` : ''}
      <div class="grid lg-two ${b.issue ? 'mt' : ''}">
        <div class="card"><div class="bore">${boreSvg(b, s.depth, s.status)}
          <div><div class="row between wrap">${badge(s.status)}<a class="small" href="#/project/${p.id}">${esc(p.code)}</a></div>
            <div class="depth-big mt-s">${nf(s.depth, 1)}<small> / ${b.designDepth} m</small></div>
            <div class="small muted">Tiến độ ${pct(s.progress)}${s.status === 'active' && s.logs.length ? `, còn ${m(b.designDepth - s.depth)}` : ''}</div>
            <div class="mt-s">${bar(s.progress, s.status)}</div>
            <div class="small muted mt">${esc(p.name)}</div>
          </div></div>
          <dl class="dl mt small"><dt>Tổ khoan</dt><dd>${esc(t.name)}</dd><dt>Số công nhân</dt><dd>${workersNow}</dd>
            <dt>Ngày bắt đầu</dt><dd>${date(b.start)}</dd><dt>Ngày khoan gần nhất</dt><dd>${date(s.lastDate)}</dd>
            <dt>Tọa độ GPS</dt><dd>${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}</dd></dl></div>
        ${cst ? `<div class="card"><h2>Chi phí hố khoan</h2>
          <div class="grid two">${kpi('Tổng chi phí', money(s.total), '', 'lead')}${kpi('Chi phí mỗi mét', s.depth ? money(s.perM) : '—', 'C₁m = C_HK / KL khoan')}</div>
          <div class="mt">${COST_GROUPS.map((g) => `<div class="row between small" style="padding:4px 0"><span class="status" style="--c:${css(g.var)}">${g.label}</span><span class="num">${moneyFull(s[g.key])}</span></div>`).join('')}</div>
          ${actions}</div>`
          : `<div class="card"><h2>Công việc tại hố khoan</h2>
          ${pendingAtt ? `<div class="alert warn">${pendingAtt} nhật ký chưa chấm công.${can('attendance') ? ' Mở nhật ký để chấm công.' : ' Đội trưởng tổ khoan sẽ bổ sung.'}</div>` : ''}
          <dl class="dl ${pendingAtt ? 'mt' : ''} small"><dt>Số ngày khoan</dt><dd>${s.logs.length}</dd><dt>Khối lượng trung bình</dt><dd>${s.logs.length ? m(s.depth / s.logs.length) + '/ngày' : '—'}</dd>
          <dt>Còn lại</dt><dd>${m(Math.max(0, b.designDepth - s.depth))}</dd></dl>
          ${actions || '<p class="small muted mt">Vai trò của bạn chỉ được xem thông tin hố khoan.</p>'}</div>`}
      </div>
      <div class="mt"><div class="tabs" role="tablist">
        <button role="tab" data-tab="log" aria-selected="${holeTab === 'log'}">Nhật ký khoan</button>
        <button role="tab" data-tab="att" aria-selected="${holeTab === 'att'}">Chấm công</button>
        ${cst ? `<button role="tab" data-tab="cost" aria-selected="${holeTab === 'cost'}">Chi phí</button>` : ''}</div>
        <div id="tabBody"></div></div>`,
      mount(root) {
        const body = $('#tabBody', root);
        const drawTab = () => {
          $$('[role=tab]', root).forEach((x) => x.setAttribute('aria-selected', x.dataset.tab === holeTab));
          charts.forEach((c) => c.destroy()); charts = [];
          body.innerHTML = holeTab === 'log' ? tabLog(b, s) : holeTab === 'att' ? tabAttendance(b, s) : tabCost(b, s);
          if (holeTab === 'log') {
            $$('tr[data-log]', body).forEach((tr) => tr.addEventListener('click', () => logSheet(db().logs.find((l) => l.id === tr.dataset.log), b)));
          }
          if (holeTab === 'cost' && s.logs.length) {
            chart($('#cDaily', body), { type: 'bar', data: { labels: G.dailySeries([b.id]).map((d) => dshort(d.date)), datasets: COST_GROUPS.map((g) => ({ label: g.label, data: G.dailySeries([b.id]).map((d) => d[g.key]), backgroundColor: css(g.var) })) },
              options: { scales: { x: { stacked: true }, y: { stacked: true, ...moneyAxis } }, plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + money(c.raw) } } } } });
          }
        };
        $$('[role=tab]', root).forEach((x) => x.addEventListener('click', () => { holeTab = x.dataset.tab; drawTab(); }));
        drawTab();
        const ib = $('#issueBtn', root);
        if (ib) ib.addEventListener('click', () => {
          if (b.issue) { G.setIssue(b.id, null); toast('Đã đánh dấu xử lý xong sự cố'); render(); return; }
          openSheet(`<h2 id="sheetTitle">Báo sự cố ${esc(b.code)}</h2><div class="field mt"><label for="issueTxt">Mô tả sự cố</label><textarea id="issueTxt" placeholder="Ví dụ: kẹt cần khoan ở 18 m"></textarea></div>
            <button class="btn primary block" id="issueSave">Gửi báo sự cố</button>`, (pn) => {
            $('#issueSave', pn).addEventListener('click', () => { const v = $('#issueTxt', pn).value.trim(); if (!v) { $('#issueTxt', pn).focus(); return; } G.setIssue(b.id, v); closeSheet(); toast('Đã gửi báo sự cố'); render(); });
          });
        });
      },
    };
  }

  function tabLog(b, s) {
    if (!s.logs.length) return `<div class="card empty">Hố khoan chưa có nhật ký. Nhật ký đầu tiên sẽ bắt đầu từ độ sâu 0 m.</div>`;
    let acc = 0;
    const rows = s.logs.map((l) => { acc += l.d1 - l.d0; return `<tr data-log="${l.id}" style="cursor:pointer"><td>${dshort(l.date)}${l.synced ? '' : '<div class="unsynced">Chờ đồng bộ</div>'}${l.attendancePending ? '<div class="unsynced">Chờ chấm công</div>' : ''}</td><td class="r">${nf(l.d0, 1)}</td><td class="r">${nf(l.d1, 1)}</td><td class="r"><b>${nf(l.d1 - l.d0, 1)}</b></td><td class="r">${nf(acc, 1)}</td><td class="r">${l.workers.length}</td></tr>`; });
    return `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Ngày</th><th class="r">Độ sâu đầu</th><th class="r">Độ sâu cuối</th><th class="r">KL ngày</th><th class="r">Cộng dồn</th><th class="r">CN</th></tr></thead>
      <tbody>${rows.reverse().join('')}</tbody><tfoot><tr><td>Tổng</td><td></td><td></td><td class="r">${nf(s.depth, 1)}</td><td class="r">${m(s.depth)}</td><td></td></tr></tfoot></table></div>
      <p class="small muted">KL ngày = Độ sâu cuối − Độ sâu đầu. Chạm vào một dòng để xem chi tiết.</p></div>`;
  }
  function logSheet(l, b) {
    const s = G.boreholeStats(b); const isLast = s.logs[s.logs.length - 1]?.id === l.id;
    const conf = G.emp(l.confirmedBy); const by = db().users.find((u) => u.id === l.createdBy);
    const canDel = isLast && can('log') && (me.role === 'pm' || me.role === 'owner' || l.createdBy === me.id);
    openSheet(`<h2 id="sheetTitle">Nhật ký ngày ${date(l.date)}</h2>
      <div class="calc mt"><span>Khối lượng ngày</span><b>${m(l.d1 - l.d0)}</b></div>
      <dl class="dl mt"><dt>Độ sâu đầu</dt><dd>${m(l.d0)}</dd><dt>Độ sâu cuối</dt><dd>${m(l.d1)}</dd><dt>Số công nhân</dt><dd>${l.attendancePending ? 'Chờ chấm công' : l.workers.length}</dd>
      ${can('cost') ? `<dt>Lương trong ngày</dt><dd>${moneyFull(G.laborOfLog(l))}</dd>` : ''}<dt>Người xác nhận</dt><dd>${esc(conf ? conf.name : '—')}</dd>
      ${by ? `<dt>Người nhập</dt><dd>${esc(by.name)}</dd>` : ''}<dt>Đồng bộ</dt><dd>${l.synced ? 'Đã đồng bộ' : 'Chờ đồng bộ'}</dd></dl>
      ${l.note ? `<h3 class="mt">Ghi chú thi công</h3><p style="margin:0">${esc(l.note)}</p>` : ''}
      <h3 class="mt">Nhân công</h3><div class="small">${l.workers.length ? l.workers.map((w) => `${esc(G.emp(w.empId)?.name)} (${w.cong} công${w.ot ? `, tăng ca ${w.ot} giờ` : ''})`).join('<br>') : '<span class="muted">Chưa chấm công</span>'}</div>
      ${l.photos.length ? `<h3 class="mt">Hình ảnh hiện trường</h3><div class="photos">${l.photos.map((src) => `<img src="${src}" alt="Ảnh hiện trường">`).join('')}</div>` : ''}
      ${can('attendance') ? `<button class="btn ${l.attendancePending ? 'primary' : ''} block mt" id="editAtt">${l.attendancePending ? 'Chấm công cho ngày này' : 'Sửa chấm công'}</button>` : ''}
      ${canDel ? '<button class="btn danger block mt-s" id="delLog">Xoá nhật ký này</button>' : ''}`, (pn) => {
      const d = $('#delLog', pn);
      if (d) d.addEventListener('click', () => { if (confirm('Xoá nhật ký ngày ' + date(l.date) + ' cùng vật tư, nhiên liệu và chi phí phát sinh trong ngày?')) { G.deleteLog(l.id); closeSheet(); updateNet(); render(); toast('Đã xoá nhật ký'); } });
      const ea = $('#editAtt', pn);
      if (ea) ea.addEventListener('click', () => attendanceSheet(l, b));
    });
  }
  function workerRows(team, current) {
    const cur = (id) => current.find((w) => w.empId === id);
    return `<div class="worker small muted" style="border:0"><span></span><span>Nhân công</span><span>Công</span><span>Tăng ca (giờ)</span></div>
      ${team.map((e) => { const w = cur(e.id); const on = current.length ? !!w : true; return `<div class="worker"><input type="checkbox" ${on ? 'checked' : ''} data-emp="${e.id}" aria-label="Đi làm: ${esc(e.name)}"><span>${esc(e.name)}<span class="role">${esc(e.role)}</span></span>
        <select class="inp" data-cong="${e.id}" aria-label="Số công của ${esc(e.name)}"><option value="1">1</option><option value="0.5" ${w && w.cong === 0.5 ? 'selected' : ''}>0,5</option></select>
        <input class="inp" type="number" min="0" max="8" step="0.5" value="${w ? w.ot || 0 : 0}" data-ot="${e.id}" aria-label="Giờ tăng ca của ${esc(e.name)}"></div>`; }).join('')}`;
  }
  const readWorkerRows = (root, team) => team.filter((e) => $(`[data-emp="${e.id}"]`, root).checked).map((e) => ({ empId: e.id, cong: +$(`[data-cong="${e.id}"]`, root).value, ot: +$(`[data-ot="${e.id}"]`, root).value || 0 }));
  function attendanceSheet(l, b) {
    const team = db().employees.filter((e) => e.teamId === b.teamId);
    openSheet(`<h2 id="sheetTitle">Chấm công ngày ${date(l.date)}</h2><p class="small muted">${esc(b.code)}, ${esc(db().teams.find((t) => t.id === b.teamId).name)}</p>
      ${workerRows(team, l.workers)}<button class="btn primary block mt" id="attSave">Lưu chấm công</button>`, (pn) => {
      $('#attSave', pn).addEventListener('click', () => {
        const ws = readWorkerRows(pn, team);
        if (!ws.length) { toast('Chọn ít nhất một nhân công đi làm'); return; }
        G.setAttendance(l.id, ws, me.id); closeSheet(); updateNet(); toast('Đã lưu chấm công'); render();
      });
    });
  }
  function tabAttendance(b, s) {
    const per = {};
    s.logs.forEach((l) => l.workers.forEach((w) => { const o = (per[w.empId] = per[w.empId] || { cong: 0, ot: 0 }); o.cong += w.cong; o.ot += w.ot || 0; }));
    const rows = Object.entries(per).map(([id, o]) => { const e = G.emp(id); const pay = e.rate * o.cong + (e.rate / 8) * G.OT_RATE * o.ot; return { e, o, pay }; }).sort((a, b2) => b2.pay - a.pay);
    const days = s.logs.slice(-7).reverse();
    if (!rows.length) return `<div class="card empty">Chưa có dữ liệu chấm công.</div>`;
    if (!can('cost')) {
      return `<div class="grid lg-two"><div class="card"><h2>Bảng chấm công lũy kế</h2><div class="table-wrap"><table class="t"><thead><tr><th>Nhân công</th><th class="r">Công</th><th class="r">Tăng ca</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${esc(r.e.name)}<div class="small muted">${esc(r.e.role)}</div></td><td class="r">${nf(r.o.cong, 1)}</td><td class="r">${r.o.ot ? r.o.ot + ' giờ' : '—'}</td></tr>`).join('')}
      </tbody><tfoot><tr><td>Tổng</td><td class="r">${nf(rows.reduce((a, r) => a + r.o.cong, 0), 1)}</td><td class="r">${rows.reduce((a, r) => a + r.o.ot, 0)} giờ</td></tr></tfoot></table></div></div>
      <div class="card"><h2>7 ngày gần nhất</h2><div class="table-wrap"><table class="t"><thead><tr><th>Ngày</th><th class="r">Đi làm</th><th class="r">Tăng ca</th></tr></thead><tbody>
      ${days.map((l) => `<tr><td>${date(l.date)}${l.attendancePending ? '<div class="unsynced">Chờ chấm công</div>' : ''}</td><td class="r">${l.workers.length}</td><td class="r">${l.workers.reduce((a, w) => a + (w.ot || 0), 0) || '—'}</td></tr>`).join('')}</tbody></table></div></div></div>`;
    }
    return `<div class="grid lg-two"><div class="card"><h2>Bảng chấm công lũy kế</h2><div class="table-wrap"><table class="t"><thead><tr><th>Nhân công</th><th class="r">Công</th><th class="r">Tăng ca</th><th class="r">Thành tiền</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${esc(r.e.name)}<div class="small muted">${esc(r.e.role)}, ${money(r.e.rate)}/công</div></td><td class="r">${nf(r.o.cong, 1)}</td><td class="r">${r.o.ot ? r.o.ot + ' giờ' : '—'}</td><td class="r">${moneyFull(r.pay)}</td></tr>`).join('')}
      </tbody><tfoot><tr><td>Tổng lương đến hiện tại</td><td class="r">${nf(rows.reduce((a, r) => a + r.o.cong, 0), 1)}</td><td></td><td class="r">${moneyFull(s.labor)}</td></tr></tfoot></table></div>
      <p class="formula mt-s">Lương = <b>Số công × Đơn giá công</b> + Giờ tăng ca × Đơn giá giờ × ${G.OT_RATE}</p></div>
      <div class="card"><h2>7 ngày gần nhất</h2><div class="table-wrap"><table class="t"><thead><tr><th>Ngày</th><th class="r">Đi làm</th><th class="r">Tăng ca</th><th class="r">Lương ngày</th></tr></thead><tbody>
      ${days.map((l) => `<tr><td>${date(l.date)}</td><td class="r">${l.workers.length}</td><td class="r">${l.workers.reduce((a, w) => a + (w.ot || 0), 0) || '—'}</td><td class="r">${moneyFull(G.laborOfLog(l))}</td></tr>`).join('')}</tbody></table></div></div></div>`;
  }
  function tabCost(b, s) {
    const byMat = {};
    s.mats.forEach((t) => { byMat[t.materialId] = (byMat[t.materialId] || 0) + t.qty; });
    const fuelL = s.exps.filter((x) => x.type === 'fuel').reduce((a, x) => a + x.qty, 0);
    const others = {};
    s.exps.filter((x) => x.type === 'other').forEach((x) => { others[x.category] = (others[x.category] || 0) + x.amount; });
    const lastLabor = s.logs.length ? G.laborOfLog(s.logs[s.logs.length - 1]) : 0;
    return `<div class="card"><h2>Tổng hợp chi phí thi công</h2><div class="table-wrap"><table class="t"><thead><tr><th>Nhóm chi phí</th><th>Cách theo dõi</th><th class="r">Thành tiền</th></tr></thead><tbody>
      <tr><td>Lương</td><td class="muted">Chấm công × đơn giá công</td><td class="r">${moneyFull(s.labor)}</td></tr>
      <tr><td>Vật tư</td><td class="muted">Số lượng × đơn giá</td><td class="r">${moneyFull(s.material)}</td></tr>
      <tr><td>Nhiên liệu</td><td class="muted">${nf(fuelL)} lít × ${nf(G.FUEL_PRICE)} đ</td><td class="r">${moneyFull(s.fuel)}</td></tr>
      <tr><td>Chi phí khác</td><td class="muted">Nhập theo chứng từ</td><td class="r">${moneyFull(s.other)}</td></tr></tbody>
      <tfoot><tr><td colspan="2">Tổng chi phí hố khoan</td><td class="r">${moneyFull(s.total)}</td></tr></tfoot></table></div>
      <div class="formula mt-s"><b>C_HK</b> = C_lương + C_vật tư + C_nhiên liệu + C_khác. <b>C₁m</b> = C_HK / KL khoan = ${s.depth ? moneyFull(s.perM) + ' mỗi mét' : 'chưa có khối lượng'}.</div>
      <div class="grid two mt">${kpi('Lương ngày gần nhất', money(lastLabor))}${kpi('Lương đến hiện tại', money(s.labor))}</div></div>
      ${s.logs.length ? `<div class="card"><h2>Chi phí theo ngày</h2><div class="chart-box"><canvas id="cDaily"></canvas></div>${legend(COST_GROUPS)}</div>` : ''}
      <div class="grid lg-two mt">
        <div class="card"><h2>Vật tư đã dùng</h2>${Object.keys(byMat).length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Vật tư</th><th class="r">Số lượng</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th></tr></thead><tbody>
          ${Object.entries(byMat).map(([id, q]) => { const mt = G.mat(id); return `<tr><td>${esc(mt.name)}</td><td class="r">${nf(q)} ${mt.unit}</td><td class="r">${nf(mt.price)}</td><td class="r">${moneyFull(q * mt.price)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">Chưa có.</p>'}</div>
        <div class="card"><h2>Chi phí khác</h2>${Object.keys(others).length ? `<table class="t"><tbody>${Object.entries(others).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${moneyFull(v)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Chưa có.</p>'}</div>
      </div>`;
  }

  // ---------- form nhập nhật ký ----------
  function viewLogForm(id) {
    const b = db().boreholes.find((x) => x.id === id); if (!b) return null;
    if (!seeHole(b)) return forbidden('hố khoan này');
    const att = can('attendance'), exp = can('expense');
    const s = G.boreholeStats(b);
    const team = db().employees.filter((e) => e.teamId === b.teamId);
    const d0 = s.depth;
    const todayStr = G.iso(G.today());
    const already = s.logs.some((l) => l.date === todayStr);
    return {
      title: 'Nhật ký ' + b.code, nav: 'borehole', back: true,
      html: `<form id="logForm" novalidate>
        ${!navigator.onLine ? '<div class="alert warn">Đang ngoại tuyến. Nhật ký sẽ lưu trên máy và tự đồng bộ khi có mạng.</div>' : ''}
        ${already ? '<div class="alert warn mt">Hôm nay đã có nhật ký cho hố khoan này. Bạn vẫn có thể ghi thêm một ca.</div>' : ''}
        <div class="grid lg-two ${!navigator.onLine || already ? 'mt' : ''}">
        <div class="card"><h2>Khối lượng khoan</h2>
          <div class="field"><label for="fDate">Ngày</label><input id="fDate" type="date" value="${todayStr}" max="${todayStr}" required></div>
          <div class="grid two">
            <div class="field"><label for="fD0">Độ sâu đầu (m)</label><input id="fD0" type="number" value="${d0}" readonly><span class="hint">Lấy từ độ sâu cuối ngày trước</span></div>
            <div class="field"><label for="fD1">Độ sâu cuối (m)</label><input id="fD1" type="number" inputmode="decimal" step="0.1" min="${d0}" max="${b.designDepth}" required placeholder="${nf(Math.min(b.designDepth, d0 + 8), 1)}"><span class="err" id="eD1" hidden></span></div>
          </div>
          <div class="calc"><span>Khối lượng ngày</span><b id="kl">0 m</b></div>
          <p class="small muted" id="klNote">Sau ngày này: ${m(d0)} / ${m(b.designDepth)}</p>
          <div class="field mt"><label for="fNote">Ghi chú thi công</label><textarea id="fNote" placeholder="Địa tầng gặp phải, thí nghiệm SPT, mẫu đã lấy, thời tiết..."></textarea></div>
          <div class="field"><span class="lbl">Hình ảnh hiện trường</span><input id="fPhoto" type="file" accept="image/*" capture="environment" multiple aria-label="Thêm ảnh hiện trường"><div class="photos" id="photoPrev"></div></div>
          <div class="field"><label for="fConf">Người xác nhận nhật ký</label><select id="fConf">${team.filter((e) => e.role !== 'Thợ khoan').map((e) => `<option value="${e.id}">${esc(e.name)}, ${esc(e.role)}</option>`).join('')}</select></div>
        </div>
        <div>
          ${att ? `<div class="card"><div class="row between"><h2 style="margin:0">Chấm công</h2><span class="small muted" id="attCount"></span></div>
            ${workerRows(team, [])}
            ${can('cost') ? '<div class="calc mt-s"><span>Lương trong ngày</span><b id="laborDay">0 đ</b></div>' : ''}
          </div>` : `<div class="card"><h2>Chấm công</h2><p class="small muted" style="margin:0">Vai trò của bạn không chấm công. Nhật ký sẽ được đánh dấu chờ chấm công để đội trưởng tổ khoan bổ sung.</p></div>`}
          ${exp ? `<div class="card"><h2>Vật tư, nhiên liệu, chi phí khác</h2>
            <span class="lbl small muted">Vật tư xuất dùng</span><div id="matRows" class="mt-s"></div>
            <button type="button" class="btn sm" id="addMat">${icon('plus')}Thêm vật tư</button>
            <div class="field mt"><label for="fFuel">Nhiên liệu (lít dầu diesel)</label><input id="fFuel" type="number" inputmode="decimal" min="0" step="1" placeholder="0"></div>
            <span class="lbl small muted">Chi phí khác theo chứng từ</span><div id="otherRows" class="mt-s"></div>
            <button type="button" class="btn sm" id="addOther">${icon('plus')}Thêm khoản chi</button>
            ${can('cost') ? '<div class="calc mt"><span>Tổng chi phí ngày</span><b id="costDay">0 đ</b></div>' : ''}
          </div>` : ''}
        </div></div>
        <div class="sticky-save"><button class="btn primary block" type="submit">Lưu nhật ký</button></div>
      </form>`,
      mount(root) {
        const f = $('#logForm', root); const photos = [];
        const matOpts = db().materials.map((x) => `<option value="${x.id}">${esc(x.name)} (${x.unit})</option>`).join('');
        const addMat = (mid, q) => { const d = document.createElement('div'); d.className = 'line-item'; d.innerHTML = `<select class="inp" aria-label="Vật tư">${matOpts}</select><input class="inp" type="number" min="0" step="1" value="${q || ''}" placeholder="SL" aria-label="Số lượng"><button type="button" class="icon-btn" aria-label="Bỏ dòng">${icon('x')}</button>`; if (mid) d.querySelector('select').value = mid; d.querySelector('button').onclick = () => { d.remove(); calc(); }; $('#matRows', root).append(d); };
        const addOther = () => { const d = document.createElement('div'); d.className = 'line-item other'; d.innerHTML = `<input class="inp" placeholder="Nội dung (vận chuyển, thuê máy...)" aria-label="Nội dung chi"><input class="inp" type="number" min="0" step="1000" placeholder="Số tiền" aria-label="Số tiền"><button type="button" class="icon-btn" aria-label="Bỏ dòng">${icon('x')}</button>`; d.querySelector('button').onclick = () => { d.remove(); calc(); }; $('#otherRows', root).append(d); };
        if (exp) { addMat('m1', 3); addMat('m3', 30); $('#addMat', root).onclick = () => addMat(); $('#addOther', root).onclick = addOther; }

        const readWorkers = () => (att ? readWorkerRows(root, team) : []);
        const setTxt = (sel, t) => { const el = $(sel, root); if (el) el.textContent = t; };
        const fuelL = () => (exp ? +$('#fFuel', root).value || 0 : 0);
        const readMats = () => $$('#matRows .line-item', root).map((d) => ({ materialId: d.querySelector('select').value, qty: +d.querySelector('input').value || 0 })).filter((x) => x.qty > 0);
        const readOthers = () => $$('#otherRows .line-item', root).map((d) => { const [a, c] = d.querySelectorAll('input'); return { category: a.value.trim() || 'Phát sinh', note: a.value.trim(), amount: +c.value || 0 }; }).filter((x) => x.amount > 0);
        function calc() {
          const d1 = parseFloat($('#fD1', root).value); const kl = isNaN(d1) ? 0 : Math.max(0, d1 - d0);
          $('#kl', root).textContent = m(kl);
          $('#klNote', root).textContent = `Sau ngày này: ${m(isNaN(d1) ? d0 : Math.max(d0, d1))} / ${m(b.designDepth)} (${pct(Math.min(1, (isNaN(d1) ? d0 : d1) / b.designDepth))})`;
          const ws = readWorkers();
          const labor = G.laborOfLog({ workers: ws });
          const mats = readMats().reduce((a, x) => a + x.qty * G.mat(x.materialId).price, 0);
          const fuel = fuelL() * G.FUEL_PRICE;
          const oth = readOthers().reduce((a, x) => a + x.amount, 0);
          setTxt('#attCount', `${ws.length}/${team.length} đi làm`);
          setTxt('#laborDay', moneyFull(labor));
          setTxt('#costDay', moneyFull(labor + mats + fuel + oth));
        }
        f.addEventListener('input', calc); f.addEventListener('change', calc); calc();

        $('#fPhoto', root).addEventListener('change', async (e) => {
          for (const file of e.target.files) {
            if (photos.length >= 6) break;
            const src = await shrink(file); photos.push(src);
            const img = new Image(); img.src = src; img.alt = 'Ảnh hiện trường'; $('#photoPrev', root).append(img);
          }
          e.target.value = '';
        });

        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const err = $('#eD1', root); const raw = parseFloat($('#fD1', root).value);
          const d1 = isNaN(raw) ? NaN : Math.round(raw * 10) / 10; // độ sâu ghi tới 0,1 m
          let msg = '';
          if (isNaN(d1)) msg = 'Nhập độ sâu cuối ngày.';
          else if (d1 <= d0) msg = `Độ sâu cuối phải lớn hơn độ sâu đầu (${nf(d0, 1)} m).`;
          else if (d1 > b.designDepth) msg = `Vượt độ sâu thiết kế ${b.designDepth} m. Nếu khoan sâu hơn, cập nhật thiết kế trước.`;
          err.hidden = !msg; err.textContent = msg;
          if (msg) { $('#fD1', root).focus(); return; }
          const ws = readWorkers();
          if (att && !ws.length) { toast('Chọn ít nhất một nhân công đi làm'); return; }
          const log = G.addLog({ boreholeId: b.id, date: $('#fDate', root).value, d0, d1, workers: ws, attendancePending: !att, createdBy: me.id, note: $('#fNote', root).value.trim(), confirmedBy: $('#fConf', root).value, photos, materials: exp ? readMats() : [], fuel: fuelL(), others: exp ? readOthers() : [] });
          updateNet(); holeTab = 'log';
          toast(log.synced ? 'Đã lưu nhật ký' : 'Đã lưu trên máy, sẽ đồng bộ khi có mạng');
          location.replace('#/borehole/' + b.id);
        });
      },
    };
  }
  function shrink(file) {
    return new Promise((res) => {
      const rd = new FileReader();
      rd.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 480 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.7)); }; img.src = rd.result; };
      rd.readAsDataURL(file);
    });
  }

  // ======================================================================
  // MÀN HÌNH 3 – QUẢN LÝ CHI PHÍ
  // ======================================================================
  let costProject = 'all';
  function viewCosts() {
    if (costProject !== 'all' && !seeProject(costProject)) costProject = 'all';
    const opts = myProjects().map((p) => `<option value="${p.id}">${esc(p.code)}, ${esc(p.name)}</option>`).join('');
    return {
      title: 'Quản lý chi phí', nav: 'costs',
      html: `<div class="field" style="max-width:420px"><label for="cProj">Dự án</label><select id="cProj"><option value="all">Tất cả dự án</option>${opts}</select></div><div id="costBody"></div>`,
      mount(root) {
        $('#cProj', root).value = costProject;
        const draw = () => {
          charts.forEach((c) => c.destroy()); charts = [];
          const holes = myHoles().filter((b) => costProject === 'all' || b.projectId === costProject).map((b) => ({ b, s: G.boreholeStats(b) }));
          const tot = { labor: 0, material: 0, fuel: 0, other: 0 }; holes.forEach(({ s }) => COST_GROUPS.forEach((g) => (tot[g.key] += s[g.key])));
          const total = tot.labor + tot.material + tot.fuel + tot.other; const depth = holes.reduce((a, h) => a + h.s.depth, 0);
          const ser = G.dailySeries(holes.map((h) => h.b.id)); const months = {};
          ser.forEach((d) => { const k = d.date.slice(0, 7); const o = (months[k] = months[k] || { labor: 0, material: 0, fuel: 0, other: 0 }); COST_GROUPS.forEach((g) => (o[g.key] += d[g.key])); });
          const teams = {}; holes.forEach(({ b, s }) => { const o = (teams[b.teamId] = teams[b.teamId] || { total: 0, depth: 0, holes: 0 }); o.total += s.total; o.depth += s.depth; o.holes++; });
          const act = holes.filter((h) => h.s.total > 0).sort((a, c) => c.s.total - a.s.total);
          $('#costBody', root).innerHTML = `
            <div class="grid two four">${kpi('Tổng chi phí đã phát sinh', money(total), depth ? money(total / depth) + ' mỗi mét khoan' : '', 'lead')}
              ${COST_GROUPS.map((g) => kpi(g.label, money(tot[g.key]), total ? pct(tot[g.key] / total) + ' tổng chi phí' : '')).join('')}</div>
            <div class="grid lg-two mt">
              <div class="card"><h2>Chi phí theo tháng</h2><div class="chart-box"><canvas id="cMonth"></canvas></div>${legend(COST_GROUPS)}</div>
              <div class="card"><h2>Ba nhóm chi phí chính</h2>
                <h3>Chi phí lương</h3><p class="small" style="margin:0 0 10px">Lương nhân công, kỹ thuật, cán bộ quản lý: <b class="num">${moneyFull(tot.labor)}</b></p>
                <h3>Chi phí vật tư</h3><p class="small" style="margin:0 0 10px">Ống mẫu, mũi khoan, dung dịch khoan, vật tư tiêu hao: <b class="num">${moneyFull(tot.material)}</b></p>
                <h3>Chi phí khác</h3><p class="small" style="margin:0">Nhiên liệu <b class="num">${moneyFull(tot.fuel)}</b>, vận chuyển, thuê máy, ăn ở, phát sinh <b class="num">${moneyFull(tot.other)}</b></p></div>
            </div>
            <div class="card mt"><h2>Chi phí theo từng hố khoan</h2><div class="chart-box" style="height:${Math.max(200, act.length * 26 + 40)}px"><canvas id="cHole"></canvas></div>${legend(COST_GROUPS)}</div>
            <div class="card mt"><h2>Chi phí theo tổ khoan</h2><div class="table-wrap"><table class="t"><thead><tr><th>Tổ khoan</th><th class="r">Số hố</th><th class="r">Khối lượng</th><th class="r">Chi phí</th><th class="r">Mỗi mét</th></tr></thead><tbody>
              ${Object.entries(teams).map(([id, o]) => `<tr><td>${esc(db().teams.find((t) => t.id === id).name)}</td><td class="r">${o.holes}</td><td class="r">${m(o.depth)}</td><td class="r">${money(o.total)}</td><td class="r">${o.depth ? money(o.total / o.depth) : '—'}</td></tr>`).join('')}
            </tbody></table></div></div>`;
          const mk = Object.keys(months).sort();
          chart($('#cMonth', root), { type: 'bar', data: { labels: mk.map((k) => 'Th ' + k.slice(5) + '/' + k.slice(0, 4)), datasets: COST_GROUPS.map((g) => ({ label: g.label, data: mk.map((k) => months[k][g.key]), backgroundColor: css(g.var) })) },
            options: { scales: { x: { stacked: true }, y: { stacked: true, ...moneyAxis } }, plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + money(c.raw) } } } } });
          chart($('#cHole', root), { type: 'bar', data: { labels: act.map((h) => h.b.code), datasets: COST_GROUPS.map((g) => ({ label: g.label, data: act.map((h) => h.s[g.key]), backgroundColor: css(g.var) })) },
            options: { indexAxis: 'y', scales: { y: { stacked: true }, x: { stacked: true, ...moneyAxis } }, onClick: (e, els) => { if (els.length) location.hash = '#/borehole/' + act[els[0].index].b.id; }, plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + money(c.raw) } } } } });
        };
        draw();
        $('#cProj', root).addEventListener('change', (e) => { costProject = e.target.value; draw(); });
      },
    };
  }

  // ======================================================================
  // DASHBOARD BÁO CÁO
  // ======================================================================
  function viewReports() {
    const ps = myProjects().map((p) => ({ p, s: G.projectStats(p) }));
    const T = (f) => ps.reduce((a, x) => a + f(x.s), 0);
    const design = T((s) => s.designTotal), done = T((s) => s.doneTotal), cost = T((s) => s.cost.total), value = T((s) => s.done), contract = T((s) => s.contract);
    const holes = ps.flatMap((x) => x.s.holes).filter((h) => h.s.depth > 0).sort((a, b) => b.s.perM - a.s.perM);
    const avgM = done ? cost / done : 0;
    return {
      title: 'Dashboard báo cáo', nav: 'reports',
      html: `
      <div class="grid two four">
        ${kpi('Tổng tiến độ các dự án', pct(design ? done / design : 0), `${ps.length} dự án, ${ps.reduce((a, x) => a + x.s.holes.length, 0)} hố khoan`, 'lead')}
        ${kpi('Khối lượng đã thực hiện', m(done), 'trên ' + m(design))}
        ${kpi('Tổng chi phí', money(cost), money(avgM) + ' mỗi mét')}
        ${kpi('Lợi nhuận dự kiến', money(value - cost), value ? 'Biên ' + pct((value - cost) / value) + ' trên giá trị thực hiện' : '')}
      </div>
      <div class="card mt"><h2>Hợp đồng, thực hiện và chi phí theo dự án</h2><div class="chart-box tall"><canvas id="rProj"></canvas></div>
        ${legend([{ label: 'Giá trị hợp đồng', var: '--primary-soft' }, { label: 'Giá trị thực hiện', var: '--primary' }, { label: 'Chi phí', var: '--material' }])}</div>
      <div class="card mt"><h2>Tiến độ từng dự án</h2><div class="table-wrap"><table class="t"><thead><tr><th>Dự án</th><th style="min-width:120px">Tiến độ</th><th class="r">Khối lượng</th><th class="r">Thực hiện</th><th class="r">Chi phí</th><th class="r">Lợi nhuận</th></tr></thead><tbody>
        ${ps.map(({ p, s }) => `<tr><td><a href="#/project/${p.id}">${esc(p.code)}</a><div class="small muted">${esc(p.name)}</div></td><td>${bar(s.progress)}<div class="small muted">${pct(s.progress)}</div></td><td class="r">${m(s.doneTotal)}</td><td class="r">${money(s.done)}</td><td class="r">${money(s.cost.total)}</td><td class="r">${money(s.profit)}</td></tr>`).join('')}
        </tbody><tfoot><tr><td>Tổng</td><td></td><td class="r">${m(done)}</td><td class="r">${money(value)}</td><td class="r">${money(cost)}</td><td class="r">${money(value - cost)}</td></tr></tfoot></table></div>
        <p class="small muted">Tổng giá trị hợp đồng: ${moneyFull(contract)}. Giá trị thực hiện G_TH = Σ(KL × ĐG) cho khoan, thí nghiệm SPT và mẫu nguyên dạng.</p></div>
      <div class="card mt"><h2>So sánh chi phí mỗi mét giữa các hố khoan</h2><p class="small muted" style="margin-top:-6px">Đường kẻ là mức trung bình ${money(avgM)} mỗi mét. Chạm vào cột để mở hố khoan.</p>
        <div class="chart-box" style="height:${Math.max(220, holes.length * 22 + 40)}px"><canvas id="rPerM"></canvas></div></div>
      <div class="row mt wrap"><button class="btn" id="csvBtn">${icon('download')}Xuất Excel (CSV)</button><button class="btn" id="printBtn">In hoặc lưu PDF</button></div>`,
      mount(root) {
        chart($('#rProj', root), { type: 'bar', data: { labels: ps.map((x) => x.p.code), datasets: [
          { label: 'Giá trị hợp đồng', data: ps.map((x) => x.s.contract), backgroundColor: css('--primary-soft'), borderColor: css('--primary'), borderWidth: 1 },
          { label: 'Giá trị thực hiện', data: ps.map((x) => x.s.done), backgroundColor: css('--primary') },
          { label: 'Chi phí', data: ps.map((x) => x.s.cost.total), backgroundColor: css('--material') }] },
          options: { scales: { y: moneyAxis }, plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + money(c.raw) } } } } });
        const avgLine = { id: 'avg', afterDatasetsDraw(c) { const x = c.scales.x.getPixelForValue(avgM); const { top, bottom } = c.chartArea; const g = c.ctx; g.save(); g.strokeStyle = css('--ink'); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke(); g.restore(); } };
        chart($('#rPerM', root), { type: 'bar', plugins: [avgLine], data: { labels: holes.map((h) => h.bh.code), datasets: [{ data: holes.map((h) => h.s.perM), backgroundColor: holes.map((h) => (h.s.perM > avgM * 1.1 ? css('--issue') : css('--fuel'))) }] },
          options: { indexAxis: 'y', scales: { x: moneyAxis }, onClick: (e, els) => { if (els.length) location.hash = '#/borehole/' + holes[els[0].index].bh.id; }, plugins: { tooltip: { callbacks: { label: (c) => money(c.raw) + ' mỗi mét' } } } } });
        $('#printBtn', root).onclick = () => window.print();
        $('#csvBtn', root).onclick = () => {
          const head = ['Dự án', 'Hố khoan', 'Tổ khoan', 'Trạng thái', 'Độ sâu thiết kế (m)', 'Độ sâu thực hiện (m)', 'Tiến độ (%)', 'Lương', 'Vật tư', 'Nhiên liệu', 'Chi phí khác', 'Tổng chi phí', 'Chi phí/m', 'Giá trị thực hiện'];
          const rows = myHoles().map((b) => { const s = G.boreholeStats(b); return [db().projects.find((p) => p.id === b.projectId).code, b.code, db().teams.find((t) => t.id === b.teamId).name, STATUS[s.status].label, b.designDepth, s.depth, Math.round(s.progress * 100), Math.round(s.labor), Math.round(s.material), Math.round(s.fuel), Math.round(s.other), Math.round(s.total), Math.round(s.perM), Math.round(s.value)]; });
          const csv = '﻿' + [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'bao-cao-ho-khoan-' + G.iso(G.today()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        };
      },
    };
  }

  // ======================================================================
  // ĐĂNG NHẬP
  // ======================================================================
  const initials = (n) => { const w = n.trim().split(/\s+/); return (w[w.length - 1][0] + (w.length > 1 ? w[0][0] : '')).toUpperCase(); };
  function viewLogin() {
    if (REMOTE) return viewRemoteLogin();
    const users = db().users.filter((u) => u.active);
    return {
      title: 'Đăng nhập', bare: true,
      html: `<div class="login">
        <div class="brand-lg"><img src="assets/logo-mark.svg" alt=""><span><b>GEOSIMCO</b><br><small>Data Hub, quản lý dự án khảo sát địa chất</small></span></div>
        <h1 style="font-size:22px;margin:0 0 4px">Đăng nhập</h1>
        <p class="muted" style="margin:0 0 20px">Chọn tài khoản để dùng thử. Mỗi tài khoản có vai trò và phạm vi dữ liệu riêng.</p>
        ${users.map((u) => `<button class="acct" data-u="${u.id}"><span class="av">${esc(initials(u.name))}</span><span><span class="nm">${esc(u.name)}</span><br><span class="rl">${esc(ROLES[u.role].label)}, ${esc(scopeText(u))}</span></span></button>`).join('')}
        <p class="small muted mt">Bản mẫu không dùng mật khẩu. Bản triển khai thật sẽ đăng nhập bằng tài khoản và mật khẩu, quyền được kiểm tra trên máy chủ.</p>
      </div>`,
      mount(root) {
        $$('.acct', root).forEach((b) => b.addEventListener('click', () => { signIn(b.dataset.u); location.hash = '#/map'; toast('Xin chào ' + me.name); }));
      },
    };
  }


  function loginShell(inner) {
    return `<div class="login">
        <div class="brand-lg"><img src="assets/logo-mark.svg" alt=""><span><b>GEOSIMCO</b><br><small>Data Hub, quản lý dự án khảo sát địa chất</small></span></div>${inner}</div>`;
  }
  let pendingProfile = null; // tài khoản đã đăng nhập nhưng chưa được kích hoạt
  function viewRemoteLogin() {
    if (pendingProfile) {
      return { title: 'Chờ kích hoạt', bare: true, html: loginShell(`<h1 style="font-size:22px;margin:0 0 8px">Tài khoản chờ kích hoạt</h1>
        <p class="muted">Bạn đã đăng nhập bằng <b>${esc(pendingProfile)}</b> nhưng tài khoản chưa được giao quyền. Nhờ Quản trị hệ thống kích hoạt trong mục Tài khoản, sau đó tải lại trang.</p>
        <div class="row mt"><button class="btn primary" id="reload">Tải lại</button><button class="btn" id="out">Đăng xuất</button></div>`),
        mount(root) { $('#reload', root).onclick = () => location.reload(); $('#out', root).onclick = async () => { await R.signOut(); pendingProfile = null; render(); }; } };
    }
    return {
      title: 'Đăng nhập', bare: true,
      html: loginShell(`<h1 style="font-size:22px;margin:0 0 16px">Đăng nhập</h1>
        <form id="loginForm" novalidate>
          <div class="field"><label for="lEmail">Email</label><input id="lEmail" type="email" autocomplete="username" inputmode="email" required></div>
          <div class="field"><label for="lPw">Mật khẩu</label><input id="lPw" type="password" autocomplete="current-password" required></div>
          <span class="err small" id="lErr" hidden></span>
          <button class="btn primary block mt-s" type="submit" id="lBtn">Đăng nhập</button>
        </form>
        <button class="btn block mt-s" id="lForgot" type="button">Quên mật khẩu</button>
        <p class="small muted mt">Tài khoản do Quản trị hệ thống cấp. Chưa có tài khoản, liên hệ quản trị.</p>`),
      mount(root) {
        const err = (m) => { const e = $('#lErr', root); e.hidden = !m; e.textContent = m || ''; };
        $('#loginForm', root).addEventListener('submit', async (e) => {
          e.preventDefault();
          const email = $('#lEmail', root).value.trim(); const pw = $('#lPw', root).value;
          if (!email || !pw) { err('Nhập email và mật khẩu.'); return; }
          const btn = $('#lBtn', root); btn.disabled = true; btn.textContent = 'Đang đăng nhập...'; err('');
          try { await R.signIn(email, pw); await refresh(true); if (me) { location.hash = '#/map'; toast('Xin chào ' + me.name); } }
          catch (ex) { err(/Invalid login/i.test(ex.message) ? 'Email hoặc mật khẩu không đúng.' : !navigator.onLine ? 'Cần có mạng để đăng nhập lần đầu.' : /fetch|network/i.test(ex.message) ? 'Không kết nối được máy chủ Supabase. Kiểm tra địa chỉ trong config.js và kết nối mạng.' : 'Không đăng nhập được: ' + ex.message); }
          btn.disabled = false; btn.textContent = 'Đăng nhập';
        });
        $('#lForgot', root).addEventListener('click', async () => {
          const email = $('#lEmail', root).value.trim();
          if (!email) { err('Nhập email trước, rồi bấm Quên mật khẩu.'); $('#lEmail', root).focus(); return; }
          try { await R.resetPassword(email); err(''); toast('Đã gửi email đặt lại mật khẩu tới ' + email); } catch (ex) { err('Không gửi được email: ' + ex.message); }
        });
      },
    };
  }

  // tải dữ liệu từ máy chủ (hoặc bản sao trên máy khi mất mạng)
  async function refresh(fromLogin) {
    if (!REMOTE) return;
    const sess = await R.session();
    if (!sess) { me = null; render(); return; }
    let data = null;
    try { data = await R.loadAll(); }
    catch (e) {
      const c = R.readCache();
      if (c) { data = c.db; if (!fromLogin) toast('Đang dùng dữ liệu lưu trên máy từ ' + new Date(c.at).toLocaleString('vi-VN')); }
      else { toast('Không tải được dữ liệu: ' + (e.message || e)); }
    }
    if (!data) { render(); return; }
    G.attachRemote(R, data); G.save();
    loadMe();
    const prof = data.users.find((u) => u.id === R.uid);
    pendingProfile = !me ? (prof ? prof.username || prof.name : sess.user.email) : null;
    updateNet(); render();
  }

  // ======================================================================
  // QUẢN TRỊ TÀI KHOẢN VÀ PHÂN QUYỀN
  // ======================================================================
  function viewUsers() {
    const users = db().users;
    return {
      title: 'Tài khoản và phân quyền', nav: 'users',
      html: `<div class="card"><div class="row between"><h2 style="margin:0">Tài khoản (${users.length})</h2><button class="btn sm primary" id="addUser">${icon('plus')}Thêm tài khoản</button></div>
        <ul class="list mt-s">${users.map((u) => `<li><button class="acct" style="border:0;border-top:1px solid var(--line);border-radius:0;padding:12px 0" data-edit="${u.id}">
          <span class="av">${esc(initials(u.name))}</span><span style="flex:1"><span class="nm">${esc(u.name)}</span> ${u.active ? '' : '<span class="tag">Đã khoá</span>'}${u.id === me.id ? ' <span class="tag">Bạn</span>' : ''}<br>
          <span class="rl">${esc(ROLES[u.role].label)}, ${esc(scopeText(u))}</span></span></button></li>`).join('')}</ul></div>
        <div class="card"><h2>Bảng quyền theo vai trò</h2><div class="table-wrap"><table class="t matrix"><thead><tr><th>Quyền</th>${Object.values(ROLES).map((r) => `<th>${esc(r.label)}</th>`).join('')}</tr></thead><tbody>
          ${Object.entries(PERMS).map(([k, l]) => `<tr><td>${esc(l)}</td>${Object.values(ROLES).map((r) => r.perms.includes(k) ? '<td class="y" aria-label="Có">✓</td>' : '<td class="n" aria-label="Không">–</td>').join('')}</tr>`).join('')}
          <tr><td>Phạm vi dữ liệu</td>${Object.values(ROLES).map((r) => `<td class="small">${r.scope === 'all' ? 'Mọi dự án' : r.scope === 'team' ? 'Hố khoan của tổ' : 'Dự án được giao'}</td>`).join('')}</tr>
        </tbody></table></div></div>`,
      mount(root) {
        $('#addUser', root).addEventListener('click', () => (REMOTE ? openSheet(`<h2 id="sheetTitle">Thêm tài khoản</h2>
          <ol class="small" style="padding-left:18px"><li>Mở trang quản trị Supabase của dự án, chọn <b>Authentication</b>, rồi <b>Users</b>.</li>
          <li>Bấm <b>Add user</b>, chọn <b>Send invitation</b> (gửi email mời) hoặc <b>Create new user</b> (đặt sẵn mật khẩu).</li>
          <li>Người mới xuất hiện trong danh sách này ở trạng thái <b>Đã khoá</b>. Bấm vào để giao vai trò, dự án và kích hoạt.</li></ol>
          <button class="btn primary block mt" data-close>Đã hiểu</button>`) : userSheet(null)));
        $$('[data-edit]', root).forEach((b) => b.addEventListener('click', () => userSheet(db().users.find((u) => u.id === b.dataset.edit))));
      },
    };
  }
  function userSheet(u) {
    const isNew = !u; const self = u && u.id === me.id;
    u = u ? JSON.parse(JSON.stringify(u)) : { name: '', username: '', role: 'tech', scope: [], active: true };
    const projChecks = () => db().projects.map((p) => `<label class="check"><input type="checkbox" data-proj="${p.id}" ${Array.isArray(u.scope) && u.scope.includes(p.id) ? 'checked' : ''}>${esc(p.code)}, ${esc(p.name)}</label>`).join('');
    const teamOpts = () => db().teams.map((t) => `<option value="${t.id}" ${u.scope && u.scope.team === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
    openSheet(`<h2 id="sheetTitle">${isNew ? 'Thêm tài khoản' : 'Sửa tài khoản'}</h2>
      <div class="field mt"><label for="uName">Họ và tên</label><input id="uName" value="${esc(u.name)}" autocomplete="off"></div>
      <div class="field"><label for="uUser">Tên đăng nhập</label><input id="uUser" value="${esc(u.username)}" autocomplete="off" autocapitalize="off"></div>
      <div class="field"><label for="uRole">Vai trò</label><select id="uRole" ${self ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${esc(r.label)}, ${esc(r.desc.toLowerCase())}</option>`).join('')}</select>
        ${self ? '<span class="hint">Bạn không thể tự đổi vai trò của mình.</span>' : ''}</div>
      <div id="scopeBox"></div>
      <label class="check"><input type="checkbox" id="uActive" ${u.active ? 'checked' : ''} ${self ? 'disabled' : ''}>Tài khoản đang hoạt động</label>
      <span class="err small" id="uErr" hidden></span>
      <button class="btn primary block mt" id="uSave">${isNew ? 'Tạo tài khoản' : 'Lưu thay đổi'}</button>`, (pn) => {
      const drawScope = () => {
        const role = $('#uRole', pn).value; const t = ROLES[role].scope;
        $('#scopeBox', pn).innerHTML = t === 'all' ? '<p class="small muted">Vai trò này được xem tất cả dự án.</p>'
          : t === 'team' ? `<div class="field"><label for="uTeam">Tổ khoan phụ trách</label><select id="uTeam">${teamOpts()}</select></div>`
          : `<div class="field"><span class="lbl">Dự án được giao</span>${projChecks()}</div>`;
      };
      drawScope();
      $('#uRole', pn).addEventListener('change', drawScope);
      $('#uSave', pn).addEventListener('click', () => {
        const err = $('#uErr', pn); const name = $('#uName', pn).value.trim(); const username = $('#uUser', pn).value.trim().toLowerCase();
        const role = $('#uRole', pn).value; const t = ROLES[role].scope;
        let msg = '';
        if (!name) msg = 'Nhập họ và tên.';
        else if (!/^[a-z0-9._-]{3,}$/.test(username)) msg = 'Tên đăng nhập từ 3 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch.';
        else if (db().users.some((x) => x.username === username && x.id !== u.id)) msg = 'Tên đăng nhập đã có người dùng.';
        const scope = t === 'all' ? 'all' : t === 'team' ? { team: $('#uTeam', pn).value } : $$('[data-proj]', pn).filter((c) => c.checked).map((c) => c.dataset.proj);
        if (!msg && Array.isArray(scope) && !scope.length) msg = 'Chọn ít nhất một dự án cho vai trò này.';
        err.hidden = !msg; err.textContent = msg;
        if (msg) return;
        G.saveUser({ ...u, name, username, role, scope, active: self ? true : $('#uActive', pn).checked });
        loadMe(); closeSheet(); toast(isNew ? 'Đã tạo tài khoản ' + username : 'Đã lưu tài khoản'); render();
      });
    });
  }

  async function boot() {
    if (REMOTE && R.failed) { $('#view').innerHTML = '<div class="card empty mt">Không tải được thư viện Supabase. Kiểm tra kết nối Internet rồi tải lại trang.</div>'; return; }
    if (!REMOTE) { updateNet(); render(); return; }
    $('#view').innerHTML = '<p class="empty">Đang tải dữ liệu...</p>';
    R.onChange(({ synced }) => { if (synced) G.markSynced(synced); updateNet(); });
    R.onError((op, e) => { updateNet(); toast('Máy chủ từ chối thay đổi (' + (e.message || 'không đủ quyền') + '). Đã tải lại dữ liệu.'); refresh(); });
    R.onAuth((evt) => { if (evt === 'SIGNED_OUT') { me = null; render(); } if (evt === 'PASSWORD_RECOVERY') setTimeout(askNewPassword, 300); });
    await refresh();
  }
  function askNewPassword() {
    openSheet(`<h2 id="sheetTitle">Đặt mật khẩu mới</h2><div class="field mt"><label for="npw">Mật khẩu mới (ít nhất 8 ký tự)</label><input id="npw" type="password" autocomplete="new-password"></div>
      <span class="err small" id="npwErr" hidden></span><button class="btn primary block" id="npwSave">Lưu mật khẩu</button>`, (pn) => {
      $('#npwSave', pn).onclick = async () => {
        const v = $('#npw', pn).value; const e = $('#npwErr', pn);
        if (v.length < 8) { e.hidden = false; e.textContent = 'Mật khẩu cần ít nhất 8 ký tự.'; return; }
        try { await R.updatePassword(v); closeSheet(); toast('Đã đổi mật khẩu'); } catch (ex) { e.hidden = false; e.textContent = ex.message; }
      };
    });
  }
  boot();
})();
