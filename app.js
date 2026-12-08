(async function () {
  const VERSION = '0.6.2'; // đổi cùng với CACHE trong sw.js
  const R = window.MIMI_REGISTRY, S = window.MimiStore, clean = S.clean;
  const view = document.getElementById('view');
  const state = { themes: [], current: '', selected: [], frequent: [], status: {}, custom: [] };
  let tab = 'gallery', editApp = null, device = 'phone', swap = null, filter = 'all', query = '';

  /* ---------- tiện ích ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k in el) el[k] = v; else el.setAttribute(k, v);
    }
    el.append(...kids.flat().filter(c => c !== null && c !== undefined && c !== false));
    return el;
  }
  const btn = (label, onclick, cls) => h('button', { type: 'button', class: cls || '', onclick }, label);
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.display = 'none', 4000);
  }
  /* Chỉ ghi khi (1) đã đọc xong dữ liệu cũ và (2) có thay đổi thật, để không bao giờ
   * đè dữ liệu đã lưu bằng trạng thái trống hoặc cũ. */
  let saveTimer, loaded = false, dirty = false;
  const warnSave = e => toast('Chưa lưu được: ' + (e && e.message || 'hết dung lượng?') + ' Hãy sao lưu ra file.');
  function persist() {
    clearTimeout(saveTimer);
    if (!dirty) return Promise.resolve();
    if (!loaded) { warnSave(new Error('Chưa đọc được dữ liệu đã lưu, hãy tải lại trang.')); return Promise.resolve(); }
    dirty = false;
    return S.set('state', state).catch(e => { dirty = true; warnSave(e); });
  }
  /* Chỉnh liên tục (kéo thanh trượt) thì gộp lại; còn lại ghi ngay ở nhịp kế tiếp. */
  let lastSave = 0;
  function save() {
    dirty = true;
    clearTimeout(saveTimer);
    const busy = Date.now() - lastSave < 250;
    lastSave = Date.now();
    saveTimer = setTimeout(persist, busy ? 250 : 0);
  }
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

  const theme = () => state.themes.find(t => t.id === state.current) || state.themes[0];
  const apps = () => R.apps.concat(state.custom);
  const appById = id => apps().find(a => a.id === id);
  const statusOf = a => a.status === 'UNSUPPORTED' ? 'UNSUPPORTED' : state.status[a.id] || a.status;
  const usable = a => ['VERIFIED', 'CHECK'].includes(statusOf(a));
  const selectedApps = () => state.selected.map(appById).filter(a => a && a.url);
  const iconOf = (t, id) => t.icons[id] || (t.icons[id] = { img: null, zoom: 1, x: 0, y: 0, name: '', color: '' });
  const labelOf = (t, a) => (t.icons[a.id] && t.icons[a.id].name.trim()) || a.name;

  /* ---------- ảnh và vẽ icon ---------- */
  const cache = new Map();
  function loadImage(src) {
    if (!cache.has(src)) cache.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }));
    return cache.get(src);
  }
  async function importImage(file, max) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const png = file.type === 'image/png' && max <= 800;
      return c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9);
    } finally { URL.revokeObjectURL(url); }
  }
  async function drawIcon(canvas, app, t) {
    const o = t.icons[app.id] || {}, size = canvas.width, img = o.img ? await loadImage(o.img) : null;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, size, size);
    g.fillStyle = o.color || t.iconBg; g.fillRect(0, 0, size, size);
    const pad = size * t.inset / 100, box = size - pad * 2, r = box * t.radius / 100;
    g.save(); g.beginPath();
    g.moveTo(pad + r, pad);
    g.arcTo(pad + box, pad, pad + box, pad + box, r); g.arcTo(pad + box, pad + box, pad, pad + box, r);
    g.arcTo(pad, pad + box, pad, pad, r); g.arcTo(pad, pad, pad + box, pad, r);
    g.closePath(); g.clip();
    if (img) {
      const k = box / Math.min(img.width, img.height) * (o.zoom || 1), w = img.width * k, hh = img.height * k;
      g.drawImage(img, pad - (w - box) * (1 + (o.x || 0)) / 2, pad - (hh - box) * (1 + (o.y || 0)) / 2, w, hh);
    } else {
      g.fillStyle = t.iconFg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${Math.round(size * 0.36)}px Georgia, serif`;
      g.fillText(app.glyph, size / 2, size / 2);
    }
    g.restore();
  }
  function iconCanvas(app, t) {
    const c = h('canvas', { width: 180, height: 180 });
    drawIcon(c, app, t).catch(() => {});
    return c;
  }
  const wallStyle = t => `background-color:${t.wallColor};` + (t.wallpaper ? `background-image:url("${t.wallpaper}")` : '');

  /* ---------- file ---------- */
  function download(name, data, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob([data], { type })), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const fileButton = (label, accept, multiple, onfiles, cls) => {
    const input = h('input', { type: 'file', accept, multiple, onchange: async () => {
      const files = [...input.files]; input.value = '';
      try { if (files.length) await onfiles(files); } catch (e) { toast('Không đọc được file.'); }
    } });
    return h('span', {}, btn(label, () => input.click(), cls), input);
  };
  const safeName = s => (s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme');

  async function importJson([file]) {
    if (file.size > 80e6) return toast('File quá lớn.');
    const d = JSON.parse(await file.text());
    if (d.type === 'mimi-theme') {
      const t = clean.theme(d.theme); t.id = MimiProfile.uuid().toLowerCase();
      state.themes.push(t); state.current = t.id;
      state.custom = clean.custom(state.custom.concat((d.custom || []).filter(c => !appById(c.id))));
      toast('Đã nhập theme ' + t.name);
    } else if (d.type === 'mimi-backup' && Array.isArray(d.themes) && d.themes.length) {
      if (!confirm('Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu?')) return;
      state.themes = d.themes.map(clean.theme); state.current = state.themes.some(t => t.id === d.current) ? d.current : state.themes[0].id;
      state.selected = clean.ids(d.selected); state.frequent = clean.ids(d.frequent);
      state.status = clean.statuses(d.status); state.custom = clean.custom(d.custom);
      toast('Đã phục hồi.');
    } else return toast('Không phải file theme hoặc sao lưu của Mimi.');
    save(); render();
  }

  /* ---------- Thư viện ---------- */
  function gallery() {
    const add = (mode, base) => {
      const t = clean.theme(base ? JSON.parse(JSON.stringify(base)) : { mode });
      t.id = MimiProfile.uuid().toLowerCase(); t.mode = mode;
      t.name = base ? base.name + ' (bản sao)' : mode === 'night' ? 'Theme đêm mới' : 'Theme ngày mới';
      t.fav = false;
      state.themes.push(t); state.current = t.id; save(); go('editor');
    };
    const shown = state.themes.filter(t => filter === 'all' || (filter === 'fav' ? t.fav : t.mode === filter));
    const sample = (selectedApps().length ? selectedApps() : R.apps).slice(0, 4);
    return [
      h('h2', {}, 'Thư viện theme'),
      h('div', { class: 'row' }, [['all', 'Tất cả'], ['fav', 'Yêu thích'], ['day', 'Ngày'], ['night', 'Đêm']]
        .map(([v, l]) => btn(l, () => { filter = v; render(); }, filter === v ? 'on' : ''))),
      h('div', { class: 'row' }, btn('+ Theme ngày', () => add('day'), 'primary'), btn('+ Theme đêm', () => add('night'), 'primary'), fileButton('Nhập theme', '.json,application/json', false, importJson)),
      h('div', { class: 'grid' }, shown.map(t => h('article', { class: 'card theme' },
        h('div', { class: 'swatch', style: wallStyle(t) }, sample.map(a => iconCanvas(a, t))),
        h('h3', {}, t.name),
        h('div', { class: 'muted' }, (t.mode === 'night' ? 'Đêm' : 'Ngày') + (t.id === state.current ? ' · đang chọn' : '')),
        h('div', { class: 'row' },
          btn('Chọn', () => { state.current = t.id; save(); render(); }, 'primary'),
          btn(t.fav ? '♥' : '♡', () => { t.fav = !t.fav; save(); render(); }, t.fav ? 'on' : ''),
          btn('Nhân bản', () => add(t.mode, t)),
          btn('Xóa', () => {
            if (state.themes.length === 1) return toast('Cần giữ ít nhất một theme.');
            if (!confirm(`Xóa theme "${t.name}"?`)) return;
            state.themes = state.themes.filter(x => x !== t);
            if (state.current === t.id) state.current = state.themes[0].id;
            save(); render();
          }))))),
      shown.length ? null : h('p', { class: 'muted' }, 'Chưa có theme trong mục này.')
    ];
  }

  /* ---------- Chỉnh sửa ---------- */
  function editor() {
    const t = theme(), list = selectedApps();
    if (list.length && !list.some(a => a.id === editApp)) editApp = list[0].id;
    const app = list.find(a => a.id === editApp);
    const field = (label, input) => h('label', { class: 'row' }, h('span', { style: 'min-width:130px' }, label), input);
    const colorInput = (value, set) => h('input', { type: 'color', value, onchange: e => { set(e.target.value); save(); render(); } });
    const slider = (value, min, max, step, set, redraw) => h('input', { type: 'range', min, max, step, value, oninput: e => { set(+e.target.value); save(); redraw(); } });

    const themeCard = h('section', { class: 'card' }, h('h3', {}, 'Theme'),
      h('input', { type: 'text', value: t.name, maxLength: 40, 'aria-label': 'Tên theme', oninput: e => { t.name = e.target.value || 'Theme của tôi'; save(); header(); } }),
      field('Ngày / đêm', h('select', { onchange: e => { t.mode = e.target.value; save(); } }, h('option', { value: 'day', selected: t.mode === 'day' }, 'Ngày'), h('option', { value: 'night', selected: t.mode === 'night' }, 'Đêm'))),
      field('Màu nền icon', colorInput(t.iconBg, v => t.iconBg = v)),
      field('Màu ký hiệu', colorInput(t.iconFg, v => t.iconFg = v)),
      field('Màu hình nền', colorInput(t.wallColor, v => t.wallColor = v)),
      h('div', { class: 'row' },
        fileButton(t.wallpaper ? 'Đổi ảnh nền' : 'Chọn ảnh nền', 'image/*', false, async ([f]) => { t.wallpaper = await importImage(f, 2800); save(); render(); }),
        t.wallpaper ? btn('Bỏ ảnh nền', () => { t.wallpaper = null; save(); render(); }) : null),
      h('div', {}, 'Bo góc ảnh trong khung', slider(t.radius, 0, 50, 1, v => t.radius = v, () => redraw())),
      h('div', {}, 'Độ rộng viền', slider(t.inset, 0, 20, 1, v => t.inset = v, () => redraw())),
      h('p', { class: 'muted' }, 'iOS tự bo góc ngoài của icon. Hai thanh trên tạo khung và bo ảnh bên trong.'));

    const bulk = fileButton('Nhập nhiều ảnh', 'image/*', true, async files => {
      if (!list.length) return toast('Chọn ứng dụng trước.');
      const key = s => safeName(s).toLowerCase().replace(/-/g, '');
      const taken = new Set(), rest = [];
      for (const f of files) {
        const n = key(f.name.replace(/\.[^.]+$/, ''));
        const a = list.find(x => !taken.has(x.id) && (key(x.id) === n || key(x.name) === n));
        if (a) { taken.add(a.id); iconOf(t, a.id).img = await importImage(f, 600); } else rest.push(f);
      }
      let used = taken.size, left = 0;
      for (const f of rest) {
        const a = list.find(x => !taken.has(x.id) && !(t.icons[x.id] && t.icons[x.id].img));
        if (!a) { left++; continue; }
        taken.add(a.id); used++; iconOf(t, a.id).img = await importImage(f, 600);
      }
      save(); render(); toast(`Đã gán ${used} ảnh` + (left ? `, thừa ${left}` : '') + '.');
    }, 'primary');

    if (!app) return [h('h2', {}, 'Chỉnh sửa'), themeCard, h('p', {}, 'Chưa chọn ứng dụng. '), btn('Chọn ứng dụng', () => go('apps'), 'primary')];

    const o = iconOf(t, app.id), crop = h('canvas', { width: 480, height: 480, class: 'crop', 'aria-label': 'Kéo để căn ảnh' });
    const strip = new Map();
    function redraw() {
      drawIcon(crop, app, t).catch(() => {});
      for (const [a, c] of strip) drawIcon(c, a, t).catch(() => {});
    }
    let last = null;
    crop.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; crop.setPointerCapture(e.pointerId); });
    crop.addEventListener('pointerup', () => last = null);
    crop.addEventListener('pointercancel', () => last = null);
    crop.addEventListener('pointermove', async e => {
      if (!last || !o.img) return;
      const img = await loadImage(o.img);
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      const k = 240 / Math.min(img.width, img.height) * o.zoom, ox = img.width * k - 240, oy = img.height * k - 240;
      const clamp = v => Math.max(-1, Math.min(1, v));
      if (ox > 1) o.x = clamp(o.x - 2 * dx / ox);
      if (oy > 1) o.y = clamp(o.y - 2 * dy / oy);
      save(); redraw();
    });

    const iconCard = h('section', { class: 'card' }, h('h3', {}, app.name), crop,
      h('div', {}, 'Phóng to', slider(o.zoom, 1, 4, 0.01, v => o.zoom = v, () => redraw())),
      h('input', { type: 'text', value: o.name, placeholder: app.name, maxLength: 30, 'aria-label': 'Tên dưới icon', oninput: e => { o.name = e.target.value; save(); } }),
      field('Màu riêng', colorInput(o.color || t.iconBg, v => o.color = v)),
      h('div', { class: 'row' },
        fileButton('Chọn ảnh', 'image/*', false, async ([f]) => { Object.assign(o, { img: await importImage(f, 600), zoom: 1, x: 0, y: 0 }); save(); render(); }, 'primary'),
        btn('Đặt lại icon', () => { delete t.icons[app.id]; save(); render(); })));
    const picker = h('section', { class: 'card' }, h('div', { class: 'row' }, h('h3', {}, 'Icon đã chọn'), bulk),
      h('p', { class: 'muted' }, 'Đặt tên file theo tên app (vd. youtube.png) để tự ghép; ảnh còn lại gán lần lượt.'),
      h('div', { class: 'strip' }, list.map(a => {
        const c = h('canvas', { width: 180, height: 180 }); strip.set(a, c);
        return h('button', { type: 'button', class: a.id === editApp ? 'on' : '', onclick: () => { editApp = a.id; render(); } }, c, a.name);
      })));
    redraw();
    return [h('h2', {}, 'Chỉnh sửa'), h('div', { class: 'editor' }, h('div', {}, iconCard), h('div', {}, picker, themeCard))];
  }

  /* ---------- Ứng dụng ---------- */
  function appManager() {
    const listBox = h('div'), count = h('p', { class: 'muted' });
    const norm = s => safeName(s).toLowerCase();
    function setSelected(ids) { state.selected = ids; save(); fill(); header(); }
    function fill() {
      count.textContent = `Đã chọn ${selectedApps().length} ứng dụng.`;
      const groups = Object.assign({}, R.groups, { custom: 'Bạn tự thêm' });
      listBox.replaceChildren(...Object.entries(groups).map(([g, title]) => {
        const items = apps().filter(a => a.group === g && (!query || norm(a.name).includes(norm(query))));
        if (!items.length) return '';
        return h('section', { class: 'card' }, h('h3', {}, title), items.map(a => {
          const st = statusOf(a);
          return h('div', { class: 'app' },
            h('input', { type: 'checkbox', checked: state.selected.includes(a.id), disabled: st === 'UNSUPPORTED', 'aria-label': 'Chọn ' + a.name,
              onchange: e => setSelected(e.target.checked ? state.selected.concat(a.id) : state.selected.filter(x => x !== a.id)) }),
            iconCanvas(a, theme()),
            h('div', { class: 'name' }, a.name, h('small', {}, h('b', { class: st }, st), ' · ' + a.note)),
            st === 'UNSUPPORTED' ? null : h('select', { 'aria-label': 'Trạng thái ' + a.name, onchange: e => { state.status[a.id] = e.target.value; save(); fill(); } },
              ['VERIFIED', 'CHECK', 'FAIL', 'SKIP'].map(v => h('option', { value: v, selected: v === st }, v))));
        }));
      }));
    }
    const name = h('input', { type: 'text', placeholder: 'Tên app', maxLength: 30 }), scheme = h('input', { type: 'text', placeholder: 'scheme://', autocapitalize: 'off', spellcheck: false });
    const addCustom = () => {
      const url = scheme.value.trim().toLowerCase().replace(/(:\/\/)?$/, '://');
      const [a] = clean.custom([{ id: 'c-' + MimiProfile.uuid().slice(0, 8).toLowerCase(), name: name.value, url, glyph: name.value.slice(0, 2) }]);
      if (!name.value.trim() || !a) return toast('Cần tên và scheme hợp lệ (không dùng http, prefs).');
      state.custom.push(a); name.value = scheme.value = ''; save(); setSelected(state.selected.concat(a.id));
    };
    fill();
    return [
      h('h2', {}, 'Ứng dụng'),
      h('input', { type: 'search', placeholder: 'Tìm ứng dụng', value: query, oninput: e => { query = e.target.value; fill(); } }),
      h('div', { class: 'row' },
        btn('Chọn tất cả', () => setSelected([...new Set(state.selected.concat(apps().filter(usable).map(a => a.id)))]), 'primary'),
        btn('Bỏ chọn tất cả', () => setSelected([])),
        btn('Lưu làm thường dùng', () => { state.frequent = state.selected.slice(); save(); toast(`Đã lưu ${state.frequent.length} app thường dùng.`); }),
        btn('Chọn app thường dùng', () => state.frequent.length ? setSelected(state.frequent.slice()) : toast('Chưa lưu danh sách.'))),
      count,
      h('p', { class: 'muted' }, 'VERIFIED: đã xác nhận trên máy · CHECK: chưa xác nhận riêng · FAIL: lỗi · SKIP: máy chưa cài · UNSUPPORTED: không có cách mở. Bạn có thể tự đổi trạng thái sau khi thử.'),
      listBox,
      h('section', { class: 'card' }, h('h3', {}, 'Thêm app khác'), h('div', { class: 'row' }, name), h('div', { class: 'row' }, scheme), btn('Thêm', addCustom))
    ];
  }

  /* ---------- Xem trước ---------- */
  function preview() {
    const t = theme(), list = selectedApps();
    const layout = { phone: [4, 6, 4, '15cqw'], padp: [5, 6, 6, '10cqw'], padl: [6, 5, 6, '7.5cqw'] }[device];
    const [cols, rows, dockN, size] = layout;
    const dock = list.length > dockN ? list.slice(-dockN) : [], main = list.slice(0, list.length - dock.length);
    const pages = [];
    for (let i = 0; i < main.length || i === 0; i += cols * rows) pages.push(main.slice(i, i + cols * rows));
    const slot = a => h('button', { type: 'button', class: 'slot' + (swap === a.id ? ' on' : ''), onclick: () => {
      if (swap && swap !== a.id) {
        const i = state.selected.indexOf(swap), j = state.selected.indexOf(a.id);
        [state.selected[i], state.selected[j]] = [state.selected[j], state.selected[i]];
        swap = null; save();
      } else swap = swap ? null : a.id;
      render();
    } }, iconCanvas(a, t), h('span', {}, labelOf(t, a)));
    return [
      h('h2', {}, 'Xem trước'),
      h('div', { class: 'row' }, [['phone', 'iPhone dọc'], ['padl', 'iPad ngang'], ['padp', 'iPad dọc']]
        .map(([v, l]) => btn(l, () => { device = v; render(); }, device === v ? 'on' : ''))),
      h('p', { class: 'muted' }, 'Chạm hai icon để đổi chỗ. Đây là mô phỏng: iOS tự đặt icon mới, bạn sắp xếp lại trên máy.'),
      pages.map((p, i) => h('div', { class: 'device ' + device, style: wallStyle(t) + `;--cols:${cols};--rows:${rows};--size:${size};--label:${t.mode === 'night' ? '#fff' : '#2d2428'}` },
        h('div', { class: 'screen' }, p.map(slot)),
        i === 0 && dock.length ? h('div', { class: 'dock' }, dock.map(slot)) : null))
    ];
  }

  /* ---------- Áp dụng ---------- */
  async function buildProfile(replace) {
    const t = theme(), list = selectedApps().filter(a => includeBad ? statusOf(a) !== 'UNSUPPORTED' : usable(a));
    const clips = [];
    for (const a of list) {
      const c = h('canvas', { width: 180, height: 180 });
      await drawIcon(c, a, t);
      clips.push({ id: a.id, label: labelOf(t, a), url: a.url, iconBase64: c.toDataURL('image/png').split(',')[1] });
    }
    return MimiProfile.build({ identifier: replace ? 'studio.mimi.theme' : 'studio.mimi.theme.' + t.id, name: 'Mimi · ' + t.name, clips });
  }
  let replaceMode = true, includeBad = false, ready = null;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const PROFILE_TYPE = 'application/x-apple-aspen-config';

  const canShare = file => !!(navigator.canShare && navigator.canShare({ files: [file] }));
  /* iPhone/iPad: dùng bảng Chia sẻ (Lưu vào Tệp / Lưu hình ảnh); máy tính: tải xuống. */
  async function saveFile(name, data, type) {
    const file = new File([data], name, { type });
    if (isIOS && canShare(file)) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    download(name, data, type);
  }
  /* Profile được đặt vào cache trên máy rồi service worker trả về đúng kiểu MIME. Không gửi đi đâu. */
  async function stage(xml, name) {
    if (!('caches' in window) || !navigator.serviceWorker || !navigator.serviceWorker.controller) return null;
    const url = new URL('profile/' + name, location.href).href;
    const cache = await caches.open('mimi-profile');
    for (const old of await cache.keys()) await cache.delete(old);
    await cache.put(url, new Response(xml, { headers: { 'Content-Type': PROFILE_TYPE } }));
    return url;
  }
  const dataBytes = d => Uint8Array.from(atob(d.split(',')[1]), c => c.charCodeAt(0));

  function apply() {
    const t = theme(), list = selectedApps();
    const bad = list.filter(a => !usable(a));
    const count = list.length - (includeBad ? 0 : bad.length);
    const signature = JSON.stringify([t, state.selected, state.status, state.custom, replaceMode, includeBad]);
    if (ready && ready.signature !== signature) ready = null;
    const make = async () => {
      try {
        const name = `Mimi-${safeName(t.name)}.mobileconfig`, xml = await buildProfile(replaceMode);
        ready = { signature, name, xml, count, url: await stage(xml, name).catch(() => null) };
        render(); toast('Profile đã sẵn sàng. Chọn cách cài bên dưới.');
      } catch (e) { toast(e.message); }
    };
    const exportTheme = () => saveFile(`Mimi-theme-${safeName(t.name)}.json`, JSON.stringify({ type: 'mimi-theme', version: 1, theme: t, custom: state.custom }), 'application/json');
    const backup = () => saveFile(`Mimi-saoluu-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(Object.assign({ type: 'mimi-backup', version: 1 }, state)), 'application/json');
    const share = () => {
      const file = new File([ready.xml], ready.name, { type: PROFILE_TYPE });
      navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') toast('Không chia sẻ được file này.'); });
    };
    return [
      h('h2', {}, 'Áp dụng'),
      h('section', { class: 'card' }, h('h3', {}, t.name), h('p', {}, `${count} icon trong một profile.`),
        bad.length ? h('div', {}, h('p', { class: 'muted' }, (includeBad ? 'Đang gồm cả app FAIL/SKIP: ' : 'Không đưa vào profile (FAIL/SKIP): ') + bad.map(a => a.name).join(', ')),
          h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: includeBad, onchange: e => { includeBad = e.target.checked; render(); } }), 'Vẫn đưa vào (để thử lại)')) : null,
        h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: replaceMode, onchange: e => { replaceMode = e.target.checked; render(); } }), 'Thay theme Mimi đang cài (cùng mã profile)'),
        h('div', { class: 'row' }, h('button', { type: 'button', class: ready ? '' : 'primary', disabled: !count, onclick: make }, ready ? 'Tạo lại' : 'Tạo profile'),
          t.wallpaper ? btn('Lưu hình nền', () => saveFile(`Mimi-nen-${safeName(t.name)}.jpg`, dataBytes(t.wallpaper), t.wallpaper.slice(5, t.wallpaper.indexOf(';')))) : null),
        ready ? h('div', {}, h('h3', {}, `Sẵn sàng: ${ready.count} icon`),
          standalone && isIOS ? h('p', { class: 'muted' }, 'Bạn đang mở từ Màn hình chính. Nếu cài trực tiếp không hiện gì, dùng "Lưu vào Tệp" rồi bấm file trong app Tệp.') : null,
          h('div', { class: 'row' },
            ready.url ? h('a', { class: 'btn primary', href: ready.url }, 'Cài trực tiếp') : null,
            btn('Tải file', () => download(ready.name, ready.xml, PROFILE_TYPE), ready.url ? '' : 'primary'),
            canShare(new File([''], ready.name, { type: PROFILE_TYPE })) ? btn('Lưu vào Tệp / Chia sẻ', share) : null)) : null),
      h('section', { class: 'card' }, h('h3', {}, 'Cài trên iPhone / iPad'), h('ol', {},
        h('li', {}, 'Bấm "Cài trực tiếp" (nên mở bằng Safari) và cho phép tải hồ sơ.'),
        h('li', {}, 'Cài đặt → Đã tải về hồ sơ → Cài đặt, rồi xác nhận. Làm trong 8 phút.'),
        h('li', {}, 'Hình nền: lưu ảnh vào Ảnh, rồi đặt trong Cài đặt → Hình nền.')),
        h('h3', {}, 'Gỡ theme'), h('p', {}, 'Cài đặt → Cài đặt chung → VPN & Quản lý thiết bị → Mimi · tên theme → Xóa hồ sơ.'),
        h('p', { class: 'muted' }, 'Profile chưa ký nên iOS sẽ cảnh báo. App gốc và dữ liệu giữ nguyên. Icon theme không có số thông báo.')),
      h('section', { class: 'card' }, h('h3', {}, 'Sao lưu'), h('div', { class: 'row' },
        btn('Xuất theme này', exportTheme), btn('Sao lưu tất cả', backup), fileButton('Nhập / phục hồi', '.json,application/json', false, importJson)),
        h('p', { class: 'muted' }, 'Ảnh và theme chỉ nằm trên thiết bị này, không tải lên đâu. Safari và app trên Màn hình chính lưu riêng: chuyển qua lại bằng file sao lưu.')),
      h('section', { class: 'card' }, h('h3', {}, 'Đưa lên Màn hình chính'),
        h('p', {}, 'Trong Safari: nút Chia sẻ → Thêm vào MH chính → bật "Mở dưới dạng ứng dụng web" nếu có.'),
        h('p', { class: 'muted' }, 'Phiên bản ' + VERSION))
    ];
  }

  /* ---------- khung ---------- */
  const views = { gallery, editor, apps: appManager, preview, apply };
  function header() { document.getElementById('current').textContent = `${theme().name} · ${selectedApps().length} app`; }
  function render() {
    const y = scrollY;
    view.replaceChildren(...[views[tab]()].flat(3).filter(Boolean));
    header();
    for (const b of document.querySelectorAll('#tabs button')) b.toggleAttribute('aria-current', b.dataset.tab === tab);
    scrollTo(0, y);
  }
  function go(next) { if (!state.themes.length) return; tab = next; swap = null; render(); scrollTo(0, 0); }
  document.getElementById('tabs').addEventListener('click', e => { if (e.target.dataset.tab) go(e.target.dataset.tab); });

  let stored = null;
  if (await S.open()) {
    try { stored = await S.get('state'); loaded = true; } catch (e) { /* giữ loaded=false: không ghi đè */ }
  }
  if (!loaded) toast('Không đọc được dữ liệu đã lưu. Thay đổi lúc này sẽ không được ghi.');
  if (stored && stored.themes && stored.themes.length) {
    state.themes = stored.themes.map(clean.theme); state.current = stored.current;
    state.selected = clean.ids(stored.selected); state.frequent = clean.ids(stored.frequent);
    state.status = clean.statuses(stored.status); state.custom = clean.custom(stored.custom);
  } else {
    state.themes = [clean.theme({ name: 'Mẫu trơn · Ngày', mode: 'day' }), clean.theme({ name: 'Mẫu trơn · Đêm', mode: 'night' })];
    state.current = state.themes[0].id;
  }
  render();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) registerWorker();

  function registerWorker() {
    const sw = navigator.serviceWorker;
    const hadController = !!sw.controller;
    let reloading = false, wanted = false;
    const offer = worker => {
      if (document.getElementById('update')) return;
      document.querySelector('.top').append(h('div', { id: 'update', class: 'card row' }, 'Có bản mới.',
        btn('Cập nhật', async () => { await persist(); wanted = true; worker.postMessage('skip-waiting'); }, 'primary')));
    };
    sw.addEventListener('controllerchange', () => {
      if (wanted && !reloading) { reloading = true; location.reload(); }
      else if (!hadController && tab === 'apply') { ready = null; render(); }
    });
    sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      const watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) offer(w); });
      if (reg.waiting && sw.controller) offer(reg.waiting);
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
})();
