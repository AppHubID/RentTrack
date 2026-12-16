/* ============================================================
   RentTrack — About Module
   Bertanggung jawab atas:
   - Info aplikasi (nama, versi, status, pengembang, platform,
     penyimpanan, reset)
   - Daftar jenis usaha yang didukung
   - Checklist fitur dengan status JUJUR sesuai implementasi
   - Keterangan status
   - Kartu pengembang (AppHub Nusantara + WA)
   - Banner demo
   - Info reset otomatis 00.00 WIB

   Dependensi: RentTrackApp, RentTrackStorage,
               RentTrackProtection (konstanta + badge)
   ============================================================ */

(function (global) {
  'use strict';

  var APPHUB_WA = 'https://wa.me/6288970200455';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }

  function getBusinessInfo() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    return cfg ? cfg.name : '-';
  }

  function getLastResetDate() {
    return global.RentTrackStorage.getLastResetDate() || '-';
  }

  function getNextResetTime() {
    try {
      var d = global.RentTrackStorage.getNextResetTime();
      return d.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) + ' WIB';
    } catch (e) {
      return '-';
    }
  }

  /* ============================================================
     DATA
     ============================================================ */
  var APP_INFO = [
    { label: 'Nama Aplikasi', value: 'RentTrack' },
    { label: 'Versi', value: '1.0.0 Demo' },
    { label: 'Status', value: 'Free Demo' },
    { label: 'Pengembang', value: 'AppHub Nusantara', link: APPHUB_WA, accent: true },
    { label: 'Platform', value: 'Web Application' },
    { label: 'Penyimpanan', value: 'Browser lokal (LocalStorage)' },
    { label: 'Reset data', value: 'Setiap 00.00 WIB (Asia/Jakarta)' }
  ];

  var BUSINESS_TYPES = [
    { name: 'Rental Motor', icon: 'M3 17h2v-2h14v2h2v-6l-2-4H5L3 11zm5-2a1.5 1.5 0 1 1 1.5-1.5A1.5 1.5 0 0 1 8 15zm8 0a1.5 1.5 0 1 1 1.5-1.5A1.5 1.5 0 0 1 16 15z', meta: 'Motor bebas pilih merek & tipe' },
    { name: 'Rental Mobil', icon: 'M18.9 6c-.2-.6-.8-1-1.4-1H6.5c-.6 0-1.2.4-1.4 1L3 12v8c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-1h12v1c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-8zM6.5 15C5.7 15 5 14.3 5 13.5S5.7 12 6.5 12s1.5.7 1.5 1.5S7.3 15 6.5 15zm11 0c-.8 0-1.5-.7-1.5-1.5S16.7 12 17.5 12s1.5.7 1.5 1.5-.7 1.5-1.5 1.5zM5 10l1.5-4.5h11L19 10z', meta: 'City car, SUV, MPV, sedan & premium' },
    { name: 'Rental Kamera', icon: 'M9 3 7 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3l-2-2zM12 18a5 5 0 1 1 5-5 5 5 0 0 1-5 5zm0-8a3 3 0 1 0 3 3 3 3 0 0 0-3-3z', meta: 'DSLR, mirrorless, lensa, gimbal & lighting' },
    { name: 'Rental Perlengkapan Pesta', icon: 'M12 2 2 22h20zM12 6l6 12H6z', meta: 'Tenda, kursi, meja, sound system & dekorasi' },
    { name: 'Rental Elektronik', icon: 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 14H4V6h16zM8 8h8v2H8z', meta: 'Laptop, proyektor, monitor, printer & TV' },
    { name: 'Rental Peralatan & Perkakas', icon: 'M21 9V7l-3-3-3 3h-2L7 13H3v2h4l2 2-2 2v2l2 1 3-3v-2l6-6zM19 13l2-2-2-2z', meta: 'Bor listrik, gerinda, mesin las, genset & kompresor' },
    { name: 'Rental Barang Lainnya', icon: 'M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-6-2h-4V4h4z', meta: 'Fleksibel untuk kategori & barang custom' }
  ];

  /**
   * Checklist fitur — status harus SESUAI kode yang benar-benar
   * diimplementasikan.
   * - berfungsi: dapat dicoba interaktif
   * - simulasi: alur dapat dicoba, bukan transaksi nyata
   * - tidak: belum/tidak tersedia
   */
  var FEATURE_CHECKLIST = [
    { name: 'Dashboard', status: 'berfungsi' },
    { name: 'Tambah barang (Inventaris)', status: 'berfungsi' },
    { name: 'Edit & Hapus barang', status: 'berfungsi' },
    { name: 'Kategori', status: 'berfungsi' },
    { name: 'Ketersediaan (status efektif)', status: 'berfungsi' },
    { name: 'QR Inventaris', status: 'berfungsi' },
    { name: 'Dokumentasi Kondisi', status: 'berfungsi' },
    { name: 'Perawatan Barang', status: 'berfungsi' },
    { name: 'Data Pelanggan', status: 'berfungsi' },
    { name: 'Riwayat Pelanggan', status: 'berfungsi' },
    { name: 'Transaksi Penyewaan', status: 'simulasi' },
    { name: 'Hitung biaya otomatis', status: 'berfungsi' },
    { name: 'Cegah bentrok jadwal', status: 'berfungsi' },
    { name: 'Paket Penyewaan', status: 'berfungsi' },
    { name: 'Kalender (Bulan/Minggu/Hari)', status: 'berfungsi' },
    { name: 'Pengembalian barang', status: 'simulasi' },
    { name: 'Deposit', status: 'simulasi' },
    { name: 'Biaya Keterlambatan', status: 'simulasi' },
    { name: 'Dokumen Bukti Penyewaan', status: 'simulasi' },
    { name: 'Surat Perjanjian', status: 'simulasi' },
    { name: 'Pengingat (internal)', status: 'simulasi' },
    { name: 'Laporan', status: 'simulasi' },
    { name: 'Analisis', status: 'simulasi' },
    { name: 'Riwayat Aktivitas', status: 'berfungsi' },
    { name: 'Pengaturan Usaha', status: 'berfungsi' },
    { name: 'Ganti Jenis Usaha', status: 'berfungsi' },
    { name: 'Reset Data Demo', status: 'berfungsi' },
    { name: 'Watermark AppHub Nusantara', status: 'berfungsi' },
    { name: 'Pembayaran sungguhan', status: 'tidak' },
    { name: 'Penyimpanan cloud', status: 'tidak' },
    { name: 'Notifikasi WhatsApp/Email', status: 'tidak' },
    { name: 'Backend / Database online', status: 'tidak' }
  ];

  var STATUS_LEGEND = [
    {
      cls: 'legend-berfungsi',
      title: 'Berfungsi',
      desc: 'Dapat dicoba secara interaktif. Data tersimpan di LocalStorage browser Anda.'
    },
    {
      cls: 'legend-simulasi',
      title: 'Simulasi',
      desc: 'Dapat digunakan untuk mencoba alur, tetapi bukan transaksi nyata. Tidak ada pemesanan, pembayaran, atau kontrak resmi.'
    },
    {
      cls: 'legend-tidak',
      title: 'Tidak Tersedia',
      desc: 'Belum disediakan pada demo ini. RentTrack hanya berjalan di browser lokal tanpa server.'
    }
  ];

  /* ============================================================
     ICON PER STATUS
     ============================================================ */
  function statusIcon(status) {
    if (status === 'berfungsi') {
      return '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>';
    }
    if (status === 'simulasi') {
      return '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>';
  }

  function statusLabel(status) {
    if (status === 'berfungsi') return 'Berfungsi';
    if (status === 'simulasi') return 'Simulasi';
    return 'Tidak Tersedia';
  }

  /* ============================================================
     RENDER SECTIONS
     ============================================================ */
  function buildHero() {
    return '' +
      '<div class="about-hero">' +
        '<div class="about-hero-top">' +
          '<img src="assets/img/logo.png" alt="RentTrack" class="about-hero-logo" ' +
            'onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
          '<div class="about-hero-title-wrap">' +
            '<h2 class="about-hero-title">RentTrack</h2>' +
            '<p class="about-hero-tagline">Sewa Lebih Mudah, Kelola Lebih Praktis.</p>' +
          '</div>' +
        '</div>' +
        '<p class="about-hero-desc">' +
          'Aplikasi manajemen penyewaan barang yang fleksibel untuk berbagai jenis usaha rental di Indonesia. ' +
          'RentTrack menyesuaikan kategori, inventaris, dan contoh barang berdasarkan jenis usaha yang Anda pilih.' +
        '</p>' +
        '<div class="about-hero-badges">' +
          '<span class="about-hero-badge badge-orange">Free Demo</span>' +
          '<span class="about-hero-badge badge-green">Versi 1.0.0</span>' +
          '<span class="about-hero-badge">Browser Lokal</span>' +
          '<span class="about-hero-badge">AppHub Nusantara</span>' +
        '</div>' +
      '</div>';
  }

  function buildInfoSection() {
    var rows = APP_INFO.map(function (info) {
      var val = info.link
        ? '<a href="' + info.link + '" target="_blank" rel="noopener">' + esc(info.value) + '</a>'
        : esc(info.value);
      return '<tr>' +
        '<th>' + esc(info.label) + '</th>' +
        '<td' + (info.accent ? ' class="val-accent"' : '') + '>' + val + '</td>' +
      '</tr>';
    }).join('');

    return '' +
      '<div class="about-section">' +
        '<div class="about-section-header">' +
          '<div class="about-section-icon">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="about-section-title">Informasi Website</h3>' +
            '<p class="about-section-sub">Identitas dan status aplikasi</p>' +
          '</div>' +
        '</div>' +
        '<div class="about-section-body">' +
          '<table class="about-info-table">' + rows + '</table>' +
        '</div>' +
      '</div>';
  }

  function buildBusinessSection() {
    var items = BUSINESS_TYPES.map(function (bt) {
      return '' +
        '<div class="about-business-item">' +
          '<div class="about-business-icon">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="' + bt.icon + '"/></svg>' +
          '</div>' +
          '<div class="about-business-body">' +
            '<p class="about-business-name">' + esc(bt.name) + '</p>' +
            '<p class="about-business-meta">' + esc(bt.meta) + '</p>' +
          '</div>' +
        '</div>';
    }).join('');

    return '' +
      '<div class="about-section">' +
        '<div class="about-section-header">' +
          '<div class="about-section-icon icon-orange">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="about-section-title">Tersedia Untuk</h3>' +
            '<p class="about-section-sub">RentTrack mendukung 7 jenis usaha penyewaan</p>' +
          '</div>' +
        '</div>' +
        '<div class="about-section-body">' +
          '<div class="about-business-list">' + items + '</div>' +
        '</div>' +
      '</div>';
  }

  function buildChecklistSection() {
    var rows = FEATURE_CHECKLIST.map(function (f) {
      return '' +
        '<div class="about-check-row">' +
          '<span class="about-check-name">' + esc(f.name) + '</span>' +
          '<span class="about-check-status st-' + f.status + '">' +
            statusIcon(f.status) + ' ' + statusLabel(f.status) +
          '</span>' +
        '</div>';
    }).join('');

    return '' +
      '<div class="about-section">' +
        '<div class="about-section-header">' +
          '<div class="about-section-icon icon-green">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="about-section-title">Pemeriksaan Fitur</h3>' +
            '<p class="about-section-sub">Status sesuai implementasi sebenarnya</p>' +
          '</div>' +
        '</div>' +
        '<div class="about-section-body">' +
          '<div class="about-checklist">' + rows + '</div>' +
        '</div>' +
      '</div>';
  }

  function buildLegendSection() {
    var items = STATUS_LEGEND.map(function (l) {
      return '' +
        '<div class="about-status-legend-item ' + l.cls + '">' +
          '<div class="about-status-legend-icon">' +
            (l.cls === 'legend-berfungsi'
              ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>'
              : l.cls === 'legend-simulasi'
                ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>'
                : '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>') +
          '</div>' +
          '<div class="about-status-legend-body">' +
            '<p class="about-status-legend-title">' + esc(l.title) + '</p>' +
            '<p class="about-status-legend-desc">' + esc(l.desc) + '</p>' +
          '</div>' +
        '</div>';
    }).join('');

    return '' +
      '<div class="about-section">' +
        '<div class="about-section-header">' +
          '<div class="about-section-icon icon-navy">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="about-section-title">Keterangan Status</h3>' +
            '<p class="about-section-sub">Arti dari setiap label status fitur</p>' +
          '</div>' +
        '</div>' +
        '<div class="about-section-body">' +
          '<div class="about-status-legend">' + items + '</div>' +
        '</div>' +
      '</div>';
  }

  function buildResetInfoSection() {
    return '' +
      '<div class="about-reset-card">' +
        '<div class="about-reset-card-icon">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>' +
        '</div>' +
        '<div class="about-reset-card-body">' +
          '<p class="about-reset-card-title">Reset Otomatis Setiap 00.00 WIB</p>' +
          '<p class="about-reset-card-desc">' +
            'Semua data demo disimpan di browser lokal dan <strong>direset otomatis setiap pukul 00.00 WIB</strong> ' +
            '(zona waktu Asia/Jakarta, bukan zona perangkat). Reset tetap terjadi saat tab terbuka maupun saat Anda membuka ' +
            'kembali keesokan hari. Data awal akan dimuat ulang. Terakhir reset: <strong>' + esc(getLastResetDate()) + '</strong>. ' +
            'Reset berikutnya: <strong>' + esc(getNextResetTime()) + '</strong>.' +
          '</p>' +
        '</div>' +
      '</div>';
  }

  function buildDemoBanner() {
    return '' +
      '<div class="about-demo-banner">' +
        '<div class="about-demo-banner-icon">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>' +
        '</div>' +
        '<div class="about-demo-banner-body">' +
          '<p class="about-demo-banner-title">Free Demo — Ini Hanya Contoh</p>' +
          '<p class="about-demo-banner-desc">' +
            'RentTrack <strong>sepenuhnya gratis</strong> untuk dicoba dan tidak memiliki sistem pembayaran, langganan, atau paket berbayar. ' +
            'Semua data, harga, dan transaksi di aplikasi ini adalah <strong>contoh simulasi</strong>. ' +
            'Tidak ada pemesanan sungguhan, tidak ada pembayaran sungguhan, dan tidak ada kontrak resmi yang ditandatangani. ' +
            'Data tersimpan di browser lokal dan direset otomatis setiap 00.00 WIB.' +
          '</p>' +
        '</div>' +
      '</div>';
  }

  function buildDeveloperCard() {
    return '' +
      '<div class="about-developer-card">' +
        '<p class="about-developer-label">Dikembangkan oleh</p>' +
        '<h3 class="about-developer-name">AppHub Nusantara</h3>' +
        '<p class="about-developer-desc">' +
          'RentTrack dibuat oleh AppHub Nusantara. Untuk pertanyaan seputar aplikasi, ' +
          'kolaborasi, atau pengembangan lebih lanjut, hubungi kami melalui WhatsApp.' +
        '</p>' +
        '<div class="about-developer-actions">' +
          '<a href="' + APPHUB_WA + '" target="_blank" rel="noopener" class="about-developer-btn btn-whatsapp">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20 3.9A11 11 0 0 0 3.5 17.3L2 22l4.8-1.5A11 11 0 1 0 20 3.9zm-8 17a9 9 0 0 1-4.6-1.3l-.3-.2-2.9.9.9-2.8-.2-.3A9 9 0 1 1 12 21zm5.2-6.7c-.3-.1-1.7-.8-2-.9s-.5-.1-.6.1-.7.9-.9 1.1-.4.2-.7.1a7.3 7.3 0 0 1-3.6-3.2c-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5s-.6-1.5-.9-2c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3A3 3 0 0 0 6 9a5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4.1c.6.3 1.1.4 1.5.5a3.6 3.6 0 0 0 1.7.1 2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.6-.3z"/></svg>' +
            'Chat WhatsApp' +
          '</a>' +
          '<a href="' + APPHUB_WA + '" target="_blank" rel="noopener" class="about-developer-btn btn-ghost-white">' +
            'wa.me/6288970200455' +
          '</a>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    container.innerHTML = '' +
      '<div class="about-wrap">' +
        buildHero() +
        buildDemoBanner() +
        buildInfoSection() +
        buildBusinessSection() +
        buildChecklistSection() +
        buildLegendSection() +
        buildResetInfoSection() +
        buildDeveloperCard() +
      '</div>';
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('about', {
    render: render
  });

})(window);