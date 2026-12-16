/* ============================================================
   RentTrack — Reports Module
   Bertanggung jawab atas:
   - Filter periode (7 hari, 30 hari, semua)
   - KPI: total transaksi, estimasi pendapatan, total durasi,
     jumlah pengembalian, item terpopuler
   - Grafik pendapatan (Chart.js)
   - Tabel riwayat penyewaan
   - Tabel barang paling sering disewa
   - Aktivitas inventaris (dari activity log)
   - Tabel pengembalian (selesai)

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals,
               RentTrackInventory (via storage)
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_INV = 'inventory';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }

  function getRentals() {
    if (global.RentTrackRentals) return global.RentTrackRentals.getRentals();
    return global.RentTrackStorage.get(K_RTN, []);
  }

  function getInventory() {
    return global.RentTrackStorage.get(K_INV, []);
  }

  function getActivity() {
    return global.RentTrackStorage.get(K_ACT, []);
  }

  function getEffective(r) {
    if (global.RentTrackRentals && global.RentTrackRentals.getEffectiveStatus) {
      return global.RentTrackRentals.getEffectiveStatus(r);
    }
    return r.status || 'aktif';
  }

  function fmtDate(d) {
    if (!d) return '-';
    return global.RentTrackStorage.formatDateID(d, {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  /* ============================================================
     STATE
     ============================================================ */
  var _container = null;
  var period = '30'; // '7' | '30' | 'all'
  var revenueChart = null;

  /* ============================================================
     PERIOD FILTER
     ============================================================ */
  function filterByPeriod(rentals) {
    if (period === 'all') return rentals;
    var days = parseInt(period, 10);
    var cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    var cutoffIso = cutoff.toISOString().slice(0, 10);

    return rentals.filter(function (r) {
      var d = (r.startDate || r.createdAt || '').slice(0, 10);
      return d >= cutoffIso;
    });
  }

  /* ============================================================
     COMPUTE STATS
     ============================================================ */
  function computeStats(rentals) {
    var filtered = filterByPeriod(rentals);

    var totalTx = filtered.length;

    // Revenue: hanya yang bukan batal
    var revenue = filtered
      .filter(function (r) { return r.status !== 'batal'; })
      .reduce(function (s, r) { return s + (Number(r.total) || 0) + (Number(r.lateFee) || 0); }, 0);

    // Total durasi (hari) dari start→end
    var totalDays = 0;
    filtered.forEach(function (r) {
      if (r.startDate && r.endDate) {
        try {
          var s = new Date(r.startDate);
          var e = new Date(r.endDate);
          var d = Math.max(1, Math.round((e - s) / (24 * 3600 * 1000)));
          totalDays += d;
        } catch (err) {}
      }
    });

    // Returns
    var returns = filtered.filter(function (r) { return r.status === 'selesai'; });
    var lateCount = filtered.filter(function (r) { return r.wasLate || r.status === 'terlambat'; }).length;

    // Top items
    var counts = {};
    filtered.forEach(function (r) {
      if (r.itemId) counts[r.itemId] = (counts[r.itemId] || 0) + (Number(r.quantity) || 1);
    });
    var items = getInventory();
    var topItems = Object.keys(counts).map(function (id) {
      var it = items.find(function (i) { return i.id === id; });
      return { item: it, count: counts[id] };
    }).filter(function (x) { return !!x.item; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 8);

    // Revenue per day (untuk chart)
    var revenueByDay = {};
    filtered.forEach(function (r) {
      if (r.status === 'batal') return;
      var d = (r.startDate || '').slice(0, 10);
      if (!d) return;
      revenueByDay[d] = (revenueByDay[d] || 0) + (Number(r.total) || 0);
    });

    return {
      filtered: filtered,
      totalTx: totalTx,
      revenue: revenue,
      totalDays: totalDays,
      returnsCount: returns.length,
      returns: returns,
      lateCount: lateCount,
      topItems: topItems,
      revenueByDay: revenueByDay
    };
  }

  /* ============================================================
     KPI CARDS
     ============================================================ */
  function renderKpis(s) {
    var kpi = function (label, value, meta) {
      return '<div class="reports-kpi">' +
        '<p class="reports-kpi-label">' + esc(label) + '</p>' +
        '<p class="reports-kpi-value">' + esc(String(value)) + '</p>' +
        '<p class="reports-kpi-meta">' + esc(meta || '') + '</p>' +
      '</div>';
    };

    return '<div class="reports-kpi-grid">' +
      kpi('Total Transaksi', s.totalTx, 'transaksi pada periode') +
      kpi('Estimasi Pendapatan', rp(s.revenue), 'termasuk denda keterlambatan') +
      kpi('Total Hari Sewa', s.totalDays + ' hari', 'akumulasi semua transaksi') +
      kpi('Pengembalian Selesai', s.returnsCount, 'transaksi selesai') +
      kpi('Keterlambatan', s.lateCount, 'transaksi lewat jatuh tempo') +
      kpi('Barang Terpopuler', s.topItems.length ? s.topItems[0].item.name : '—', 'paling sering disewa') +
    '</div>';
  }

  /* ============================================================
     CHART
     ============================================================ */
  function renderChartCard() {
    return '' +
      '<div class="card" style="margin-top:14px">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">Tren Estimasi Pendapatan</h3>' +
            '<p class="card-subtitle">Berdasarkan tanggal mulai penyewaan</p>' +
          '</div>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="reports-chart-wrap">' +
            '<canvas id="rt-report-chart"></canvas>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function initChart(stats) {
    var canvas = document.querySelector('#rt-report-chart');
    if (!canvas) return;
    if (typeof global.Chart === 'undefined') {
      var wrap = canvas.parentNode;
      if (wrap) {
        wrap.innerHTML = '<div class="dashboard-chart-fallback"><strong>Grafik tidak tersedia</strong>Library Chart.js gagal dimuat.</div>';
      }
      return;
    }

    if (revenueChart) {
      try { revenueChart.destroy(); } catch (e) {}
      revenueChart = null;
    }

    // Susun data 30 hari terakhir (atau sesuai period)
    var days = period === 'all' ? 30 : parseInt(period, 10);
    var labels = [];
    var values = [];
    var today = new Date();
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(today);
      d.setDate(d.getDate() - i);
      var key = d.toISOString().slice(0, 10);
      labels.push(String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'));
      values.push(stats.revenueByDay[key] || 0);
    }

    try {
      revenueChart = new global.Chart(canvas, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Pendapatan (Rp)',
            data: values,
            backgroundColor: 'rgba(30, 91, 168, 0.7)',
            borderColor: '#1E5BA8',
            borderWidth: 1,
            borderRadius: 4,
            maxBarThickness: 24
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F2A4A',
              titleColor: '#FFB65C',
              bodyColor: '#FFFFFF',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: function (ctx) { return rp(ctx.parsed.y); }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                color: '#64748B',
                font: { size: 11 },
                callback: function (v) {
                  if (v >= 1000000) return (v / 1000000).toFixed(1) + 'jt';
                  if (v >= 1000) return (v / 1000).toFixed(0) + 'rb';
                  return v;
                }
              },
              grid: { color: 'rgba(15, 42, 74, 0.06)' }
            },
            x: {
              ticks: { color: '#64748B', font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
              grid: { display: false }
            }
          }
        }
      });
    } catch (e) {
      console.error('[RentTrack Reports] chart error:', e);
    }
  }

  /* ============================================================
     TABLES
     ============================================================ */
  function renderTopItemsTable(topItems) {
    if (!topItems.length) {
      return '<div class="inv-empty">' +
        '<strong>Belum ada data</strong>' +
        'Belum ada transaksi pada periode ini.' +
      '</div>';
    }
    var rows = topItems.map(function (t, idx) {
      return '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td>' + esc(t.item.name) + '</td>' +
        '<td style="font-family:monospace;font-size:0.78rem;color:#64748B">' + esc(t.item.code || '-') + '</td>' +
        '<td class="num-cell">' + t.count + 'x</td>' +
        '<td class="num-cell">' + rp(t.item.price || 0) + '</td>' +
      '</tr>';
    }).join('');

    return '' +
      '<div class="reports-table-wrap">' +
        '<table class="reports-table">' +
          '<thead><tr>' +
            '<th>#</th>' +
            '<th>Barang</th>' +
            '<th>Kode</th>' +
            '<th style="text-align:right">Frekuensi</th>' +
            '<th style="text-align:right">Harga</th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>';
  }

  function renderReturnsTable(returns) {
    if (!returns.length) {
      return '<div class="inv-empty">' +
        '<strong>Belum ada pengembalian</strong>' +
        'Tidak ada transaksi selesai pada periode ini.' +
      '</div>';
    }
    var rows = returns.slice().sort(function (a, b) {
      return (b.completedAt || b.actualReturnDate || '').localeCompare(a.completedAt || a.actualReturnDate || '');
    }).map(function (r) {
      return '<tr>' +
        '<td style="font-family:monospace;font-size:0.78rem">' + esc(r.code || '-') + '</td>' +
        '<td>' + esc(r.itemName || '-') + '</td>' +
        '<td>' + esc(r.customerName || '-') + '</td>' +
        '<td>' + esc(r.actualReturnDate || r.endDate || '-') + '</td>' +
        '<td class="num-cell">' + rp((r.total || 0) + (r.lateFee || 0)) + '</td>' +
        '<td>' + (r.wasLate ? '<span class="badge badge-danger">Terlambat</span>' : '<span class="badge badge-success">Tepat</span>') + '</td>' +
      '</tr>';
    }).join('');

    return '' +
      '<div class="reports-table-wrap">' +
        '<table class="reports-table">' +
          '<thead><tr>' +
            '<th>Kode</th>' +
            '<th>Barang</th>' +
            '<th>Pelanggan</th>' +
            '<th>Kembali</th>' +
            '<th style="text-align:right">Total</th>' +
            '<th>Status</th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>';
  }

  function renderActivityList() {
    var acts = getActivity().slice(0, 10);
    if (!acts.length) {
      return '<div class="inv-empty" style="border:none;padding:12px 0;background:transparent">' +
        '<span style="color:#64748B;font-size:0.82rem">Belum ada aktivitas tercatat.</span>' +
      '</div>';
    }
    return '<div class="activity-list" style="border:none;box-shadow:none">' +
      acts.map(function (a) {
        return '<div class="activity-row type-' + esc(a.type || 'create') + '">' +
          '<div class="activity-row-icon">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>' +
          '</div>' +
          '<div class="activity-row-body">' +
            '<p class="activity-row-text">' + a.text + '</p>' +
            '<p class="activity-row-meta">' + esc(global.RentTrackApp.timeAgo(a.timestamp)) + '</p>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    _container = container;
    var stats = computeStats(getRentals());

    container.innerHTML = '' +
      '<div class="reports-wrap">' +
        '<div class="reports-filter-bar">' +
          '<select class="form-select" id="rep-period" aria-label="Periode laporan">' +
            '<option value="7"' + (period === '7' ? ' selected' : '') + '>7 Hari Terakhir</option>' +
            '<option value="30"' + (period === '30' ? ' selected' : '') + '>30 Hari Terakhir</option>' +
            '<option value="all"' + (period === 'all' ? ' selected' : '') + '>Semua Data Demo</option>' +
          '</select>' +
          '<span class="inventory-toolbar-count" style="margin-left:auto">' +
            '<strong>' + stats.filtered.length + '</strong> transaksi pada periode' +
          '</span>' +
        '</div>' +
        renderKpis(stats) +
        renderChartCard() +
        '<div class="card">' +
          '<div class="card-header"><h3 class="card-title">Barang Paling Sering Disewa</h3></div>' +
          '<div class="card-body">' + renderTopItemsTable(stats.topItems) + '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-header"><h3 class="card-title">Pengembalian Selesai</h3></div>' +
          '<div class="card-body">' + renderReturnsTable(stats.returns) + '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-header"><h3 class="card-title">Aktivitas Inventaris Terbaru</h3></div>' +
          '<div class="card-body">' + renderActivityList() + '</div>' +
        '</div>' +
      '</div>';

    setTimeout(function () { initChart(stats); }, 80);

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'rep-period') {
          period = e.target.value;
          render(container);
        }
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('reports', {
    render: render
  });

})(window);