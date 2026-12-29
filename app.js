(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const state = { data: null, cat: 0, q: '', only: false };
  const cart = new Map(); // key -> jumlah
  let index = new Map();  // key -> { cat, item, sub }
  const CART_KEY = 'cart';
  const openKeys = new Map(); // key -> terbuka/tertutup (pilihan pengguna)
  let errDetail = null;

  /* ---------- bahasa ---------- */
  const T = {
    en: {
      loading: 'Loading catalog…', avail: '{n} variants available', search: 'Search all categories',
      only: 'Available only', noteEquip: 'Free Ability N with every 1 set of armor or weapon purchased.', accs: 'Accessories', payTitle: 'Supported payments', payFee: 'If a transaction fee applies, it is paid by the sender.', from: 'From {n}', one: '1 variant', many: '{n} variants', oneAv: '1 variant available', manyAv: '{n} variants available',
      stock: 'Stock {n}', low: 'Only {n} left', upd: 'Updated {n}', soldOut: 'Sold out', ready: 'Ready', notReady: 'Not ready', noInfo: 'No info',
      ask: 'Ask the admin', add: 'Add', category: 'Category', unnamed: '(no name)',
      empty: 'Nothing matches. Clear the search or turn off “Available only”.',
      errLoad: 'Could not load list.json. ', errFile: 'This page was opened as a file. Open it through GitHub Pages or a local server.',
      errGeneric: 'Make sure list.json is in the same folder and contains valid JSON.', retry: 'Try again', failedSummary: 'Catalog could not be loaded.',
      noContact: 'The store’s contact details have not been set yet.', copied: 'Message copied. Paste it into the {c} chat.',
      hi: 'Hi {shop}, I’d like to order:', priceNone: '(price not set, please let me know)', still: 'Are they all still available?',
      cart: 'Cart', close: 'Close', total: 'Total', clear: 'Clear cart', itemOne: '1 item', itemMany: '{n} items',
      inc: 'Increase quantity', dec: 'Decrease quantity', sendVia: 'Order via {c}', totalPartial: '(excluding items without a price)',
      unpricedNote: '{n} item(s) have no price yet and are not included in the total. The admin will confirm.',
      cartChanged: 'Some cart items were removed because they are no longer available.'
    },
    id: {
      loading: 'Memuat katalog…', avail: '{n} varian tersedia', search: 'Cari di semua kategori',
      only: 'Hanya yang tersedia', noteEquip: 'Gratis Ability N untuk setiap pembelian 1 set armor atau weapon.', accs: 'Accessory', payTitle: 'Metode pembayaran', payFee: 'Jika ada biaya transaksi, biaya tersebut ditanggung oleh pengirim.', from: 'Mulai {n}', one: '1 varian', many: '{n} varian', oneAv: '1 varian tersedia', manyAv: '{n} varian tersedia',
      stock: 'Stok {n}', low: 'Sisa {n}', upd: 'Diperbarui {n}', soldOut: 'Habis', ready: 'Ready', notReady: 'Tidak ready', noInfo: 'Belum ada info',
      ask: 'Tanya admin', add: 'Tambah', category: 'Kategori', unnamed: '(tanpa nama)',
      empty: 'Tidak ada yang cocok. Hapus kata pencarian atau matikan filter “Hanya yang tersedia”.',
      errLoad: 'Gagal memuat list.json. ', errFile: 'Halaman ini dibuka langsung dari file. Bukalah lewat GitHub Pages atau server lokal.',
      errGeneric: 'Pastikan list.json ada di folder yang sama dan berisi JSON yang valid.', retry: 'Coba lagi', failedSummary: 'Katalog belum bisa dimuat.',
      noContact: 'Kontak toko belum diisi.', copied: 'Pesan disalin. Tempel ke chat {c}.',
      hi: 'Halo {shop}, saya ingin memesan:', priceNone: '(harga belum ada, mohon infonya)', still: 'Apakah semuanya masih tersedia?',
      cart: 'Keranjang', close: 'Tutup', total: 'Total', clear: 'Kosongkan keranjang', itemOne: '1 item', itemMany: '{n} item',
      inc: 'Tambah jumlah', dec: 'Kurangi jumlah', sendVia: 'Pesan lewat {c}', totalPartial: '(belum termasuk item tanpa harga)',
      unpricedNote: '{n} item belum memiliki harga dan belum termasuk dalam total. Admin akan mengonfirmasinya.',
      cartChanged: 'Sebagian item di keranjang dihapus karena sudah tidak tersedia.'
    }
  };
  const CAT_EN = { jasa: 'Services', items: 'Items', tools: 'Tools' };

  /* ---------- gambar item ----------
     Isi di sini, tanpa menyentuh list.json. Kiri = nama item persis seperti di list.json,
     kanan = path gambar di folder img/. Item yang tidak ada di sini pakai placeholder. */
  const IMG = {
    // 'Kill Achievement': 'img/kill-achievement.png',
    // 'Accessory': 'img/accessory.png',   // satu gambar untuk grup Accessory (kartu Kamui, Tutelary, dst. tanpa gambar)
  };

  /* ---------- nama item ----------
     Rumus: <grade> <level> <nama> <tipe> <R>. list.json tidak diubah; nama tampilan disusun di sini.
     - Accessory: dikenali dari "Lv###" di nama item ("Kamui R Lv115"), grade selalu ACC_GRADE,
       tipe (Necklace/Ring/Earring) diambil dari pilihan.
     - Equipment: grade & level per set, tambah set baru di GEAR. */
  const ACC_GRADE = 6;
  const GEAR = { Udraco: { grade: 8, lv: 115 }, Idrova: { grade: 8, lv: 112 } };
  // Catatan kecil di bawah judul kartu, per nama item (kunci teks ada di kamus T).
  const NOTES = { Equipment: 'noteEquip' };
  const LOW_STOCK = 1; // stok sebanyak ini atau kurang tampil sebagai "Sisa N"
  const ACC_ORDER = ['Necklace', 'Earring', 'Ring']; // urutan tipe accessory di ubin
  // Item "Ore": tiap satuan dijual sebagai paket, tag jumlah ditambahkan di belakang nama.
  const BUNDLE = [[/Level Ore$/i, '[2x9999]'], [/Upgrade Stone$/i, '[x10]']];
  const ACC_RE = /^(.+?)( R)? Lv ?(\d+)$/;

  let lang = null;
  try { lang = localStorage.getItem('lang'); } catch (e) { /* storage bisa kosong */ }
  if (lang !== 'en' && lang !== 'id') lang = /^id/i.test(navigator.language || '') ? 'id' : 'en';

  const t = (k, n) => {
    const s = T[lang][k];
    return n == null ? s : s.replace('{n}', n);
  };

  /* ---------- helpers ---------- */
  // Teks selalu lewat append() (aman), tidak pernah innerHTML.
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid);
    return n;
  }
  const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const list = (v) => (Array.isArray(v) ? v : []);
  const catName = (c) => (lang === 'en' && CAT_EN[c.id]) || str(c.nama) || t('category');

  function fmtPrice(v) {
    const n = num(v);
    if (n <= 0) return null; // 0 = harga belum diisi
    return Number.isInteger(n) ? '$' + n : '$' + n.toFixed(2);
  }

  function subKind(item, sub) {
    if (item.tipe === 'stok' || item.tipe === 'ready') return item.tipe;
    if ('stok' in sub) return 'stok';
    if ('ready' in sub) return 'ready';
    return 'none';
  }

  function statusOf(item, sub) {
    const kind = subKind(item, sub);
    if (kind === 'stok') {
      const n = num(sub.stok);
      if (n <= 0) return { ok: false, cls: 'bad', text: t('soldOut') };
      return n <= LOW_STOCK ? { ok: true, cls: 'warn', text: t('low', n) } : { ok: true, cls: 'ok', text: t('stock', n) };
    }
    if (kind === 'ready') {
      return sub.ready === true ? { ok: true, cls: 'ok', text: t('ready') } : { ok: false, cls: 'bad', text: t('notReady') };
    }
    return { ok: false, cls: '', text: t('noInfo') };
  }

  function info(item, sub) {
    const nm = str(item.nama).trim();
    const m = nm.match(ACC_RE);
    if (m) return { grade: ACC_GRADE, lv: m[3], base: m[1], r: !!m[2], tipe: sub ? str(sub.nama).trim() : '' };
    if (sub && nm === 'Equipment') {
      const [w, ...rest] = str(sub.nama).trim().split(/\s+/);
      if (GEAR[w]) return { grade: GEAR[w].grade, lv: GEAR[w].lv, base: w, r: false, tipe: rest.join(' ') };
    }
    return null;
  }
  const compose = (x, withTipe) => ['[★' + x.grade + ']', 'Lv ' + x.lv, x.base, withTipe ? x.tipe : '', x.r ? 'R' : ''].filter(Boolean).join(' ');
  const itemTitle = (item) => { const x = info(item); return x ? compose(x, false) : str(item.nama); };
  const subLabel = (item, sub) => baseLabel(item, sub) + (sub.suffix || '');
  const baseLabel = (item, sub) => {
    const x = info(item, sub);
    if (x) return compose(x, true);
    // Grade berbintang selalu dalam kurung siku ("★4 Upgrade Stone" -> "[★4] Upgrade Stone"); "2 Job" -> "2 Jobs".
    const n = str(sub.nama).replace(/^★(\d+)/, '[★$1]').replace(/^(\d+) Job$/, (m, k) => (k === '1' ? m : k + ' Jobs'));
    const b = str(item.nama).trim() === 'Ore' && BUNDLE.find(([re]) => re.test(str(sub.nama).trim()));
    return b ? n + ' ' + b[1] : n;
  };
  // Di dalam kartu accessory judulnya sudah memuat grade/level/R, jadi ubin cukup menampilkan tipe.
  const tileName = (item, sub) => (ACC_RE.test(str(item.nama).trim()) ? str(sub.nama) : subLabel(item, sub));

  // Grade "[★6]" ditampilkan sebagai lencana kecil supaya judul tidak berantakan saat membungkus baris.
  function rich(text) {
    const m = str(text).match(/^(\[★\d+\])\s+(.*)$/);
    return m ? [el('span', { class: 'grade' }, m[1]), m[2]] : str(text);
  }

  let toastTimer, toastClear;
  function toast(msg) {
    const box = $('#toast');
    clearTimeout(toastTimer);
    clearTimeout(toastClear);
    box.textContent = msg;
    void box.offsetWidth; // paksa reflow supaya animasi muncul tetap jalan setelah display:none
    box.classList.add('show');
    toastTimer = setTimeout(() => {
      box.classList.remove('show');
      // kosongkan teks setelah animasi keluar selesai, supaya :empty menyembunyikan kotaknya
      toastClear = setTimeout(() => { box.textContent = ''; }, 300);
    }, 3500);
  }

  /* ---------- kontak & pesan ---------- */
  function contacts() {
    const k = (state.data && state.data.config && state.data.config.kontak) || {};
    const wa = str(k.whatsapp).replace(/\D/g, '');
    const tg = str(k.telegram).trim()
      .replace(/^https?:\/\/t\.me\//i, '').replace(/^t\.me\//i, '').replace(/^@/, '');
    const fb = str(k.facebook).trim();
    const out = [];
    if (wa) out.push({ label: 'WhatsApp', url: 'https://wa.me/' + wa, chat: (m) => 'https://wa.me/' + wa + '?text=' + encodeURIComponent(m) });
    if (tg) out.push({ label: 'Telegram', url: 'https://t.me/' + encodeURIComponent(tg), chat: () => 'https://t.me/' + encodeURIComponent(tg), copy: true });
    if (/^https?:\/\//i.test(fb)) out.push({ label: 'Facebook', url: fb, chat: () => fb, copy: true });
    return out;
  }

  /* ---------- keranjang ---------- */
  const keyOf = (cat, item, sub) => JSON.stringify([str(cat.id || cat.nama), str(item.nama), str(sub.nama)]);
  const maxQty = (item, sub) => (subKind(item, sub) === 'stok' ? num(sub.stok) : 99);
  const itemsLabel = (n) => (n === 1 ? t('itemOne') : t('itemMany', n));

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(Object.fromEntries(cart))); } catch (e) { /* abaikan */ }
  }

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const [k, v] of Object.entries(raw)) {
          const q = Math.floor(num(v));
          if (q > 0) cart.set(k, q);
        }
      }
    } catch (e) { /* data rusak: mulai dari keranjang kosong */ }
  }

  function buildIndex() {
    index = new Map();
    for (const cat of state.data.kategori) for (const item of list(cat.item)) for (const sub of list(item.sub)) {
      index.set(keyOf(cat, item, sub), { cat, item, sub });
    }
    buildHot();
  }

  // Buang item yang sudah hilang/habis dan sesuaikan jumlah dengan stok terbaru.
  function reconcileCart() {
    let changed = false;
    for (const [k, q] of [...cart]) {
      const e = index.get(k);
      if (!e || !statusOf(e.item, e.sub).ok) { cart.delete(k); changed = true; continue; }
      const m = Math.min(q, maxQty(e.item, e.sub));
      if (m !== q) { cart.set(k, m); changed = true; }
    }
    if (changed) { saveCart(); toast(t('cartChanged')); }
  }

  function setQty(key, q) {
    const e = index.get(key);
    if (!e) return;
    q = Math.max(0, Math.min(Math.floor(q), maxQty(e.item, e.sub)));
    if (q > 0) cart.set(key, q); else cart.delete(key);
    saveCart();
    renderCart();
  }

  function totals() {
    let count = 0, total = 0, unpriced = 0;
    for (const [k, q] of cart) {
      const e = index.get(k);
      if (!e) continue;
      count += q;
      const p = price(e);
      if (p > 0) total += p * q; else unpriced++;
    }
    const saving = setSaving();
    return { count, total: cents(total - saving), unpriced, saving };
  }

  function buildMessage() {
    const cfg = state.data.config || {};
    const lines = [t('hi').replace('{shop}', str(cfg.nama) || 'admin')];
    let i = 0;
    for (const [k, q] of cart) {
      const e = index.get(k);
      if (!e) continue;
      const p = price(e);
      lines.push(++i + '. ' + (info(e.item, e.sub) ? subLabel(e.item, e.sub) : [catName(e.cat), str(e.item.nama), subLabel(e.item, e.sub)].join(' > ')));
      lines.push('   ' + q + ' × ' + (p > 0 ? fmtPrice(p) + ' = ' + fmtPrice(Math.round(p * q * 100) / 100) : t('priceNone')));
    }
    const tt = totals();
    if (tt.saving > 0) lines.push(L('Potongan harga set', 'Set discount') + ': -' + fmtPrice(tt.saving));
    lines.push(t('total') + ': ' + (tt.total > 0 ? fmtPrice(tt.total) : '-') + (tt.unpriced ? ' ' + t('totalPartial') : ''));
    lines.push(t('still'));
    return lines.join('\n');
  }

  function sendOrder(c) {
    if (!cart.size) return;
    const msg = buildMessage();
    window.open(c.chat(msg), '_blank', 'noopener');
    if (c.copy && navigator.clipboard) {
      navigator.clipboard.writeText(msg)
        .then(() => {
          const m = t('copied').replace('{c}', c.label);
          $('#cart-msg').textContent = m; // toast tertutup sheet, jadi tampilkan juga di dalam sheet
          toast(m);
        })
        .catch(() => {});
    }
  }

  const findSlot = (key, ctx) =>
    [...document.querySelectorAll('.ctl')].find((s) => s.dataset.key === key && s.dataset.ctx === ctx);

  // Tombol "Tambah" / stepper (− jumlah +) untuk satu opsi; dipakai di daftar dan di sheet.
  function paintCtl(slot) {
    const key = slot.dataset.key, ctx = slot.dataset.ctx;
    const e = index.get(key);
    if (!e) return;
    const q = cart.get(key) || 0;
    const name = (subLabel(e.item, e.sub) || t('unnamed')) + (info(e.item, e.sub) ? '' : ', ' + str(e.item.nama));
    const go = (act, nq) => () => {
      setQty(key, nq);
      const s = findSlot(key, ctx);
      const f = s && (s.querySelector('[data-a="' + act + '"]:not(:disabled)') || s.querySelector('button:not(:disabled)'));
      (f || $('#cart-close')).focus();
    };
    if (!q) {
      slot.replaceChildren(el('button', {
        type: 'button', class: 'add', 'data-a': 'inc',
        'aria-label': t('add') + ' ' + name, onclick: go('inc', 1)
      }, t('add')));
      return;
    }
    slot.replaceChildren(el('span', { class: 'stepper' },
      el('button', { type: 'button', 'data-a': 'dec', 'aria-label': t('dec') + ' ' + name, onclick: go('dec', q - 1) }, '−'),
      el('span', { class: 'qty' }, String(q)),
      el('button', {
        type: 'button', 'data-a': 'inc', 'aria-label': t('inc') + ' ' + name,
        disabled: q >= maxQty(e.item, e.sub), onclick: go('inc', q + 1)
      }, '+')));
  }

  function renderCartBar() {
    const bar = $('#cartbar');
    const tt = totals();
    bar.hidden = tt.count === 0;
    bar.replaceChildren(
      el('span', null, t('cart') + ' · ' + itemsLabel(tt.count)),
      el('span', null, tt.total > 0 ? fmtPrice(tt.total) + (tt.unpriced ? '+' : '') : ''));
  }

  function renderSheet() {
    const dlg = $('#cart');
    const tt = totals();
    if (!tt.count) { if (dlg.open) dlg.close(); return; }
    const rows = [];
    for (const [k, q] of cart) {
      const e = index.get(k);
      if (!e) continue;
      const p = price(e);
      const slot = el('span', { class: 'ctl', 'data-key': k, 'data-ctx': 'cart' });
      paintCtl(slot);
      rows.push(el('li', { class: 'crow' },
        el('div', { class: 'cinfo' },
          el('span', { class: 'cname' }, rich(subLabel(e.item, e.sub) || t('unnamed'))),
          info(e.item, e.sub) ? null : el('span', { class: 'cmeta' }, str(e.item.nama)),
          el('span', { class: 'cprice' + (p > 0 ? '' : ' ask') }, p > 0 ? fmtPrice(Math.round(p * q * 100) / 100) : t('ask'))),
        slot));
    }
    if (tt.saving > 0) rows.push(el('li', { class: 'crow' }, el('span', { class: 'cname' }, L('Potongan harga set', 'Set discount')), el('span', { class: 'cprice' }, '-' + fmtPrice(tt.saving))));
    $('#cart-list').replaceChildren(...rows);
    $('#cart-total').textContent = tt.total > 0 ? fmtPrice(tt.total) + (tt.unpriced ? '+' : '') : '-';
    $('#cart-note').textContent = tt.unpriced ? t('unpricedNote', tt.unpriced) : '';
    const cs = contacts();
    $('#cart-send').replaceChildren(...(cs.length
      ? cs.map((c, i) => el('button', {
          type: 'button', class: 'send-btn' + (i ? ' alt' : ''), onclick: () => sendOrder(c)
        }, t('sendVia').replace('{c}', c.label)))
      : [el('p', { class: 'note' }, t('noContact'))]));
  }

  function renderCart() {
    if (!state.data) return;
    renderCartBar();
    document.querySelectorAll('#list .ctl').forEach(paintCtl);
    if ($('#cart').open) renderSheet();
  }

  /* ---------- Hot Sale ---------- */
  // Setting promo di sini (bukan di list.json, karena file itu dibuat otomatis oleh aplikasi Android).
  const HOT_SALE = { aktif: true, diskon: 35, criParam: 1 };
  const NEED = { Necklace: 1, Earring: 2, Ring: 2 };
  const ARMOR = ['Idrova Head', 'Idrova Body', 'Idrova Legs'];
  const L = (id, en) => (lang === 'en' ? en : id);
  let hot = null, hsFilter = 'all', hsUnlock = true, hsCri = false;
  const cents = (n) => Math.round(n * 100) / 100;
  // Diskon lalu dibulatkan ke atas ke kelipatan 0,5.
  const cut = (n) => Math.min(n, Math.ceil(Math.round(n * (100 - hot.pct) * 2 * 100) / 10000) / 2);
  const price = (e) => (e.sale != null ? e.sale : num(e.sub.harga));

  function buildHot() {
    const c = HOT_SALE;
    hot = null;
    if (!c || c.aktif !== true) return;
    hot = { pct: num(c.diskon), sets: [] };
    const hcat = { id: 'hs', nama: 'Hot Sale' };
    const add = (cat, item, sub) => { const k = keyOf(cat, item, sub); const e = { cat, item, sub }; index.set(k, e); return k; };
    for (const cat of state.data.kategori) for (const item of list(cat.item)) {
      if (!ACC_RE.test(str(item.nama).trim())) continue;
      const parts = Object.entries(NEED).map(([tipe, n]) => {
        const sub = list(item.sub).find((s) => str(s.nama).trim() === tipe);
        return sub && num(sub.harga) > 0 && num(sub.stok) >= n ? { key: keyOf(cat, item, sub), sub, n } : null;
      });
      if (parts.some((x) => !x)) continue;
      parts.forEach((x) => { index.get(x.key).sale = cut(num(x.sub.harga)); });
      const normal = cents(parts.reduce((a, x) => a + num(x.sub.harga) * x.n, 0));
      hot.sets.push({ type: 'acc', cat, item, parts, normal, sale: cut(normal) });
    }
    const all = state.data.kategori.flatMap((cat) => list(cat.item));
    const equip = all.find((i) => str(i.nama).trim() === 'Equipment');
    const drillItem = all.find((i) => str(i.nama).trim() === 'Drill Equipment');
    const drill = drillItem && list(drillItem.sub).find((s) => str(s.nama).trim() === 'Armor');
    const armor = ARMOR.map((n) => equip && list(equip.sub).find((s) => str(s.nama).trim() === n));
    if (drill && armor.every((s) => s && s.ready === true && num(s.harga) > 0) && num(drill.stok) >= 6) {
      const item = { nama: 'Equipment', tipe: 'stok' };
      const parts = armor.map((s) => {
        const sub = { nama: s.nama, harga: num(s.harga) + 2 * num(drill.harga), stok: Math.floor(num(drill.stok) / 2), suffix: ' + Unlock All Ability Slot' };
        const key = add(hcat, item, sub);
        index.get(key).sale = cut(sub.harga);
        return { key, sub, n: 1, plain: keyOf(state.data.kategori.find((k) => list(k.item).includes(equip)), equip, s), base: s };
      });
      const cri = add(hcat, { nama: 'Hammer Equipment', tipe: 'ready' }, { nama: 'CRI Rate R. Param', harga: num(c.criParam), ready: true });
      const normal = cents(parts.reduce((a, x) => a + x.sub.harga, 0));
      hot.sets.push({ type: 'armor', item: equip, parts, cri, normal, sale: cut(normal), plainPrice: cents(armor.reduce((a, s) => a + num(s.harga), 0)) });
    }
  }

  // Potongan tambahan kalau isi keranjang sudah membentuk set lengkap.
  function setSaving() {
    if (!hot) return 0;
    return cents(hot.sets.reduce((sum, s) => {
      const n = Math.min(...s.parts.map((x) => Math.floor((cart.get(x.key) || 0) / x.n)));
      const pieces = s.parts.reduce((a, x) => a + price(index.get(x.key)) * x.n, 0);
      return sum + Math.max(0, n * (pieces - s.sale));
    }, 0));
  }

  const oldNew = (normal, now) => el('span', { class: 'prices' },
    now < normal ? el('s', { class: 'was' }, fmtPrice(normal)) : null,
    el('span', { class: 'price' }, fmtPrice(now)));

  function addKeys(pairs) {
    if (pairs.some(([k, n]) => (cart.get(k) || 0) + n > maxQty(index.get(k).item, index.get(k).sub))) { toast(L('Stok tidak cukup', 'Not enough stock')); return; }
    pairs.forEach(([k, n]) => cart.set(k, (cart.get(k) || 0) + n));
    saveCart();
    renderCart();
    toast(L('Ditambahkan ke keranjang', 'Added to cart'));
  }

  function hotCard(s) {
    const armor = s.type === 'armor';
    const unlock = !armor || hsUnlock;
    const now = unlock ? s.sale : s.plainPrice, normal = unlock ? s.normal : s.plainPrice;
    const save = cents(normal - now);
    const title = armor ? '[★8] Lv 112 Idrova Armor Set' : itemTitle(s.item);
    const check = (label, on, set) => {
      const input = el('input', { type: 'checkbox', checked: on, onchange: () => { set(input.checked); render(); } });
      return el('label', { class: 'chk' }, input, label);
    };
    const keys = () => {
      const pairs = s.parts.map((x) => [unlock ? x.key : x.plain, x.n]);
      if (armor && hsCri) pairs.push([s.cri, 1]);
      return pairs;
    };
    const units = s.parts.map((x) => (unlock ? renderSub({ id: armor ? 'hs' : s.cat.id, nama: armor ? 'Hot Sale' : s.cat.nama }, armor ? index.get(x.key).item : s.item, x.sub)
      : renderSub(index.get(x.plain).cat, s.item, x.base)));
    if (armor && hsCri) units.push(renderSub({ id: 'hs' }, index.get(s.cri).item, index.get(s.cri).sub));
    const okey = 'hs|' + title;
    const more = el('details', { class: 'units', open: openKeys.get(okey) === true },
      el('summary', null, L('Beli satuan', 'Buy single pieces')), el('ul', { class: 'subs' }, units));
    more.addEventListener('toggle', () => openKeys.set(okey, more.open));
    const extra = armor && hsCri ? num(index.get(s.cri).sub.harga) : 0;
    return el('article', { class: 'card hs' },
      el('div', { class: 'hs-head' },
        el('h3', { class: 'title' }, rich(title)),
        save >= normal * 0.3 ? el('span', { class: 'off' }, '-' + hot.pct + '%') : null),
      el('p', { class: 'count' }, armor ? 'Head · Body · Legs' : '1 Necklace · 2 Earring · 2 Ring'),
      armor ? check('Unlock All Ability Slot', hsUnlock, (v) => { hsUnlock = v; }) : null,
      armor ? check('CRI Rate R. Param  +' + fmtPrice(index.get(s.cri).sub.harga), hsCri, (v) => { hsCri = v; }) : null,
      el('div', { class: 'hs-buy' },
        el('div', null, oldNew(cents(normal + extra), cents(now + extra)),
          save > 0 ? el('span', { class: 'hemat' }, L('Hemat ', 'Save ') + fmtPrice(save)) : null),
        el('button', { type: 'button', class: 'add', onclick: () => addKeys(keys()) }, '+ 1 set')),
      more);
  }

  function hotNodes() {
    const chips = el('div', { class: 'chips' }, [['all', L('Semua', 'All')], ['acc', 'Accessory'], ['armor', 'Armor']].map(([id, label]) =>
      el('button', { type: 'button', 'aria-pressed': String(hsFilter === id), onclick: () => { hsFilter = id; render(); } }, label)));
    const sets = hot.sets.filter((s) => hsFilter === 'all' || s.type === hsFilter)
      .sort((a, b) => (b.type === 'armor') - (a.type === 'armor') || b.normal - a.normal);
    return [chips, ...(sets.length ? sets.map(hotCard) : [el('p', { class: 'empty' }, t('empty'))])];
  }

  /* ---------- hitung & saring ---------- */
  function visibleSubs(item) {
    const q = state.q.trim().toLowerCase();
    const itemHit = q && (str(item.nama) + ' ' + itemTitle(item)).toLowerCase().includes(q);
    const subs = list(item.sub).filter((s) => {
      if (state.only && !statusOf(item, s).ok) return false;
      if (!q || itemHit) return true;
      return (str(s.nama) + ' ' + subLabel(item, s)).toLowerCase().includes(q);
    });
    const isAcc = ACC_RE.test(str(item.nama).trim());
    const rank = (s) => { const i = ACC_ORDER.indexOf(str(s.nama).trim()); return i < 0 ? ACC_ORDER.length : i; };
    // Yang tersedia di atas, yang habis/tidak ready di bawah; sort stabil jadi urutan asli tetap terjaga.
    subs.sort((a, b) => (statusOf(item, a).ok ? 0 : 1) - (statusOf(item, b).ok ? 0 : 1) || (isAcc ? rank(a) - rank(b) : 0));
    return subs;
  }

  function countOptions(n) {
    if (state.only) return n === 1 ? t('oneAv') : t('manyAv', n);
    return n === 1 ? t('one') : t('many', n);
  }

  /* ---------- render ---------- */
  // Waktu pembaruan: config.diperbarui di list.json kalau ada, kalau tidak pakai header Last-Modified file list.json.
  function updatedText() {
    const raw = state.updated;
    const d = raw ? new Date(raw) : null;
    if (!d || isNaN(d)) return '';
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(str(raw).trim());
    // Tanggal saja ditampilkan apa adanya (UTC) supaya tidak mundur sehari di zona waktu negatif seperti Brasil;
    // tanggal+jam dikonversi ke zona waktu perangkat pembeli dan diberi label zona (mis. GMT-3).
    const opt = dateOnly ? { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' };
    return t('upd', d.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', opt)).replace(/ /g, '\u00A0'); // tidak terpotong di tengah tanggal
  }
  function renderHeader() {
    const cfg = state.data.config || {};
    const name = str(cfg.nama) || 'Oren Market'; // nama toko; bisa ditimpa lewat config.nama di list.json
    $('#shopname').textContent = name;
    document.title = name;
    let ok = 0;
    for (const cat of state.data.kategori) for (const item of list(cat.item)) for (const s of list(item.sub)) {
      if (statusOf(item, s).ok) ok++;
    }
    const upd = updatedText();
    $('#summary').textContent = t('avail', ok) + (upd ? '\n' + upd : ''); // baris kedua: waktu pembaruan
    $('#contacts').replaceChildren(...contacts().map((c) =>
      el('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer' }, c.label)));
  }

  function renderTabs() {
    const hotTab = hot && hot.sets.length ? el('button', { type: 'button', class: 'hot', 'aria-pressed': String(state.cat === -1), onclick: () => { state.cat = -1; render(); } }, '🔥 Hot Sale') : '';
    $('#tabs').replaceChildren(hotTab, ...state.data.kategori.map((cat, i) =>
      el('button', {
        type: 'button',
        'aria-pressed': String(i === state.cat),
        onclick: () => { state.cat = i; render(); }
      }, catName(cat))));
  }

  function renderSub(cat, item, sub) {
    const st = statusOf(item, sub);
    const e = index.get(keyOf(cat, item, sub));
    const now = e ? price(e) : num(sub.harga);
    let slot = null;
    if (st.ok) {
      slot = el('span', { class: 'ctl', 'data-key': keyOf(cat, item, sub), 'data-ctx': 'list' });
      paintCtl(slot);
    }
    return el('li', { class: 'sub' + (st.ok ? '' : ' out') },
      el('span', { class: 'name' }, rich(tileName(item, sub) || t('unnamed'))),
      el('span', { class: 'meta' },
        now > 0 ? oldNew(num(sub.harga), now) : el('span', { class: 'price ask' }, t('ask')),
        el('span', { class: 'pill ' + st.cls }, st.text)),
      slot);
  }

  // Gambar per item dari peta IMG (atau field "gambar" di list.json kalau ada). Kosong/gagal = placeholder.
  // Ikon placeholder (gaya garis) menggantikan huruf awal; dipilih dari kata kunci nama item.
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    gem: 'M6 3h12l4 6-10 12L2 9z M2 9h20 M8 9l4-6 4 6-4 12z',
    coin: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0',
    sword: 'M14.5 17.5 3 6V3h3l11.5 11.5 M13 19l6-6 M16 16l4 4 M19 21l2-2',
    scroll: 'M6 3h9l4 4v14H6z M15 3v4h4 M9 12h7 M9 16h7',
    up: 'M12 19V5 M5 12l7-7 7 7',
    bag: 'M5 8h14l-1 13H6z M9 8V6a3 3 0 0 1 6 0v2',
    phone: 'M7 2h10v20H7z M11 18h2',
    code: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
    star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z',
    hammer: 'M13 5l6 6-3 3-6-6z M10 8l-6 6 3 3 6-6 M4 21l6-6',
    mask: 'M12 3a7 7 0 0 0-7 7c0 5 3 9 7 11 4-2 7-6 7-11a7 7 0 0 0-7-7z M9 10h.01 M15 10h.01 M9.5 15c1.5 1 3.5 1 5 0',
    ring: 'M6 15a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M9 6l3-3 3 3-3 3z',
    gate: 'M6 21V10a6 6 0 0 1 12 0v11 M3 21h18 M12 4v17',
    smile: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M8 14s1.5 2 4 2 4-2 4-2 M9 9h.01 M15 9h.01',
    coinC: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M14.6 9.4a3.6 3.6 0 1 0 0 5.2',
    coinR: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M10 16.5v-9h3a2.3 2.3 0 0 1 0 4.6h-3 M13 12.1l2.4 4.4',
    tools: 'M11.1 4.1l-7 7 2.8 2.8 7-7z M10.4 10.4l9.1 9.1 M9 17L20.5 5.5 M19.5 4.5l2 2 M3.5 20.5l3.5-3.5 2 2-3.5 3.5z',
    hammer: 'M12.9 4.1l7 7-2.8 2.8-7-7z M13.6 10.4L4.5 19.5',
    drill: 'M3 6h11a2 2 0 0 1 2 2v3H3z M6 11v9h4v-9 M16 7h2v4h-2 M18 9h4',
    auraSword: 'M12 2l2 3v9h-4V5z M8 14h8 M12 14v5 M11 21h2 M6 8a8 8 0 0 0 0 8 M18 8a8 8 0 0 1 0 8 M3.5 5h.01 M20.5 5h.01',
    emerald: 'M8 3h8l5 5v8l-5 5H8l-5-5V8z M9 7h6l2 2v6l-2 2H9l-2-2V9z M8 3l1 4 M16 3l-1 4 M21 8l-4 1 M3 8l4 1',
    box: 'M4 10h16v10H4z M3 6h18v4H3z M12 6v14 M12 6c-1-3.5-5-3-4 0 M12 6c1-3.5 5-3 4 0',
    orb:     'M12 2l6 10-6 10-6-10z M6 12h12 M12 2l-2 10',
    book:    'M12 6c-2-1.500-5-2-8-1.500v13c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500v-13C17 4 14 4.500 12 6z M12 6v13.500 M6.500 8.500c1.200 0 2.500.2 3.500.8 M6.500 12c1.200 0 2.500.2 3.500.8 M17.500 8.500c-1.200 0-2.500.2-3.500.8 M17.500 12c-1.200 0-2.500.2-3.500.8',
    recycle: 'M13.9 5.0A7.2 7.2 0 0 1 19.2 11.4 M16.8 9.4L19.2 11.4L21.2 9.0 M17.1 17.1A7.2 7.2 0 0 1 9.0 18.5 M11.9 17.5L9.0 18.5L10.0 21.4 M5.0 13.9A7.2 7.2 0 0 1 7.9 6.1 M7.3 9.2L7.9 6.1L4.8 5.6',
    wings:   'M11 14C8 7 5 4 2 3a3 3 0 0 0 1.500 5.500a3 3 0 0 0 2.500 4a3 3 0 0 0 2.500 3.500a3 3 0 0 0 2.500 3z M13 14C16 7 19 4 22 3a3 3 0 0 1-1.500 5.500a3 3 0 0 1-2.500 4a3 3 0 0 1-2.500 3.500a3 3 0 0 1-2.500 3z',
    rock: 'M3 18l2-7 5-5 6 1 5 5-1 6z M5 11l5 3 6-7 M10 14l1 4',
    android: 'M4.500 17a7.500 7.500 0 0 1 15 0z M8.300 10.500L6.800 7.800 M15.700 10.500l1.500-2.700 M9 14h.01 M15 14h.01',
    trophy: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H4v1a4 4 0 0 0 4 4 M16 6h4v1a4 4 0 0 1-4 4 M12 13v4 M8 21h8 M10 17h4',
  };
  const ICON_RULES = [
    [/accessory/i, 'ring'], [/guild mission avatar/i, 'wings'], [/^ore$/i, 'rock'], [/stone|crystal/i, 'gem'],
    [/coin mission/i, 'coinC'], [/rugia/i, 'coinR'], [/equipment creation/i, 'tools'],
    [/drill/i, 'drill'], [/hammer/i, 'hammer'], [/avatar/i, 'auraSword'], [/^equipment$/i, 'sword'],
    [/kill achievement/i, 'trophy'], [/lost art/i, 'emerald'], [/gate/i, 'gate'], [/sticker|emotion/i, 'smile'],
    [/quest items/i, 'box'], [/quest/i, 'scroll'], [/platinum/i, 'star'], [/trade|bag/i, 'bag'], [/ability/i, 'orb'], [/stats/i, 'book'],
    [/change job/i, 'recycle'], [/level/i, 'up'], [/apk/i, 'android'], [/script|gg/i, 'code'],
  ];
  function iconFor(item) {
    const nm = str(item.nama).trim();
    const hit = ICON_RULES.find(([re]) => re.test(nm));
    if (!hit) return null;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    for (const d of ICONS[hit[1]].split(/ (?=M)/)) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    return svg;
  }

  function thumbOf(item) {
    const box = el('span', { class: 'thumb', 'aria-hidden': 'true' });
    const nm = ((info(item) || {}).base || str(item.nama)).trim();
    let h = 0; for (const ch of nm) h = (h * 31 + ch.charCodeAt(0)) % 360;
    box.style.setProperty('--h', h);
    const ic = iconFor(item);
    if (ic) box.append(ic);
    else box.append(item.mono || nm.split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase());
    const src = str(IMG[str(item.nama)] || item.gambar).trim();
    if (src) {
      const img = el('img', { src, alt: '', loading: 'lazy' });
      img.addEventListener('error', () => img.remove());
      box.append(img);
    }
    return box;
  }

  // Kartu untuk satu kategori (accessory dibungkus satu grup tertutup).
  function buildCards(cat, ci, searching) {
    const cards = [];
    const accCards = [];
    let accAt = -1;

    list(cat.item).forEach((item, idx) => {
      const subs = visibleSubs(item);
      if (!subs.length) return;
      const key = ci + '|' + idx;
      const prices = subs.map((s) => num(s.harga)).filter((n) => n > 0);
      const from = prices.length ? fmtPrice(Math.min(...prices)) : null;
      const isOpen = searching || (openKeys.has(key) ? openKeys.get(key) : subs.length <= 4);
      const d = el('details', { class: 'card', open: isOpen },
        el('summary', null,
          ACC_RE.test(str(item.nama).trim()) ? null : thumbOf(item),
          el('span', { class: 'head' },
            el('span', { class: 'title' }, rich(itemTitle(item) || t('unnamed'))),
            el('span', { class: 'count' }, countOptions(subs.length) + (from ? ' · ' + t('from', from) : '')))),
        NOTES[str(item.nama).trim()] ? el('p', { class: 'card-note' }, t(NOTES[str(item.nama).trim()])) : null,
        el('ul', { class: 'subs' }, subs.map((s) => renderSub(cat, item, s))));
      d.addEventListener('toggle', () => {
        if (searching) return;
        openKeys.set(key, d.open);
      });
      if (ACC_RE.test(str(item.nama).trim())) {
        if (accAt < 0) { accAt = cards.length; cards.push(null); }
        accCards.push(d);
      } else cards.push(d);
    });

    // Semua accessory dibungkus satu grup yang tertutup supaya daftar tidak panjang.
    if (accCards.length) {
      const gk = 'grp|' + ci;
      const g = el('details', { class: 'group', open: searching || openKeys.get(gk) === true },
        el('summary', null,
          thumbOf({ nama: 'Accessory', mono: 'AC' }),
          el('span', { class: 'head' },
            el('span', { class: 'title' }, t('accs')),
            el('span', { class: 'count' }, t('itemMany', accCards.length).replace(/^1 items$/, '1 item')))),
        el('div', { class: 'group-body' }, accCards));
      g.addEventListener('toggle', () => { if (!searching) openKeys.set(gk, g.open); });
      cards[accAt] = g;
    }

    return cards;
  }

  function render() {
    const box = $('#list');
    const searching = state.q.trim() !== '';
    $('#tabs').hidden = searching; // saat mencari, hasil dari semua kategori ditampilkan sekaligus
    renderTabs();
    const nodes = [];
    if (searching) {
      state.data.kategori.forEach((cat, ci) => {
        const found = buildCards(cat, ci, true);
        if (found.length) nodes.push(el('h2', { class: 'cat-h' }, catName(cat)), ...found);
      });
    } else if (state.cat === -1) {
      nodes.push(...hotNodes());
    } else {
      nodes.push(...buildCards(state.data.kategori[state.cat], state.cat, false));
    }
    box.replaceChildren(...(nodes.length ? nodes : [el('p', { class: 'empty' }, t('empty'))]));
  }

  function showError(detail) {
    errDetail = detail;
    $('#summary').textContent = t('failedSummary');
    $('#list').replaceChildren(el('div', { class: 'err' },
      el('p', null, t('errLoad') + (location.protocol === 'file:' ? t('errFile') : t('errGeneric') + ' (' + detail + ')')),
      el('button', { type: 'button', onclick: load }, t('retry'))));
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
    document.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.placeholder = t(n.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-label]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.i18nLabel)));
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    if (state.data) { renderHeader(); render(); renderCart(); }
    else if (errDetail) showError(errDetail);
    else $('#summary').textContent = t('loading');
  }

  /* ---------- muat data ---------- */
  /* Stok lama (opsional): file stok-lama.json dibaca terpisah dan stoknya dijumlahkan ke stok di list.json
     hanya untuk tampilan. Dicocokkan lewat nama + level + R/non-R + tipe. Kalau file tidak ada, diabaikan. */
  function mergeStokLama(data, old) {
    const key = (nama, lv, r, tipe) => [nama, lv, r ? 'R' : '', tipe].join('|').toLowerCase();
    const bag = new Map();
    for (const o of list(old && old.items)) {
      const k = key(str(o.nama).trim(), num(o.level), /^r$/i.test(str(o.varian).trim()), str(o.tipe).trim());
      bag.set(k, (bag.get(k) || 0) + Math.max(0, num(o.stok)));
    }
    for (const cat of list(data.kategori)) for (const item of list(cat.item)) {
      const x = info(item);
      if (!x) continue;
      for (const sub of list(item.sub)) {
        const add = bag.get(key(x.base, num(x.lv), x.r, str(sub.nama).trim()));
        if (add) sub.stok = Math.max(0, num(sub.stok)) + add;
      }
    }
  }
  async function loadStokLama(data) {
    try {
      const res = await fetch('stok-lama.json?v=' + Date.now(), { cache: 'no-store' });
      if (res.ok) mergeStokLama(data, await res.json());
    } catch (e) { /* file opsional */ }
  }

  async function load() {
    errDetail = null;
    $('#summary').textContent = t('loading');
    try {
      const res = await fetch('list.json?v=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || !Array.isArray(data.kategori) || !data.kategori.length) throw new Error('kategori kosong');
      state.updated = (data.config && data.config.diperbarui) || res.headers.get('last-modified') || '';
      await loadStokLama(data);
      state.data = data;
      state.cat = Math.min(state.cat, data.kategori.length - 1);
      buildIndex();
      state.cat = hot && hot.sets.length ? -1 : Math.max(0, state.cat);
      reconcileCart();
      renderHeader();
      render();
      renderCart();
    } catch (e) {
      showError(e.message);
    }
  }

  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('lang', lang); } catch (e) { /* abaikan */ }
    applyLang();
  }));
  $('#q').addEventListener('input', (e) => { state.q = e.target.value; if (state.data) render(); });
  $('#only').addEventListener('change', (e) => { state.only = e.target.checked; if (state.data) render(); });

  $('#cartbar').addEventListener('click', () => {
    $('#cart-msg').textContent = '';
    renderSheet();
    $('#cart').showModal();
  });
  $('#cart-close').addEventListener('click', () => $('#cart').close());
  $('#cart').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#cart-clear').addEventListener('click', () => { cart.clear(); saveCart(); renderCart(); });

  loadCart();
  applyLang();
  load();
})();
