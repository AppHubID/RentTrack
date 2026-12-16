/* ============================================================
   RentTrack — Documents Module
   Bertanggung jawab atas:
   - Pilih transaksi → pratinjau dokumen bukti penyewaan
   - Struktur dokumen profesional (.document-paper)
   - Kop (logo + nama usaha), data penyewa, data barang,
     durasi, biaya, deposit, jadwal pengembalian
   - Watermark demo besar + stempel sudut
   - Tombol Cetak (window.print)

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals,
               RentTrackProtection (stamp helper)
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_CUST = 'customers';
  var K_SETTINGS = 'settings';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }

  function getRentals() {
    if (global.RentTrackRentals) return global.RentTrackRentals.getRentals();
    return global.RentTrackStorage.get(K_RTN, []);
  }

  function getCustomers() {
    if (global.RentTrackCustomers) return global.RentTrackCustomers.getCustomers();
    return global.RentTrackStorage.get(K_CUST, []);
  }

  function getSettings() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    return global.RentTrackStorage.get(K_SETTINGS, {
      businessName: cfg ? cfg.name : 'RentTrack Rental',
      address: 'Alamat usaha Anda',
      phone: '08xx-xxxx-xxxx',
      email: ''
    });
  }

  function fmtDate(d) {
    if (!d) return '-';
    return global.RentTrackStorage.formatDateID(d, {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  /* ============================================================
     BUILD DOCUMENT HTML
     ============================================================ */
  function buildDocument(rental) {
    var customer = getCustomers().find(function (c) { return c.id === rental.customerId; });
    var settings = getSettings();
    var eff = global.RentTrackRentals
      ? global.RentTrackRentals.getEffectiveStatus(rental)
      : (rental.status || '-');

    var durLabel = rental.startDate === rental.endDate
      ? '1 hari (' + (rental.startTime || '09:00') + ' – ' + (rental.endTime || '09:00') + ')'
      : (rental.startDate + ' ' + (rental.startTime || '') +
         ' → ' + rental.endDate + ' ' + (rental.endTime || ''));

    return '' +
      '<div class="document-paper">' +
        '<div class="document-paper-stamp">INI HANYA CONTOH</div>' +
        '<div class="document-header">' +
          '<div class="document-header-brand">' +
            '<img src="assets/img/logo.png" alt="Logo" onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
            '<div class="document-header-brand-text">' +
              '<p class="document-header-brand-name">' + esc(settings.businessName || 'RentTrack Rental') + '</p>' +
              '<p class="document-header-brand-tag">' + esc(settings.address || 'Alamat usaha') + ' • ' + esc(settings.phone || '-') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="document-header-meta">' +
            '<p class="document-header-meta-label">No. Dokumen</p>' +
            '<p class="document-header-meta-value">' + esc(rental.code || '-') + '</p>' +
            '<p class="document-header-meta-label" style="margin-top:6px">Tanggal Terbit</p>' +
            '<p class="document-header-meta-value">' + esc(fmtDate(new Date().toISOString())) + '</p>' +
          '</div>' +
        '</div>' +

        '<h2 class="document-title">Bukti Penyewaan</h2>' +
        '<p class="document-subtitle">Dokumen simulasi — bukan bukti transaksi nyata</p>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Informasi Penyewa</h3>' +
          '<div class="document-info-grid">' +
            '<div class="document-info-block">' +
              '<p class="document-info-label">Nama</p>' +
              '<p class="document-info-value">' + esc(rental.customerName || customer?.name || '-') + '</p>' +
            '</div>' +
            '<div class="document-info-block">' +
              '<p class="document-info-label">No. WhatsApp</p>' +
              '<p class="document-info-value">' + esc(customer?.phone || '-') + '</p>' +
            '</div>' +
            '<div class="document-info-block">' +
              '<p class="document-info-label">Alamat</p>' +
              '<p class="document-info-value">' + esc(customer?.address || '-') + '</p>' +
            '</div>' +
            '<div class="document-info-block">' +
              '<p class="document-info-label">Status Transaksi</p>' +
              '<p class="document-info-value"><strong>' + esc(eff) + '</strong></p>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Detail Barang &amp; Durasi</h3>' +
          '<div class="document-table-wrap">' +
            '<table class="document-table">' +
              '<thead><tr>' +
                '<th>Barang</th>' +
                '<th>Kode</th>' +
                '<th class="num">Qty</th>' +
                '<th class="num">Harga</th>' +
                '<th class="num">Subtotal</th>' +
              '</tr></thead>' +
              '<tbody><tr>' +
                '<td class="item-name">' + esc(rental.itemName || '-') + '</td>' +
                '<td>' + esc(rental.itemId ? '' : '-') + (rental.code ? '' : '') + '<span style="font-family:monospace;font-size:0.74rem;color:#64748B">' + esc(rental.itemId || '-').slice(0, 12) + '</span></td>' +
                '<td class="num">' + (rental.quantity || 1) + '</td>' +
                '<td class="num">' + rp(rental.price || 0) + '</td>' +
                '<td class="num">' + rp(rental.total || 0) + '</td>' +
              '</tr></tbody>' +
            '</table>' +
          '</div>' +
          '<div class="document-info-row" style="margin-top:10px">' +
            '<span class="label">Durasi Sewa</span>' +
            '<span class="value">' + esc(durLabel) + '</span>' +
          '</div>' +
          '<div class="document-info-row">' +
            '<span class="label">Satuan Harga</span>' +
            '<span class="value">' + rp(rental.price || 0) + ' / ' + esc(rental.priceUnit || 'hari') + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Ringkasan Biaya</h3>' +
          '<div class="document-total-block" style="margin-left:auto">' +
            '<div class="document-total-row">' +
              '<span class="label">Total Sewa</span>' +
              '<span class="value">' + rp(rental.total || 0) + '</span>' +
            '</div>' +
            '<div class="document-total-row deposit">' +
              '<span class="label">Deposit</span>' +
              '<span class="value">' + rp(rental.deposit || 0) + '</span>' +
            '</div>' +
            (rental.lateFee > 0
              ? '<div class="document-total-row">' +
                  '<span class="label">Denda Keterlambatan</span>' +
                  '<span class="value" style="color:#DC2626">' + rp(rental.lateFee) + '</span>' +
                '</div>'
              : '') +
            '<div class="document-total-row total">' +
              '<span class="label">Total Akhir</span>' +
              '<span class="value">' + rp((rental.total || 0) + (rental.lateFee || 0)) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Jadwal Pengembalian</h3>' +
          '<div class="document-info-row">' +
            '<span class="label">Jatuh Tempo</span>' +
            '<span class="value">' + esc(rental.endDate || '-') + ' ' + esc(rental.endTime || '') + '</span>' +
          '</div>' +
          (rental.actualReturnDate
            ? '<div class="document-info-row">' +
                '<span class="label">Aktual Kembali</span>' +
                '<span class="value">' + esc(rental.actualReturnDate) + ' ' + esc(rental.actualReturnTime || '') + '</span>' +
              '</div>'
            : '') +
          (rental.notes ? '<div class="document-info-row">' +
              '<span class="label">Catatan</span>' +
              '<span class="value">' + esc(rental.notes) + '</span>' +
            '</div>' : '') +
        '</div>' +

        '<div class="document-note">' +
          '<strong>Perhatian:</strong> Dokumen ini dibuat oleh RentTrack sebagai <strong>contoh simulasi</strong>. ' +
          'Bukan bukti transaksi nyata, bukan kontrak resmi, dan tidak mengikat secara hukum. ' +
          'Semua data, harga, dan nominal adalah contoh demo yang direset setiap 00.00 WIB.' +
        '</div>' +

        '<div class="document-footer">' +
          '<div class="document-footer-left">Dibuat dengan RentTrack • Free Demo oleh <a href="https://wa.me/6288970200455" target="_blank" rel="noopener">AppHub Nusantara</a></div>' +
          '<div class="document-footer-right">Dicetak: ' + esc(fmtDate(new Date().toISOString())) + '</div>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     STATE & RENDER
     ============================================================ */
  var _container = null;
  var currentRentalId = null;

  function renderPreview() {
    if (!_container) return;
    var wrap = _container.querySelector('#doc-preview-wrap');
    if (!wrap) return;

    if (!currentRentalId) {
      wrap.innerHTML = '';
      return;
    }
    var rental = getRentals().find(function (r) { return r.id === currentRentalId; });
    if (!rental) { wrap.innerHTML = ''; return; }

    wrap.innerHTML = '' +
      '<div class="document-preview-wrap">' +
        '<div class="document-preview-actions">' +
          '<span style="font-size:0.82rem;font-weight:700;color:#0F2A4A">Pratinjau Dokumen</span>' +
          '<span class="spacer"></span>' +
          '<button type="button" class="btn-outline" id="doc-print-btn">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 8H5a3 3 0 0 0-3 3v6h4v4h12v-4h4v-6a3 3 0 0 0-3-3zm-3 11H8v-5h8zm3-7a1 1 0 1 1 1-1 1 1 0 0 1-1 1zM18 3H6v4h12z"/></svg>' +
            'Cetak' +
          '</button>' +
        '</div>' +
        buildDocument(rental) +
      '</div>';

    var printBtn = wrap.querySelector('#doc-print-btn');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
  }

  function render(container) {
    _container = container;
    currentRentalId = null;

    var rentals = getRentals();
    if (!rentals.length) {
      container.innerHTML =
        '<div class="document-wrap">' +
          '<div class="inv-empty">' +
            '<strong>Belum ada transaksi</strong>' +
            'Buat transaksi penyewaan dulu untuk melihat dokumen.' +
          '</div>' +
        '</div>';
      bindOnce();
      return;
    }

    var optionsHtml = '<option value="">Pilih transaksi untuk membuat dokumen...</option>' +
      rentals.map(function (r) {
        return '<option value="' + esc(r.id) + '">' +
          esc(r.code || '') + ' — ' + esc(r.itemName || '') +
          ' (' + esc(r.customerName || '') + ')' +
        '</option>';
      }).join('');

    container.innerHTML = '' +
      '<div class="document-wrap">' +
        '<div class="document-toolbar">' +
          '<select class="form-select" id="doc-picker" aria-label="Pilih transaksi">' + optionsHtml + '</select>' +
        '</div>' +
        '<div id="doc-preview-wrap"></div>' +
      '</div>';

    bindOnce();
  }

  function bindOnce() {
    if (!_container || _container.dataset.rtBound === '1') return;
    _container.dataset.rtBound = '1';

    _container.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'doc-picker') {
        currentRentalId = e.target.value || null;
        renderPreview();
      }
    });
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('documents', {
    render: render
  });

})(window);