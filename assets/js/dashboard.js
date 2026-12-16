/* ============================================================
   RentTrack — Dashboard Module
   Bertanggung jawab atas:
   - Seed data contoh (inventory, customers, rentals) agar dashboard
     menampilkan data bermakna saat pertama kali dibuka
   - KPI: total barang, tersedia, disewa, kembali hari ini,
     total transaksi, estimasi pendapatan
   - Grafik tren 7 hari (Chart.js)
   - Barang paling sering disewa
   - Aktivitas terbaru
   - Jadwal pengembalian hari ini
   - Empty & fallback states

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackProtection
   ============================================================ */

(function (global) {
  'use strict';

  var K_INV = 'inventory';
  var K_CAT = 'categories';
  var K_RTN = 'rentals';
  var K_CUST = 'customers';
  var K_ACT = 'activity';

  var chartInstance = null;

  /* ============================================================
     STORAGE WRAPPERS
     ============================================================ */
  function ensureInventory() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    if (!cfg) return [];
    return global.RentTrackStorage.ensureSeed(K_INV, function () {
      return cfg.seedItems.slice();
    });
  }

  function ensureCategories() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    if (!cfg) return [];
    return global.RentTrackStorage.ensureSeed(K_CAT, function () {
      return cfg.categories.slice();
    });
  }

  function ensureCustomers() {
    return global.RentTrackStorage.ensureSeed(K_CUST, function () {
      return [
        {
          id: 'cust-demo-1',
          name: 'Budi Santoso',
          phone: '0812-3456-7890',
          address: 'Jakarta Selatan',
          note: 'Pelanggan contoh',
          createdAt: new Date().toISOString()
        },
        {
          id: 'cust-demo-2',
          name: 'Siti Nurhaliza',
          phone: '0812-3456-7891',
          address: 'Bandung',
          note: 'Pelanggan setia',
          createdAt: new Date().toISOString()
        },
        {
          id: 'cust-demo-3',
          name: 'Andi Wijaya',
          phone: '0812-3456-7892',
          address: 'Surabaya',
          note: '',
          createdAt: new Date().toISOString()
        }
      ];
    });
  }

  function ensureRentals() {
    return global.RentTrackStorage.ensureSeed(K_RTN, function () {
      var cfg = global.RentTrackApp.getBusinessConfig();
      var items = cfg ? cfg.seedItems : [];
      if (!items.length) return [];

      var today = new Date();
      function isoDay(delta) {
        var d = new Date(today);
        d.setDate(d.getDate() + delta);
        return d.toISOString().slice(0, 10);
      }

      var samples = [];
      var customers = [
        { id: 'cust-demo-1', name: 'Budi Santoso' },
        { id: 'cust-demo-2', name: 'Siti Nurhaliza' },
        { id: 'cust-demo-3', name: 'Andi Wijaya' }
      ];

      // 1) Transaksi selesai (3 hari lalu)
      if (items[0]) {
        samples.push({
          id: 'rtn-demo-1',
          code: 'TRX-DEMO-001',
          customerId: customers[0].id,
          customerName: customers[0].name,
          itemId: items[0].id,
          itemName: items[0].name,
          quantity: 1,
          startDate: isoDay(-6),
          startTime: '09:00',
          endDate: isoDay(-3),
          endTime: '09:00',
          price: items[0].price,
          priceUnit: items[0].priceUnit || 'hari',
          total: (Number(items[0].price) || 0) * 3,
          deposit: 50000,
          status: 'selesai',
          createdAt: new Date(isoDay(-6) + 'T09:00:00').toISOString(),
          actualReturnTime: new Date(isoDay(-3) + 'T09:15:00').toISOString(),
          notes: 'Contoh simulasi selesai'
        });
      }

      // 2) Transaksi aktif — kembali hari ini
      if (items[1]) {
        samples.push({
          id: 'rtn-demo-2',
          code: 'TRX-DEMO-002',
          customerId: customers[1].id,
          customerName: customers[1].name,
          itemId: items[1].id,
          itemName: items[1].name,
          quantity: 1,
          startDate: isoDay(-1),
          startTime: '10:00',
          endDate: isoDay(0),
          endTime: '16:00',
          price: items[1].price,
          priceUnit: items[1].priceUnit || 'hari',
          total: Number(items[1].price) || 0,
          deposit: 100000,
          status: 'aktif',
          createdAt: new Date(isoDay(-1) + 'T10:00:00').toISOString(),
          notes: 'Pengembalian hari ini'
        });
      }

      // 3) Transaksi aktif — kembali besok
      if (items[2]) {
        samples.push({
          id: 'rtn-demo-3',
          code: 'TRX-DEMO-003',
          customerId: customers[2].id,
          customerName: customers[2].name,
          itemId: items[2].id,
          itemName: items[2].name,
          quantity: 1,
          startDate: isoDay(-2),
          startTime: '14:00',
          endDate: isoDay(1),
          endTime: '14:00',
          price: items[2].price,
          priceUnit: items[2].priceUnit || 'hari',
          total: (Number(items[2].price) || 0) * 3,
          deposit: 75000,
          status: 'aktif',
          createdAt: new Date(isoDay(-2) + 'T14:00:00').toISOString(),
          notes: 'Simulasi aktif'
        });
      }

      return samples;
    });
  }

  function ensureAll() {
    ensureInventory();
    ensureCategories();
    ensureCustomers();
    ensureRentals();
  }

  function getItems() { return global.RentTrackStorage.get(K_INV, []); }
  function getRentals() { return global.RentTrackStorage.get(K_RTN, []); }
  function getCustomers() { return global.RentTrackStorage.get(K_CUST, []); }
  function getActivity() { return global.RentTrackStorage.get(K_ACT, []); }

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) {
    return global.RentTrackApp.escapeHtml(s);
  }

  function rp(n) {
    return global.RentTrackApp.formatRp(n);
  }

  /* ============================================================
     COMPUTE STATS
     ============================================================ */
  function computeStats() {
    var items = getItems();
    var rentals = getRentals();
    var today = global.RentTrackApp.todayWIB();

    var totalUnits = items.reduce(function (s, i) {
      return s + (Number(i.quantity) || 0);
    }, 0);

    var activeRentals = rentals.filter(function (r) {
      return r.status === 'aktif';
    });

    var lateRentals = rentals.filter(function (r) {
      return r.status === 'terlambat';
    });

    var rentedUnits = activeRentals.concat(lateRentals).reduce(function (s, r) {
      return s + (Number(r.quantity) || 1);
    }, 0);

    var availableUnits = Math.max(0, totalUnits - rentedUnits);

    var returnsToday = rentals.filter(function (r) {
      return (r.status === 'aktif' || r.status === 'terlambat') && r.endDate === today;
    });

    var totalTx = rentals.length;

    var estimatedRevenue = rentals
      .filter(function (r) {
        return r.status === 'selesai' || r.status === 'aktif' || r.status === 'terlambat';
      })
      .reduce(function (s, r) {
        return s + (Number(r.total) || 0);
      }, 0);

    // Tren 7 hari terakhir
    var trend = [];
    var now = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now);
      d.setDate(d.getDate() - i);
      var dstr = d.toISOString().slice(0, 10);
      var count = rentals.filter(function (r) {
        return (r.startDate || '').slice(0, 10) === dstr;
      }).length;
      trend.push({ date: dstr, count: count });
    }

    // Top items
    var counts = {};
    rentals.forEach(function (r) {
      if (r.itemId) {
        counts[r.itemId] = (counts[r.itemId] || 0) + (Number(r.quantity) || 1);
      }
    });

    var topItems = Object.keys(counts)
      .map(function (id) {
        var item = items.find(function (x) { return x.id === id; });
        return { item: item, count: counts[id] };
      })
      .filter(function (x) { return !!x.item; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 5);

    return {
      totalUnits: totalUnits,
      availableUnits: availableUnits,
      rentedUnits: rentedUnits,
      activeRentals: activeRentals.length,
      lateRentals: lateRentals.length,
      returnsToday: returnsToday.length,
      returnsTodayList: returnsToday,
      totalTx: totalTx,
      estimatedRevenue: estimatedRevenue,
      trend: trend,
      topItems: topItems,
      customers: getCustomers().length
    };
  }

  /* ============================================================
     RENDER: KPI CARDS
     ============================================================ */
  function kpiCard(label, value, accent, icon, meta) {
    var icons = {
      box: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M20.5 7.3 12 2 3.5 7.3 12 12.6zm-16 1.4v8.6L11 21v-8.6zm7 0v8.6L19 21v-8.6z"/></svg>',
      check: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
      clock: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4 11h-5V7h2v4h3z"/></svg>',
      return: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M20 8h-3V4H3v13h2v3h14v-3h2zm-2 6H5V6h13zM8 20v-2h8v2z"/></svg>',
      doc: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm4 18H6V4h7v5h5z"/></svg>',
      money: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm.3 15.5v.8h-1.2v-.8A5 5 0 0 1 7.6 15l1.5-.9a2.5 2.5 0 0 0 2.5 1.7c1.1 0 1.9-.6 1.9-1.4s-.7-1.3-2.1-1.7c-1.9-.5-3.2-1.1-3.2-2.8A2.9 2.9 0 0 1 11 8.2V7.5h1.2v.7a4 4 0 0 1 2.7 1.4l-1.3 1a2 2 0 0 0-1.8-1c-.9 0-1.6.4-1.6 1.2s.7 1.1 2.1 1.5c1.9.5 3.2 1.2 3.2 3a3 3 0 0 1-2.9 2.9z"/></svg>'
    };
    var iconCls = 'icon-' + (accent === 'navy' ? 'navy'
      : accent === 'green' ? 'green'
      : accent === 'orange' ? 'orange'
      : accent === 'red' ? 'red'
      : accent === 'warn' ? 'warn'
      : 'blue');

    return '' +
      '<div class="kpi-card kpi-accent-' + accent + '">' +
        '<div class="kpi-icon ' + iconCls + '">' + (icons[icon] || icons.box) + '</div>' +
        '<div class="kpi-body">' +
          '<p class="kpi-label">' + esc(label) + '</p>' +
          '<p class="kpi-value">' + esc(String(value)) + '</p>' +
          '<p class="kpi-meta">' + esc(meta) + '</p>' +
        '</div>' +
      '</div>';
  }

  function renderKpiGrid(stats) {
    return '' +
      '<div class="dashboard-kpi-grid">' +
        kpiCard('Total Barang', stats.totalUnits, 'navy', 'box', 'unit inventaris') +
        kpiCard('Tersedia', stats.availableUnits, 'green', 'check', 'siap disewa') +
        kpiCard('Sedang Disewa', stats.rentedUnits, 'orange', 'clock', 'unit berjalan') +
        kpiCard('Kembali Hari Ini', stats.returnsToday, 'blue', 'return', 'jadwal pengembalian') +
        kpiCard('Total Transaksi', stats.totalTx, 'blue', 'doc', 'sepanjang demo') +
        kpiCard('Estimasi Pendapatan', rp(stats.estimatedRevenue), 'navy', 'money', 'dari simulasi') +
      '</div>';
  }

  /* ============================================================
     RENDER: CHART CARD
     ============================================================ */
  function renderChartCard() {
    return '' +
      '<div class="card dashboard-chart-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">Tren Penyewaan 7 Hari Terakhir</h3>' +
            '<p class="card-subtitle">Jumlah transaksi baru per hari</p>' +
          '</div>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="dashboard-chart-wrap">' +
            '<canvas id="rt-dash-chart"></canvas>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function initChart(stats) {
    var wrap = document.querySelector('#rt-dash-chart');
    if (!wrap) return;

    if (typeof global.Chart === 'undefined') {
      var parent = wrap.parentNode;
      if (parent) {
        parent.innerHTML =
          '<div class="dashboard-chart-fallback">' +
            '<strong>Grafik tidak tersedia</strong>' +
            'Library Chart.js gagal dimuat. Data tetap dapat dilihat di kartu ringkasan.' +
          '</div>';
      }
      return;
    }

    if (chartInstance) {
      try { chartInstance.destroy(); } catch (e) {}
      chartInstance = null;
    }

    try {
      chartInstance = new global.Chart(wrap, {
        type: 'line',
        data: {
          labels: stats.trend.map(function (t) {
            var p = t.date.split('-');
            return p[2] + '/' + p[1];
          }),
          datasets: [{
            label: 'Transaksi',
            data: stats.trend.map(function (t) { return t.count; }),
            borderColor: '#1E5BA8',
            backgroundColor: 'rgba(30, 91, 168, 0.12)',
            fill: true,
            tension: 0.35,
            pointRadius: 4,
            pointBackgroundColor: '#FF8A00',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 2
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
                label: function (ctx) {
                  return ctx.parsed.y + ' transaksi';
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                precision: 0,
                color: '#64748B',
                font: { size: 11 }
              },
              grid: { color: 'rgba(15, 42, 74, 0.06)' }
            },
            x: {
              ticks: { color: '#64748B', font: { size: 11 } },
              grid: { display: false }
            }
          }
        }
      });
    } catch (e) {
      console.error('[RentTrack Dashboard] chart error:', e);
      var parentErr = wrap.parentNode;
      if (parentErr) {
        parentErr.innerHTML =
          '<div class="dashboard-chart-fallback">' +
            '<strong>Grafik gagal dimuat</strong>' +
            'Terjadi kesalahan saat menginisialisasi chart.' +
          '</div>';
      }
    }
  }

  /* ============================================================
     RENDER: TOP ITEMS CARD
     ============================================================ */
  function renderTopItemsCard(stats) {
    var html;
    if (!stats.topItems.length) {
      html = '<div class="empty-state" style="padding:20px">' +
        '<p class="empty-state-desc">Belum ada barang yang sering disewa. Buat transaksi di menu Transaksi Penyewaan untuk melihat statistik.</p>' +
        '</div>';
    } else {
      html = '<div class="dashboard-top-list">';
      stats.topItems.forEach(function (t, idx) {
        var item = t.item;
        var img = item.image || global.RentTrackProtection.getFallbackImage();
        html += '' +
          '<div class="dashboard-top-item">' +
            '<div class="dashboard-top-rank">' + (idx + 1) + '</div>' +
            '<img class="dashboard-top-thumb" src="' + esc(img) + '" alt="' + esc(item.name) + '" loading="lazy" ' +
            'onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
            '<div class="dashboard-top-body">' +
              '<p class="dashboard-top-name">' + esc(item.name) + '</p>' +
              '<p class="dashboard-top-meta">' + esc(item.code || '-') + '</p>' +
            '</div>' +
            '<span class="dashboard-top-count">' + t.count + 'x</span>' +
          '</div>';
      });
      html += '</div>';
    }
    return '' +
      '<div class="card">' +
        '<div class="card-header">' +
          '<h3 class="card-title">Barang Paling Sering Disewa</h3>' +
        '</div>' +
        '<div class="card-body">' + html + '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER: ACTIVITY CARD
     ============================================================ */
  function renderActivityCard() {
    var acts = getActivity().slice(0, 8);
    var html;
    if (!acts.length) {
      html = '<div class="empty-state" style="padding:20px">' +
        '<p class="empty-state-desc">Belum ada aktivitas tercatat. Aktivitas akan muncul saat Anda menambah barang, mengedit, atau membuat transaksi.</p>' +
        '</div>';
    } else {
      html = '<div class="dashboard-activity-list">';
      acts.forEach(function (a) {
        var typeCls = 'type-' + (a.type || 'create');
        html += '' +
          '<div class="dashboard-activity-item">' +
            '<div class="dashboard-activity-icon ' + typeCls + '">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>' +
            '</div>' +
            '<div class="dashboard-activity-body">' +
              '<p class="dashboard-activity-text">' + a.text + '</p>' +
              '<p class="dashboard-activity-time">' + esc(global.RentTrackApp.timeAgo(a.timestamp)) + '</p>' +
            '</div>' +
          '</div>';
      });
      html += '</div>';
    }
    return '' +
      '<div class="card">' +
        '<div class="card-header">' +
          '<h3 class="card-title">Aktivitas Terbaru</h3>' +
        '</div>' +
        '<div class="card-body">' + html + '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER: RETURNS TODAY CARD
     ============================================================ */
  function renderReturnsCard(stats) {
    var html;
    if (!stats.returnsTodayList.length) {
      html = '<div class="empty-state" style="padding:20px">' +
        '<p class="empty-state-desc">Tidak ada pengembalian yang dijadwalkan hari ini.</p>' +
        '</div>';
    } else {
      html = '<div class="dashboard-returns-list">';
      stats.returnsTodayList.forEach(function (r) {
        var isLate = r.status === 'terlambat';
        html += '' +
          '<div class="dashboard-return-item' + (isLate ? ' is-late' : '') + '">' +
            '<div class="dashboard-return-time">' + esc(r.endTime || '--:--') + '</div>' +
            '<div class="dashboard-return-body">' +
              '<p class="dashboard-return-title">' + esc(r.itemName || 'Barang') + '</p>' +
              '<p class="dashboard-return-meta">' + esc(r.customerName || '-') + ' • ' + esc(r.code || '') + '</p>' +
            '</div>' +
          '</div>';
      });
      html += '</div>';
    }
    return '' +
      '<div class="card">' +
        '<div class="card-header">' +
          '<h3 class="card-title">Jadwal Pengembalian Hari Ini</h3>' +
        '</div>' +
        '<div class="card-body">' + html + '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER: GREETING BAR
     ============================================================ */
  function renderGreeting(stats) {
    var today = global.RentTrackStorage.formatDateID(new Date(), {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    var cfg = global.RentTrackApp.getBusinessConfig();
    var name = cfg ? cfg.name : 'Rental';
    return '' +
      '<div class="dashboard-greeting">' +
        '<div class="dashboard-greeting-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>' +
        '</div>' +
        '<div class="dashboard-greeting-text">' +
          'Selamat datang di <strong>' + esc(name) + '</strong>. ' +
          'Ada <strong>' + stats.activeRentals + '</strong> transaksi aktif dan ' +
          '<strong>' + stats.returnsToday + '</strong> pengembalian hari ini.' +
        '</div>' +
        '<span class="dashboard-date-chip">' + esc(today) + '</span>' +
      '</div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container, ctx) {
    ensureAll();
    var stats = computeStats();

    container.innerHTML = '' +
      '<div class="dashboard-wrap">' +
        renderGreeting(stats) +
        renderKpiGrid(stats) +
        '<div class="dashboard-grid">' +
          renderChartCard() +
          renderReturnsCard(stats) +
          renderTopItemsCard(stats) +
          renderActivityCard() +
        '</div>' +
      '</div>';

    // Chart diinisialisasi setelah DOM siap
    setTimeout(function () { initChart(stats); }, 60);
  }

  /* ============================================================
     REGISTRASI MODUL
     ============================================================ */
  global.RentTrackApp.registerModule('dashboard', {
    seed: function () { ensureAll(); },
    render: render
  });

})(window);