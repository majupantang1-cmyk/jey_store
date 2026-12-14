/* =========================================================
   JEY STORE - status.js
   Halaman cek status order & key.
   Memakai config/helper dari script.js + keygen.js.
   ========================================================= */

(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const STATUS_LABEL = {
    pending: "Menunggu konfirmasi pembayaran",
    claimed: "Key sudah diklaim",
  };

  function pkgOf(index) {
    return (typeof PACKAGES !== "undefined" && PACKAGES[index]) || null;
  }

  function metaOf(key) {
    const reg = typeof getRegistry === "function" ? getRegistry() : {};
    return reg[key] || {};
  }

  function keyStatus(key) {
    if (!window.JeyKeys) return { html: `<p>Key engine belum termuat.</p>` };

    const parsed = window.JeyKeys.parse(key);
    if (!parsed.valid) {
      return {
        ok: false,
        html: `<strong>Key tidak valid ✕</strong><p>${escapeHtml(parsed.reason)}</p>`,
      };
    }

    const pkg = pkgOf(parsed.packageIndex);
    if (!pkg) {
      return {
        ok: false,
        html: `<strong>Key tidak valid ✕</strong><p>Paket pada key tidak dikenali.</p>`,
      };
    }

    const meta = metaOf(parsed.formatted);
    if (meta.banned === true) {
      return {
        ok: false,
        html: `
        <strong>Key diblokir (banned) ✕</strong>
        <p>Key ini diblokir admin${meta.banReason ? `: ${escapeHtml(meta.banReason)}` : ""}. Hubungi WhatsApp JEY STORE kalau ini keliru.</p>
        <p>Paket <b>${escapeHtml(pkg.dur)}</b>${meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""}</p>
        <p class="key-code">${parsed.formatted}</p>`,
      };
    }
    if (meta.active === false) {
      return {
        ok: false,
        html: `
        <strong>Key nonaktif ✕</strong>
        <p>Key ini dinonaktifkan admin. Hubungi WhatsApp JEY STORE kalau ini keliru.</p>
        <p>Paket <b>${escapeHtml(pkg.dur)}</b>${meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""}</p>
        <p class="key-code">${parsed.formatted}</p>`,
      };
    }
    const expiresAt = parsed.createdAt + (pkg.days || 1) * 86400000;
    const active = Date.now() < expiresAt;

    return {
      ok: active,
      html: `
        <strong>${active ? "Key aktif ✓" : "Key kedaluwarsa ✕"}</strong>
        <p>Paket <b>${escapeHtml(pkg.dur)}</b> · ${rupiah(pkg.price)}</p>
        <p>Max device: <b>${parsed.maxDevices || "Unlimited"}</b>${meta.name ? ` · Nama: <b>${escapeHtml(meta.name)}</b>` : ""}</p>
        <p>Dibuat ${fmtDate(parsed.createdAt)} · ${
          active ? `berlaku s/d ${fmtDate(expiresAt)}` : `berakhir ${fmtDate(expiresAt)}`
        }</p>
        <p class="key-code">${parsed.formatted}</p>`,
    };
  }

  function orderStatus(code) {
    const pending = (typeof getPending === "function" ? getPending() : []).find((p) => p.code === code);
    const claimed = (typeof getOrders === "function" ? getOrders() : []).find((o) => o.code === code);

    if (!pending && !claimed) {
      return {
        ok: false,
        html: `<strong>Order tidak ditemukan ✕</strong><p>Kode <b>${escapeHtml(code)}</b> tidak ada di perangkat ini. Pastikan kamu membuka link dari browser yang sama saat order.</p>`,
      };
    }

    const order = pending || claimed;
    const status = claimed || order.status === "claimed" ? "claimed" : "pending";
    const key = order.key || claimed?.key || "";

    return {
      ok: status === "claimed",
      html: `
        <strong>${status === "claimed" ? "Pembayaran dikonfirmasi ✓" : "⏳ Menunggu konfirmasi pembayaran"}</strong>
        <p>Kode order: <b>${escapeHtml(order.code || code)}</b></p>
        <p>Paket <b>${escapeHtml(order.dur || "-")}</b> · ${rupiah(order.price || 0)}</p>
        <p>Status: <b>${STATUS_LABEL[status]}</b></p>
        ${key ? `<p class="key-code">${escapeHtml(key)}</p>` : ""}
        <p>${
          status === "claimed"
            ? "Key sudah aktif di perangkat ini. Simpan key di atas."
            : "Kirim bukti bayar ke WhatsApp admin supaya dana masuk dicek dan key dikirim."
        }</p>
        ${
          status === "pending"
            ? `<a class="btn btn-block" href="${waLink(
                `Halo ${CONFIG.brand}, saya cek order ${order.code} (${order.dur}). Mohon konfirmasi pembayaran dan kirim key saya.`
              )}" target="_blank" rel="noopener">Kirim Bukti ke WhatsApp</a>`
            : ""
        }`,
    };
  }

  function showResult(result) {
    const box = $("#status-result");
    if (!box) return;
    box.hidden = false;
    box.className = `status-result ${result.ok ? "ok" : "err"}`;
    box.innerHTML = result.html;
  }

  function check(raw) {
    const q = String(raw || "").trim();
    if (!q) return;

    const input = $("#status-input");
    if (input) input.value = q;

    if (/^ORD-/i.test(q)) showResult(orderStatus(q.toUpperCase()));
    else showResult(keyStatus(q));
  }

  function renderRecent() {
    const wrap = $("#status-list");
    if (!wrap) return;

    const pending = typeof getPending === "function" ? getPending() : [];
    if (!pending.length) {
      wrap.innerHTML = `<p class="empty">Belum ada order di perangkat ini. <a href="index.html#harga">Order sekarang</a>.</p>`;
      return;
    }

    wrap.innerHTML = pending
      .slice(0, 8)
      .map(
        (o) => `
      <button type="button" class="status-item" data-code="${escapeHtml(o.code)}">
        <span>
          <b>${escapeHtml(o.code)}</b>
          <small>${escapeHtml(o.dur || "-")} · ${rupiah(o.price || 0)} · ${fmtDate(o.at)}</small>
        </span>
        <span class="status-badge ${o.status === "claimed" ? "done" : ""}">${
          o.status === "claimed" ? "Sudah diklaim" : "Menunggu"
        }</span>
      </button>`
      )
      .join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();

    $("#status-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      check($("#status-input")?.value);
    });

    $("#status-list")?.addEventListener("click", (e) => {
      const item = e.target.closest("[data-code]");
      if (item) check(item.dataset.code);
    });

    renderRecent();

    const params = new URLSearchParams(location.search);
    const preset = params.get("code") || params.get("key");
    if (preset) {
      check(preset);
      $("#status-result")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
})();
