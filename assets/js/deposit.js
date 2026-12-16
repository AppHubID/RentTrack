/* ============================================================
   RentTrack — Deposit Module (Simulasi)
   Bertanggung jawab atas:
   - Pilih transaksi yang punya deposit
   - Tampilkan: nominal deposit, diterima, potongan, refund
   - Form simulasi: set nominal, potongan, catatan
   - Simpan hasil ke rental (depositReceived, depositDeduction,
     depositRefund) jika belum diproses
   - View deposit info untuk transaksi selesai

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals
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
  function saveRentals(list) {
    if (global.RentTrackRentals) return global.RentTrackRentals.saveRentals(list);
    global.RentTrackStorage.set(K_RTN, list);
  }

  /* ============================================================
     STATE
     ============================================================ */
  var _container = null;
  var currentRentalId = null;

  /* ============================================================
     RENDER SUMMARY
     ============================================================ */
  function buildSummary(rental) {
    var deposit = Number(rental.deposit) || 0;
    var received = typeof rental.depositReceived === 'number'
      ? rental.depositReceived : deposit;
    var deduction = typeof rental.depositDeduction === 'number'
      ? rental.depositDeduction : 0;
    var refund = typeof rental.depositRefund === 'number'
      ? rental.depositRefund : Math.max(0, received - deduction);

    return '' +
      '<div class="deposit-summary">' +
        '<div class="deposit-stat">' +
          '<p class="deposit-stat-label">Nominal Deposit</p>' +
          '<p class="deposit-stat-value">' + rp(deposit) + '</p>' +
          '<p class="deposit-stat-meta">' + (rental.deposit ? 'Ditentukan saat transaksi' : 'Tidak ada deposit') + '</p>' +
        '</div>' +
        '<div class="deposit-stat stat-received">' +
          '<p class="deposit-stat-label">Diterima</p>' +
          '<p class="deposit-stat-value">' + rp(received) + '</p>' +
          '<p class="deposit-stat-meta">' + (received > 0 ? 'Deposit ditahan' : 'Belum diterima') + '</p>' +
        '</div>' +
        '<div class="deposit-stat stat-deduction">' +
          '<p class="deposit-stat-label">Potongan</p>' +
          '<p class="deposit-stat-value">' + rp(deduction) + '</p>' +
          '<p class="deposit-stat-meta">' + (deduction > 0 ? 'Kerusakan/denda' : 'Tanpa potongan') + '</p>' +
        '</div>' +
        '<div class="deposit-stat stat-refund">' +
          '<p class="deposit-stat-label">Dikembalikan</p>' +
          '<p class="deposit-stat-value">' + rp(refund) + '</p>' +
          '<p class="deposit-stat-meta">Estimasi deposit kembali</p>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     BUILD FORM EDIT
     ============================================================ */
  function buildEditForm(rental) {
    var deposit = Number(rental.deposit) || 0;
    var deduction = typeof rental.depositDeduction === 'number'
      ? rental.depositDeduction : 0;
    var received = typeof rental.depositReceived === 'number'
      ? rental.depositReceived : deposit;

    return '' +
      '<div class="deposit-form-grid">' +
        '<div class="form-group" style="margin:0">' +
          '<label class="form-label">Deposit Diterima</label>' +
          '<input type="number" class="form-control" id="dep-received" min="0" value="' + received + '">' +
        '</div>' +
        '<div class="form-group" style="margin:0">' +
          '<label class="form-label">Deposit Dipotong</label>' +
          '<input type="number" class="form-control" id="dep-deduction" min="0" value="' + deduction + '">' +
        '</div>' +
        '<div class="form-group form-group-full" style="margin:0">' +
          '<label class="form-label">Catatan Potongan</label>' +
          '<textarea class="form-textarea" id="dep-notes" rows="2" placeholder="Contoh: goresan halus, keterlambatan...">' + esc(rental.depositNotes || '') + '</textarea>' +
        '</div>' +
      '</div>' +
      '<div class="deposit-summary" style="margin-top:12px">' +
        '<div class="deposit-stat stat-net" style="grid-column:1/-1">' +
          '<p class="deposit-stat-label">Estimasi Deposit Dikembalikan</p>' +
          '<p class="deposit-stat-value" id="dep-net">' + rp(Math.max(0, received - deduction)) + '</p>' +
          '<p class="deposit-stat-meta">= diterima − potongan</p>' +
        '</div>' +
      '</div>' +
      '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn-primary" id="dep-save-btn">Simpan Perubahan</button>' +
        '<button type="button" class="btn-outline" id="dep-cancel-btn">Batal</button>' +
      '</div>';
  }

  /* ============================================================
     EVENT DELEGATION
     ============================================================ */
  function bindOnce() {
    if (!_container || _container.dataset.rtBound === '1') return;
    _container.dataset.rtBound = '1';

    _container.addEventListener('change', function (e) {
      if (!e.target) return;
      if (e.target.id === 'dep-picker') {
        currentRentalId = e.target.value || null;
        renderDetail();
      } else if (e.target.id === 'dep-received' || e.target.id === 'dep-deduction') {
        var rec = Number(_container.querySelector('#dep-received')?.value) || 0;
        var ded = Number(_container.querySelector('#dep-deduction')?.value) || 0;
        var net = _container.querySelector('#dep-net');
        if (net) net.textContent = rp(Math.max(0, rec - ded));
      }
    });

    _container.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'dep-save-btn') {
        saveDeposit();
      } else if (e.target && e.target.id === 'dep-cancel-btn') {
        renderDetail();
      }
    });
  }

  /* ============================================================
     SAVE DEPOSIT
     ============================================================ */
  function saveDeposit() {
    if (!currentRentalId) return;
    var list = getRentals();
    var idx = list.findIndex(function (r) { return r.id === currentRentalId; });
    if (idx < 0) return;

    var received = Math.max(0, Number(_container.querySelector('#dep-received')?.value) || 0);
    var deduction = Math.max(0, Number(_container.querySelector('#dep-deduction')?.value) || 0);
    var notes = (_container.querySelector('#dep-notes')?.value || '').trim();
    var refund = Math.max(0, received - deduction);

    list[idx] = Object.assign({}, list[idx], {
      depositReceived: received,
      depositDeduction: deduction,
      depositRefund: refund,
      depositNotes: notes,
      depositUpdatedAt: new Date().toISOString()
    });

    saveRentals(list);
    logActivity('update', 'Deposit transaksi <strong>' + esc(list[idx].code || '') + '</strong> diperbarui');
    global.RentTrackApp.toast('Deposit diperbarui', { type: 'success' });
    renderDetail();
  }

  /* ============================================================
     RENDER DETAIL
     ============================================================ */
  function renderDetail() {
    if (!_container) return;
    var wrap = _container.querySelector('#dep-detail-wrap');
    if (!wrap) return;

    if (!currentRentalId) {
      wrap.innerHTML = '';
      return;
    }

    var rental = getRentals().find(function (r) { return r.id === currentRentalId; });
    if (!rental) {
      wrap.innerHTML = '';
      return;
    }

    wrap.innerHTML = '' +
      '<div class="inv-empty" style="border:none;padding:0;margin-bottom:12px;text-align:left;background:transparent">' +
        '<strong style="font-size:0.94rem">' + esc(rental.itemName || 'Barang') + '</strong>' +
        '<span style="color:#64748B">' + esc(rental.code || '') + ' • ' + esc(rental.customerName || '') + '</span>' +
      '</div>' +
      buildSummary(rental) +
      '<div style="margin-top:14px" class="card"><div class="card-body">' +
        buildEditForm(rental) +
      '</div></div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    _container = container;
    currentRentalId = null;

    var all = getRentals();
    var withDeposit = all.filter(function (r) { return (Number(r.deposit) || 0) > 0; });
    var eligible = withDeposit.length > 0 ? withDeposit : all;

    if (!all.length) {
      container.innerHTML =
        '<div class="deposit-wrap">' +
          '<div class="inv-empty">' +
            '<strong>Belum ada transaksi</strong>' +
            'Buat transaksi penyewaan terlebih dahulu untuk mengelola deposit simulasi.' +
          '</div>' +
        '</div>';
      bindOnce();
      return;
    }

    var optionsHtml = '<option value="">Pilih transaksi...</option>' +
      eligible.map(function (r) {
        return '<option value="' + esc(r.id) + '">' +
          esc(r.code || '') + ' — ' + esc(r.itemName || '') +
          ' (' + rp(r.deposit || 0) + ')' +
        '</option>';
      }).join('');

    container.innerHTML = '' +
      '<div class="deposit-wrap">' +
        '<div class="deposit-picker">' +
          '<select class="form-select" id="dep-picker" aria-label="Pilih transaksi">' + optionsHtml + '</select>' +
        '</div>' +
        '<div id="dep-detail-wrap"></div>' +
      '</div>';

    bindOnce();
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('deposit', {
    render: render
  });

})(window);