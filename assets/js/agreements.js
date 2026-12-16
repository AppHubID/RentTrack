/* ============================================================
   RentTrack — Agreements Module (Surat Perjanjian)
   Bertanggung jawab atas:
   - Pilih transaksi → pratinjau surat perjanjian profesional
   - Identitas penyewa & pemilik rental
   - Barang, durasi, biaya, deposit
   - Ketentuan pengembalian & keterlambatan
   - Catatan kondisi barang
   - Tanda tangan kedua pihak
   - Watermark demo

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals,
               RentTrackCondition (opsional)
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
      ownerName: 'Pemilik Rental'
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
     BUILD AGREEMENT
     ============================================================ */
  function buildAgreement(rental) {
    var customer = getCustomers().find(function (c) { return c.id === rental.customerId; });
    var settings = getSettings();
    var today = fmtDate(new Date().toISOString());

    var durLabel = rental.startDate === rental.endDate
      ? '1 hari (' + (rental.startTime || '09:00') + ' – ' + (rental.endTime || '09:00') + ')'
      : (rental.startDate + ' pukul ' + (rental.startTime || '09:00') +
         ' sampai ' + rental.endDate + ' pukul ' + (rental.endTime || '09:00'));

    var depositStr = Number(rental.deposit) > 0
      ? rp(rental.deposit)
      : 'Tidak ada deposit';

    var lateMult = 0.5;
    if (global.RentTrackReturns && global.RentTrackReturns.getLateFeeMultiplier) {
      lateMult = global.RentTrackReturns.getLateFeeMultiplier();
    }
    var lateMultPct = Math.round(lateMult * 100);

    return '' +
      '<div class="document-paper">' +
        '<div class="document-paper-stamp">CONTOH SIMULASI</div>' +
        '<div class="document-header">' +
          '<div class="document-header-brand">' +
            '<img src="assets/img/logo.png" alt="Logo" onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
            '<div class="document-header-brand-text">' +
              '<p class="document-header-brand-name">' + esc(settings.businessName || 'RentTrack Rental') + '</p>' +
              '<p class="document-header-brand-tag">' + esc(settings.address || '-') + ' • ' + esc(settings.phone || '-') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="document-header-meta">' +
            '<p class="document-header-meta-label">No. Perjanjian</p>' +
            '<p class="document-header-meta-value">' + esc(rental.code || '-') + '</p>' +
            '<p class="document-header-meta-label" style="margin-top:6px">Tanggal</p>' +
            '<p class="document-header-meta-value">' + esc(today) + '</p>' +
          '</div>' +
        '</div>' +

        '<h2 class="document-title">Surat Perjanjian Penyewaan Barang</h2>' +
        '<p class="document-subtitle">Contoh dokumen simulasi — bukan kontrak resmi</p>' +

        '<div class="document-section">' +
          '<p class="document-paragraph">Pada hari ini, <strong>' + esc(today) + '</strong>, ' +
          'bertempat di lokasi usaha, telah disepakati perjanjian penyewaan barang antara:</p>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Pihak Pertama (Pemilik / Penyedia)</h3>' +
          '<div class="document-info-list">' +
            '<div class="document-info-row"><span class="label">Nama Usaha</span><span class="value">' + esc(settings.businessName || '-') + '</span></div>' +
            '<div class="document-info-row"><span class="label">Nama Pemilik</span><span class="value">' + esc(settings.ownerName || settings.businessName || '-') + '</span></div>' +
            '<div class="document-info-row"><span class="label">Alamat</span><span class="value">' + esc(settings.address || '-') + '</span></div>' +
            '<div class="document-info-row"><span class="label">Kontak</span><span class="value">' + esc(settings.phone || '-') + '</span></div>' +
          '</div>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Pihak Kedua (Penyewa)</h3>' +
          '<div class="document-info-list">' +
            '<div class="document-info-row"><span class="label">Nama Lengkap</span><span class="value">' + esc(rental.customerName || customer?.name || '-') + '</span></div>' +
            '<div class="document-info-row"><span class="label">Kontak</span><span class="value">' + esc(customer?.phone || '-') + '</span></div>' +
            '<div class="document-info-row"><span class="label">Alamat</span><span class="value">' + esc(customer?.address || '-') + '</span></div>' +
          '</div>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Barang yang Disewakan</h3>' +
          '<div class="document-table-wrap">' +
            '<table class="document-table">' +
              '<thead><tr>' +
                '<th>Nama Barang</th>' +
                '<th class="num">Qty</th>' +
                '<th class="num">Harga</th>' +
                '<th class="num">Subtotal</th>' +
              '</tr></thead>' +
              '<tbody><tr>' +
                '<td class="item-name">' + esc(rental.itemName || '-') + '</td>' +
                '<td class="num">' + (rental.quantity || 1) + '</td>' +
                '<td class="num">' + rp(rental.price || 0) + ' / ' + esc(rental.priceUnit || 'hari') + '</td>' +
                '<td class="num">' + rp(rental.total || 0) + '</td>' +
              '</tr></tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Ketentuan Penyewaan</h3>' +
          '<ol class="document-list-numbered">' +
            '<li><strong>Durasi Sewa:</strong> ' + esc(durLabel) + '.</li>' +
            '<li><strong>Total Biaya Sewa:</strong> ' + rp(rental.total || 0) + '.</li>' +
            '<li><strong>Deposit:</strong> ' + esc(depositStr) + '. Deposit dikembalikan setelah barang diperiksa dan dikurangi potongan bila ada kerusakan atau keterlambatan.</li>' +
            '<li><strong>Ketentuan Pengembalian:</strong> Pihak Kedua wajib mengembalikan barang dalam kondisi yang sama saat diterima, lengkap dengan seluruh aksesorinya.</li>' +
            '<li><strong>Ketentuan Keterlambatan:</strong> Keterlambatan pengembalian dikenakan biaya tambahan sebesar ' + lateMultPct + '% dari harga harian per hari keterlambatan, dihitung per unit.</li>' +
            '<li><strong>Kerusakan / Kehilangan:</strong> Kerusakan atau kehilangan barang menjadi tanggung jawab Pihak Kedua dan dapat dikurangkan dari deposit. Bila melebihi deposit, Pihak Kedua wajib menanggung selisihnya.</li>' +
            '<li><strong>Penggunaan Barang:</strong> Barang hanya boleh digunakan untuk keperluan yang wajar. Dilarang memindahtangankan barang kepada pihak lain tanpa izin.</li>' +
          '</ol>' +
        '</div>' +

        '<div class="document-section">' +
          '<h3 class="document-section-title">Catatan Kondisi Barang</h3>' +
          '<p class="document-paragraph">Kondisi awal barang: <strong>' + esc(rental.returnCondition ? 'Telah diperiksa' : 'Baik — sesuai pemeriksaan saat serah terima') + '</strong>. ' +
          'Catatan tambahan: ' + esc(rental.notes || '—') + '.</p>' +
        '</div>' +

        '<div class="document-signature-row">' +
          '<div class="document-signature-block">' +
            '<p class="document-signature-role">Pihak Pertama<br>(Pemilik / Penyedia)</p>' +
            '<div class="document-signature-line">' +
              '<p class="document-signature-name">' + esc(settings.ownerName || settings.businessName || '-') + '</p>' +
              '<p class="document-signature-note">Tanggal: ____________</p>' +
            '</div>' +
          '</div>' +
          '<div class="document-signature-block">' +
            '<p class="document-signature-role">Pihak Kedua<br>(Penyewa)</p>' +
            '<div class="document-signature-line">' +
              '<p class="document-signature-name">' + esc(rental.customerName || customer?.name || '-') + '</p>' +
              '<p class="document-signature-note">Tanggal: ____________</p>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="document-note">' +
          '<strong>Perhatian:</strong> Ini adalah <strong>contoh surat perjanjian simulasi</strong> yang dibuat oleh RentTrack. ' +
          'Bukan kontrak resmi, tidak ditandatangani para pihak, dan tidak mengikat secara hukum. ' +
          'Semua identitas, barang, dan nominal adalah data demo yang direset setiap 00.00 WIB.' +
        '</div>' +

        '<div class="document-footer">' +
          '<div class="document-footer-left">Dibuat dengan RentTrack • Free Demo oleh <a href="https://wa.me/6288970200455" target="_blank" rel="noopener">AppHub Nusantara</a></div>' +
          '<div class="document-footer-right">Dicetak: ' + esc(today) + '</div>' +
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
    var wrap = _container.querySelector('#agr-preview-wrap');
    if (!wrap) return;

    if (!currentRentalId) { wrap.innerHTML = ''; return; }
    var rental = getRentals().find(function (r) { return r.id === currentRentalId; });
    if (!rental) { wrap.innerHTML = ''; return; }

    wrap.innerHTML = '' +
      '<div class="document-preview-wrap">' +
        '<div class="document-preview-actions">' +
          '<span style="font-size:0.82rem;font-weight:700;color:#0F2A4A">Pratinjau Surat Perjanjian</span>' +
          '<span class="spacer"></span>' +
          '<button type="button" class="btn-outline" id="agr-print-btn">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 8H5a3 3 0 0 0-3 3v6h4v4h12v-4h4v-6a3 3 0 0 0-3-3zm-3 11H8v-5h8zm3-7a1 1 0 1 1 1-1 1 1 0 0 1-1 1zM18 3H6v4h12z"/></svg>' +
            'Cetak' +
          '</button>' +
        '</div>' +
        buildAgreement(rental) +
      '</div>';

    var printBtn = wrap.querySelector('#agr-print-btn');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
  }

  function render(container) {
    _container = container;
    currentRentalId = null;

    var rentals = getRentals();
    if (!rentals.length) {
      container.innerHTML =
        '<div class="agreement-wrap">' +
          '<div class="inv-empty">' +
            '<strong>Belum ada transaksi</strong>' +
            'Buat transaksi penyewaan dulu untuk membuat surat perjanjian.' +
          '</div>' +
        '</div>';
      bindOnce();
      return;
    }

    var optionsHtml = '<option value="">Pilih transaksi...</option>' +
      rentals.map(function (r) {
        return '<option value="' + esc(r.id) + '">' +
          esc(r.code || '') + ' — ' + esc(r.itemName || '') +
          ' (' + esc(r.customerName || '') + ')' +
        '</option>';
      }).join('');

    container.innerHTML = '' +
      '<div class="agreement-wrap">' +
        '<div class="agreement-toolbar">' +
          '<select class="form-select" id="agr-picker" aria-label="Pilih transaksi">' + optionsHtml + '</select>' +
        '</div>' +
        '<div id="agr-preview-wrap"></div>' +
      '</div>';

    bindOnce();
  }

  function bindOnce() {
    if (!_container || _container.dataset.rtBound === '1') return;
    _container.dataset.rtBound = '1';

    _container.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'agr-picker') {
        currentRentalId = e.target.value || null;
        renderPreview();
      }
    });
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('agreements', {
    render: render
  });

})(window);