/* ============================================================
   RentTrack — Availability Module
   Bertanggung jawab atas:
   - Ringkasan jumlah barang per status ketersediaan
   - Daftar barang dengan status efektif
   - Ubah status manual (available/booked/rented/inspection/
     maintenance/unavailable)
   - Menghormati transaksi aktif: barang dengan rental aktif
     otomatis berstatus "Disewa" untuk mencegah double-booking

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackProtection,
               RentTrackInventory (jika tersedia)
   ============================================================ */

(function (global) {
  'use strict';

  var K_INV = 'inventory';
  var K_RTN = 'rentals';
  var K_ACT = 'activity';

  var STATUS_LABELS = {
    available: 'Tersedia',
    booked: 'Dipesan',
    rented: 'Disewa',
    inspection: 'Pemeriksaan',
    maintenance: 'Perawatan',
    unavailable: 'Tidak Tersedia'
  };

  var STATUS_ORDER = [
    'available', 'booked', 'rented', 'inspection', 'maintenance', 'unavailable'
  ];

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

  function saveItems(items) {
    global.RentTrackStorage.set(K_INV, items);
  }

  function getRentals() {
    return global.RentTrackStorage.get(K_RTN, []);
  }

  /* ============================================================
     EFFECTIVE STATUS
     Barang dengan transaksi aktif → "rented", mengabaikan status
     manual. Ini yang mencegah satu barang yang sedang disewa
     muncul sebagai tersedia untuk jadwal yang sama.
     ============================================================ */
  function getActiveRentalForItem(itemId, rentals) {
    rentals = rentals || getRentals();
    return rentals.find(function (r) {
      return r.itemId === itemId &&
        (r.status === 'aktif' || r.status === 'terlambat');
    });
  }

  function getEffectiveStatus(item, rentals) {
    var active = getActiveRentalForItem(item.id, rentals);
    if (active) return 'rented';
    return item.status || 'available';
  }

  /* ============================================================
     SUMMARY
     ============================================================ */
  function computeSummary(items, rentals) {
    var counts = {
      available: 0, booked: 0, rented: 0,
      inspection: 0, maintenance: 0, unavailable: 0
    };
    items.forEach(function (it) {
      var s = getEffectiveStatus(it, rentals);
      if (counts.hasOwnProperty(s)) counts[s]++;
      else counts.available++;
    });
    return counts;
  }

  /* ============================================================
     MODAL: UBAH STATUS MANUAL
     ============================================================ */
  function openStatusModal(item, effectiveStatus) {
    var isLocked = effectiveStatus === 'rented';
    var lockNote = isLocked
      ? '<p class="form-hint" style="color:#92400E;background:#FEF3C7;padding:8px 10px;border-radius:8px;border:1px solid rgba(217,119,6,0.3);margin-top:8px">' +
          '<strong>Perhatian:</strong> barang ini sedang memiliki transaksi sewa aktif. Status efektif akan tetap <strong>Disewa</strong> sampai transaksi selesai, apa pun status manual yang dipilih di sini.'
        + '</p>'
      : '<p class="form-hint">Status manual. Bila nanti ada transaksi aktif, status efektif akan otomatis menjadi "Disewa".</p>';

    var statusOpts = STATUS_ORDER.map(function (s) {
      return '<option value="' + s + '"' +
        ((item.status || 'available') === s ? ' selected' : '') + '>' +
        STATUS_LABELS[s] + '</option>';
    }).join('');

    var body = '' +
      '<form id="avail-form" novalidate>' +
        '<p style="margin:0 0 12px;font-size:0.86rem;color:#334155">' +
          'Atur status ketersediaan untuk <strong>' + esc(item.name) + '</strong>' +
          ' <span style="color:#64748B">(' + esc(item.code || '-') + ')</span>.' +
        '</p>' +
        '<div class="form-group">' +
          '<label class="form-label">Status Manual</label>' +
          '<select name="status" class="form-select">' + statusOpts + '</select>' +
          lockNote +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: 'Ubah Status Ketersediaan',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: 'Simpan Status',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#avail-form');
            if (!form) return true;
            var fd = new FormData(form);
            var newStatus = (fd.get('status') || 'available').toString();
            if (!STATUS_LABELS[newStatus]) return true;

            var items = getItems();
            var idx = items.findIndex(function (x) { return x.id === item.id; });
            if (idx >= 0) {
              items[idx] = Object.assign({}, items[idx], { status: newStatus });
              saveItems(items);
              logActivity('update',
                'Status <strong>' + esc(item.name) + '</strong> → ' + STATUS_LABELS[newStatus]);
              global.RentTrackApp.toast(
                'Status diperbarui: ' + STATUS_LABELS[newStatus],
                { type: 'success' }
              );
              global.RentTrackApp.refreshCurrentPage();
            }
          }
        }
      ]
    });
  }

  /* ============================================================
     BUILD SUMMARY CARD
     ============================================================ */
  function buildSummary(summary) {
    return '<div class="availability-summary">' +
      STATUS_ORDER.map(function (s) {
        return '' +
          '<div class="availability-stat">' +
            '<span class="availability-stat-dot ' + s + '"></span>' +
            '<div class="availability-stat-body">' +
              '<p class="availability-stat-label">' + STATUS_LABELS[s] + '</p>' +
              '<p class="availability-stat-value">' + (summary[s] || 0) + '</p>' +
            '</div>' +
          '</div>';
      }).join('') +
    '</div>';
  }

  /* ============================================================
     BUILD ROW
     ============================================================ */
  function buildRow(item, effectiveStatus, hasActiveRental) {
    var img = item.image || global.RentTrackProtection.getFallbackImage();
    var label = STATUS_LABELS[effectiveStatus] || 'Tersedia';
    var metaSuffix = hasActiveRental ? ' • <strong style="color:#E07600">transaksi aktif</strong>' : '';

    return '' +
      '<div class="availability-row status-' + effectiveStatus + '" data-id="' + esc(item.id) + '" tabindex="0" role="button" ' +
      'aria-label="Ubah status untuk ' + esc(item.name) + '">' +
        '<img class="availability-row-thumb" src="' + esc(img) + '" alt="' + esc(item.name) + '" loading="lazy" ' +
        'onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
        '<div class="availability-row-body">' +
          '<p class="availability-row-title">' + esc(item.name) + '</p>' +
          '<p class="availability-row-meta">' + esc(item.code || '-') + ' • ' + (Number(item.quantity) || 0) + ' unit' + metaSuffix + '</p>' +
        '</div>' +
        '<span class="availability-row-status st-' + effectiveStatus + '">' + label + '</span>' +
      '</div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    ensureInventory();
    var items = getItems();
    var rentals = getRentals();
    var summary = computeSummary(items, rentals);

    var listHtml;
    if (!items.length) {
      listHtml =
        '<div class="inv-empty">' +
          '<strong>Belum ada barang</strong>' +
          'Tambahkan barang di menu Inventaris untuk mulai mengelola ketersediaan.' +
        '</div>';
    } else {
      listHtml = '<div class="availability-list">' +
        items.map(function (it) {
          var eff = getEffectiveStatus(it, rentals);
          var hasActive = !!getActiveRentalForItem(it.id, rentals);
          return buildRow(it, eff, hasActive);
        }).join('') +
      '</div>';
    }

    container.innerHTML = '' +
      '<div class="availability-wrap">' +
        '<div class="section" style="margin-bottom:0">' +
          '<p class="section-title" style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.5px;color:#64748B;margin-bottom:8px">Ringkasan Status</p>' +
          buildSummary(summary) +
        '</div>' +
        '<div class="section" style="margin-bottom:0">' +
          '<p class="section-title" style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.5px;color:#64748B;margin-bottom:8px">Daftar Barang — klik untuk ubah status</p>' +
          listHtml +
        '</div>' +
      '</div>';

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      // Delegasi klik baris
      container.addEventListener('click', function (e) {
        var row = e.target.closest('.availability-row');
        if (!row) return;
        var id = row.getAttribute('data-id');
        if (!id) return;
        var item = getItems().find(function (x) { return x.id === id; });
        if (!item) return;
        var eff = getEffectiveStatus(item);
        openStatusModal(item, eff);
      });

      // Enter / space di baris (a11y)
      container.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var row = e.target.closest('.availability-row');
        if (!row) return;
        e.preventDefault();
        var id = row.getAttribute('data-id');
        var item = getItems().find(function (x) { return x.id === id; });
        if (!item) return;
        openStatusModal(item, getEffectiveStatus(item));
      });
    }
  }

  /* ============================================================
     REGISTRASI
     ============================================================ */
  global.RentTrackApp.registerModule('availability', {
    seed: function () { ensureInventory(); },
    render: render
  });

  /* Ekspor helper — modul lain bisa memakai effective status */
  global.RentTrackAvailability = {
    getEffectiveStatus: getEffectiveStatus,
    getActiveRentalForItem: getActiveRentalForItem,
    STATUS_LABELS: STATUS_LABELS
  };

})(window);