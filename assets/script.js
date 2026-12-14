/* =========================================================
   JEY STORE - script.js
   Ganti nomor WhatsApp & PIN developer di CONFIG di bawah.
   ========================================================= */

const CONFIG = {
  // Format internasional tanpa "+" dan tanpa spasi.
  waNumber: "6282344134011", // nomor WhatsApp JEY STORE
  brand: "JEY STORE",
  currency: "Rp",
  // PIN panel developer (unlimited key generator).
  devPin: "JEYDEV2026", // <<< GANTI PIN INI
  // QRIS: taruh file gambar QRIS kamu di assets/qris.png
  qris: {
    merchant: "WISNU PRAMUDYA",
    nmid: "ID1024366461639",
  },
};

const PACKAGES = [
  {
    id: "1d",
    dur: "1 Hari",
    days: 1,
    price: 10000,
    desc: "Coba dulu, cocok buat ngecek feel panelnya.",
    popular: false,
    maxDevices: 1,
  },
  {
    id: "3d",
    dur: "3 Hari",
    days: 3,
    price: 20000,
    desc: "Pas buat main bareng squad akhir pekan.",
    popular: false,
    maxDevices: 1,
  },
  {
    id: "7d",
    dur: "7 Hari",
    days: 7,
    price: 30000,
    desc: "Paling laris. Seminggu full tanpa mikir ulang.",
    popular: true,
    maxDevices: 1,
  },
  {
    id: "30d",
    dur: "30 Hari",
    days: 30,
    price: 50000,
    desc: "Hemat maksimal, sebulan penuh santai.",
    popular: false,
    maxDevices: 1,
  },
];

const PAYMENTS = [
  { name: "QRIS", note: "semua e-wallet & bank" },
];

const STORAGE = {
  orders: "jey_orders_v1",
  pending: "jey_pending_v1",
  registry: "jey_registry_v1",
  devSession: "jey_dev_session",
};

const MAX_SAVED_KEYS = 100;
const MAX_PENDING = 50;
const MAX_REGISTRY = 300;

/* ---------- helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const rupiah = (n) => `${CONFIG.currency}${n.toLocaleString("id-ID")}`;
const digits = (s) => String(s).replace(/\D/g, "");

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(len = 6) {
  const bytes = new Uint8Array(len);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
  }
  return Array.from({ length: len }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
}

function newOrderCode() {
  return "ORD-" + randomCode(6);
}

function fmtDate(ts) {
  if (!ts) return "-";
  return new Date(ts).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function maxDevText(n) {
  return n ? `${n} device` : "Unlimited device";
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function readList(storageKey) {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeList(storageKey, list, max) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(list.slice(0, max)));
  } catch {
    /* storage penuh / private mode */
  }
}

function waLink(message) {
  return `https://wa.me/${CONFIG.waNumber}?text=${encodeURIComponent(message)}`;
}

let toastTimer;
function toast(msg, type = "") {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.className = "toast";
  }, 3200);
}

async function copyText(text, msg = "Dicopy.") {
  if (!text) return toast("Tidak ada yang bisa dicopy.", "err");
  try {
    await navigator.clipboard.writeText(text);
    toast(msg, "ok");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(msg, "ok");
    } catch {
      toast("Gagal copy. Salin manual ya.", "err");
    }
    ta.remove();
  }
}

function validWa(v) {
  const d = digits(v);
  return d.length >= 10 && d.length <= 15;
}

function normalizeWa(v) {
  let d = digits(v);
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d;
}

/* ---------- local key history ---------- */
function getOrders() {
  return readList(STORAGE.orders);
}

function saveOrders(list) {
  writeList(STORAGE.orders, list, MAX_SAVED_KEYS);
}

function addOrder(order) {
  const list = getOrders();
  list.unshift(order);
  saveOrders(list);
}

/* ---------- pending orders (menunggu konfirmasi) ---------- */
function getPending() {
  return readList(STORAGE.pending);
}

function addPending(order) {
  const list = getPending();
  list.unshift(order);
  writeList(STORAGE.pending, list, MAX_PENDING);
}

function findPending(code) {
  return getPending().find((p) => p.code === code) || null;
}

function updatePending(code, patch) {
  const list = getPending().map((p) => (p.code === code ? { ...p, ...patch } : p));
  writeList(STORAGE.pending, list, MAX_PENDING);
}

/* ---------- registry key (nama & metadata di perangkat developer) ---------- */
function getRegistry() {
  try {
    const map = JSON.parse(localStorage.getItem(STORAGE.registry) || "{}");
    return map && typeof map === "object" ? map : {};
  } catch {
    return {};
  }
}

function saveRegistry(map) {
  try {
    localStorage.setItem(STORAGE.registry, JSON.stringify(map));
  } catch {
    /* storage penuh / private mode */
  }
}

function registerKey(key, meta) {
  const reg = getRegistry();
  reg[key] = { active: true, ...reg[key], ...meta, at: Date.now() };
  const entries = Object.entries(reg)
    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
    .slice(0, MAX_REGISTRY);
  saveRegistry(Object.fromEntries(entries));
}

function registryNames() {
  return [...new Set(Object.values(getRegistry()).map((r) => r.name).filter(Boolean))];
}

// Status lengkap sebuah key: aktif, nonaktif (admin), banned, atau kedaluwarsa.
function keyRecordStatus(key) {
  const meta = getRegistry()[key] || {};
  const parsed = window.JeyKeys ? window.JeyKeys.parse(key) : null;
  const pkg = parsed && parsed.valid ? PACKAGES[parsed.packageIndex] || null : null;
  const expiresAt =
    parsed && parsed.valid && pkg ? parsed.createdAt + (pkg.days || 1) * 86400000 : null;
  const expired = expiresAt != null && Date.now() >= expiresAt;
  const banned = meta.banned === true;
  const disabled = meta.active === false;
  return {
    meta,
    parsed,
    pkg,
    expiresAt,
    expired,
    banned,
    disabled,
    active: !banned && !disabled && !expired,
    label: banned ? "Banned" : disabled ? "Nonaktif" : expired ? "Kedaluwarsa" : "Aktif",
  };
}

/* ---------- render pricing ---------- */
function renderPricing() {
  const wrap = $("#pricing");
  if (!wrap) return;

  wrap.innerHTML = PACKAGES.map(
    (p) => `
    <article class="price-card${p.popular ? " popular" : ""}" data-id="${p.id}">
      ${p.popular ? '<span class="pop-tag">Terlaris</span>' : ""}
      <span class="price-dur">${p.dur}</span>
      <div class="price-val">${rupiah(p.price)}<small>/paket</small></div>
      <p class="price-desc">${p.desc}</p>
      <p class="price-device">Maks. ${p.maxDevices || 1} device</p>
      <button class="btn" type="button" data-order="${p.id}">Pesan Sekarang</button>
    </article>`
  ).join("");

  wrap.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-order]");
    if (btn) openOrder(btn.dataset.order);
  });
}

/* ---------- render payments ---------- */
function renderPayments() {
  const wrap = $("#pay-grid");
  if (!wrap) return;
  wrap.innerHTML = PAYMENTS.map(
    (p) => `<div class="pay">${p.name}<small>${p.note}</small></div>`
  ).join("");
}

/* ---------- order modal ---------- */
let activePackage = null;
let activeKey = null;
let pendingOrder = null;
let activeOrderCode = null;
let editingKey = null;
let regFilter = "all";

function openOrder(id) {
  const pkg = PACKAGES.find((p) => p.id === id);
  const modal = $("#order-modal");
  if (!pkg || !modal) return;

  activePackage = pkg;
  activeKey = null;
  pendingOrder = null;
  activeOrderCode = null;

  $("#order-title").textContent = `Order ${pkg.dur}`;
  $("#order-summary").innerHTML = `
    <span>Paket <b>${pkg.dur}</b> · maks. ${pkg.maxDevices || 1} device</span>
    <strong>${rupiah(pkg.price)}</strong>`;

  $("#order-form").reset();
  $("#order-form").hidden = false;
  $("#order-pay").hidden = true;
  $("#order-pending").hidden = true;
  $("#order-success").hidden = true;

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  $('input[name="ffid"]', $("#order-form"))?.focus();
}

function closeOrder() {
  const modal = $("#order-modal");
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = "";
  activePackage = null;
  activeKey = null;
  pendingOrder = null;
  activeOrderCode = null;
}

function submitOrder(e) {
  e.preventDefault();
  if (!activePackage) return;

  const form = e.currentTarget;
  const ffid = form.ffid.value.trim();
  const nick = form.nick.value.trim();
  const wa = form.wa.value.trim();

  if (!digits(ffid)) return toast("ID Free Fire wajib diisi.", "err");
  if (!nick) return toast("Nickname Free Fire wajib diisi.", "err");
  if (!validWa(wa)) return toast("Nomor WhatsApp tidak valid.", "err");

  pendingOrder = { ffid, nick, wa: normalizeWa(wa) };
  activeOrderCode = newOrderCode();

  $("#pay-total").textContent = rupiah(activePackage.price);
  $("#pay-unique").textContent = `Kode order: ${activeOrderCode} · cantumkan di berita transfer`;
  $("#order-form").hidden = true;
  $("#order-pay").hidden = false;
  $("#order-pay").scrollIntoView({ block: "nearest" });
}

// Pembayaran TIDAK langsung memberi key. Order disimpan sebagai pending
// sampai admin memastikan dana masuk, lalu key dikirim & diaktifkan pembeli.
function submitPaymentProof() {
  if (!activePackage || !pendingOrder || !activeOrderCode) return;

  const order = {
    code: activeOrderCode,
    packageIndex: PACKAGES.indexOf(activePackage),
    dur: activePackage.dur,
    price: activePackage.price,
    nick: pendingOrder.nick,
    ffid: pendingOrder.ffid,
    wa: pendingOrder.wa,
    at: Date.now(),
    status: "pending",
  };
  addPending(order);
  if (devAuthed()) renderDevAll();

  const msg = [
    `Halo ${CONFIG.brand}, saya sudah BAYAR via QRIS:`,
    "",
    `Kode order: ${order.code}`,
    `Paket: ${order.dur}`,
    `Harga: ${rupiah(order.price)}`,
    `ID FF: ${order.ffid}`,
    `Nickname: ${order.nick}`,
    `WA: ${order.wa}`,
    "",
    "Saya lampirkan bukti pembayaran. Mohon cek dana masuk dan kirim key saya. Terima kasih!",
  ].join("\n");

  $("#pending-code").textContent = order.code;
  $("#pending-status").textContent = "menunggu dana masuk";
  $("#pending-wa").href = waLink(msg);
  $("#pending-status-link").href = `status.html?code=${encodeURIComponent(order.code)}`;
  $("#order-pay").hidden = true;
  $("#order-pending").hidden = false;
  $("#order-pending").scrollIntoView({ block: "nearest" });
  toast("Order dibuat. Menunggu konfirmasi pembayaran.", "ok");
  pendingOrder = null;
}

// Key dari admin dimasukkan pembeli untuk diaktifkan di perangkatnya.
function activateKey(raw, input) {
  if (!window.JeyKeys) return;

  const parsed = window.JeyKeys.parse(raw);
  if (!parsed.valid) return toast(parsed.reason, "err");

  const pkg = PACKAGES[parsed.packageIndex];
  if (!pkg) return toast("Paket pada key tidak dikenali.", "err");

  const rec = keyRecordStatus(parsed.formatted);
  if (rec.banned) return toast("Key ini diblokir (banned).", "err");
  if (rec.disabled) return toast("Key ini sudah dinonaktifkan.", "err");
  if (rec.expired) return toast("Key sudah kedaluwarsa.", "err");

  if (getOrders().some((o) => o.key === parsed.formatted)) {
    return toast("Key ini sudah pernah diaktifkan di perangkat ini.", "err");
  }

  const pending = findPending(activeOrderCode) || getPending()[0] || {};
  const meta = getRegistry()[parsed.formatted] || {};

  addOrder({
    id: Date.now().toString(36),
    key: parsed.formatted,
    dur: pkg.dur,
    price: pkg.price,
    nick: pending.nick || "",
    ffid: pending.ffid || "",
    wa: pending.wa || "",
    code: pending.code || "",
    name: meta.name || "",
    maxDevices: parsed.maxDevices,
    at: Date.now(),
  });

  if (pending.code) {
    updatePending(pending.code, { status: "claimed", claimedAt: Date.now(), key: parsed.formatted });
  }

  activeKey = parsed.formatted;
  renderKeyList();
  if (devAuthed()) renderDevAll();
  if (input) input.value = "";

  const msg = [
    `Halo ${CONFIG.brand}, key saya sudah aktif:`,
    "",
    `Key: ${parsed.formatted}`,
    `Paket: ${pkg.dur}`,
    pending.code ? `Kode order: ${pending.code}` : null,
    "Mohon diproses ya, terima kasih!",
  ]
    .filter(Boolean)
    .join("\n");

  const modalOpen = $("#order-modal") && !$("#order-modal").hidden;
  if (modalOpen) {
    $("#order-key").textContent = parsed.formatted;
    $("#order-wa").href = waLink(msg);
    $("#order-status").href = `status.html?key=${encodeURIComponent(parsed.formatted)}`;
    $("#order-pending").hidden = true;
    $("#order-success").hidden = false;
  } else {
    const box = $("#activate-result");
    if (box) {
      box.hidden = false;
      box.className = "key-result ok";
      box.innerHTML = `<strong>Key aktif ✓</strong>
        <p>Paket <b>${escapeHtml(pkg.dur)}</b> · ${rupiah(pkg.price)}</p>
        <p>Max device: <b>${maxDevText(parsed.maxDevices)}</b>${
          meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""
        }</p>
        <p class="key-code">${parsed.formatted}</p>`;
    }
  }
  toast("Key berhasil diaktifkan.", "ok");
}

function claimKey(e) {
  e.preventDefault();
  activateKey($("#claim-key")?.value, $("#claim-key"));
}

function submitActivate(e) {
  e.preventDefault();
  activateKey($("#activate-key")?.value, $("#activate-key"));
}

/* ---------- key checker ---------- */
function checkKey(e) {
  e.preventDefault();
  const box = $("#key-result");
  if (!box || !window.JeyKeys) return;

  const parsed = window.JeyKeys.parse($("#key-input").value);
  box.hidden = false;

  if (!parsed.valid) {
    box.className = "key-result err";
    box.innerHTML = `<strong>Key tidak valid ✕</strong><p>${parsed.reason}</p>`;
    return;
  }

  const pkg = PACKAGES[parsed.packageIndex];
  if (!pkg) {
    box.className = "key-result err";
    box.innerHTML = `<strong>Key tidak valid ✕</strong><p>Paket pada key tidak dikenali.</p>`;
    return;
  }

  const meta = getRegistry()[parsed.formatted] || {};
  const expiresAt = parsed.createdAt + (pkg.days || 1) * 86400000;
  const active = Date.now() < expiresAt;
  const banned = meta.banned === true;
  const disabled = meta.active === false;

  if (banned) {
    box.className = "key-result err";
    box.innerHTML = `
      <strong>Key diblokir (banned) ✕</strong>
      <p>Key ini diblokir oleh admin${meta.banReason ? `: ${escapeHtml(meta.banReason)}` : ""}. Hubungi WhatsApp JEY STORE kalau ini keliru.</p>
      <p>Paket <b>${pkg.dur}</b>${meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""}</p>
      <p class="key-code">${parsed.formatted}</p>`;
    return;
  }

  if (disabled) {
    box.className = "key-result err";
    box.innerHTML = `
      <strong>Key nonaktif ✕</strong>
      <p>Key ini dinonaktifkan oleh admin. Hubungi WhatsApp JEY STORE kalau ini keliru.</p>
      <p>Paket <b>${pkg.dur}</b>${meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""}</p>
      <p class="key-code">${parsed.formatted}</p>`;
    return;
  }

  box.className = `key-result ${active ? "ok" : "err"}`;
  box.innerHTML = `
    <strong>${active ? "Key aktif ✓" : "Key kedaluwarsa ✕"}</strong>
    <p>Paket <b>${pkg.dur}</b> · ${rupiah(pkg.price)}</p>
    <p>Max device: <b>${maxDevText(parsed.maxDevices)}</b>${meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""}</p>
    <p>Dibuat ${fmtDate(parsed.createdAt)} · ${active ? `berlaku s/d ${fmtDate(expiresAt)}` : `berakhir ${fmtDate(expiresAt)}`}</p>
    <p class="key-code">${parsed.formatted}</p>
    <p><a class="status-link" href="status.html?key=${encodeURIComponent(parsed.formatted)}">Buka halaman status →</a></p>`;
}

/* ---------- buyer key list ---------- */
function renderKeyList() {
  const wrap = $("#key-list");
  if (!wrap) return;

  const orders = getOrders();
  if (!orders.length) {
    wrap.innerHTML = `<p class="empty">Belum ada key. Order dulu di bagian <a href="#harga">Harga</a>.</p>`;
    return;
  }

  wrap.innerHTML = orders
    .map(
      (o) => {
        const rec = keyRecordStatus(o.key);
        const badge = rec.banned || rec.disabled ? "off" : rec.expired ? "expired" : "on";
        return `
    <div class="key-item">
      <div class="key-item-top">
        <span class="key-pkg">${o.dur} · ${o.maxDevices ? `max ${o.maxDevices}` : "unlimited"}</span>
        <span class="reg-badge ${badge}">${rec.label}</span>
      </div>
      <code>${o.key}</code>
      ${o.name ? `<span class="key-name">${escapeHtml(o.name)}</span>` : ""}
      <div class="key-item-actions">
        <button type="button" data-copy="${o.key}">Copy</button>
        <button type="button" data-status="${o.key}">Status</button>
        <button type="button" data-del="${o.id}">Hapus</button>
      </div>
    </div>`;
      }
    )
    .join("");
}

function keyListClick(e) {
  const copyBtn = e.target.closest("[data-copy]");
  if (copyBtn) {
    copyText(copyBtn.dataset.copy, "Key dicopy.");
    return;
  }
  const statusBtn = e.target.closest("[data-status]");
  if (statusBtn) {
    const input = $("#key-input");
    if (input) input.value = statusBtn.dataset.status;
    $("#key")?.scrollIntoView({ behavior: "smooth", block: "start" });
    $("#check-form")?.requestSubmit();
    return;
  }
  const delBtn = e.target.closest("[data-del]");
  if (delBtn) {
    saveOrders(getOrders().filter((o) => o.id !== delBtn.dataset.del));
    renderKeyList();
    toast("Key dihapus dari riwayat.");
  }
}

/* ---------- dev panel ---------- */
function devAuthed() {
  return sessionStorage.getItem(STORAGE.devSession) === "1";
}

function showDevState() {
  const authed = devAuthed();
  $("#dev-login").hidden = authed;
  $("#dev-panel").hidden = !authed;
}

function openDev() {
  const modal = $("#dev-modal");
  if (!modal) return;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  showDevState();
  renderDevAll();
  if (devAuthed()) $("#dev-pkg")?.focus();
  else $('#dev-login-form input[name="pin"]')?.focus();
}

function closeDev() {
  const modal = $("#dev-modal");
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = "";
}

function submitDevLogin(e) {
  e.preventDefault();
  const pin = e.currentTarget.pin.value.trim();
  if (pin !== CONFIG.devPin) {
    toast("PIN developer salah.", "err");
    e.currentTarget.pin.value = "";
    return;
  }
  sessionStorage.setItem(STORAGE.devSession, "1");
  e.currentTarget.reset();
  showDevState();
  toast("Developer mode aktif. Unlimited generate.", "ok");
}

function submitDevGenerate(e) {
  e.preventDefault();
  if (!window.JeyKeys) return;

  const form = e.currentTarget;
  const pkgIndex = parseInt(form.pkg.value, 10) || 0;
  // form.name adalah properti form, jadi ambil input lewat elements.
  const name = (form.elements.namedItem("name")?.value || "").trim();
  const unlimited = !!form.elements.namedItem("unlimited")?.checked;
  const maxDev = unlimited ? 32 : Math.max(1, Math.min(31, parseInt(form.maxdev.value, 10) || 1));
  const maxDevMeta = unlimited ? null : maxDev;
  const count = Math.max(1, Math.min(5000, parseInt(form.count.value, 10) || 1));
  const keyin = form.keyin.value.trim();

  // Key input: daftarkan / perbarui metadata key yang sudah ada.
  if (keyin) {
    const parsed = window.JeyKeys.parse(keyin);
    if (!parsed.valid) return toast(parsed.reason, "err");

    registerKey(parsed.formatted, { name, pkg: parsed.packageIndex, maxDevices: parsed.maxDevices, unlimitedDevice: parsed.unlimitedDevice });
    $("#dev-output").value = parsed.formatted;
    renderDevRegistry();
    renderNameList();
    toast("Key input berhasil didaftarkan.", "ok");
    return;
  }

  const keys = Array.from({ length: count }, () => window.JeyKeys.generate(pkgIndex, maxDev));
  const reg = getRegistry();
  keys.forEach((key) => {
    reg[key] = { name, pkg: pkgIndex, maxDevices: maxDevMeta, unlimitedDevice: unlimited, at: Date.now(), active: true };
  });
  saveRegistry(reg);

  $("#dev-output").value = keys.join("\n");
  renderDevRegistry();
  renderNameList();
  toast(`${count} key dibuat${name ? ` untuk ${name}` : ""}.`, "ok");
}

function renderNameList() {
  const dl = $("#dev-name-list");
  if (!dl) return;
  dl.innerHTML = registryNames()
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
}

function renderDevRegistry() {
  const wrap = $("#dev-reg-list");
  if (!wrap) return;

  const entries = Object.entries(getRegistry()).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  const activeCount = entries.filter(([key]) => keyRecordStatus(key).active).length;
  const count = $("#dev-reg-count");
  if (count) count.textContent = `${activeCount} aktif · ${entries.length} total`;

  $("#dev-reg-filter")?.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === regFilter);
  });

  if (!entries.length) {
    wrap.innerHTML = `<p class="empty">Belum ada key terdaftar. Generate key dulu.</p>`;
    return;
  }

  const visible = entries.filter(([key]) => {
    const rec = keyRecordStatus(key);
    if (regFilter === "active") return rec.active;
    if (regFilter === "inactive") return rec.disabled && !rec.banned;
    if (regFilter === "banned") return rec.banned;
    if (regFilter === "expired") return rec.expired;
    return true;
  });

  if (!visible.length) {
    wrap.innerHTML = `<p class="empty">Tidak ada key dengan filter ini.</p>`;
    return;
  }

  wrap.innerHTML = visible
    .slice(0, 200)
    .map(([key, meta]) => {
      const pkg = PACKAGES[meta.pkg] || PACKAGES[0];
      const rec = keyRecordStatus(key);
      const badge = rec.banned || rec.disabled ? "off" : rec.expired ? "expired" : "on";
      const editing = editingKey === key;
      return `
    <div class="key-item reg-item">
      <div class="key-item-top">
        <span class="key-pkg">${pkg.dur} · ${meta.unlimitedDevice ? "unlimited" : `max ${meta.maxDevices || 1}`}</span>
        <span class="reg-badge ${badge}">${rec.label}</span>
      </div>
      <code>${key}</code>
      <div class="reg-meta">
        ${meta.name ? `<span class="key-name">${escapeHtml(meta.name)}</span>` : `<span class="key-name muted">Tanpa nama</span>`}
        <span class="key-date">${fmtDate(meta.at)}</span>
      </div>
      <div class="key-item-actions">
        <button type="button" data-reg-copy="${key}">Copy</button>
        <button type="button" data-reg-edit="${key}">Edit</button>
        <button type="button" data-reg-toggle="${key}">${rec.disabled ? "Aktifkan" : "Nonaktifkan"}</button>
        <button type="button" data-reg-ban="${key}">${rec.banned ? "Unban" : "Ban"}</button>
        <button type="button" data-reg-del="${key}">Hapus</button>
      </div>
      ${
        editing
          ? `<form class="reg-edit" data-reg-form="${key}">
        <label>Nama key
          <input type="text" name="name" value="${escapeHtml(meta.name || "")}" placeholder="contoh: JEY•Kaku" autocomplete="off" />
        </label>
        <label>Max device (catatan)
          <input type="number" name="maxdev" min="1" max="31" step="1" value="${meta.maxDevices || ""}" placeholder="kosong = unlimited" />
        </label>
        <label>Alasan ban (opsional)
          <input type="text" name="banreason" value="${escapeHtml(meta.banReason || "")}" placeholder="contoh: key dibagikan ulang" autocomplete="off" />
        </label>
        <p class="field-hint">Max device asli tertanam di key. Untuk limit baru, generate key baru.</p>
        <div class="reg-edit-actions">
          <button type="submit" class="btn btn-sm">Simpan</button>
          <button type="button" class="btn btn-ghost btn-sm" data-reg-cancel>Batal</button>
        </div>
      </form>`
          : ""
      }
    </div>`;
    })
    .join("");
}

function devRegistryClick(e) {
  const copyBtn = e.target.closest("[data-reg-copy]");
  if (copyBtn) {
    copyText(copyBtn.dataset.regCopy, "Key dicopy.");
    return;
  }

  const editBtn = e.target.closest("[data-reg-edit]");
  if (editBtn) {
    editingKey = editingKey === editBtn.dataset.regEdit ? null : editBtn.dataset.regEdit;
    renderDevRegistry();
    return;
  }

  if (e.target.closest("[data-reg-cancel]")) {
    editingKey = null;
    renderDevRegistry();
    return;
  }

  const toggleBtn = e.target.closest("[data-reg-toggle]");
  if (toggleBtn) {
    const key = toggleBtn.dataset.regToggle;
    const reg = getRegistry();
    if (!reg[key]) return;
    const nextActive = reg[key].active === false;
    reg[key] = { ...reg[key], active: nextActive, banned: nextActive ? false : reg[key].banned, updatedAt: Date.now() };
    saveRegistry(reg);
    renderDevRegistry();
    renderKeyList();
    toast(nextActive ? "Key diaktifkan." : "Key dinonaktifkan.", "ok");
    return;
  }

  const banBtn = e.target.closest("[data-reg-ban]");
  if (banBtn) {
    const key = banBtn.dataset.regBan;
    const reg = getRegistry();
    if (!reg[key]) return;
    const nextBanned = !reg[key].banned;
    reg[key] = {
      ...reg[key],
      banned: nextBanned,
      active: nextBanned ? false : true,
      updatedAt: Date.now(),
    };
    saveRegistry(reg);
    renderDevRegistry();
    renderKeyList();
    toast(nextBanned ? "Key dibanned." : "Ban key dicabut.", nextBanned ? "err" : "ok");
    return;
  }

  const delBtn = e.target.closest("[data-reg-del]");
  if (delBtn) {
    const reg = getRegistry();
    delete reg[delBtn.dataset.regDel];
    saveRegistry(reg);
    if (editingKey === delBtn.dataset.regDel) editingKey = null;
    renderDevRegistry();
    renderNameList();
    toast("Key dihapus dari daftar.");
  }
}

function devRegistrySubmit(e) {
  const form = e.target.closest("[data-reg-form]");
  if (!form) return;
  e.preventDefault();

  const key = form.dataset.regForm;
  const reg = getRegistry();
  const meta = reg[key];
  if (!meta) return;

  const name = (form.elements.namedItem("name")?.value || "").trim();
  const rawMax = parseInt(form.elements.namedItem("maxdev")?.value, 10);
  const maxDev = rawMax ? Math.max(1, Math.min(31, rawMax)) : null;
  const banReason = (form.elements.namedItem("banreason")?.value || "").trim();
  reg[key] = {
    ...meta,
    name,
    banReason,
    maxDevices: maxDev,
    unlimitedDevice: !maxDev,
    updatedAt: Date.now(),
  };
  saveRegistry(reg);
  editingKey = null;
  renderDevRegistry();
  renderNameList();
  toast("Key diperbarui.", "ok");
}

function devRegistryFilter(e) {
  const btn = e.target.closest("[data-filter]");
  if (!btn) return;
  regFilter = btn.dataset.filter;
  renderDevRegistry();
}

/* ---------- dev: pantau order & key pembeli ---------- */
function renderDevPending() {
  const wrap = $("#dev-pending-list");
  if (!wrap) return;

  const pending = getPending().sort((a, b) => (b.at || 0) - (a.at || 0));
  const count = $("#dev-pending-count");
  if (count) count.textContent = `${pending.filter((p) => p.status !== "claimed").length} menunggu · ${pending.length} total`;

  if (!pending.length) {
    wrap.innerHTML = `<p class="empty">Belum ada order menunggu.</p>`;
    return;
  }

  wrap.innerHTML = pending
    .slice(0, 100)
    .map((p) => {
      const claimed = p.status === "claimed";
      return `
    <div class="key-item reg-item" data-pending="${escapeHtml(p.code || "")}">
      <div class="key-item-top">
        <span class="key-pkg">${escapeHtml(p.dur || "-")} · ${rupiah(p.price || 0)}</span>
        <span class="reg-badge ${claimed ? "on" : "expired"}">${claimed ? "Diberi key" : "Menunggu"}</span>
      </div>
      <code>${escapeHtml(p.code || "-")}</code>
      <div class="reg-meta">
        <span class="key-name">${escapeHtml(p.nick || "Tanpa nick")}${p.ffid ? ` · ID ${escapeHtml(p.ffid)}` : ""}</span>
        <span class="key-date">${fmtDate(p.at)}</span>
      </div>
      ${p.key ? `<div class="reg-meta"><span class="key-name muted">Key: <code>${escapeHtml(p.key)}</code></span></div>` : ""}
      ${
        claimed
          ? ""
          : `<form class="reg-edit" data-pending-form="${escapeHtml(p.code || "")}">
        <label>Key untuk pembeli
          <input type="text" name="key" placeholder="JEY-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" />
        </label>
        <div class="reg-edit-actions">
          <button type="submit" class="btn btn-sm">Beri Key</button>
          <button type="button" class="btn btn-ghost btn-sm" data-pending-del="${escapeHtml(p.code || "")}">Hapus Order</button>
        </div>
      </form>`
      }
      <div class="key-item-actions">
        ${p.wa ? `<button type="button" data-pending-wa="${escapeHtml(p.wa)}">WhatsApp</button>` : ""}
        ${p.code ? `<button type="button" data-pending-status="${escapeHtml(p.code)}">Status</button>` : ""}
        ${claimed ? `<button type="button" data-pending-del="${escapeHtml(p.code || "")}">Hapus</button>` : ""}
      </div>
    </div>`;
    })
    .join("");
}

function renderDevOrders() {
  const wrap = $("#dev-orders-list");
  if (!wrap) return;

  const orders = getOrders();
  const count = $("#dev-orders-count");
  if (count) count.textContent = String(orders.length);

  if (!orders.length) {
    wrap.innerHTML = `<p class="empty">Belum ada key diaktifkan pembeli.</p>`;
    return;
  }

  wrap.innerHTML = orders
    .slice(0, 100)
    .map((o) => {
      const rec = keyRecordStatus(o.key);
      const badge = rec.banned || rec.disabled ? "off" : rec.expired ? "expired" : "on";
      return `
    <div class="key-item reg-item">
      <div class="key-item-top">
        <span class="key-pkg">${escapeHtml(o.dur || "-")} · ${o.maxDevices ? `max ${o.maxDevices}` : "unlimited"}</span>
        <span class="reg-badge ${badge}">${rec.label}</span>
      </div>
      <code>${escapeHtml(o.key || "-")}</code>
      <div class="reg-meta">
        <span class="key-name">${escapeHtml(o.nick || "Tanpa nick")}${o.name ? ` · ${escapeHtml(o.name)}` : ""}</span>
        <span class="key-date">${fmtDate(o.at)}</span>
      </div>
      <div class="key-item-actions">
        <button type="button" data-order-copy="${escapeHtml(o.key || "")}">Copy</button>
        <button type="button" data-order-reg="${escapeHtml(o.key || "")}">${rec.meta && rec.meta.banned ? "Unban" : rec.disabled ? "Aktifkan" : "Nonaktifkan"}</button>
        <button type="button" data-order-ban="${escapeHtml(o.key || "")}">${rec.banned ? "Unban" : "Ban"}</button>
        <button type="button" data-order-del="${escapeHtml(o.id || "")}">Hapus</button>
      </div>
    </div>`;
    })
    .join("");
}

function renderDevAll() {
  renderDevRegistry();
  renderDevPending();
  renderDevOrders();
  renderNameList();
}

function devPendingSubmit(e) {
  const form = e.target.closest("[data-pending-form]");
  if (!form || !window.JeyKeys) return;
  e.preventDefault();

  const code = form.dataset.pendingForm;
  const raw = (form.elements.namedItem("key")?.value || "").trim();
  if (!raw) return toast("Masukkan key dulu.", "err");

  const parsed = window.JeyKeys.parse(raw);
  if (!parsed.valid) return toast(parsed.reason, "err");

  const pkg = PACKAGES[parsed.packageIndex];
  if (!pkg) return toast("Paket pada key tidak dikenali.", "err");

  const rec = keyRecordStatus(parsed.formatted);
  if (rec.banned) return toast("Key ini dibanned. Unban dulu.", "err");
  if (rec.expired) return toast("Key sudah kedaluwarsa.", "err");

  const pending = findPending(code);
  if (!pending) return toast("Order tidak ditemukan.", "err");

  // Simpan key ke order pending dan catat ke daftar order pembeli.
  updatePending(code, { status: "claimed", claimedAt: Date.now(), key: parsed.formatted });
  if (!getOrders().some((o) => o.key === parsed.formatted)) {
    addOrder({
      id: Date.now().toString(36),
      key: parsed.formatted,
      dur: pkg.dur,
      price: pkg.price,
      nick: pending.nick || "",
      ffid: pending.ffid || "",
      wa: pending.wa || "",
      code,
      name: (getRegistry()[parsed.formatted] || {}).name || "",
      maxDevices: parsed.maxDevices,
      at: Date.now(),
    });
  }
  registerKey(parsed.formatted, { name: pending.nick || "", pkg: parsed.packageIndex, maxDevices: parsed.maxDevices });

  renderDevAll();
  renderKeyList();
  toast("Key dikirim ke order " + code + ".", "ok");
}

function devPendingClick(e) {
  const waBtn = e.target.closest("[data-pending-wa]");
  if (waBtn) {
    window.open(waLink(`Halo ${CONFIG.brand}, saya admin. Saya kirim update untuk order kamu.`), "_blank", "noopener");
    return;
  }

  const statusBtn = e.target.closest("[data-pending-status]");
  if (statusBtn) {
    window.open(`status.html?code=${encodeURIComponent(statusBtn.dataset.pendingStatus)}`, "_blank", "noopener");
    return;
  }

  const delBtn = e.target.closest("[data-pending-del]");
  if (delBtn) {
    const code = delBtn.dataset.pendingDel;
    writeList(STORAGE.pending, getPending().filter((p) => p.code !== code), MAX_PENDING);
    renderDevAll();
    toast("Order dihapus.");
  }
}

function devOrdersClick(e) {
  const copyBtn = e.target.closest("[data-order-copy]");
  if (copyBtn) {
    copyText(copyBtn.dataset.orderCopy, "Key dicopy.");
    return;
  }

  const regBtn = e.target.closest("[data-order-reg]");
  if (regBtn) {
    const key = regBtn.dataset.orderReg;
    const reg = getRegistry();
    const rec = keyRecordStatus(key);
    const nextActive = rec.disabled || rec.banned;
    reg[key] = { ...reg[key], active: nextActive, banned: nextActive ? false : reg[key]?.banned, at: reg[key]?.at || Date.now() };
    saveRegistry(reg);
    renderDevAll();
    renderKeyList();
    toast(nextActive ? "Key diaktifkan." : "Key dinonaktifkan.", "ok");
    return;
  }

  const banBtn = e.target.closest("[data-order-ban]");
  if (banBtn) {
    const key = banBtn.dataset.orderBan;
    const reg = getRegistry();
    const nextBanned = !(reg[key]?.banned === true);
    reg[key] = { ...reg[key], banned: nextBanned, active: nextBanned ? false : true, at: reg[key]?.at || Date.now() };
    saveRegistry(reg);
    renderDevAll();
    renderKeyList();
    toast(nextBanned ? "Key dibanned." : "Ban key dicabut.", nextBanned ? "err" : "ok");
    return;
  }

  const delBtn = e.target.closest("[data-order-del]");
  if (delBtn) {
    saveOrders(getOrders().filter((o) => o.id !== delBtn.dataset.orderDel));
    renderDevAll();
    renderKeyList();
    toast("Order dihapus.");
  }
}

function logoutDev() {
  sessionStorage.removeItem(STORAGE.devSession);
  $("#dev-output").value = "";
  showDevState();
  toast("Keluar dari developer mode.");
}

function downloadKeys() {
  const text = $("#dev-output").value.trim();
  if (!text) return toast("Belum ada key untuk di-download.", "err");

  const blob = new Blob([text + "\n"], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jey-keys-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("File key di-download.", "ok");
}

/* ---------- misc ---------- */
function setupMisc() {
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  const nav = $("#nav");
  const onScroll = () => nav?.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // modal close
  $("#modal-close")?.addEventListener("click", closeOrder);
  $("#order-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "order-modal") closeOrder();
  });
  $("#dev-close")?.addEventListener("click", closeDev);
  $("#dev-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "dev-modal") closeDev();
  });
  $("#order-done")?.addEventListener("click", closeOrder);
  $("#order-copy")?.addEventListener("click", () => copyText(activeKey, "Key dicopy."));

  // QRIS payment step
  $("#pay-done")?.addEventListener("click", submitPaymentProof);
  $("#pay-back")?.addEventListener("click", () => {
    $("#order-pay").hidden = true;
    $("#order-form").hidden = false;
  });
  $("#order-status")?.addEventListener("click", (e) => {
    if (!activeKey) {
      e.preventDefault();
      toast("Aktifkan key dulu untuk membuka status.", "err");
    }
  });
  const qrisImg = $("#qris-img");
  qrisImg?.addEventListener("error", () => {
    qrisImg.hidden = true;
    const missing = $("#qris-missing");
    if (missing) missing.hidden = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeOrder();
      closeDev();
    }
  });

  // reveal on scroll
  const targets = $$(".section-head, .price-card, .step, .reseller, .pay, .faq details, .key-card");
  targets.forEach((el) => el.classList.add("reveal"));

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    targets.forEach((el) => io.observe(el));
  } else {
    targets.forEach((el) => el.classList.add("in"));
  }
}

/* ---------- init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  renderPricing();
  renderPayments();
  renderKeyList();
  setupMisc();

  $("#order-form")?.addEventListener("submit", submitOrder);
  $("#reseller-form")?.addEventListener("submit", submitReseller);
  $("#check-form")?.addEventListener("submit", checkKey);
  $("#key-list")?.addEventListener("click", keyListClick);

  // dev
  const pkgSelect = $("#dev-pkg");
  if (pkgSelect) {
    pkgSelect.innerHTML = PACKAGES.map(
      (p, i) => `<option value="${i}">${p.dur} - ${rupiah(p.price)}</option>`
    ).join("");
  }
  $("#dev-open")?.addEventListener("click", openDev);
  $("#dev-login-form")?.addEventListener("submit", submitDevLogin);
  $("#dev-gen-form")?.addEventListener("submit", submitDevGenerate);
  $("#dev-copy")?.addEventListener("click", () =>
    copyText($("#dev-output").value, "Semua key dicopy.")
  );
  $("#dev-download")?.addEventListener("click", downloadKeys);
  $("#dev-logout")?.addEventListener("click", logoutDev);
  $("#dev-reg-list")?.addEventListener("click", devRegistryClick);
  $("#dev-reg-list")?.addEventListener("submit", devRegistrySubmit);
  $("#dev-reg-filter")?.addEventListener("click", devRegistryFilter);
  $("#dev-pending-list")?.addEventListener("submit", devPendingSubmit);
  $("#dev-pending-list")?.addEventListener("click", devPendingClick);
  $("#dev-orders-list")?.addEventListener("click", devOrdersClick);

  // klaim key dari admin
  $("#claim-form")?.addEventListener("submit", claimKey);
  $("#activate-form")?.addEventListener("submit", submitActivate);
  $("#pending-done")?.addEventListener("click", closeOrder);

  // link status order
  const pendingCode = $("#pending-code");
  if (pendingCode) {
    const link = $("#pending-status-link");
    if (link) link.href = `status.html?code=${encodeURIComponent(pendingCode.textContent)}`;
  }
});

/* ---------- reseller form ---------- */
function submitReseller(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const nama = form.nama.value.trim();
  const wa = form.wa.value.trim();
  const tier = form.tier.value;
  const pengalaman = form.pengalaman.value.trim();

  if (!nama) return toast("Nama / nickname wajib diisi.", "err");
  if (!validWa(wa)) return toast("Nomor WhatsApp tidak valid.", "err");

  const msg = [
    `Halo ${CONFIG.brand}, saya mau daftar RESELLER:`,
    "",
    `Nama: ${nama}`,
    `WA: ${normalizeWa(wa)}`,
    `Level: ${tier}`,
    pengalaman ? `Pengalaman: ${pengalaman}` : null,
    "",
    "Mohon info harga modal & syaratnya. Terima kasih!",
  ]
    .filter(Boolean)
    .join("\n");

  window.open(waLink(msg), "_blank", "noopener");
  toast("Pendaftaran dikirim. Cek WhatsApp kamu.", "ok");
  form.reset();
}
