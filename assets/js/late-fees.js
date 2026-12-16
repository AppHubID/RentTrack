/* ============================================================
   RentTrack — Late Fees Module (Simulasi)
   Bertanggung jawab atas:
   - Pilih transaksi (aktif/terlambat/selesai)
   - Tampilkan: jatuh tempo, waktu kembali aktual, durasi
     keterlambatan, tarif, total biaya
   - Simulasi perubahan waktu aktual untuk melihat dampak
   - Config multiplier keterlambatan (simpan ke pricing_config)

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals,
               RentTrackReturns (calculateLateFee), RentTrackPricing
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

  function getRentals() {
    if (global.RentTrackRentals) return global.RentTrackRentals.getRentals();
    return global.RentTrackStorage.get(K_RTN, []);
  }

  function toDateTime(d, t) {
    if (global.RentTrackRentals && global.RentTrackRentals.toDateTime) {
      return global.RentTrackRentals.toDateTime(d, t);
    }
    if (!d) return null;
    try { return new Date(d + 'T' + (t || '09:00') + ':00'); }
    catch (e) { return null; }
  }

  function calcLateFee(rental, actualDT) {
    if (global.RentTrackReturns && global.RentTrackReturns.calculateLateFee) {
      return global.RentTrackReturns.calculateLateFee(rental, actualDT);
    }
    // Fallback: multiplier 0.5
    var due = toDateTime(rental.endDate, rental.endTime);
    if (!due || !actualDT) return { lateDays: 0, lateFee: 0, lateRatePerDay: 0 };
    var diff = actualDT - due;
    if (diff <= 0) return { lateDays: 0, lateFee: 0, lateRatePerDay: 0 };
    var lateDays = Math.ceil(diff / (24 * 3600 * 1000));
    var price = Number(rental.price) || 0;
    var qty = Math.max(1, Number(rental.quantity) || 1);
    var rate = Math.round(price * 0.5);
    return { lateDays: lateDays, lateRatePerDay: rate, lateFee: rate * lateDays * qty };
  }

  function getMultiplier() {
    var cfg = global.RentTrackStorage.get('pricing_config', { lateFeeMultiplier: 0.5 });
    return (cfg && typeof cfg.lateFeeMultiplier === 'number') ? cfg.lateFeeMultiplier : 0.5;
  }

  function saveMultiplier(mult) {
    var cfg = global.RentTrackStorage.get('pricing_config', {});
    cfg.lateFeeMultiplier = mult;
    global.RentTrackStorage.set('pricing_config', cfg);
  }

  /* ============================================================
     STATE
     ============================================================ */
  var _container = null;
  var currentRentalId = null;

  /* ============================================================
     BUILD CARD (simulasi)
     ============================================================ */
  function buildCard(rental, actualDateOverride, actualTimeOverride) {
    var due = toDateTime(rental.endDate, rental.endTime);

    var actualDate = actualDateOverride ||
      (rental.actualReturnDate || rental.endDate || '');
    var actualTime = actualTimeOverride ||
      (rental.actualReturnTime || rental.endTime || '09:00');
    var actualDT = toDateTime(actualDate, actualTime);

    var fee = calcLateFee(rental, actualDT);
    var isZero = fee.lateFee === 0;

    return '' +
      '<div class="late-fee-card' + (isZero ? ' is-on-time' : '') + '">' +
        '<div class="late-fee-summary">' +
          '<div class="late-fee-stat">' +
            '<p class="late-fee-stat-label">Jatuh Tempo</p>' +
            '<p class="late-fee-stat-value">' + esc(rental.endDate || '-') + ' ' + esc(rental.endTime || '') + '</p>' +
          '</div>' +
          '<div class="late-fee-stat">' +
            '<p class="late-fee-stat-label">Aktual Kembali</p>' +
            '<p class="late-fee-stat-value">' + esc(actualDate || '-') + ' ' + esc(actualTime) + '</p>' +
          '</div>' +
          '<div class="late-fee-stat">' +
            '<p class="late-fee-stat-label">Durasi Keterlambatan</p>' +
            '<p class="late-fee-stat-value">' + fee.lateDays + ' hari</p>' +
          '</div>' +
          '<div class="late-fee-stat">' +
            '<p class="late-fee-stat-label">Tarif / Hari</p>' +
            '<p class="late-fee-stat-value">' + rp(fee.lateRatePerDay) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="late-fee-formula">' +
          '<strong>Rumus:</strong> tarif harian × durasi × jumlah unit<br>' +
          rp(fee.lateRatePerDay) + ' × ' + fee.lateDays + ' hari' +
          (rental.quantity > 1 ? ' × ' + rental.quantity + ' unit' : '') +
          ' = <strong>' + rp(fee.lateFee) + '</strong>' +
        '</div>' +
        '<div class="late-fee-total' + (isZero ? ' is-zero' : '') + '">' +
          '<p class="late-fee-total-label">Total Biaya Keterlambatan</p>' +
          '<p class="late-fee-total-value">' + rp(fee.lateFee) + '</p>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER DETAIL (simulasi interaktif)
     ============================================================ */
  function renderDetail() {
    if (!_container) return;
    var wrap = _container.querySelector('#late-detail-wrap');
    if (!wrap) return;

    if (!currentRentalId) {
      wrap.innerHTML = '';
      return;
    }

    var rental = getRentals().find(function (r) { return r.id === currentRentalId; });
    if (!rental) { wrap.innerHTML = ''; return; }

    var actualDate = rental.actualReturnDate || rental.endDate || '';
    var actualTime = rental.actualReturnTime || rental.endTime || '09:00';

    wrap.innerHTML = '' +
      '<div class="inv-empty" style="border:none;padding:0;margin-bottom:12px;text-align:left;background:transparent">' +
        '<strong style="font-size:0.94rem">' + esc(rental.itemName || 'Barang') + '</strong>' +
        '<span style="color:#64748B">' + esc(rental.code || '') + ' • ' + esc(rental.customerName || '') + '</span>' +
      '</div>' +
      '<div class="card" style="margin-bottom:12px"><div class="card-body">' +
        '<p class="rental-form-section-title" style="margin-bottom:10px">Simulasi Waktu Pengembalian</p>' +
        '<div class="late-fee-summary">' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Tanggal Aktual</label>' +
            '<input type="date" class="form-control" id="late-actual-date" value="' + esc(actualDate) + '">' +
          '</div>' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Jam Aktual</label>' +
            '<input type="time" class="form-control" id="late-actual-time" value="' + esc(actualTime) + '">' +
          '</div>' +
        '</div>' +
        '<p class="form-hint">Ubah tanggal/jam untuk melihat simulasi biaya secara langsung.</p>' +
      '</div></div>' +
      '<div id="late-card-slot"></div>';

    var dateInput = wrap.querySelector('#late-actual-date');
    var timeInput = wrap.querySelector('#late-actual-time');
    var cardSlot = wrap.querySelector('#late-card-slot');

    function refresh() {
      if (!cardSlot) return;
      cardSlot.innerHTML = buildCard(rental, dateInput.value, timeInput.value);
    }

    if (dateInput) dateInput.addEventListener('input', refresh);
    if (timeInput) timeInput.addEventListener('input', refresh);
    refresh();
  }

  /* ============================================================
     MULTIPLIER CONFIG
     ============================================================ */
  function openMultiplierModal() {
    var mult = getMultiplier();
    var body = '' +
      '<form id="mult-form">' +
        '<div class="form-group">' +
          '<label class="form-label">Multiplier Tarif Keterlambatan</label>' +
          '<input type="number" name="multiplier" class="form-control" min="0" max="5" step="0.1" value="' + mult + '">' +
          '<p class="form-hint">Nilai 0.5 berarti 50% dari harga harian per hari keterlambatan. Nilai 1 = 100% (sama dengan harga normal).</p>' +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: 'Atur Tarif Keterlambatan',
      subtitle: 'Berlaku untuk semua transaksi demo',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: 'Simpan',
          variant: 'primary',
          onClick: function (root) {
            var fd = new FormData(root.querySelector('#mult-form'));
            var val = Math.max(0, Number(fd.get('multiplier')) || 0.5);
            saveMultiplier(val);
            logActivity('setting', 'Tarif keterlambatan diubah menjadi ' + (val * 100) + '%');
            global.RentTrackApp.toast('Tarif keterlambatan diperbarui', { type: 'success' });
            renderDetail();
          }
        }
      ]
    });
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    _container = container;
    currentRentalId = null;

    var all = getRentals();
    if (!all.length) {
      container.innerHTML =
        '<div class="late-fees-wrap">' +
          '<div class="inv-empty">' +
            '<strong>Belum ada transaksi</strong>' +
            'Buat transaksi penyewaan untuk melihat simulasi biaya keterlambatan.' +
          '</div>' +
        '</div>';
      bindOnce();
      return;
    }

    // Filter: aktif, terlambat, atau selesai dengan wasLate
    var eligible = all.filter(function (r) {
      var eff = global.RentTrackRentals
        ? global.RentTrackRentals.getEffectiveStatus(r)
        : r.status;
      return eff === 'aktif' || eff === 'terlambat' || eff === 'selesai';
    });
    if (!eligible.length) eligible = all;

    var optionsHtml = '<option value="">Pilih transaksi...</option>' +
      eligible.map(function (r) {
        return '<option value="' + esc(r.id) + '">' +
          esc(r.code || '') + ' — ' + esc(r.itemName || '') +
          ' (' + esc(r.customerName || '') + ')' +
        '</option>';
      }).join('');

    container.innerHTML = '' +
      '<div class="late-fees-wrap">' +
        '<div class="late-fees-picker">' +
          '<select class="form-select" id="late-picker" aria-label="Pilih transaksi">' + optionsHtml + '</select>' +
          '<button type="button" class="btn-outline" id="late-config-btn">Atur Tarif</button>' +
        '</div>' +
        '<div id="late-detail-wrap"></div>' +
      '</div>';

    bindOnce();
  }

  function bindOnce() {
    if (!_container || _container.dataset.rtBound === '1') return;
    _container.dataset.rtBound = '1';

    _container.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'late-picker') {
        currentRentalId = e.target.value || null;
        renderDetail();
      }
    });

    _container.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'late-config-btn') {
        openMultiplierModal();
      }
    });
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('late-fees', {
    render: render
  });

})(window);