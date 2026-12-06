/* GEOSIMCO Data Hub – kết nối Supabase
   - Đọc toàn bộ dữ liệu người dùng được phép xem (RLS lọc trên máy chủ) vào bộ nhớ.
   - Mọi thao tác ghi đưa vào hàng đợi, lưu trên máy; có mạng thì gửi lần lượt.
   - Mất mạng vẫn mở app được nhờ bản sao dữ liệu lần tải gần nhất. */
(function () {
  const cfg = window.GDH_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) { window.GDHRemote = null; return; }
  if (!window.supabase || !window.supabase.createClient) {
    console.error('Không tải được thư viện Supabase');
    window.GDHRemote = { failed: true };
    return;
  }
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  const QUEUE_KEY = 'gdh-remote-queue';
  const CACHE_KEY = 'gdh-remote-cache';
  let uid = null;
  let queue = [];
  let flushing = null;
  let onChange = () => {};
  let onError = () => {};

  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('Không lưu được', k, e); } },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} },
  };
  queue = ls.get(QUEUE_KEY) || [];

  // ---------- đọc dữ liệu ----------
  async function fetchAll(table, select = '*') {
    const page = 1000; let from = 0; const all = [];
    for (;;) {
      const { data, error } = await sb.from(table).select(select).range(from, from + page - 1);
      if (error) throw error;
      all.push(...data);
      if (data.length < page) return all;
      from += page;
    }
  }
  const num = (v) => (v === null || v === undefined ? null : +v);

  async function loadAll() {
    const [profiles, members, projects, finance, teams, employees, rates, boreholes, logs, attendance, materials, matTx, expenses, advances] = await Promise.all([
      fetchAll('profiles'), fetchAll('project_members'), fetchAll('projects'), fetchAll('project_finance'), fetchAll('teams'),
      fetchAll('employees'), fetchAll('employee_rates'), fetchAll('boreholes'), fetchAll('drilling_logs'), fetchAll('attendance'),
      fetchAll('materials'), fetchAll('material_transactions'), fetchAll('expenses'), fetchAll('advances'),
    ]);
    const fin = Object.fromEntries(finance.map((f) => [f.project_id, f]));
    const rate = Object.fromEntries(rates.map((r) => [r.employee_id, num(r.daily_rate)]));
    const att = {};
    attendance.forEach((a) => (att[a.log_id] = att[a.log_id] || []).push({ empId: a.employee_id, cong: num(a.workdays), ot: num(a.overtime_hours) }));
    const memberOf = {};
    members.forEach((m) => (memberOf[m.user_id] = memberOf[m.user_id] || []).push(m.project_id));
    const scopeOf = (p) => (['owner', 'director', 'accountant', 'admin'].includes(p.role) ? 'all' : p.role === 'leader' ? { team: p.team_id } : memberOf[p.id] || []);

    // ảnh hiện trường: tạo đường dẫn tạm thời để xem (hết hạn sau 6 giờ)
    const paths = logs.flatMap((l) => l.photos || []);
    const signed = {};
    if (paths.length) {
      const { data } = await sb.storage.from('field-photos').createSignedUrls(paths, 6 * 3600);
      (data || []).forEach((s) => { if (s.signedUrl) signed[s.path] = s.signedUrl; });
    }

    const db = {
      version: 1, remote: true,
      projects: projects.map((p) => ({ id: p.id, code: p.code, name: p.name, client: p.client || '', contractNo: p.contract_no || '', location: p.location || '', lat: num(p.lat), lng: num(p.lng), start: p.start_date, end: p.end_date,
        prices: fin[p.id] ? { m: num(fin[p.id].price_per_m), spt: num(fin[p.id].price_spt), sample: num(fin[p.id].price_sample) } : { m: 0, spt: 0, sample: 0 } })),
      teams: teams.map((t) => ({ id: t.id, name: t.name, leaderId: t.leader_employee_id })),
      employees: employees.map((e) => ({ id: e.id, name: e.name, teamId: e.team_id, role: e.position, rate: rate[e.id] || 0 })),
      boreholes: boreholes.map((b) => ({ id: b.id, code: b.code, projectId: b.project_id, teamId: b.team_id, lat: num(b.lat), lng: num(b.lng), designDepth: num(b.design_depth), start: b.start_date, issue: b.issue })),
      logs: logs.map((l) => ({ id: l.id, boreholeId: l.borehole_id, date: l.log_date, d0: num(l.depth_from), d1: num(l.depth_to), workers: att[l.id] || [], note: l.note || '', confirmedBy: l.confirmed_by,
        photos: (l.photos || []).map((p) => signed[p]).filter(Boolean), synced: true, createdBy: l.created_by, attendancePending: l.attendance_pending })),
      matTx: matTx.map((t) => ({ id: t.id, boreholeId: t.borehole_id, logId: t.log_id, date: t.tx_date, materialId: t.material_id, qty: num(t.quantity) })),
      expenses: expenses.map((x) => ({ id: x.id, boreholeId: x.borehole_id, logId: x.log_id, date: x.expense_date, type: x.type, category: x.category, qty: num(x.quantity), unitPrice: num(x.unit_price), amount: num(x.amount), note: x.note || '' })),
      advances: advances.map((a) => ({ id: a.id, projectId: a.project_id, date: a.advance_date, amount: num(a.amount), status: a.status, note: a.note || '' })),
      materials: materials.map((m) => ({ id: m.id, name: m.name, unit: m.unit, price: num(m.price) })),
      users: profiles.map((p) => ({ id: p.id, name: p.full_name || p.username || 'Chưa đặt tên', username: p.username || '', role: p.role, scope: scopeOf(p), empId: p.employee_id, active: p.active })),
    };
    reapplyQueue(db);
    return db;
  }

  // thao tác chưa gửi vẫn phải hiện trên app sau khi tải lại dữ liệu
  function reapplyQueue(db) {
    queue.forEach((op) => {
      if (op.type === 'addLog' && !db.logs.some((l) => l.id === op.log.id)) {
        db.logs.push({ ...op.local, synced: false });
        op.mats.forEach((t) => db.matTx.push(t));
        op.exps.forEach((x) => db.expenses.push(x));
      }
    });
  }

  // ---------- hàng đợi ghi ----------
  function persist() { ls.set(QUEUE_KEY, queue); }
  function enqueue(op) { op.qid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); queue.push(op); persist(); flush(); }

  const dataUrlToBlob = async (u) => (await fetch(u)).blob();

  async function send(op) {
    const chk = ({ error }) => { if (error) throw error; };
    switch (op.type) {
      case 'addLog': {
        const paths = [];
        for (let i = 0; i < (op.photos || []).length; i++) {
          const path = `${op.log.borehole_id}/${op.log.id}-${i + 1}.jpg`;
          const { error } = await sb.storage.from('field-photos').upload(path, await dataUrlToBlob(op.photos[i]), { contentType: 'image/jpeg', upsert: false });
          if (error && !/exists|duplicate/i.test(error.message || '')) throw error;
          paths.push(path);
        }
        chk(await sb.from('drilling_logs').upsert({ ...op.log, photos: paths }, { onConflict: 'id' }));
        // ignoreDuplicates: gửi lại sau khi mất mạng giữa chừng không bị trùng dòng
        const once = { onConflict: 'id', ignoreDuplicates: true };
        if (op.attendance.length) chk(await sb.from('attendance').upsert(op.attendance, { onConflict: 'log_id,employee_id', ignoreDuplicates: true }));
        if (op.matRows.length) chk(await sb.from('material_transactions').upsert(op.matRows, once));
        if (op.expRows.length) chk(await sb.from('expenses').upsert(op.expRows, once));
        if (op.startDate) chk(await sb.from('boreholes').update({ start_date: op.startDate }).eq('id', op.log.borehole_id).is('start_date', null));
        return;
      }
      case 'deleteLog': chk(await sb.from('drilling_logs').delete().eq('id', op.id)); return;
      case 'setIssue': chk(await sb.from('boreholes').update({ issue: op.issue }).eq('id', op.id)); return;
      case 'setAttendance':
        chk(await sb.from('attendance').delete().eq('log_id', op.logId));
        if (op.rows.length) chk(await sb.from('attendance').insert(op.rows));
        chk(await sb.from('drilling_logs').update({ attendance_pending: false }).eq('id', op.logId));
        return;
      case 'addAdvance': chk(await sb.from('advances').insert(op.row)); return;
      case 'markAdvance': chk(await sb.from('advances').update({ status: 'received', advance_date: op.date }).eq('id', op.id)); return;
      case 'saveUser':
        chk(await sb.from('profiles').update(op.profile).eq('id', op.id));
        chk(await sb.from('project_members').delete().eq('user_id', op.id));
        if (op.projects.length) chk(await sb.from('project_members').insert(op.projects.map((p) => ({ user_id: op.id, project_id: p }))));
        return;
      default: throw new Error('Thao tác không rõ: ' + op.type);
    }
  }

  const isNetworkError = (e) => !navigator.onLine || /fetch|network|Failed to fetch|Load failed/i.test(String(e && (e.message || e)));

  function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      let sent = 0;
      while (queue.length && navigator.onLine) {
        const op = queue[0];
        try {
          await send(op);
          queue.shift(); persist(); sent++;
          if (op.type === 'addLog') onChange({ synced: op.log.id });
        } catch (e) {
          if (isNetworkError(e)) break; // giữ lại, thử lại khi có mạng
          // máy chủ từ chối (thường do không đủ quyền): bỏ thao tác và báo người dùng
          queue.shift(); persist();
          onError(op, e);
        }
      }
      flushing = null;
      return sent;
    })();
    return flushing;
  }
  window.addEventListener('online', () => flush());

  // ---------- đăng nhập ----------
  async function session() { const { data } = await sb.auth.getSession(); uid = data.session ? data.session.user.id : null; return data.session; }
  async function signIn(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    uid = data.user.id; return data.user;
  }
  async function signOut() {
    await sb.auth.signOut().catch(() => {});
    uid = null; ls.del(CACHE_KEY); queue = []; persist();
  }
  async function resetPassword(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw error;
  }
  async function updatePassword(pw) { const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw error; }

  window.GDHRemote = {
    client: sb,
    get uid() { return uid; },
    session, signIn, signOut, resetPassword, updatePassword, loadAll, enqueue, flush,
    queueLength: () => queue.length,
    saveCache(db) { if (uid) ls.set(CACHE_KEY, { uid, at: Date.now(), db }); },
    readCache() { const c = ls.get(CACHE_KEY); return c && c.uid === uid ? c : null; },
    onChange(fn) { onChange = fn; },
    onError(fn) { onError = fn; },
    onAuth(fn) { sb.auth.onAuthStateChange((evt, s) => fn(evt, s)); },
  };
})();
