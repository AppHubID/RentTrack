/* ============================================================
   RentTrack — QR Inventory Module
   Bertanggung jawab atas:
   - Grid QR Code simulasi untuk setiap barang
   - Encode data barang ke QR (JSON dengan field demo:true)
   - Generate QR via library qrcode.js (CDN global QRCode)
   - Fallback bila QR tidak tersedia
   - Unduh QR sebagai PNG
   - Menghormati "qr_pending_focus" dari modul Inventory

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackProtection
   ============================================================ */

(function (global) {
  'use strict';

  var K_INV = 'inventory';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) {
    return global.RentTrackApp.escapeHtml(s);
  }

  function logActivity(type, text) {
    var list = global.RentTrackStorage.get(K_ACT, []);
    list.unshift({
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      type: type,
      text: text,
      timestamp: new Date().toISOString()
    });
    if (list.length > 200) list = list.slice(0, 200);
    global.RentTrackStorage.set(K_ACT, list);
  }

  /* ============================================================
     STORAGE WRAPPERS
     ============================================================ */
  function ensureInventory() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    if (!cfg) return [];
    return global.RentTrackStorage.ensureSeed(K_INV, function () {
      return cfg.seedItems.slice();
    });
  }

  function getItems() {
    return global.RentTrackStorage.get(K_INV, []);
  }

  /* ============================================================
     QR DATA GENERATOR
     Payload: JSON sederhana dengan penanda demo.
     Bila dipindai, akan tampil sebagai teks — bukan URL publik,
     karena RentTrack adalah demo tanpa backend.
     ============================================================ */
  function generateQRData(item) {
    return JSON.stringify({
      app: 'RentTrack',
      demo: true,
      id: item.id || '',
      code: item.code || '',
      name: item.name || '',
      category: item.categoryId || '',
      price: Number(item.price) || 0,
      unit: item.priceUnit || 'hari'
    });
  }

  /* ============================================================
     QR RENDERER (canvas)
     ============================================================ */
  function qrLibAvailable() {
    return typeof global.QRCode !== 'undefined' &&
      typeof global.QRCode.toCanvas === 'function';
  }

  function drawQR(canvas, text, opts) {
    if (!qrLibAvailable()) return false;
    opts = opts || {};
    var width = opts.width || 140;
    var margin = typeof opts.margin === 'number' ? opts.margin : 1;
    try {
      global.QRCode.toCanvas(canvas, text, {
        width: width,
        margin: margin,
        color: { dark: '#0F2A4A', light: '#FFFFFF' },
        errorCorrectionLevel: 'M'
      }, function (err) {
        if (err) {
          console.error('[RentTrack QR] error:', err);
          var wrap = canvas.parentNode;
          if (wrap) wrap.innerHTML = '<div class="qr-empty-canvas">Gagal membuat QR</div>';
        }
      });
      return true;
    } catch (e) {
      console.error('[RentTrack QR] exception:', e);
      return false;
    }
  }

  /* ============================================================
     BUILD CARD
     ============================================================ */
  function buildQRCard(item) {
    return '' +
      '<div class="qr-card" data-id="' + esc(item.id) + '">' +
        '<div class="qr-card-canvas-wrap" data-qr-for="' + esc(item.id) + '">' +
          '<canvas></canvas>' +
        '</div>' +
        '<p class="qr-card-name">' + esc(item.name) + '</p>' +
        '<span class="qr-card-code">' + esc(item.code || '—') + '</span>' +
        '<div class="qr-card-actions">' +
          '<button type="button" class="btn-outline" data-action="view" data-id="' + esc(item.id) + '">Detail</button>' +
          '<button type="button" class="btn-ghost" data-action="download" data-id="' + esc(item.id) + '">Unduh</button>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     DRAW ALL QRs IN DOM
     ============================================================ */
  function drawAllQR(container) {
    var wraps = container.querySelectorAll('.qr-card-canvas-wrap');
    wraps.forEach(function (wrap) {
      var id = wrap.getAttribute('data-qr-for');
      var item = getItems().find(function (x) { return x.id === id; });
      if (!item) return;

      if (!qrLibAvailable()) {
        wrap.innerHTML = '<div class="qr-empty-canvas">Library QR tidak dimuat.<br>Periksa koneksi internet.</div>';
        return;
      }

      var canvas = wrap.querySelector('canvas');
      if (!canvas) return;
      drawQR(canvas, generateQRData(item), { width: 140, margin: 1 });
    });
  }

  /* ============================================================
     DOWNLOAD QR AS PNG
     ============================================================ */
  function downloadQR(item) {
    if (!qrLibAvailable()) {
      global.RentTrackApp.toast('Library QR tidak tersedia — coba lagi setelah online', { type: 'error' });
      return;
    }

    var tmp = document.createElement('canvas');
    try {
      global.QRCode.toCanvas(tmp, generateQRData(item), {
        width: 400,
        margin: 2,
        color: { dark: '#0F2A4A', light: '#FFFFFF' },
        errorCorrectionLevel: 'M'
      }, function (err) {
        if (err) {
          global.RentTrackApp.toast('Gagal membuat QR', { type: 'error' });
          return;
        }
        try {
          var url = tmp.toDataURL('image/png');
          var a = document.createElement('a');
          a.href = url;
          a.download = 'renttrack-qr-' + (item.code || item.id) + '.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          logActivity('create', 'QR <strong>' + esc(item.name) + '</strong> diunduh');
          global.RentTrackApp.toast('QR diunduh sebagai PNG', { type: 'success' });
        } catch (e) {
          console.error('[RentTrack QR] download exception:', e);
          global.RentTrackApp.toast('Gagal mengunduh QR', { type: 'error' });
        }
      });
    } catch (e) {
      global.RentTrackApp.toast('Terjadi kesalahan saat membuat QR', { type: 'error' });
    }
  }

  /* ============================================================
     FOCUS ON PENDING ITEM
     ============================================================ */
  function applyPendingFocus(container) {
    var pending = null;
    try {
      pending = global.RentTrackStorage.get('qr_pending_focus', null);
    } catch (e) {}
    if (!pending) return;

    var card = container.querySelector('.qr-card[data-id="' + pending + '"]');
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.style.transition = 'box-shadow 400ms ease';
      card.style.boxShadow = '0 0 0 3px #FF8A00';
      setTimeout(function () {
        card.style.boxShadow = '';
      }, 2200);
    }

    // Bersihkan pending
    try {
      global.RentTrackStorage.remove('qr_pending_focus');
    } catch (e) {}
  }

  /* ============================================================
     RENDER LIST
     ============================================================ */
  var _container = null;

  function renderList(filterText) {
    if (!_container) return;
    var items = getItems();
    var f = (filterText || '').toLowerCase();

    var filtered = items.filter(function (it) {
      if (!f) return true;
      return ((it.name || '') + ' ' + (it.code || ''))
        .toLowerCase().indexOf(f) !== -1;
    });

    var gridWrap = _container.querySelector('#qr-grid-wrap');
    if (!gridWrap) return;

    if (!filtered.length) {
      gridWrap.innerHTML =
        '<div class="inv-empty">' +
          '<strong>' + (items.length === 0 ? 'Belum ada barang' : 'Tidak ditemukan') + '</strong>' +
          (items.length === 0
            ? 'Tambahkan barang di menu Inventaris untuk membuat QR.'
            : 'Coba ubah kata kunci pencarian.') +
        '</div>';
      return;
    }

    gridWrap.innerHTML = '<div class="qr-grid">' +
      filtered.map(buildQRCard).join('') +
    '</div>';

    drawAllQR(_container);
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    ensureInventory();
    _container = container;

    container.innerHTML = '' +
      '<div class="qr-wrap">' +
        '<div class="qr-toolbar">' +
          '<div class="search-bar">' +
            '<span class="search-bar-icon" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
                '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
              '</svg>' +
            '</span>' +
            '<input type="text" class="form-control" id="qr-search" placeholder="Cari nama atau kode barang...">' +
          '</div>' +
          '<span class="inventory-toolbar-count" id="qr-count">-</span>' +
        '</div>' +
        '<div id="qr-grid-wrap"></div>' +
      '</div>';

    renderList('');

    // Update counter
    function updateCount(filterText) {
      var items = getItems();
      var f = (filterText || '').toLowerCase();
      var filtered = items.filter(function (it) {
        if (!f) return true;
        return ((it.name || '') + ' ' + (it.code || ''))
          .toLowerCase().indexOf(f) !== -1;
      });
      var countEl = container.querySelector('#qr-count');
      if (countEl) {
        countEl.innerHTML = 'Menampilkan <strong>' + filtered.length + '</strong> dari ' + items.length + ' barang';
      }
    }

    updateCount('');

    // Bind events (delegation, sekali)
    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      container.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'qr-search') {
          var val = e.target.value;
          renderList(val);
          updateCount(val);
        }
      });

      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var item = getItems().find(function (x) { return x.id === id; });
        if (!item) return;

        if (action === 'view') {
          // Kembali ke inventory, bisa difokuskan lewat mekanisme serupa (opsional)
          global.RentTrackApp.goToPage('inventory');
        } else if (action === 'download') {
          downloadQR(item);
        }
      });
    }

    // Fokus pada item yang diminta (dari tombol QR di halaman Inventaris)
    setTimeout(function () {
      applyPendingFocus(container);
    }, 120);
  }

  /* ============================================================
     REGISTRASI
     ============================================================ */
  global.RentTrackApp.registerModule('qr-inventory', {
    seed: function () { ensureInventory(); },
    render: render
  });

})(window);