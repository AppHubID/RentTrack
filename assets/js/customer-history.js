/* ============================================================
   RentTrack — Customer History Module
   Bertanggung jawab atas:
   - Pilih pelanggan → tampilkan statistik & riwayat
   - Total transaksi, total estimasi biaya, jumlah keterlambatan
   - Daftar riwayat transaksi (item, tanggal, durasi, biaya, status)
   - Catatan khusus pelanggan

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackCustomers
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_CUST = 'customers';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }

  function getRentals() { return global.RentTrackStorage.get(K_RTN, []); }

  function getCustomers() {
    if (global.RentTrackCustomers && global.RentTrackCustomers.getCustomers) {
      return global.RentTrackCustomers.getCustomers();
    }
    return global.RentTrackStorage.get(K_CUST, []);
  }

  /* ============================================================
     COMPUTE CUSTOMER HISTORY
     ============================================================ */
  function computeHistory(customerId) {
    var rentals = getRentals().filter(function (r) { return r.customerId === customerId; });
    var totalCost = rentals.reduce(function (s, r) { return s + (Number(r.total) || 0); }, 0);
    var lateCount = rentals.filter(function (r) {
      return r.status === 'terlambat' || r.wasLate;
    }).length;
    var doneCount = rentals.filter(function (r) {
      return r.status === 'selesai';
    }).length;
    var activeCount = rentals.filter(function (r) {
      return r.status === 'aktif' || r.status === 'dipesan';
    }).length;

    var sorted = rentals.slice().sort(function (a, b) {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    return {
      rentals: sorted,
      txCount: rentals.length,
      totalCost: totalCost,
      lateCount: lateCount,
      doneCount: doneCount,
      activeCount: activeCount
    };
  }

  /* ============================================================
     STATUS PILL
     ============================================================ */
  function statusPillClass(status) {
    if (status === 'aktif') return 'st-aktif';
    if (status === 'terlambat') return 'st-terlambat';
    if (status === 'selesai') return 'st-selesai';
    if (status === 'dipesan') return 'st-dipesan';
    return 'st-batal';
  }

  function statusLabel(status) {
    var map = {
      aktif: 'Aktif',
      terlambat: 'Terlambat',
      selesai: 'Selesai',
      dipesan: 'Dipesan',
      batal: 'Batal'
    };
    return map[status] || status || '-';
  }

  /* ============================================================
     BUILD ROW
     ============================================================ */
  function buildRow(rental) {
    var isLate = rental.status === 'terlambat';
    var isDone = rental.status === 'selesai';
    var cls = isLate ? ' is-late' : (isDone ? ' is-done' : '');

    var dur = rental.startDate && rental.endDate
      ? (rental.startDate === rental.endDate ? '1 hari' : rental.startDate + ' → ' + rental.endDate)
      : '-';

    return '' +
      '<div class="cust-history-row' + cls + '">' +
        '<div class="cust-history-row-body">' +
          '<p class="cust-history-row-title">' +
            esc(rental.itemName || 'Barang') +
            (rental.quantity > 1 ? ' <strong style="color:#E07600">×' + rental.quantity + '</strong>' : '') +
          '</p>' +
          '<p class="cust-history-row-meta">' +
            esc(rental.code || '-') + ' • ' + esc(dur) +
            ' • <strong>' + rp(rental.total || 0) + '</strong>' +
          '</p>' +
        '</div>' +
        '<span class="rental-row-status-pill ' + statusPillClass(rental.status) + '">' +
          statusLabel(rental.status) +
        '</span>' +
      '</div>';
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    var customers = getCustomers();
    if (!customers.length) {
      container.innerHTML =
        '<div class="cust-history-picker">' +
          '<div class="inv-empty" style="flex:1;border:none;padding:20px">' +
            '<strong>Belum ada pelanggan</strong>' +
            'Tambahkan pelanggan di menu Pelanggan terlebih dahulu.' +
          '</div>' +
        '</div>';
      return;
    }

    var optionsHtml = '<option value="">Pilih pelanggan untuk melihat riwayat...</option>' +
      customers.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) +
          (c.phone ? ' — ' + esc(c.phone) : '') + '</option>';
      }).join('');

    container.innerHTML = '' +
      '<div class="cust-history-picker">' +
        '<select class="form-select" id="ch-picker" aria-label="Pilih pelanggan">' + optionsHtml + '</select>' +
      '</div>' +
      '<div id="ch-content"></div>';

    var picker = container.querySelector('#ch-picker');
    var content = container.querySelector('#ch-content');

    function renderContent(customerId) {
      if (!customerId) {
        content.innerHTML = '';
        return;
      }
      var customer = customers.find(function (c) { return c.id === customerId; });
      if (!customer) { content.innerHTML = ''; return; }

      var h = computeHistory(customerId);
      var stats = '' +
        '<div class="cust-history-summary">' +
          '<div class="cust-history-stat">' +
            '<p class="cust-history-stat-label">Total Transaksi</p>' +
            '<p class="cust-history-stat-value">' + h.txCount + '</p>' +
          '</div>' +
          '<div class="cust-history-stat">' +
            '<p class="cust-history-stat-label">Total Estimasi Biaya</p>' +
            '<p class="cust-history-stat-value">' + rp(h.totalCost) + '</p>' +
          '</div>' +
          '<div class="cust-history-stat">' +
            '<p class="cust-history-stat-label">Selesai</p>' +
            '<p class="cust-history-stat-value">' + h.doneCount + '</p>' +
          '</div>' +
          '<div class="cust-history-stat">' +
            '<p class="cust-history-stat-label">Keterlambatan</p>' +
            '<p class="cust-history-stat-value">' + h.lateCount + '</p>' +
          '</div>' +
        '</div>';

      var noteHtml = customer.note
        ? '<div class="dashboard-demo-banner" style="margin-bottom:12px">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>' +
            '<div><strong>Catatan:</strong> ' + esc(customer.note) + '</div>' +
          '</div>'
        : '';

      var listHtml = h.rentals.length === 0
        ? '<div class="inv-empty">' +
            '<strong>Belum ada transaksi</strong>' +
            'Pelanggan ini belum pernah menyewa barang.' +
          '</div>'
        : '<div class="cust-history-list">' + h.rentals.map(buildRow).join('') + '</div>';

      content.innerHTML = stats + noteHtml + listHtml;
    }

    picker.addEventListener('change', function () {
      renderContent(picker.value);
    });
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('customer-history', {
    render: render
  });

})(window);