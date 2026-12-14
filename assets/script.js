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
    price: 10000,
    desc: "Coba dulu, cocok buat ngecek feel panelnya.",
    popular: false,
  },
  {
    id: "3d",
    dur: "3 Hari",
    price: 20000,
    desc: "Pas buat main bareng squad akhir pekan.",
    popular: false,
  },
  {
    id: "7d",
    dur: "7 Hari",
    price: 30000,
    desc: "Paling laris. Seminggu full tanpa mikir ulang.",
    popular: true,
  },
  {
    id: "30d",
    dur: "30 Hari",
    price: 50000,
    desc: "Hemat maksimal, sebulan penuh santai.",
    popular: false,
  },
];

const PAYMENTS = [
  { name: "QRIS", note: "semua e-wallet & bank" },
];

const STORAGE = {
  orders: "jey_orders_v1",
  devSession: "jey_dev_session",
};

const MAX_SAVED_KEYS = 100;

/* ---------- helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const rupiah = (n) => `${CONFIG.currency}${n.toLocaleString("id-ID")}`;
const digits = (s) => String(s).replace(/\D/g, "");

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
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE.orders) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveOrders(list) {
  try {
    localStorage.setItem(STORAGE.orders, JSON.stringify(list.slice(0, MAX_SAVED_KEYS)));
  } catch {
    /* storage penuh / private mode */
  }
}

function addOrder(order) {
  const list = getOrders();
  list.unshift(order);
  saveOrders(list);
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

function openOrder(id) {
  const pkg = PACKAGES.find((p) => p.id === id);
  const modal = $("#order-modal");
  if (!pkg || !modal) return;

  activePackage = pkg;
  activeKey = null;
  pendingOrder = null;

  $("#order-title").textContent = `Order ${pkg.dur}`;
  $("#order-summary").innerHTML = `
    <span>Paket <b>${pkg.dur}</b></span>
    <strong>${rupiah(pkg.price)}</strong>`;

  $("#order-form").reset();
  $("#order-form").hidden = false;
  $("#order-pay").hidden = true;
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

  $("#pay-total").textContent = rupiah(activePackage.price);
  $("#order-form").hidden = true;
  $("#order-pay").hidden = false;
  $("#order-pay").scrollIntoView({ block: "nearest" });
}

function completePayment() {
  if (!activePackage || !pendingOrder) return;

  const pkgIndex = PACKAGES.indexOf(activePackage);
  const key = window.JeyKeys.generate(pkgIndex);
  activeKey = key;

  const order = {
    id: Date.now().toString(36),
    key,
    dur: activePackage.dur,
    price: activePackage.price,
    nick: pendingOrder.nick,
    ffid: pendingOrder.ffid,
    wa: pendingOrder.wa,
    at: Date.now(),
  };
  addOrder(order);
  renderKeyList();

  const msg = [
    `Halo ${CONFIG.brand}, saya sudah BAYAR via QRIS:`,
    "",
    `Paket: ${activePackage.dur}`,
    `Harga: ${rupiah(activePackage.price)}`,
    `Key: ${key}`,
    `ID FF: ${pendingOrder.ffid}`,
    `Nickname: ${pendingOrder.nick}`,
    `WA: ${pendingOrder.wa}`,
    "",
    "Saya lampirkan bukti pembayaran. Mohon diaktivasi ya, terima kasih!",
  ].join("\n");

  $("#order-key").textContent = key;
  $("#order-wa").href = waLink(msg);
  $("#order-pay").hidden = true;
  $("#order-success").hidden = false;
  toast("Order dibuat. Key kamu sudah siap.", "ok");
  pendingOrder = null;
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

  box.className = "key-result ok";
  box.innerHTML = `
    <strong>Key valid ✓</strong>
    <p>Paket <b>${pkg.dur}</b> · ${rupiah(pkg.price)}</p>
    <p class="key-code">${parsed.formatted}</p>`;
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
      (o) => `
    <div class="key-item">
      <div class="key-item-top">
        <span class="key-pkg">${o.dur}</span>
        <span class="key-date">${new Date(o.at).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}</span>
      </div>
      <code>${o.key}</code>
      <div class="key-item-actions">
        <button type="button" data-copy="${o.key}">Copy</button>
        <button type="button" data-del="${o.id}">Hapus</button>
      </div>
    </div>`
    )
    .join("");
}

function keyListClick(e) {
  const copyBtn = e.target.closest("[data-copy]");
  if (copyBtn) {
    copyText(copyBtn.dataset.copy, "Key dicopy.");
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
  const count = Math.max(1, Math.min(5000, parseInt(form.count.value, 10) || 1));

  const keys = Array.from({ length: count }, () => window.JeyKeys.generate(pkgIndex));
  $("#dev-output").value = keys.join("\n");
  toast(`${count} key berhasil dibuat.`, "ok");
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
  $("#pay-done")?.addEventListener("click", completePayment);
  $("#pay-back")?.addEventListener("click", () => {
    $("#order-pay").hidden = true;
    $("#order-form").hidden = false;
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
