/* ============================================================
   RentTrack — Rentals Module (Transaksi Penyewaan)
   Bertanggung jawab atas:
   - CRUD transaksi penyewaan
   - Perhitungan biaya otomatis berdasarkan harga/satuan × durasi
   - Deteksi bentrok jadwal (double-booking) per unit barang
   - Status efektif: dipesan/aktif/terlambat/selesai/batal
   - Form pembuatan transaksi (pelanggan, barang, tanggal,
     jumlah, deposit, catatan)
   - Ringkasan biaya live (dihitung saat input berubah)
   - Detail transaksi
   - Ekspor `RentTrackRentals` untuk modul lain
     (returns, deposit, late-fees, documents, reports, dst.)

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackInventory,
               RentTrackCustomers, RentTrackAvailability
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_INV = 'inventory';
  var K_CUST = 'customers';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }
  function uid() { return global.RentTrackApp.uid(); }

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
  function ensureRentals() {
    return global.RentTrackStorage.ensureSeed(K_RTN, function () { return []; });
  }
  function getRentals() { return global.RentTrackStorage.get(K_RTN, []); }
  function saveRentals(list) { global.RentTrackStorage.set(K_RTN, list); }

  function getInventory() { return global.RentTrackStorage.get(K_INV, []); }
  function getCustomers() {
    if (global.RentTrackCustomers && global.RentTrackCustomers.getCustomers) {
      return global.RentTrackCustomers.getCustomers();
    }
    return global.RentTrackStorage.get(K_CUST, []);
  }

  /* ============================================================
     DATE & DURATION HELPERS
     ============================================================ */
  function toDateTime(dateStr, timeStr) {
    if (!dateStr) return null;
    try {
      return new Date(dateStr + 'T' + (timeStr || '00:00') + ':00');
    } catch (e) { return null; }
  }

  function calculateDurationUnits(start, end, unit) {
    if (!start || !end || end <= start) return 1;
    var ms = end - start;
    var hours = ms / (1000 * 60 * 60);
    var days = Math.max(1, Math.ceil(hours / 24));

    switch (unit) {
      case 'jam': return Math.max(1, Math.ceil(hours));
      case '6jam': return Math.max(1, Math.ceil(hours / 6));
      case '12jam': return Math.max(1, Math.ceil(hours / 12));
      case 'hari': return days;
      case 'minggu': return Math.max(1, Math.ceil(days / 7));
      case 'bulan': return Math.max(1, Math.ceil(days / 30));
      case 'acara': return 1;
      default: return days;
    }
  }

  function calculateItemCost(item, start, end, quantity) {
    if (!item) return 0;
    var units = calculateDurationUnits(start, end, item.priceUnit || 'hari');
    var price = Number(item.price) || 0;
    var qty = Math.max(1, Number(quantity) || 1);
    return price * units * qty;
  }

  /* ============================================================
     CONFLICT DETECTION
     RentTrackAvailability.getActiveRentalForItem untuk status
     aktif, TAPI untuk bentrok jadwal kita perlu cek rentang
     tanggal — bukan hanya status aktif. Kita cek semua rental
     yang statusnya bukan selesai/batal.
     ============================================================ */
  function findConflictingRental(itemId, startDate, startTime, endDate, endTime, excludeRentalId) {
    var rentals = getRentals();
    var newStart = toDateTime(startDate, startTime);
    var newEnd = toDateTime(endDate, endTime);
    if (!newStart || !newEnd) return null;

    for (var i = 0; i < rentals.length; i++) {
      var r = rentals[i];
      if (r.id === excludeRentalId) continue;
      if (r.itemId !== itemId) continue;
      if (r.status === 'batal' || r.status === 'selesai') continue;

      var rStart = toDateTime(r.startDate, r.startTime);
      var rEnd = toDateTime(r.endDate, r.endTime);
      if (!rStart || !rEnd) continue;

      // overlap jika newStart < rEnd && rStart < newEnd
      if (newStart < rEnd && rStart < newEnd) {
        return r;
      }
    }
    return null;
  }

  /* ============================================================
     EFFECTIVE STATUS
     Auto-compute: aktif bila startDate <= today <= endDate,
     terlambat bila past endDate dan belum selesai/batal.
     ============================================================ */
  function getEffectiveStatus(rental) {
    if (rental.status === 'selesai' || rental.status === 'batal') {
      return rental.status;
    }
    var now = new Date();
    var end = toDateTime(rental.endDate, rental.endTime);
    var start = toDateTime(rental.startDate, rental.startTime);
    if (end && now > end) return 'terlambat';
    if (start && now >= start) return 'aktif';
    return rental.status || 'dipesan';
  }

  function statusLabel(s) {
    var m = {
      dipesan: 'Dipesan',
      aktif: 'Aktif',
      terlambat: 'Terlambat',
      selesai: 'Selesai',
      batal: 'Batal'
    };
    return m[s] || s || '-';
  }

  /* ============================================================
     BUILD ROW
     ============================================================ */
  function buildRow(rental) {
    var eff = getEffectiveStatus(rental);
    var iconSvg = {
      aktif: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4 11h-5V7h2v4h3z"/></svg>',
      terlambat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>',
      selesai: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
      dipesan: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14z"/></svg>',
      batal: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>'
    }[eff] || '';

    var dates = '';
    if (rental.startDate) {
      dates = esc(rental.startDate) + ' ' + esc(rental.startTime || '') +
        ' <span class="arrow">→</span> ' +
        esc(rental.endDate || '') + ' ' + esc(rental.endTime || '');
    }

    return '' +
      '<div class="rental-row status-' + eff + '" data-id="' + esc(rental.id) + '">' +
        '<div class="rental-row-icon">' + iconSvg + '</div>' +
        '<div class="rental-row-body">' +
          '<span class="rental-row-code">' + esc(rental.code || '-') + '</span>' +
          '<p class="rental-row-title">' +
            esc(rental.itemName || 'Barang') +
            (rental.quantity > 1 ? '<span class="rental-row-qty">×' + rental.quantity + '</span>' : '') +
          '</p>' +
          '<p class="rental-row-customer">' +
            '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z"/></svg>' +
            esc(rental.customerName || '-') +
          '</p>' +
          '<p class="rental-row-dates">' + dates + '</p>' +
          '<div class="rental-row-actions">' +
            '<button type="button" class="btn-outline btn-sm" data-action="detail" data-id="' + esc(rental.id) + '">Detail</button>' +
            (eff !== 'selesai' && eff !== 'batal'
              ? '<button type="button" class="btn-ghost btn-sm" data-action="edit" data-id="' + esc(rental.id) + '">Edit</button>'
              : '') +
            (eff !== 'selesai' && eff !== 'batal'
              ? '<button type="button" class="btn-danger btn-sm" data-action="cancel" data-id="' + esc(rental.id) + '">Batalkan</button>'
              : '') +
          '</div>' +
        '</div>' +
        '<div class="rental-row-cost">' +
          '<span class="rental-row-total">' + rp(rental.total || 0) + '</span>' +
          '<span class="rental-row-status-pill st-' + eff + '">' + statusLabel(eff) + '</span>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     CALCULATE SUMMARY PREVIEW (untuk form)
     ============================================================ */
  function buildCostSummaryHtml(data) {
    var item = getInventory().find(function (i) { return i.id === data.itemId; });
    var start = toDateTime(data.startDate, data.startTime);
    var end = toDateTime(data.endDate, data.endTime);

    if (!item || !start || !end) {
      return '<p style="margin:0;font-size:0.82rem;color:#64748B">Isi barang, tanggal mulai, dan tanggal selesai untuk melihat estimasi biaya.</p>';
    }

    var units = calculateDurationUnits(start, end, item.priceUnit || 'hari');
    var baseCost = (Number(item.price) || 0) * units;
    var qty = Math.max(1, Number(data.quantity) || 1);
    var subtotal = baseCost * qty;
    var deposit = Math.max(0, Number(data.deposit) || 0);
    var grandTotal = subtotal;

    return '' +
      '<div class="rental-cost-summary-title">Ringkasan Biaya</div>' +
      '<div class="rental-cost-row">' +
        '<span class="label">' + esc(item.name) + ' × ' + qty + '</span>' +
        '<span class="value">' + rp(item.price || 0) + ' / ' + esc(item.priceUnit || 'hari') + '</span>' +
      '</div>' +
      '<div class="rental-cost-row">' +
        '<span class="label">Durasi (' + units + ' ' + esc(item.priceUnit || 'hari') + ')</span>' +
        '<span class="value">' + rp(baseCost * qty) + '</span>' +
      '</div>' +
      '<div class="rental-cost-row deposit">' +
        '<span class="label">Deposit (tidak termasuk total)</span>' +
        '<span class="value">' + rp(deposit) + '</span>' +
      '</div>' +
      '<div class="rental-cost-row total">' +
        '<span class="label">Estimasi Total</span>' +
        '<span class="value">' + rp(grandTotal) + '</span>' +
      '</div>';
  }

  /* ============================================================
     MODAL: BUAT / EDIT TRANSAKSI
     ============================================================ */
  function openFormModal(rental, isEdit) {
    rental = rental || {};

    var items = getInventory();
    var customers = getCustomers();

    if (!items.length) {
      global.RentTrackApp.toast('Belum ada barang. Tambahkan barang dulu di menu Inventaris.', { type: 'warning' });
      return;
    }
    if (!customers.length) {
      global.RentTrackApp.toast('Belum ada pelanggan. Tambahkan pelanggan dulu di menu Pelanggan.', { type: 'warning' });
      return;
    }

    var custOpts = customers.map(function (c) {
      return '<option value="' + esc(c.id) + '"' +
        (rental.customerId === c.id ? ' selected' : '') + '>' +
        esc(c.name) + (c.phone ? ' — ' + esc(c.phone) : '') + '</option>';
    }).join('');

    var itemOpts = items.map(function (i) {
      return '<option value="' + esc(i.id) + '"' +
        (rental.itemId === i.id ? ' selected' : '') + '>' +
        esc(i.name) + ' — ' + rp(i.price || 0) + ' / ' + esc(i.priceUnit || 'hari') + '</option>';
    }).join('');

    var today = global.RentTrackApp.todayWIB();
    var tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    var tomorrowWIB = tomorrow.toISOString().slice(0, 10);

    var body = '' +
      '<form id="rental-form" novalidate>' +
        '<div class="rental-form-section">' +
          '<div class="rental-form-section-title">Pelanggan & Barang</div>' +
          '<div class="rental-form-grid">' +
            '<div class="form-group form-group-full">' +
              '<label class="form-label">Pelanggan <span class="req">*</span></label>' +
              '<select name="customerId" class="form-select" required>' +
                '<option value="">Pilih pelanggan...</option>' + custOpts +
              '</select>' +
            '</div>' +
            '<div class="form-group form-group-full">' +
              '<label class="form-label">Barang <span class="req">*</span></label>' +
              '<select name="itemId" class="form-select" required>' +
                '<option value="">Pilih barang...</option>' + itemOpts +
              '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Jumlah Unit</label>' +
              '<input type="number" name="quantity" class="form-control" min="1" value="' + (Number(rental.quantity) || 1) + '">' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Deposit (opsional)</label>' +
              '<input type="number" name="deposit" class="form-control" min="0" value="' + (Number(rental.deposit) || 0) + '">' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="rental-form-section">' +
          '<div class="rental-form-section-title">Jadwal Penyewaan</div>' +
          '<div class="rental-form-grid">' +
            '<div class="form-group">' +
              '<label class="form-label">Tanggal Mulai <span class="req">*</span></label>' +
              '<input type="date" name="startDate" class="form-control" required value="' + esc(rental.startDate || today) + '">' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Jam Mulai</label>' +
              '<input type="time" name="startTime" class="form-control" value="' + esc(rental.startTime || '09:00') + '">' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Tanggal Selesai <span class="req">*</span></label>' +
              '<input type="date" name="endDate" class="form-control" required value="' + esc(rental.endDate || tomorrowWIB) + '">' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Jam Selesai</label>' +
              '<input type="time" name="endTime" class="form-control" value="' + esc(rental.endTime || '09:00') + '">' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Catatan (opsional)</label>' +
          '<textarea name="notes" class="form-textarea" rows="2">' + esc(rental.notes || '') + '</textarea>' +
        '</div>' +
        '<div id="rental-conflict-slot"></div>' +
        '<div class="rental-cost-summary" id="rental-cost-summary"></div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: isEdit ? 'Edit Transaksi' : 'Buat Transaksi Penyewaan',
      subtitle: isEdit ? 'Perubahan disimpan di penyimpanan lokal demo.' : 'Nomor transaksi dibuat otomatis.',
      size: 'lg',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: isEdit ? 'Simpan Perubahan' : 'Buat Transaksi',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#rental-form');
            if (!form.checkValidity()) { form.reportValidity(); return true; }

            var fd = new FormData(form);
            var data = {
              customerId: (fd.get('customerId') || '').toString(),
              itemId: (fd.get('itemId') || '').toString(),
              quantity: Math.max(1, Number(fd.get('quantity')) || 1),
              deposit: Math.max(0, Number(fd.get('deposit')) || 0),
              startDate: (fd.get('startDate') || '').toString(),
              startTime: (fd.get('startTime') || '09:00').toString(),
              endDate: (fd.get('endDate') || '').toString(),
              endTime: (fd.get('endTime') || '09:00').toString(),
              notes: (fd.get('notes') || '').toString().trim()
            };

            // Validasi
            if (!data.customerId || !data.itemId || !data.startDate || !data.endDate) {
              global.RentTrackApp.toast('Lengkapi pelanggan, barang, dan tanggal.', { type: 'warning' });
              return true;
            }
            var start = toDateTime(data.startDate, data.startTime);
            var end = toDateTime(data.endDate, data.endTime);
            if (!start || !end || end <= start) {
              global.RentTrackApp.toast('Tanggal selesai harus setelah tanggal mulai.', { type: 'warning' });
              return true;
            }

            // Deteksi konflik
            var conflict = findConflictingRental(
              data.itemId, data.startDate, data.startTime,
              data.endDate, data.endTime,
              isEdit ? rental.id : null
            );
            if (conflict) {
              global.RentTrackApp.toast(
                'Bentrok jadwal dengan transaksi ' + (conflict.code || '') +
                ' (' + conflict.customerName + ') pada rentang tanggal yang sama.',
                { type: 'error', title: 'Jadwal Bentrok' }
              );
              return true; // keep modal open
            }

            var item = getInventory().find(function (i) { return i.id === data.itemId; });
            var customer = getCustomers().find(function (c) { return c.id === data.customerId; });
            if (!item || !customer) return true;

            data.itemName = item.name;
            data.customerName = customer.name;
            data.price = Number(item.price) || 0;
            data.priceUnit = item.priceUnit || 'hari';
            data.total = calculateItemCost(item, start, end, data.quantity);

            // Status awal: aktif jika sudah mulai, dipesan jika di masa depan
            var now = new Date();
            data.status = (start <= now) ? 'aktif' : 'dipesan';

            var list = getRentals();

            if (isEdit && rental.id) {
              var idx = list.findIndex(function (x) { return x.id === rental.id; });
              if (idx >= 0) {
                data = Object.assign({}, list[idx], data, {
                  updatedAt: new Date().toISOString()
                });
                list[idx] = data;
                logActivity('update', 'Transaksi <strong>' + esc(data.code || '') + '</strong> diperbarui');
                global.RentTrackApp.toast('Transaksi diperbarui', { type: 'success' });
              }
            } else {
              data.id = global.RentTrackApp.generateId('rtn');
              data.code = global.RentTrackApp.generateCode('TRX', 5);
              data.createdAt = new Date().toISOString();
              list.unshift(data);
              logActivity('rental', 'Transaksi <strong>' + esc(data.code) + '</strong> dibuat untuk ' +
                esc(data.itemName) + ' — ' + esc(data.customerName));
              global.RentTrackApp.toast('Transaksi dibuat', {
                type: 'success',
                title: data.code
              });
            }

            saveRentals(list);
            global.RentTrackApp.refreshCurrentPage();
          }
        }
      ],
      onOpen: function (root) {
        // Inisialisasi ringkasan biaya + live update
        var form = root.querySelector('#rental-form');
        var summaryEl = root.querySelector('#rental-cost-summary');
        var conflictEl = root.querySelector('#rental-conflict-slot');

        function refreshSummary() {
          var fd = new FormData(form);
          var data = {
            itemId: (fd.get('itemId') || '').toString(),
            quantity: Number(fd.get('quantity')) || 1,
            deposit: Number(fd.get('deposit')) || 0,
            startDate: (fd.get('startDate') || '').toString(),
            startTime: (fd.get('startTime') || '09:00').toString(),
            endDate: (fd.get('endDate') || '').toString(),
            endTime: (fd.get('endTime') || '09:00').toString()
          };
          summaryEl.innerHTML = buildCostSummaryHtml(data);

          // Cek konflik & tampilkan alert
          if (conflictEl) {
            var conflict = findConflictingRental(
              data.itemId, data.startDate, data.startTime,
              data.endDate, data.endTime,
              isEdit ? rental.id : null
            );
            if (conflict) {
              conflictEl.innerHTML =
                '<div class="rental-conflict-alert">' +
                  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>' +
                  '<div>' +
                    '<strong>Bentrok Jadwal Terdeteksi</strong>' +
                    'Barang ini sudah disewa pada transaksi <strong>' + esc(conflict.code || '') + '</strong> ' +
                    '(' + esc(conflict.customerName || '') + ') untuk rentang ' +
                    esc(conflict.startDate) + ' → ' + esc(conflict.endDate) + '. ' +
                    'Ubah tanggal atau pilih barang lain.' +
                  '</div>' +
                '</div>';
            } else {
              conflictEl.innerHTML = '';
            }
          }
        }

        form.addEventListener('change', refreshSummary);
        form.addEventListener('input', refreshSummary);
        refreshSummary();
      }
    });
  }

  /* ============================================================
     DETAIL MODAL
     ============================================================ */
  function openDetailModal(rental) {
    var eff = getEffectiveStatus(rental);
    var row = function (label, val) {
      return '<div class="modal-detail-row">' +
        '<span class="modal-detail-label">' + esc(label) + '</span>' +
        '<span class="modal-detail-value">' + val + '</span>' +
      '</div>';
    };

    var body = '<div class="modal-detail-list">' +
      row('Kode Transaksi', '<span style="font-family:monospace">' + esc(rental.code || '-') + '</span>') +
      row('Status', '<span class="rental-row-status-pill st-' + eff + '">' + statusLabel(eff) + '</span>') +
      row('Pelanggan', esc(rental.customerName || '-')) +
      row('Barang', esc(rental.itemName || '-') + (rental.quantity > 1 ? ' ×' + rental.quantity : '')) +
      row('Mulai', esc(rental.startDate || '-') + ' ' + esc(rental.startTime || '')) +
      row('Selesai', esc(rental.endDate || '-') + ' ' + esc(rental.endTime || '')) +
      row('Harga Satuan', rp(rental.price || 0) + ' / ' + esc(rental.priceUnit || 'hari')) +
      row('Deposit', rp(rental.deposit || 0)) +
      row('Total', '<span class="modal-detail-value total">' + rp(rental.total || 0) + '</span>') +
      (rental.notes ? row('Catatan', esc(rental.notes)) : '') +
    '</div>';

    global.RentTrackApp.openModal({
      title: 'Detail Transaksi',
      subtitle: rental.code || '',
      body: body,
      buttons: [
        { label: 'Tutup', variant: 'ghost' }
      ]
    });
  }

  /* ============================================================
     BATALKAN TRANSAKSI
     ============================================================ */
  function cancelRental(rental) {
    global.RentTrackApp.confirm({
      title: 'Batalkan Transaksi?',
      message: 'Transaksi "' + (rental.code || '') + '" akan ditandai sebagai batal. Barang akan tersedia kembali untuk disewa.',
      confirmLabel: 'Ya, Batalkan',
      cancelLabel: 'Kembali',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var list = getRentals();
      var idx = list.findIndex(function (x) { return x.id === rental.id; });
      if (idx < 0) return;
      list[idx].status = 'batal';
      list[idx].cancelledAt = new Date().toISOString();
      saveRentals(list);
      logActivity('update', 'Transaksi <strong>' + esc(rental.code) + '</strong> dibatalkan');
      global.RentTrackApp.toast('Transaksi dibatalkan', { type: 'info' });
      global.RentTrackApp.refreshCurrentPage();
    });
  }

  /* ============================================================
     FILTER STATE & LIST RENDER
     ============================================================ */
  var filterState = { search: '', status: '' };
  var _container = null;

  function applyFilters(rentals) {
    return rentals.filter(function (r) {
      var eff = getEffectiveStatus(r);
      if (filterState.status && eff !== filterState.status) return false;
      if (filterState.search) {
        var q = filterState.search.toLowerCase();
        var hay = [
          r.code || '', r.itemName || '', r.customerName || ''
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function reRenderList() {
    if (!_container) return;
    var all = getRentals();
    var filtered = applyFilters(all);

    var wrap = _container.querySelector('#rtn-list-wrap');
    if (!wrap) return;

    if (!filtered.length) {
      wrap.innerHTML =
        '<div class="inv-empty">' +
          '<strong>' + (all.length === 0 ? 'Belum ada transaksi' : 'Tidak ditemukan') + '</strong>' +
          (all.length === 0
            ? 'Klik "Buat Transaksi" untuk memulai penyewaan simulasi.'
            : 'Coba ubah kata kunci atau filter.') +
        '</div>';
      return;
    }

    // Sort: aktif/terlambat dulu, lalu terbaru
    var order = { terlambat: 0, aktif: 1, dipesan: 2, selesai: 3, batal: 4 };
    var sorted = filtered.slice().sort(function (a, b) {
      var oa = order[getEffectiveStatus(a)] ?? 9;
      var ob = order[getEffectiveStatus(b)] ?? 9;
      if (oa !== ob) return oa - ob;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    wrap.innerHTML = '<div class="rentals-list">' + sorted.map(buildRow).join('') + '</div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    ensureRentals();
    _container = container;

    container.innerHTML = '' +
      '<div class="rentals-toolbar">' +
        '<div class="search-bar">' +
          '<span class="search-bar-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
              '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
            '</svg>' +
          '</span>' +
          '<input type="text" class="form-control" id="rtn-search" placeholder="Cari kode, barang, pelanggan..." value="' + esc(filterState.search) + '">' +
        '</div>' +
        '<select class="form-select" id="rtn-status-filter" aria-label="Filter status">' +
          '<option value="">Semua Status</option>' +
          '<option value="aktif"' + (filterState.status === 'aktif' ? ' selected' : '') + '>Aktif</option>' +
          '<option value="dipesan"' + (filterState.status === 'dipesan' ? ' selected' : '') + '>Dipesan</option>' +
          '<option value="terlambat"' + (filterState.status === 'terlambat' ? ' selected' : '') + '>Terlambat</option>' +
          '<option value="selesai"' + (filterState.status === 'selesai' ? ' selected' : '') + '>Selesai</option>' +
          '<option value="batal"' + (filterState.status === 'batal' ? ' selected' : '') + '>Batal</option>' +
        '</select>' +
      '</div>' +
      '<div id="rtn-list-wrap"></div>';

    reRenderList();

    // Bind tombol "Buat Transaksi" (di page-actions, di luar page-body)
    var addBtn = document.getElementById('btn-add-rental');
    if (addBtn && addBtn.dataset.rtBound !== '1') {
      addBtn.dataset.rtBound = '1';
      addBtn.addEventListener('click', function () { openFormModal(null, false); });
    }

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'rtn-search') {
          filterState.search = e.target.value;
          reRenderList();
        }
      });
      container.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'rtn-status-filter') {
          filterState.status = e.target.value;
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
        if (action === 'detail') openDetailModal(r);
        else if (action === 'edit') openFormModal(r, true);
        else if (action === 'cancel') cancelRental(r);
      });
    }
  }

  /* ============================================================
     REGISTER + EKSPOR
     ============================================================ */
  global.RentTrackApp.registerModule('rentals', {
    seed: function () { ensureRentals(); },
    render: render
  });

  global.RentTrackRentals = {
    getRentals: getRentals,
    saveRentals: saveRentals,
    ensureRentals: ensureRentals,
    getEffectiveStatus: getEffectiveStatus,
    calculateItemCost: calculateItemCost,
    calculateDurationUnits: calculateDurationUnits,
    findConflictingRental: findConflictingRental,
    toDateTime: toDateTime,
    statusLabel: statusLabel
  };

})(window);