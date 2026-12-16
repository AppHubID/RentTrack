/* ============================================================
   RentTrack — Reminders Module
   Bertanggung jawab atas:
   - Ringkasan pengingat simulasi (tidak mengirim notifikasi nyata)
   - Section: Sewa akan datang (dipesan), Kembali hari ini,
     Terlambat, Perawatan jatuh tempo
   - Pilih rental/maintenance → link ke modul terkait

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals,
               RentTrackMaintenance
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_MAINT = 'maintenance';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }

  function getRentals() {
    if (global.RentTrackRentals) return global.RentTrackRentals.getRentals();
    return global.RentTrackStorage.get(K_RTN, []);
  }

  function getMaintenance() {
    if (global.RentTrackMaintenance) return global.RentTrackMaintenance.getList();
    return global.RentTrackStorage.get(K_MAINT, []);
  }

  function getEffective(r) {
    if (global.RentTrackRentals && global.RentTrackRentals.getEffectiveStatus) {
      return global.RentTrackRentals.getEffectiveStatus(r);
    }
    return r.status || 'aktif';
  }

  function getMaintEffective(rec) {
    if (global.RentTrackMaintenance && global.RentTrackMaintenance.getEffectiveStatus) {
      return global.RentTrackMaintenance.getEffectiveStatus(rec);
    }
    return rec.status || 'scheduled';
  }

  function todayWIB() { return global.RentTrackApp.todayWIB(); }

  /* ============================================================
     BUILD LISTS
     ============================================================ */
  function buildUpcomingRentals() {
    var today = todayWIB();
    var rentals = getRentals().filter(function (r) {
      return getEffective(r) === 'dipesan' && r.startDate && r.startDate >= today;
    });
    rentals.sort(function (a, b) { return (a.startDate || '').localeCompare(b.startDate || ''); });
    return rentals;
  }

  function buildReturnsToday() {
    var today = todayWIB();
    return getRentals().filter(function (r) {
      var eff = getEffective(r);
      return (eff === 'aktif') && r.endDate === today;
    });
  }

  function buildOverdue() {
    return getRentals().filter(function (r) {
      return getEffective(r) === 'terlambat';
    });
  }

  function buildMaintenanceDue() {
    var today = todayWIB();
    return getMaintenance().filter(function (m) {
      var eff = getMaintEffective(m);
      return eff === 'overdue' || (eff === 'scheduled' && m.scheduledDate <= today);
    });
  }

  /* ============================================================
     BUILD ROWS
     ============================================================ */
  function rentalRow(r, type) {
    var iconCls = 'rm-' + type;
    var time = type === 'return' ? r.endTime : r.startTime;
    var date = type === 'return' ? r.endDate : r.startDate;
    var label = type === 'return' ? 'Kembali' : 'Disewa';
    var iconSvg = type === 'return'
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20 8h-3V4H3v13h2v3h14v-3h2zm-2 6H5V6h13zM8 20v-2h8v2z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14z"/></svg>';

    return '' +
      '<div class="reminder-row ' + iconCls + '" data-rental-id="' + esc(r.id) + '">' +
        '<div class="reminder-row-icon">' + iconSvg + '</div>' +
        '<div class="reminder-row-body">' +
          '<p class="reminder-row-title">' + esc(r.itemName || 'Barang') +
            (r.quantity > 1 ? ' ×' + r.quantity : '') +
          '</p>' +
          '<p class="reminder-row-meta">' +
            esc(r.customerName || '-') + ' • ' + esc(r.code || '-') +
          '</p>' +
        '</div>' +
        '<span class="reminder-row-time">' + esc(date || '-') + ' ' + esc(time || '') + '</span>' +
      '</div>';
  }

  function maintenanceRow(rec) {
    var eff = getMaintEffective(rec);
    var iconSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>';
    var iconCls = eff === 'overdue' ? 'rm-late' : 'rm-maint';

    return '' +
      '<div class="reminder-row ' + iconCls + '" data-maint-id="' + esc(rec.id) + '">' +
        '<div class="reminder-row-icon">' + iconSvg + '</div>' +
        '<div class="reminder-row-body">' +
          '<p class="reminder-row-title">' + esc(rec.title || 'Perawatan') + '</p>' +
          '<p class="reminder-row-meta">' +
            esc(rec.itemName || 'Barang') +
            (rec.technician ? ' • ' + esc(rec.technician) : '') +
          '</p>' +
        '</div>' +
        '<span class="reminder-row-time">' + esc(rec.scheduledDate || '-') + '</span>' +
      '</div>';
  }

  /* ============================================================
     BUILD SECTION
     ============================================================ */
  function buildSection(title, count, iconColor, rowsHtml, emptyText) {
    var countHtml = count > 0
      ? '<span class="reminders-section-title-count">' + count + '</span>'
      : '';

    var content = rowsHtml
      ? rowsHtml
      : '<div class="inv-empty" style="border:none;padding:16px 0;background:transparent;text-align:left">' +
          '<span style="color:#64748B;font-size:0.82rem">' + esc(emptyText) + '</span>' +
        '</div>';

    return '' +
      '<div class="reminders-section">' +
        '<h3 class="reminders-section-title">' +
          '<span class="reminder-row-icon" style="width:26px;height:26px;background:' + iconColor + ';color:#fff;border:none"></span>' +
          esc(title) + ' ' + countHtml +
        '</h3>' +
        '<div class="reminders-list">' + content + '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    var upcoming = buildUpcomingRentals();
    var returns = buildReturnsToday();
    var overdue = buildOverdue();
    var maintDue = buildMaintenanceDue();

    var upcomingHtml = upcoming.length
      ? upcoming.map(function (r) { return rentalRow(r, 'rent'); }).join('')
      : '';

    var returnsHtml = returns.length
      ? returns.map(function (r) { return rentalRow(r, 'return'); }).join('')
      : '';

    var overdueHtml = overdue.length
      ? overdue.map(function (r) { return rentalRow(r, 'late'); }).join('')
      : '';

    var maintHtml = maintDue.length
      ? maintDue.map(maintenanceRow).join('')
      : '';

    container.innerHTML = '' +
      '<div class="reminders-wrap">' +
        '<div class="dashboard-demo-banner">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.9V4a1 1 0 0 0-2 0v1.1A6 6 0 0 0 6 11v5l-2 2v1h16v-1z"/></svg>' +
          '<div><strong>Pengingat Simulasi.</strong> Daftar ini hanya tampilan internal — RentTrack tidak mengirim WhatsApp, email, atau notifikasi nyata. Semua data demo akan direset 00.00 WIB.</div>' +
        '</div>' +
        buildSection('Terlambat', overdue.length, '#DC2626', overdueHtml, 'Tidak ada barang yang terlambat kembali.') +
        buildSection('Kembali Hari Ini', returns.length, '#16A34A', returnsHtml, 'Tidak ada pengembalian yang dijadwalkan hari ini.') +
        buildSection('Sewa Akan Datang', upcoming.length, '#FF8A00', upcomingHtml, 'Tidak ada penyewaan terjadwal dalam waktu dekat.') +
        buildSection('Perawatan Jatuh Tempo', maintDue.length, '#D97706', maintHtml, 'Tidak ada perawatan yang perlu segera dilakukan.') +
      '</div>';

    // Event klik → navigate ke modul terkait
    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('click', function (e) {
        var rr = e.target.closest('[data-rental-id]');
        if (rr) {
          var r = getRentals().find(function (x) { return x.id === rr.getAttribute('data-rental-id'); });
          if (r) {
            var eff = getEffective(r);
            if (eff === 'terlambat' || eff === 'aktif') {
              global.RentTrackApp.goToPage('returns');
            } else {
              global.RentTrackApp.goToPage('rentals');
            }
          }
          return;
        }
        var mr = e.target.closest('[data-maint-id]');
        if (mr) {
          global.RentTrackApp.goToPage('maintenance');
        }
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('reminders', {
    render: render
  });

})(window);