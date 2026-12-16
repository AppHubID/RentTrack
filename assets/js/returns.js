/* ============================================================
   RentTrack — Returns Module
   Bertanggung jawab atas:
   - Daftar transaksi aktif/terlambat yang bisa diproses kembali
   - Pencarian
   - Form pengembalian: kondisi, catatan, waktu aktual,
     late fee (auto-hitung), deposit deduction (opsional)
   - Update rental → selesai + simpan jejak
   - Update kondisi barang (via RentTrackCondition, opsional)
   - Log aktivitas

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals,
               RentTrackCondition, RentTrackPricing (late fee)
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }

  function logActivity(type, text) {
    var list = global.RentTrackStorage.get(K_ACT, []);
    list.unshift({
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      type: type, text: text, timestamp: new Date().toISOString()
    });
    if (list.length > 200) list = list.slice(0, 200);
    global.RentTrackStorage.set(K_ACT, list);
  }

  /* ============================================================
     STORAGE
     ============================================================ */
  function getRentals() {
    if (global.RentTrackRentals) return global.RentTrackRentals.getRentals();
    return global.RentTrackStorage.get(K_RTN, []);
  }
  function saveRentals(list) {
    if (global.RentTrackRentals) return global.RentTrackRentals.saveRentals(list);
    global.RentTrackStorage.set(K_RTN, list);
  }

  function getEffective(r) {
    if (global.RentTrackRentals && global.RentTrackRentals.getEffectiveStatus) {
      return global.RentTrackRentals.getEffectiveStatus(r);
    }
    return r.status || 'aktif';
  }

  function toDateTime(date, time) {
    if (global.RentTrackRentals && global.RentTrackRentals.toDateTime) {
      return global.RentTrackRentals.toDateTime(date, time);
    }
    if (!date) return null;
    try { return new Date(date + 'T' + (time || '09:00') + ':00'); }
    catch (e) { return null; }
  }

  /* ============================================================
     LATE FEE CALCULATION
     ============================================================ */
  function getLateFeeMultiplier() {
    var cfg = null;
    if (global.RentTrackPricing && global.RentTrackPricing.getConfig) {
      cfg = global.RentTrackPricing.getConfig();
    } else {
      cfg = global.RentTrackStorage.get('pricing_config', { lateFeeMultiplier: 0.5 });
    }
    return (cfg && typeof cfg.lateFeeMultiplier === 'number')
      ? cfg.lateFeeMultiplier : 0.5;
  }

  function calculateLateFee(rental, actualReturnDateTime) {
    var due = toDateTime(rental.endDate, rental.endTime);
    if (!due || !actualReturnDateTime) return { lateDays: 0, lateFee: 0, lateRatePerDay: 0 };

    var diffMs = actualReturnDateTime - due;
    if (diffMs <= 0) return { lateDays: 0, lateFee: 0, lateRatePerDay: 0 };

    var lateDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
    var price = Number(rental.price) || 0;
    var qty = Math.max(1, Number(rental.quantity) || 1);
    var mult = getLateFeeMultiplier();

    // Asumsi rental.price adalah harga per satuan priceUnit.
    // Konversi ke harian jika bukan "hari"
    var unit = rental.priceUnit || 'hari';
    var dailyRate = price;
    if (unit === 'minggu') dailyRate = price / 7;
    else if (unit === 'bulan') dailyRate = price / 30;
    else if (unit === 'jam') dailyRate = price * 24;
    else if (unit === '6jam') dailyRate = price * 4;
    else if (unit === '12jam') dailyRate = price * 2;
    else if (unit === 'acara') dailyRate = price;

    var lateRatePerDay = Math.round(dailyRate * mult);
    var lateFee = Math.round(lateRatePerDay * lateDays * qty);

    return {
      lateDays: lateDays,
      lateRatePerDay: lateRatePerDay,
      lateFee: lateFee
    };
  }

  /* ============================================================
     BUILD CARD
     ============================================================ */
  function buildCard(rental) {
    var eff = getEffective(r);
    var isLate = eff === 'terlambat';

    return '' +
      '<div class="return-card' + (isLate ? ' is-late' : '') + '" data-id="' + esc(rental.id) + '">' +
        '<div class="return-card-header">' +
          '<div class="return-card-header-main">' +
            '<span class="return-card-code">' + esc(rental.code || '-') + '</span>' +
            '<p class="return-card-title">' + esc(rental.itemName || 'Barang') +
              (rental.quantity > 1 ? ' ×' + rental.quantity : '') +
            '</p>' +
            '<p class="return-card-customer">Pelanggan: <strong>' + esc(rental.customerName || '-') + '</strong></p>' +
          '</div>' +
          '<div class="return-card-due">' +
            '<p class="return-card-due-label">Jatuh Tempo</p>' +
            '<p class="return-card-due-value">' + esc(rental.endDate || '-') + ' ' + esc(rental.endTime || '') + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="return-card-body">' +
          '<div class="return-card-actions">' +
            '<button type="button" class="btn-primary btn-sm" data-action="process" data-id="' + esc(rental.id) + '">' +
              'Proses Pengembalian' +
            '</button>' +
            '<button type="button" class="btn-outline btn-sm" data-action="detail" data-id="' + esc(rental.id) + '">Detail</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     DETAIL MODAL
     ============================================================ */
  function openDetailModal(rental) {
    var eff = getEffective(rental);
    var row = function (label, val) {
      return '<div class="modal-detail-row">' +
        '<span class="modal-detail-label">' + esc(label) + '</span>' +
        '<span class="modal-detail-value">' + val + '</span>' +
      '</div>';
    };
    var body = '<div class="modal-detail-list">' +
      row('Kode', esc(rental.code || '-')) +
      row('Barang', esc(rental.itemName || '-') + (rental.quantity > 1 ? ' ×' + rental.quantity : '')) +
      row('Pelanggan', esc(rental.customerName || '-')) +
      row('Mulai', esc(rental.startDate || '-') + ' ' + esc(rental.startTime || '')) +
      row('Jatuh Tempo', esc(rental.endDate || '-') + ' ' + esc(rental.endTime || '')) +
      row('Total Sewa', rp(rental.total || 0)) +
      row('Deposit', rp(rental.deposit || 0)) +
      row('Status', esc(eff)) +
      (rental.notes ? row('Catatan', esc(rental.notes)) : '') +
    '</div>';

    global.RentTrackApp.openModal({
      title: 'Detail Transaksi',
      subtitle: rental.code || '',
      body: body,
      buttons: [{ label: 'Tutup', variant: 'ghost' }]
    });
  }

  /* ============================================================
     PROCESS RETURN MODAL
     ============================================================ */
  function openReturnModal(rental) {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');

    var body = '' +
      '<form id="return-form" novalidate>' +
        '<div class="rental-form-section" style="margin-bottom:12px">' +
          '<div class="rental-form-section-title">Waktu Pengembalian Aktual</div>' +
          '<div class="return-form-grid">' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Tanggal</label>' +
              '<input type="date" name="actualDate" class="form-control" value="' + y + '-' + m + '-' + d + '">' +
            '</div>' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Jam</label>' +
              '<input type="time" name="actualTime" class="form-control" value="' + hh + ':' + mm + '">' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="rental-form-section" style="margin-bottom:12px">' +
          '<div class="rental-form-section-title">Kondisi Barang</div>' +
          '<div class="return-form-grid">' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Kondisi</label>' +
              '<select name="condition" class="form-select">' +
                '<option value="good">Baik</option>' +
                '<option value="fair">Cukup</option>' +
                '<option value="damaged">Rusak</option>' +
              '</select>' +
            '</div>' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Deposit Dipotong</label>' +
              '<input type="number" name="depositDeduction" class="form-control" min="0" value="0">' +
            '</div>' +
            '<div class="form-group form-group-full" style="margin:0">' +
              '<label class="form-label">Catatan</label>' +
              '<textarea name="notes" class="form-textarea" rows="2" placeholder="Catatan kerusakan atau kelengkapan..."></textarea>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="return-fee-summary"></div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: 'Proses Pengembalian',
      subtitle: rental.code || '',
      size: 'lg',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: 'Selesaikan Pengembalian',
          variant: 'success',
          onClick: function (root) {
            var form = root.querySelector('#return-form');
            if (!form.checkValidity()) { form.reportValidity(); return true; }

            var fd = new FormData(form);
            var actualDate = (fd.get('actualDate') || '').toString();
            var actualTime = (fd.get('actualTime') || '00:00').toString();
            var condition = (fd.get('condition') || 'good').toString();
            var notes = (fd.get('notes') || '').toString().trim();
            var depositDeduction = Math.max(0, Number(fd.get('depositDeduction')) || 0);

            if (!actualDate) {
              global.RentTrackApp.toast('Tanggal pengembalian wajib diisi', { type: 'warning' });
              return true;
            }

            var actualDateTime = toDateTime(actualDate, actualTime);
            if (!actualDateTime) {
              global.RentTrackApp.toast('Format tanggal/jam tidak valid', { type: 'error' });
              return true;
            }

            var fee = calculateLateFee(rental, actualDateTime);

            // Deposit info
            var deposit = Number(rental.deposit) || 0;
            var depositRefund = Math.max(0, deposit - depositDeduction);

            var list = getRentals();
            var idx = list.findIndex(function (x) { return x.id === rental.id; });
            if (idx < 0) {
              global.RentTrackApp.toast('Transaksi tidak ditemukan', { type: 'error' });
              return true;
            }

            list[idx] = Object.assign({}, list[idx], {
              status: 'selesai',
              actualReturnDate: actualDate,
              actualReturnTime: actualTime,
              actualReturnDateTime: actualDateTime.toISOString(),
              returnCondition: condition,
              returnNotes: notes,
              lateDays: fee.lateDays,
              lateFee: fee.lateFee,
              lateRatePerDay: fee.lateRatePerDay,
              wasLate: fee.lateDays > 0,
              depositReceived: deposit,
              depositDeduction: depositDeduction,
              depositRefund: depositRefund,
              completedAt: new Date().toISOString()
            });

            saveRentals(list);

            // Update condition record jika modul condition tersedia
            if (global.RentTrackCondition) {
              try {
                var conds = global.RentTrackCondition.getConditions();
                var existingIdx = conds.findIndex(function (c) { return c.rentalId === rental.id; });
                if (existingIdx >= 0) {
                  // Pastikan after terisi
                  if (!conds[existingIdx].after) {
                    conds[existingIdx].after = {
                      notes: notes,
                      checklist: [],
                      photos: []
                    };
                  }
                  conds[existingIdx].after.notes = (conds[existingIdx].after.notes || '') +
                    (notes ? '\n' + notes : '');
                  global.RentTrackCondition.saveConditions(conds);
                }
              } catch (e) {}
            }

            logActivity('return', 'Pengembalian <strong>' + esc(rental.code || '') + '</strong> ' +
              'selesai — ' + esc(rental.itemName || '') +
              (fee.lateFee > 0 ? ' (denda ' + rp(fee.lateFee) + ')' : ''));
            global.RentTrackApp.toast(
              'Pengembalian selesai' + (fee.lateFee > 0 ? ' — denda ' + rp(fee.lateFee) : ''),
              { type: 'success', title: rental.code || '' }
            );
            global.RentTrackApp.refreshCurrentPage();
          }
        }
      ],
      onOpen: function (root) {
        var form = root.querySelector('#return-form');
        var summary = root.querySelector('#return-fee-summary');

        function refresh() {
          var fd = new FormData(form);
          var actualDate = (fd.get('actualDate') || '').toString();
          var actualTime = (fd.get('actualTime') || '00:00').toString();
          var depositDeduction = Math.max(0, Number(fd.get('depositDeduction')) || 0);
          var actualDateTime = toDateTime(actualDate, actualTime);

          var fee = calculateLateFee(rental, actualDateTime);
          var deposit = Number(rental.deposit) || 0;
          var refund = Math.max(0, deposit - depositDeduction);

          summary.innerHTML =
            '<div class="rental-cost-summary">' +
              '<div class="rental-cost-summary-title">Ringkasan Pengembalian</div>' +
              '<div class="rental-cost-row">' +
                '<span class="label">Jatuh tempo</span>' +
                '<span class="value">' + esc(rental.endDate || '-') + ' ' + esc(rental.endTime || '') + '</span>' +
              '</div>' +
              '<div class="rental-cost-row">' +
                '<span class="label">Aktual kembali</span>' +
                '<span class="value">' + esc(actualDate) + ' ' + esc(actualTime) + '</span>' +
              '</div>' +
              (fee.lateDays > 0
                ? '<div class="rental-cost-row">' +
                    '<span class="label">Keterlambatan</span>' +
                    '<span class="value" style="color:#DC2626">' + fee.lateDays + ' hari</span>' +
                  '</div>' +
                  '<div class="rental-cost-row">' +
                    '<span class="label">Denda (' + rp(fee.lateRatePerDay) + '/hari × ' + fee.lateDays + ')</span>' +
                    '<span class="value" style="color:#DC2626">' + rp(fee.lateFee) + '</span>' +
                  '</div>'
                : '<div class="rental-cost-row">' +
                    '<span class="label">Keterlambatan</span>' +
                    '<span class="value" style="color:#16A34A">Tidak ada — tepat waktu</span>' +
                  '</div>'
              ) +
              (deposit > 0
                ? '<div class="rental-cost-row deposit">' +
                    '<span class="label">Deposit diterima</span>' +
                    '<span class="value">' + rp(deposit) + '</span>' +
                  '</div>' +
                  '<div class="rental-cost-row">' +
                    '<span class="label">Deposit dipotong</span>' +
                    '<span class="value" style="color:#DC2626">' + rp(depositDeduction) + '</span>' +
                  '</div>' +
                  '<div class="rental-cost-row total">' +
                    '<span class="label">Deposit dikembalikan</span>' +
                    '<span class="value">' + rp(refund) + '</span>' +
                  '</div>'
                : ''
              ) +
            '</div>';
        }

        form.addEventListener('change', refresh);
        form.addEventListener('input', refresh);
        refresh();
      }
    });
  }

  /* ============================================================
     LIST RENDER
     ============================================================ */
  var _container = null;
  var searchQuery = '';

  function reRenderList() {
    if (!_container) return;
    var all = getRentals();
    var eligible = all.filter(function (r) {
      var eff = getEffective(r);
      return eff === 'aktif' || eff === 'terlambat';
    });

    var f = searchQuery.toLowerCase();
    var filtered = !f ? eligible : eligible.filter(function (r) {
      return ((r.code || '') + ' ' + (r.itemName || '') + ' ' + (r.customerName || ''))
        .toLowerCase().indexOf(f) !== -1;
    });

    var wrap = _container.querySelector('#ret-list-wrap');
    if (!wrap) return;

    if (!filtered.length) {
      wrap.innerHTML = '<div class="inv-empty">' +
        '<strong>' + (eligible.length === 0 ? 'Tidak ada barang yang sedang disewa' : 'Tidak ditemukan') + '</strong>' +
        (eligible.length === 0
          ? 'Semua barang sudah kembali, atau belum ada transaksi aktif.'
          : 'Coba ubah kata kunci pencarian.') +
      '</div>';
      return;
    }

    // Sort: terlambat dulu, lalu due date terdekat
    var sorted = filtered.slice().sort(function (a, b) {
      var ea = getEffective(a), eb = getEffective(b);
      if ((ea === 'terlambat') !== (eb === 'terlambat')) {
        return ea === 'terlambat' ? -1 : 1;
      }
      return (a.endDate || '').localeCompare(b.endDate || '');
    });

    wrap.innerHTML = '<div class="returns-active-list">' +
      sorted.map(buildCard).join('') +
    '</div>';
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    _container = container;

    container.innerHTML = '' +
      '<div class="returns-wrap">' +
        '<div class="returns-search-bar">' +
          '<div class="search-bar">' +
            '<span class="search-bar-icon" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
                '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
              '</svg>' +
            '</span>' +
            '<input type="text" class="form-control" id="ret-search" placeholder="Cari kode, barang, atau pelanggan..." value="' + esc(searchQuery) + '">' +
          '</div>' +
        '</div>' +
        '<div id="ret-list-wrap"></div>' +
      '</div>';

    reRenderList();

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      container.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'ret-search') {
          searchQuery = e.target.value;
          reRenderList();
        }
      });

      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var r = getRentals().find(function (x) { return x.id === id; });
        if (!r) return;
        if (action === 'process') openReturnModal(r);
        else if (action === 'detail') openDetailModal(r);
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('returns', {
    render: render
  });

  /* Ekspor helper */
  global.RentTrackReturns = {
    calculateLateFee: calculateLateFee,
    getLateFeeMultiplier: getLateFeeMultiplier
  };

})(window);