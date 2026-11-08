/* GEO-DATA HUB – dữ liệu mẫu, lưu trữ và các công thức tính toán */
(function () {
  const STORE_KEY = 'gdh-data-v1';

  // ---------- tiện ích ngày ----------
  const DAY = 86400000;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const iso = (d) => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const addDays = (s, n) => iso(new Date(new Date(s + 'T00:00:00').getTime() + n * DAY));

  // ---------- số ngẫu nhiên có hạt giống (để dữ liệu mẫu ổn định) ----------
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const MATERIALS = [
    { id: 'm1', name: 'Ống mẫu nguyên dạng', unit: 'ống', price: 120000 },
    { id: 'm2', name: 'Mũi khoan hợp kim', unit: 'cái', price: 2500000 },
    { id: 'm3', name: 'Dung dịch bentonite', unit: 'kg', price: 18000 },
    { id: 'm4', name: 'Ống chống', unit: 'm', price: 95000 },
    { id: 'm5', name: 'Vật tư tiêu hao', unit: 'bộ', price: 150000 },
  ];
  const FUEL_PRICE = 21500;
  const OT_RATE = 1.5; // hệ số tăng ca theo giờ

  const NAMES = ['Nguyễn Văn An', 'Trần Minh Bảo', 'Lê Quang Cường', 'Phạm Đức Dũng', 'Hoàng Văn Đạt', 'Vũ Thành Hải', 'Đỗ Mạnh Hùng', 'Bùi Văn Khánh',
    'Ngô Đình Long', 'Đặng Quốc Minh', 'Lý Văn Nam', 'Trịnh Công Phúc', 'Mai Xuân Quang', 'Đinh Văn Sơn', 'Phan Thanh Tâm', 'Hồ Văn Thắng',
    'Chu Minh Tiến', 'Tạ Văn Toàn', 'Lương Đức Trung', 'Cao Văn Tuấn', 'Dương Văn Việt', 'Kiều Minh Vũ', 'Quách Văn Xuân', 'Triệu Đức Yên'];

  function seed() {
    const r = rng(20261108);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const rand = (a, b) => a + r() * (b - a);
    const T = iso(today());

    const projects = [
      { id: 'p1', code: 'P30', name: 'Khu đô thị sinh thái Đông Anh', client: 'Công ty CP Đầu tư Phát triển Đông Anh', contractNo: '15/2026/HĐ-KS', location: 'Đông Anh, Hà Nội', lat: 21.137, lng: 105.848, startOff: -26, months: 3, holes: 8, depth: [40, 60] },
      { id: 'p2', code: 'DN12', name: 'Cầu vượt sông Hàn mở rộng', client: 'Ban QLDA Giao thông Đà Nẵng', contractNo: '08/2026/HĐ-TV', location: 'Hải Châu, Đà Nẵng', lat: 16.072, lng: 108.228, startOff: -30, months: 2, holes: 6, depth: [45, 70] },
      { id: 'p3', code: 'TD05', name: 'Nhà máy xử lý nước Thủ Đức 3', client: 'Tổng Công ty Cấp nước Sài Gòn', contractNo: '21/2026/HĐ-KS', location: 'TP. Thủ Đức, TP.HCM', lat: 10.858, lng: 106.772, startOff: -14, months: 2, holes: 7, depth: [30, 50] },
      { id: 'p4', code: 'LH22', name: 'Bến cảng tổng hợp Lạch Huyện', client: 'Công ty CP Cảng Hải Phòng', contractNo: '03/2026/HĐ-KS', location: 'Cát Hải, Hải Phòng', lat: 20.832, lng: 106.948, startOff: -12, months: 3, holes: 6, depth: [50, 75] },
    ].map((p) => ({
      id: p.id, code: p.code, name: p.name, client: p.client, contractNo: p.contractNo, location: p.location, lat: p.lat, lng: p.lng,
      start: addDays(T, p.startOff), end: addDays(T, p.startOff + p.months * 30),
      prices: { m: 1150000 + Math.round(r() * 3) * 50000, spt: 180000, sample: 250000 },
      _holes: p.holes, _depth: p.depth,
    }));

    const teams = [];
    const employees = [];
    let e = 0;
    for (let t = 1; t <= 6; t++) {
      const id = 't' + t;
      const members = [];
      const size = 4 + (t % 2);
      for (let k = 0; k < size; k++) {
        const emp = { id: 'e' + (++e), name: NAMES[(e - 1) % NAMES.length], teamId: id, role: k === 0 ? 'Đội trưởng' : k === 1 ? 'Kỹ thuật' : 'Thợ khoan', rate: k === 0 ? 650000 : k === 1 ? 600000 : 450000 };
        employees.push(emp); members.push(emp.id);
      }
      teams.push({ id, name: 'Tổ khoan số ' + String(t).padStart(2, '0'), leaderId: members[0] });
    }
    const teamOf = { p1: ['t1', 't2'], p2: ['t3'], p3: ['t4', 't5'], p4: ['t6'] };

    const boreholes = [], logs = [], matTx = [], expenses = [];
    let lid = 0, mid = 0, xid = 0;
    projects.forEach((p, pi) => {
      const tms = teamOf[p.id];
      for (let h = 0; h < p._holes; h++) {
        const code = p.code + '-' + String(Math.floor(h / 4) + 1).padStart(2, '0') + '-' + String((h % 4) + 1).padStart(2, '0');
        const ang = (h / p._holes) * Math.PI * 2;
        const rad = 0.004 + r() * 0.006;
        const teamId = tms[h % tms.length];
        const design = Math.round(rand(p._depth[0], p._depth[1]) / 5) * 5;
        // lịch: các hố cùng tổ khoan nối tiếp nhau
        const order = Math.floor(h / tms.length);
        const startOff = (new Date(p.start) - today()) / DAY + order * 10 + Math.floor(r() * 2);
        const started = startOff <= -1;
        const bh = {
          id: 'b' + (boreholes.length + 1), code, projectId: p.id, teamId,
          lat: +(p.lat + Math.sin(ang) * rad).toFixed(6), lng: +(p.lng + Math.cos(ang) * rad * 1.1).toFixed(6),
          designDepth: design, start: started ? addDays(T, Math.round(startOff)) : null, issue: null,
        };
        boreholes.push(bh);
        if (!started) continue;
        let d = 0, date = bh.start;
        const team = employees.filter((x) => x.teamId === teamId);
        expenses.push({ id: 'x' + (++xid), boreholeId: bh.id, date, type: 'other', category: 'Vận chuyển', amount: 3500000, note: 'Vận chuyển máy khoan đến vị trí' });
        let n = 0;
        while (d < design && date < T) {
          const kl = Math.min(design - d, Math.round(rand(5, 8) * 2) / 2);
          const workers = team.filter(() => r() > 0.12).map((x) => ({ empId: x.id, cong: 1, ot: r() > 0.7 ? 2 : 0 }));
          logs.push({ id: 'l' + (++lid), boreholeId: bh.id, date, d0: d, d1: +(d + kl).toFixed(1), workers, note: pick(['Khoan qua lớp sét dẻo mềm', 'Lấy mẫu nguyên dạng, thí nghiệm SPT', 'Gặp lớp cát hạt trung, chống ống', 'Khoan bình thường', 'Mưa nhẹ buổi chiều, dừng 1 giờ']), confirmedBy: team[1].id, photos: [], synced: true });
          matTx.push({ id: 'mt' + (++mid), boreholeId: bh.id, date, materialId: 'm1', qty: 2 + Math.floor(r() * 3) });
          matTx.push({ id: 'mt' + (++mid), boreholeId: bh.id, date, materialId: 'm3', qty: 20 + Math.floor(r() * 20) });
          if (n % 5 === 0) matTx.push({ id: 'mt' + (++mid), boreholeId: bh.id, date, materialId: 'm2', qty: 1 });
          if (r() > 0.6) matTx.push({ id: 'mt' + (++mid), boreholeId: bh.id, date, materialId: 'm4', qty: 3 + Math.floor(r() * 4) });
          const liters = 25 + Math.floor(r() * 15);
          expenses.push({ id: 'x' + (++xid), boreholeId: bh.id, date, type: 'fuel', category: 'Dầu diesel', qty: liters, unitPrice: FUEL_PRICE, amount: liters * FUEL_PRICE, note: '' });
          if (n % 4 === 0) expenses.push({ id: 'x' + (++xid), boreholeId: bh.id, date, type: 'other', category: 'Ăn ở', amount: 1200000 + Math.round(r() * 4) * 100000, note: 'Tiền ăn ở tổ khoan' });
          if (r() > 0.93) expenses.push({ id: 'x' + (++xid), boreholeId: bh.id, date, type: 'other', category: 'Phát sinh', amount: 800000 + Math.round(r() * 10) * 100000, note: 'Sửa chữa máy bơm' });
          d = +(d + kl).toFixed(1);
          date = addDays(date, 1); n++;
        }
      }
    });
    // một hố khoan có sự cố để minh họa trạng thái màu đỏ
    const active = boreholes.filter((b) => b.start && logs.some((l) => l.boreholeId === b.id));
    const trouble = active.find((b) => b.projectId === 'p3' && !isDone(b, logs)) || active.find((b) => !isDone(b, logs));
    if (trouble) trouble.issue = 'Kẹt cần khoan ở độ sâu lớp cát, đang xử lý';

    const advances = [];
    projects.forEach((p, i) => {
      advances.push({ id: 'a' + (advances.length + 1), projectId: p.id, date: addDays(p.start, -5), amount: 0, status: 'received', note: 'Tạm ứng hợp đồng 30%', pct: 0.3 });
      if (i !== 3) advances.push({ id: 'a' + (advances.length + 1), projectId: p.id, date: addDays(p.start, 25), amount: 0, status: 'received', note: 'Thanh toán đợt 1', pct: 0.2 });
      advances.push({ id: 'a' + (advances.length + 1), projectId: p.id, date: addDays(T, 10), amount: 0, status: 'planned', note: 'Đề nghị tạm ứng đợt tiếp theo', pct: 0.15 });
    });
    projects.forEach((p) => { delete p._holes; delete p._depth; });

    return { version: 1, projects, teams, employees, boreholes, logs, matTx, expenses, advances, materials: MATERIALS };
  }

  function isDone(bh, logs) {
    const max = logs.filter((l) => l.boreholeId === bh.id).reduce((m, l) => Math.max(m, l.d1), 0);
    return max >= bh.designDepth;
  }

  // ---------- lưu trữ ----------
  let db;
  let remote = null; // đặt khi chạy với Supabase (xem backend.js)
  function attachRemote(r, remoteDb) { remote = r; db = remoteDb; }
  function load() {
    try { const s = localStorage.getItem(STORE_KEY); if (s) { db = JSON.parse(s); if (!db.users) { db.users = seedUsers(); save(); } return db; } } catch (e) { /* bỏ qua */ }
    db = seed(); db.users = seedUsers(); resolveAdvances(); save(); return db;
  }
  function save() {
    if (remote) { remote.saveCache(db); return; }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { console.warn('Không lưu được dữ liệu', e); }
  }
  function reset() { try { localStorage.removeItem(STORE_KEY); } catch (e) { /* bỏ qua */ } db = seed(); db.users = seedUsers(); resolveAdvances(); save(); }

  // tài khoản mẫu, mỗi vai trò ít nhất một người
  // scope: 'all' = mọi dự án; mảng mã dự án; hoặc { team } = chỉ hố khoan của tổ
  function seedUsers() {
    return [
      { id: 'u1', name: 'Nguyễn Hữu Thành', username: 'thanh.nh', role: 'director', scope: 'all', active: true },
      { id: 'u2', name: 'Trần Thị Hồng', username: 'hong.tt', role: 'pm', scope: ['p1', 'p2'], active: true },
      { id: 'u3', name: 'Lê Văn Quân', username: 'quan.lv', role: 'pm', scope: ['p3', 'p4'], active: true },
      { id: 'u4', name: 'Trần Minh Bảo', username: 'bao.tm', role: 'tech', scope: ['p1'], empId: 'e2', active: true },
      { id: 'u5', name: 'Đặng Quốc Minh', username: 'minh.dq', role: 'leader', scope: { team: 't3' }, empId: 'e10', active: true },
      { id: 'u6', name: 'Phạm Thu Trang', username: 'trang.pt', role: 'accountant', scope: 'all', active: true },
      { id: 'u7', name: 'Hoàng Quốc Việt', username: 'viet.hq', role: 'admin', scope: 'all', active: true },
    ];
  }
  // giá trị tạm ứng tính theo % giá trị hợp đồng
  function resolveAdvances() { db.advances.forEach((a) => { if (a.pct) { a.amount = Math.round(projectContractValue(db.projects.find((p) => p.id === a.projectId)) * a.pct / 1e6) * 1e6; delete a.pct; } }); }

  // ---------- công thức ----------
  const by = (arr, key, val) => arr.filter((x) => x[key] === val);
  const sum = (arr, f) => arr.reduce((s, x) => s + (f ? f(x) : x), 0);
  const emp = (id) => db.employees.find((e) => e.id === id);
  const mat = (id) => db.materials.find((m) => m.id === id);

  const sptCount = (depth) => Math.floor(depth / 2);
  const sampleCount = (depth) => Math.floor(depth / 3);

  function laborOfLog(l) { return sum(l.workers, (w) => { const e = emp(w.empId); return e ? e.rate * w.cong + (e.rate / 8) * OT_RATE * (w.ot || 0) : 0; }); }

  function boreholeStats(bh) {
    const logs = by(db.logs, 'boreholeId', bh.id).sort((a, b) => a.date.localeCompare(b.date) || a.d1 - b.d1);
    const depth = logs.length ? Math.max(...logs.map((l) => l.d1)) : 0;
    const progress = bh.designDepth ? Math.min(1, depth / bh.designDepth) : 0;
    const labor = sum(logs, laborOfLog);
    const mats = by(db.matTx, 'boreholeId', bh.id);
    const material = sum(mats, (t) => t.qty * (mat(t.materialId)?.price || 0));
    const exps = by(db.expenses, 'boreholeId', bh.id);
    const fuel = sum(exps.filter((x) => x.type === 'fuel'), (x) => x.amount);
    const other = sum(exps.filter((x) => x.type === 'other'), (x) => x.amount);
    const total = labor + material + fuel + other;
    const status = bh.issue ? 'issue' : depth >= bh.designDepth ? 'done' : logs.length ? 'active' : 'planned';
    const p = db.projects.find((x) => x.id === bh.projectId);
    const value = depth * p.prices.m + sptCount(depth) * p.prices.spt + sampleCount(depth) * p.prices.sample;
    return { logs, depth, progress, labor, material, fuel, other, total, perM: depth ? total / depth : 0, status, value, mats, exps, lastDate: logs.length ? logs[logs.length - 1].date : null, pending: logs.filter((l) => !l.synced).length };
  }

  function projectContractValue(p) {
    return sum(by(db.boreholes, 'projectId', p.id), (b) => b.designDepth * p.prices.m + sptCount(b.designDepth) * p.prices.spt + sampleCount(b.designDepth) * p.prices.sample);
  }

  function projectStats(p) {
    const holes = by(db.boreholes, 'projectId', p.id).map((b) => ({ bh: b, s: boreholeStats(b) }));
    const designTotal = sum(holes, (h) => h.bh.designDepth);
    const doneTotal = sum(holes, (h) => h.s.depth);
    const cost = { labor: sum(holes, (h) => h.s.labor), material: sum(holes, (h) => h.s.material), fuel: sum(holes, (h) => h.s.fuel), other: sum(holes, (h) => h.s.other) };
    cost.total = cost.labor + cost.material + cost.fuel + cost.other;
    const contract = projectContractValue(p);
    const done = sum(holes, (h) => h.s.value);
    const adv = by(db.advances, 'projectId', p.id);
    const received = sum(adv.filter((a) => a.status === 'received'), (a) => a.amount);
    const planned = sum(adv.filter((a) => a.status === 'planned'), (a) => a.amount);
    const counts = { done: 0, active: 0, planned: 0, issue: 0 };
    holes.forEach((h) => counts[h.s.status]++);
    return { holes, designTotal, doneTotal, progress: designTotal ? doneTotal / designTotal : 0, cost, contract, done, received, planned, remaining: contract - done, profit: done - cost.total, counts, adv };
  }

  // khối lượng / chi phí theo ngày cho một tập hố khoan
  function dailySeries(holeIds) {
    const map = {};
    const get = (d) => (map[d] = map[d] || { kl: 0, labor: 0, material: 0, fuel: 0, other: 0 });
    db.logs.filter((l) => holeIds.includes(l.boreholeId)).forEach((l) => { const o = get(l.date); o.kl += l.d1 - l.d0; o.labor += laborOfLog(l); });
    db.matTx.filter((t) => holeIds.includes(t.boreholeId)).forEach((t) => { get(t.date).material += t.qty * (mat(t.materialId)?.price || 0); });
    db.expenses.filter((x) => holeIds.includes(x.boreholeId)).forEach((x) => { get(x.date)[x.type === 'fuel' ? 'fuel' : 'other'] += x.amount; });
    return Object.keys(map).sort().map((d) => ({ date: d, ...map[d] }));
  }

  // ---------- ghi dữ liệu ----------
  // Chế độ mẫu: chỉ sửa dữ liệu trong trình duyệt.
  // Chế độ Supabase: sửa trong bộ nhớ ngay (app phản hồi tức thì) rồi đưa vào hàng đợi gửi lên máy chủ.
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function addLog(entry) {
    const online = navigator.onLine;
    const id = uid('l');
    const log = { id, boreholeId: entry.boreholeId, date: entry.date, d0: entry.d0, d1: entry.d1, workers: entry.workers, note: entry.note, confirmedBy: entry.confirmedBy, photos: entry.photos || [], synced: remote ? false : online, createdBy: entry.createdBy || null, attendancePending: !!entry.attendancePending };
    db.logs.push(log);
    const mats = (entry.materials || []).map((m) => ({ id: uid('mt'), boreholeId: entry.boreholeId, logId: id, date: entry.date, materialId: m.materialId, qty: m.qty }));
    const exps = [];
    if (entry.fuel > 0) exps.push({ id: uid('x'), boreholeId: entry.boreholeId, logId: id, date: entry.date, type: 'fuel', category: 'Dầu diesel', qty: entry.fuel, unitPrice: FUEL_PRICE, amount: entry.fuel * FUEL_PRICE, note: '' });
    (entry.others || []).forEach((o) => exps.push({ id: uid('x'), boreholeId: entry.boreholeId, logId: id, date: entry.date, type: 'other', category: o.category, amount: o.amount, note: o.note }));
    mats.forEach((t) => db.matTx.push(t)); exps.forEach((x) => db.expenses.push(x));
    const bh = db.boreholes.find((b) => b.id === entry.boreholeId);
    const firstLog = bh && !bh.start;
    if (firstLog) bh.start = entry.date;
    save();
    if (remote) remote.enqueue({
      type: 'addLog', local: log, mats, exps, photos: log.photos, startDate: firstLog ? entry.date : null,
      log: { id, borehole_id: log.boreholeId, log_date: log.date, depth_from: log.d0, depth_to: log.d1, note: log.note || null, confirmed_by: log.confirmedBy || null, attendance_pending: log.attendancePending, created_by: remote.uid },
      attendance: log.workers.map((w) => ({ log_id: id, employee_id: w.empId, workdays: w.cong, overtime_hours: w.ot || 0 })),
      matRows: mats.map((t) => ({ id: t.id, borehole_id: t.boreholeId, log_id: id, tx_date: t.date, material_id: t.materialId, quantity: t.qty, created_by: remote.uid })),
      expRows: exps.map((x) => ({ id: x.id, borehole_id: x.boreholeId, log_id: id, expense_date: x.date, type: x.type, category: x.category, quantity: x.qty ?? null, unit_price: x.unitPrice ?? null, amount: x.amount, note: x.note || null, created_by: remote.uid })),
    });
    return log;
  }
  function deleteLog(id) {
    const l = db.logs.find((x) => x.id === id); if (!l) return;
    db.logs = db.logs.filter((x) => x.id !== id);
    const sameDay = (t) => (t.logId ? t.logId === id : t.boreholeId === l.boreholeId && t.date === l.date && t.category !== 'Vận chuyển');
    db.matTx = db.matTx.filter((t) => !sameDay(t));
    db.expenses = db.expenses.filter((x) => !sameDay(x));
    save();
    if (remote) remote.enqueue({ type: 'deleteLog', id });
  }
  function setIssue(bhId, text) {
    const b = db.boreholes.find((x) => x.id === bhId); if (!b) return;
    b.issue = text || null; save();
    if (remote) remote.enqueue({ type: 'setIssue', id: bhId, issue: b.issue });
  }
  function setAttendance(logId, workers, by) {
    const l = db.logs.find((x) => x.id === logId); if (!l) return;
    l.workers = workers; l.attendancePending = false; l.attendanceBy = by || null;
    if (!remote) l.synced = navigator.onLine && l.synced;
    save();
    if (remote) remote.enqueue({ type: 'setAttendance', logId, rows: workers.map((w) => ({ log_id: logId, employee_id: w.empId, workdays: w.cong, overtime_hours: w.ot || 0 })) });
  }
  function addAdvance(a) {
    const row = { id: uid('a'), projectId: a.projectId, date: a.date, amount: a.amount, status: a.status, note: a.note, createdBy: a.createdBy || null };
    db.advances.push(row); save();
    if (remote) remote.enqueue({ type: 'addAdvance', row: { id: row.id, project_id: row.projectId, advance_date: row.date, amount: row.amount, status: row.status, note: row.note, created_by: remote.uid } });
  }
  function markAdvanceReceived(id, dateStr) {
    const a = db.advances.find((x) => x.id === id); if (!a) return;
    a.status = 'received'; a.date = dateStr; save();
    if (remote) remote.enqueue({ type: 'markAdvance', id, date: dateStr });
  }
  function saveUser(u) {
    const i = db.users.findIndex((x) => x.id === u.id);
    if (i >= 0) db.users[i] = u; else if (!remote) db.users.push({ ...u, id: uid('u') });
    save();
    if (remote && i >= 0) remote.enqueue({
      type: 'saveUser', id: u.id, projects: Array.isArray(u.scope) ? u.scope : [],
      profile: { full_name: u.name, username: u.username, role: u.role, active: u.active, team_id: u.scope && u.scope.team ? u.scope.team : null },
    });
  }
  function markSynced(logId) { const l = db.logs.find((x) => x.id === logId); if (l) { l.synced = true; save(); } }
  function pendingCount() { if (!db) return 0; return remote ? remote.queueLength() : db.logs.filter((l) => !l.synced).length; }
  // trả về Promise số thao tác đã gửi
  function syncAll() {
    if (remote) return remote.flush();
    let n = 0; db.logs.forEach((l) => { if (!l.synced) { l.synced = true; n++; } }); if (n) save();
    return Promise.resolve(n);
  }

  window.GDH = {
    load, save, reset, attachRemote, markSynced, get db() { return db; }, get isRemote() { return !!remote; }, boreholeStats, projectStats, projectContractValue, dailySeries, laborOfLog,
    addLog, deleteLog, setIssue, setAttendance, addAdvance, markAdvanceReceived, saveUser, pendingCount, syncAll, emp, mat, iso, today, addDays, FUEL_PRICE, OT_RATE, sptCount, sampleCount,
  };
})();
