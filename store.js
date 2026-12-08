/* Lưu cục bộ bằng IndexedDB; mọi dữ liệu nhập vào đều được làm sạch. */
window.MimiStore = (function () {
  let db = null;
  const open = () => new Promise(resolve => {
    let late = false;
    setTimeout(() => { late = true; resolve(false); }, 4000); // trình duyệt chặn lưu trữ thì vẫn mở được app
    try {
      const r = indexedDB.open('mimi-theme-studio', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { if (late) return r.result.close(); db = r.result; resolve(true); };
      r.onerror = () => resolve(false);
    } catch (e) { resolve(false); }
  });
  const run = (mode, fn) => new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode), req = fn(t.objectStore('kv'));
    t.oncomplete = () => resolve(req.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
  const get = key => db ? run('readonly', s => s.get(key)) : Promise.resolve(undefined);
  const set = (key, value) => db ? run('readwrite', s => s.put(value, key)) : Promise.reject(new Error('Không lưu được trên trình duyệt này.'));

  const color = (v, d) => /^#[0-9a-fA-F]{6}$/.test(v) ? v : d;
  const image = v => typeof v === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
  const text = (v, d, max) => typeof v === 'string' && v.trim() ? v.slice(0, max || 40) : d;
  const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  const id = v => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) && !['constructor', 'prototype'].includes(v) ? v : null;

  function theme(t) {
    t = t || {};
    const night = t.mode === 'night';
    const icons = {};
    for (const [k, v] of Object.entries(t.icons || {})) {
      if (!id(k) || !v) continue;
      icons[k] = {
        img: image(v.img), zoom: num(v.zoom, 1, 4, 1), x: num(v.x, -1, 1, 0), y: num(v.y, -1, 1, 0),
        name: typeof v.name === 'string' ? v.name.slice(0, 30) : '', color: color(v.color, '')
      };
    }
    return {
      id: id(t.id) || MimiProfile.uuid().toLowerCase(),
      name: text(t.name, 'Theme của tôi'), mode: night ? 'night' : 'day', fav: !!t.fav,
      iconBg: color(t.iconBg, night ? '#2b2f45' : '#f3e9e4'),
      iconFg: color(t.iconFg, night ? '#e9d9b8' : '#6d4c53'),
      wallColor: color(t.wallColor, night ? '#171a2b' : '#e8dcd6'),
      wallpaper: image(t.wallpaper),
      radius: num(t.radius, 0, 50, 0), inset: num(t.inset, 0, 20, 0), icons
    };
  }
  const ids = v => Array.isArray(v) ? [...new Set(v.filter(id))] : [];
  const statuses = v => Object.fromEntries(Object.entries(v || {}).filter(([k, s]) => id(k) && ['VERIFIED', 'CHECK', 'FAIL', 'SKIP'].includes(s)));
  const custom = v => (Array.isArray(v) ? v : []).filter(a => a && id(a.id) && /^[a-z][a-z0-9+.-]*:\/\/$/.test(a.url) && !/^(https?|data|javascript|file|prefs|app-prefs):/.test(a.url))
    .map(a => ({ id: a.id, name: text(a.name, 'App', 30), url: a.url, group: 'custom', glyph: text(a.glyph, 'A', 2), status: 'CHECK', note: 'Bạn tự thêm.' }));

  return { open, get, set, clean: { theme, ids, statuses, custom } };
})();
