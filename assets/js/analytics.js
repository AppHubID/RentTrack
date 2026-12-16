/* ============================================================
   RentTrack — Analytics Module
   Bertanggung jawab atas:
   - Analisis berbasis data simulasi:
     * Barang paling populer
     * Barang jarang disewa
     * Performa barang (revenue per item)
     * Tren penyewaan mingguan
   - Insight cards ringkas
   - Tidak membuat kesimpulan di luar data yang tersedia

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_INV = 'inventory';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }

  function getRentals() {
    if (global.RentTrackRentals) return global.RentTrackRentals.getRentals();
    return global.RentTrackStorage.get(K_RTN, []);
  }
  function getInventory() { return global.RentTrackStorage.get(K_INV, []); }

  /* ============================================================
     ANALYZE
     ============================================================ */
  function analyze() {
    var rentals = getRentals().filter(function (r) { return r.status !== 'batal'; });
    var items = getInventory();

    // Frekuensi per item
    var freq = {};
    var revenue = {};
    rentals.forEach(function (r) {
      if (!r.itemId) return;
      freq[r.itemId] = (freq[r.itemId] || 0) + (Number(r.quantity) || 1);
      revenue[r.itemId] = (revenue[r.itemId] || 0) + (Number(r.total) || 0) + (Number(r.lateFee) || 0);
    });

    // Susun data per item
    var itemStats = items.map(function (it) {
      return {
        item: it,
        count: freq[it.id] || 0,
        revenue: revenue[it.id] || 0
      };
    });

    // Populer (count > 0, sorted desc)
    var popular = itemStats
      .filter(function (s) { return s.count > 0; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 5);

    // Jarang (count <= 0 atau terkecil dengan count>0)
    var rarely = itemStats
      .filter(function (s) { return s.count === 0; })
      .slice(0, 5);

    if (!rarely.length) {
      // Kalau semua pernah disewa, ambil yang paling sedikit
      rarely = itemStats
        .filter(function (s) { return s.count > 0; })
        .sort(function (a, b) { return a.count - b.count; })
        .slice(0, 5);
    }

    // Performer terbaik (revenue tertinggi)
    var topRevenue = itemStats
      .filter(function (s) { return s.revenue > 0; })
      .sort(function (a, b) { return b.revenue - a.revenue; })
      .slice(0, 5);

    // Tren: 4 minggu terakhir
    var now = new Date();
    var weeks = [];
    for (var i = 3; i >= 0; i--) {
      var end = new Date(now);
      end.setDate(end.getDate() - i * 7);
      var start = new Date(end);
      start.setDate(start.getDate() - 6);
      var startIso = start.toISOString().slice(0, 10);
      var endIso = end.toISOString().slice(0, 10);
      var count = rentals.filter(function (r) {
        var d = (r.startDate || '').slice(0, 10);
        return d >= startIso && d <= endIso;
      }).length;
      weeks.push({
        label: 'Minggu ' + (4 - i),
        start: startIso,
        end: endIso,
        count: count
      });
    }

    var totalRevenue = itemStats.reduce(function (s, x) { return s + x.revenue; }, 0);
    var totalTx = rentals.length;

    return {
      popular: popular,
      rarely: rarely,
      topRevenue: topRevenue,
      weeks: weeks,
      totalRevenue: totalRevenue,
      totalTx: totalTx,
      itemStats: itemStats
    };
  }

  /* ============================================================
     RENDER INSIGHT CARD
     ============================================================ */
  function insightCard(label, value, meta, variant) {
    return '' +
      '<div class="analytics-insight insight-' + (variant || 'blue') + '">' +
        '<p class="analytics-insight-label">' + esc(label) + '</p>' +
        '<p class="analytics-insight-value">' + esc(String(value)) + '</p>' +
        '<p class="analytics-insight-meta">' + esc(meta || '') + '</p>' +
      '</div>';
  }

  /* ============================================================
     RENDER LIST
     ============================================================ */
  function renderList(title, items, emptyText, valueFormatter) {
    var body;
    if (!items.length) {
      body = '<div class="inv-empty" style="border:none;padding:14px 0;background:transparent;text-align:left">' +
        '<span style="color:#64748B;font-size:0.82rem">' + esc(emptyText) + '</span>' +
      '</div>';
    } else {
      body = '<div class="analytics-list">' +
        items.map(function (s, idx) {
          return '' +
            '<div class="analytics-list-row">' +
              '<div class="analytics-list-rank">' + (idx + 1) + '</div>' +
              '<div class="analytics-list-body">' +
                '<p class="analytics-list-name">' + esc(s.item.name) + '</p>' +
                '<p class="analytics-list-meta">' + esc(s.item.code || '-') + '</p>' +
              '</div>' +
              '<span class="analytics-list-value">' + valueFormatter(s) + '</span>' +
            '</div>';
        }).join('') +
      '</div>';
    }

    return '' +
      '<div class="card" style="margin-top:14px">' +
        '<div class="card-header"><h3 class="card-title">' + esc(title) + '</h3></div>' +
        '<div class="card-body">' + body + '</div>' +
      '</div>';
  }

  /* ============================================================
     TREN MINI-BAR
     ============================================================ */
  function renderTrend(weeks) {
    var max = Math.max.apply(null, weeks.map(function (w) { return w.count; }).concat([1]));
    return '' +
      '<div class="card" style="margin-top:14px">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">Tren Penyewaan 4 Minggu Terakhir</h3>' +
            '<p class="card-subtitle">Jumlah transaksi baru per minggu</p>' +
          '</div>' +
        '</div>' +
        '<div class="card-body">' +
          weeks.map(function (w) {
            var pct = Math.round((w.count / max) * 100);
            return '' +
              '<div style="margin-bottom:12px">' +
                '<div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:4px">' +
                  '<span style="font-weight:600;color:#334155">' + esc(w.label) + '</span>' +
                  '<span style="font-weight:800;color:#0F2A4A">' + w.count + ' transaksi</span>' +
                '</div>' +
                '<div class="dashboard-mini-bar">' +
                  '<div class="dashboard-mini-bar-fill" style="width:' + pct + '%"></div>' +
                '</div>' +
                '<div style="font-size:0.68rem;color:#94A3B8;margin-top:2px">' +
                  esc(w.start) + ' → ' + esc(w.end) +
                '</div>' +
              '</div>';
          }).join('') +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    var a = analyze();

    if (a.totalTx === 0) {
      container.innerHTML =
        '<div class="analytics-wrap">' +
          '<div class="inv-empty">' +
            '<strong>Belum ada data untuk dianalisis</strong>' +
            'Buat beberapa transaksi penyewaan terlebih dahulu agar analisis menampilkan hasil.' +
          '</div>' +
        '</div>';
      return;
    }

    var topName = a.popular.length ? a.popular[0].item.name : '—';
    var topCount = a.popular.length ? a.popular[0].count : 0;
    var topRevName = a.topRevenue.length ? a.topRevenue[0].item.name : '—';
    var topRevVal = a.topRevenue.length ? a.topRevenue[0].revenue : 0;

    container.innerHTML = '' +
      '<div class="analytics-wrap">' +
        '<div class="dashboard-demo-banner">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>' +
          '<div><strong>Analisis Simulasi.</strong> Kesimpulan di halaman ini dihitung dari data demo yang ada saat ini. Tidak ada kesimpulan di luar data yang tersedia.</div>' +
        '</div>' +
        '<div class="analytics-insights">' +
          insightCard('Barang Paling Populer', topName, topCount + ' kali disewa', 'orange') +
          insightCard('Performa Terbaik', topRevName, 'Estimasi ' + rp(topRevVal), 'green') +
          insightCard('Total Estimasi Pendapatan', rp(a.totalRevenue), 'Dari semua transaksi aktif/selesai', 'blue') +
          insightCard('Total Transaksi Demo', a.totalTx, 'Seluruh transaksi (tanpa batal)', 'navy') +
        '</div>' +
        renderTrend(a.weeks) +
        renderList('Barang Paling Populer', a.popular,
          'Belum ada barang yang sering disewa pada data demo.',
          function (s) { return s.count + 'x'; }) +
        renderList('Barang Jarang Disewa', a.rarely,
          'Semua barang telah disewa minimal sekali.',
          function (s) { return s.count + 'x'; }) +
        renderList('Estimasi Pendapatan per Barang', a.topRevenue,
          'Belum ada pendapatan tercatat dari barang mana pun.',
          function (s) { return rp(s.revenue); }) +
      '</div>';
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('analytics', {
    render: render
  });

})(window);