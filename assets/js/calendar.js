/* ============================================================
   RentTrack — Calendar Module
   Bertanggung jawab atas:
   - Tampilan Bulanan, Mingguan, Harian
   - Navigasi prev / next / hari ini
   - Event: penyewaan (rental start/end)
   - Konflik jadwal (deteksi overlap)
   - Detail event saat diklik
   - Legend

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackRentals
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';

  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var DAYS_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  var DAYS_FULL = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  /* ============================================================
     STATE
     ============================================================ */
  var viewMode = 'month'; // 'month' | 'week' | 'day'
  var currentDate = new Date();
  var _container = null;

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }

  function getRentals() {
    if (global.RentTrackRentals && global.RentTrackRentals.getRentals) {
      return global.RentTrackRentals.getRentals();
    }
    return global.RentTrackStorage.get(K_RTN, []);
  }

  function toDate(str) {
    if (!str) return null;
    try {
      var parts = str.slice(0, 10).split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    } catch (e) { return null; }
  }

  function fmtISO(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + dd;
  }

  function todayISO() {
    return global.RentTrackApp.todayWIB();
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }

  /* ============================================================
     EVENT COLLECTION
     Untuk setiap rental: buat event "rent" (start) dan
     "return" (end). Rental dengan tanggal sama = event ganda.
     ============================================================ */
  function collectEvents() {
    var rentals = getRentals();
    var events = [];

    rentals.forEach(function (r) {
      if (r.status === 'batal') return;
      var eff = global.RentTrackRentals
        ? global.RentTrackRentals.getEffectiveStatus(r)
        : (r.status || 'aktif');

      if (r.startDate) {
        events.push({
          date: r.startDate,
          type: eff === 'terlambat' ? 'conflict' : 'rent',
          label: 'Sewa: ' + (r.itemName || 'Barang'),
          meta: (r.customerName || '-') + ' • ' + (r.code || ''),
          rental: r,
          eff: eff
        });
      }
      if (r.endDate) {
        events.push({
          date: r.endDate,
          type: eff === 'terlambat' ? 'conflict' : 'return',
          label: 'Kembali: ' + (r.itemName || 'Barang'),
          meta: (r.customerName || '-') + ' • ' + (r.code || ''),
          rental: r,
          eff: eff
        });
      }
    });

    return events;
  }

  function eventsForDate(iso) {
    return collectEvents().filter(function (e) { return e.date === iso; });
  }

  /* ============================================================
     WEEK CALCULATION
     ============================================================ */
  function startOfWeek(date) {
    var d = new Date(date);
    var day = d.getDay(); // 0 = Min, 1 = Sen
    var diff = day === 0 ? 6 : day - 1; // Senin = awal pekan
    d.setDate(d.getDate() - diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /* ============================================================
     MONTH VIEW
     ============================================================ */
  function renderMonth() {
    var year = currentDate.getFullYear();
    var month = currentDate.getMonth();
    var firstDay = new Date(year, month, 1);
    var startDay = startOfWeek(firstDay);
    var today = new Date();

    var days = [];
    var cursor = new Date(startDay);
    for (var i = 0; i < 42; i++) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    var daysHtml = days.map(function (d) {
      var iso = fmtISO(d);
      var isOtherMonth = d.getMonth() !== month;
      var isToday = sameDay(d, today);
      var events = eventsForDate(iso);
      var hasConflict = events.some(function (e) { return e.type === 'conflict'; });

      var cls = 'calendar-day';
      if (isOtherMonth) cls += ' is-other-month';
      if (isToday) cls += ' is-today';
      if (hasConflict) cls += ' has-conflict';

      var visible = events.slice(0, 3);
      var rest = events.length - visible.length;

      var eventsHtml = visible.map(function (e) {
        return '<div class="calendar-event event-' + e.type + '" data-event-date="' + iso + '">' +
          '<span class="calendar-event-dot"></span>' +
          '<span>' + esc(e.label) + '</span>' +
        '</div>';
      }).join('');

      var moreHtml = rest > 0
        ? '<div class="calendar-more" data-day-click="' + iso + '">+' + rest + ' lagi</div>'
        : '';

      return '' +
        '<div class="' + cls + '" data-day="' + iso + '">' +
          '<div class="calendar-day-number">' + d.getDate() + '</div>' +
          '<div class="calendar-day-events">' + eventsHtml + moreHtml + '</div>' +
        '</div>';
    }).join('');

    return '' +
      '<div class="calendar-month">' +
        '<div class="calendar-weekdays">' +
          DAYS_SHORT.map(function (d) {
            return '<div class="calendar-weekday">' +
              '<span class="calendar-weekday-full">' + d + '</span>' +
              '<span class="calendar-weekday-short">' + d + '</span>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="calendar-days">' + daysHtml + '</div>' +
      '</div>';
  }

  /* ============================================================
     WEEK VIEW
     ============================================================ */
  function renderWeek() {
    var start = startOfWeek(currentDate);
    var today = new Date();
    var days = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date(start);
      d.setDate(d.getDate() + i);
      days.push(d);
    }

    var headerHtml = '<div class="calendar-week-header">' +
      '<div class="calendar-week-header-cell">Jam</div>' +
      days.map(function (d) {
        var isToday = sameDay(d, today);
        return '<div class="calendar-week-header-cell' + (isToday ? ' is-today' : '') + '">' +
          DAYS_SHORT[d.getDay() === 0 ? 6 : d.getDay() - 1] +
          '<div class="week-day-num">' + d.getDate() + '</div>' +
        '</div>';
      }).join('') +
    '</div>';

    // Kumpulkan events per hari (hanya start/end — ditampilkan di baris atas)
    var eventsByDay = {};
    days.forEach(function (d) {
      var iso = fmtISO(d);
      eventsByDay[iso] = eventsForDate(iso);
    });

    var slots = [];
    for (var h = 0; h < 24; h++) {
      slots.push({ hour: h, label: String(h).padStart(2, '0') + ':00' });
    }

    var timeColHtml = slots.map(function (s) {
      return '<div class="calendar-week-time-slot">' + s.label + '</div>';
    }).join('');

    // Untuk minggu, kita tampilkan events dalam blok per hari
    var daysHtml = days.map(function (d) {
      var iso = fmtISO(d);
      var evts = eventsByDay[iso] || [];

      var cellHtml = slots.map(function (s) {
        return '<div class="calendar-week-cell" data-day="' + iso + '" data-hour="' + s.hour + '"></div>';
      }).join('');

      var eventsHtml = evts.map(function (e, idx) {
        // Posisi: mulai jam 9, tinggi 1 jam per event (simulasi)
        var top = (9 + idx) * 56;
        return '<div class="calendar-week-event event-' + e.type + '" ' +
          'style="top:' + top + 'px;height:50px" ' +
          'data-event-date="' + iso + '">' +
          esc(e.label) +
        '</div>';
      }).join('');

      return '<div class="calendar-week-col" data-day="' + iso + '">' +
        cellHtml + eventsHtml +
      '</div>';
    }).join('');

    return '' +
      '<div class="calendar-week" style="overflow-x:auto">' +
        '<div class="calendar-week-inner" style="min-width:820px">' +
          headerHtml +
          '<div class="calendar-week-body">' +
            '<div class="calendar-week-time-col">' + timeColHtml + '</div>' +
            daysHtml +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     DAY VIEW
     ============================================================ */
  function renderDay() {
    var iso = fmtISO(currentDate);
    var events = eventsForDate(iso);
    var dayName = DAYS_FULL[currentDate.getDay() === 0 ? 6 : currentDate.getDay() - 1];
    var dateLabel = dayName + ', ' + currentDate.getDate() + ' ' +
      MONTHS[currentDate.getMonth()] + ' ' + currentDate.getFullYear();

    var listHtml;
    if (!events.length) {
      listHtml = '<div class="calendar-empty">' +
        'Tidak ada jadwal penyewaan atau pengembalian pada tanggal ini.' +
      '</div>';
    } else {
      listHtml = events.map(function (e) {
        var time = e.rental.startTime || e.rental.endTime || '09:00';
        var isReturn = e.type === 'return' || e.type === 'conflict';
        var cls = isReturn ? ' is-return' : '';
        if (e.type === 'conflict') cls = ' is-conflict';

        return '' +
          '<div class="calendar-day-event-row' + cls + '" data-event-date="' + iso + '">' +
            '<div class="calendar-day-event-time">' + esc(time) + '</div>' +
            '<div class="calendar-day-event-body">' +
              '<p class="calendar-day-event-title">' + esc(e.label) + '</p>' +
              '<p class="calendar-day-event-meta">' + esc(e.meta) + '</p>' +
            '</div>' +
          '</div>';
      }).join('');
    }

    return '' +
      '<div class="calendar-day-view">' +
        '<div class="calendar-day-view-header">' +
          '<div>' +
            '<h3 class="calendar-day-view-title">' + esc(dateLabel) + '</h3>' +
            '<p class="calendar-day-view-sub">' + events.length + ' jadwal</p>' +
          '</div>' +
        '</div>' +
        '<div class="calendar-day-view-list">' + listHtml + '</div>' +
      '</div>';
  }

  /* ============================================================
     DETAIL MODAL
     ============================================================ */
  function openEventDetail(iso) {
    var events = eventsForDate(iso);
    if (!events.length) return;

    var d = toDate(iso);
    var dayName = DAYS_FULL[d.getDay() === 0 ? 6 : d.getDay() - 1];
    var title = dayName + ', ' + d.getDate() + ' ' +
      MONTHS[d.getMonth()] + ' ' + d.getFullYear();

    var body = '<div class="calendar-day-view-list">' +
      events.map(function (e) {
        var r = e.rental;
        var isReturn = e.type === 'return' || e.type === 'conflict';
        var cls = isReturn ? ' is-return' : '';
        if (e.type === 'conflict') cls = ' is-conflict';
        var time = e.type === 'rent'
          ? (r.startTime || '09:00')
          : (r.endTime || '09:00');

        return '' +
          '<div class="calendar-day-event-row' + cls + '">' +
            '<div class="calendar-day-event-time">' + esc(time) + '</div>' +
            '<div class="calendar-day-event-body">' +
              '<p class="calendar-day-event-title">' + esc(e.label) + '</p>' +
              '<p class="calendar-day-event-meta">' +
                'Kode: ' + esc(r.code || '-') + '<br>' +
                'Pelanggan: ' + esc(r.customerName || '-') + '<br>' +
                'Status: ' + esc(e.eff || '-') +
              '</p>' +
            '</div>' +
          '</div>';
      }).join('') +
    '</div>';

    global.RentTrackApp.openModal({
      title: title,
      subtitle: events.length + ' jadwal',
      body: body,
      buttons: [{ label: 'Tutup', variant: 'ghost' }]
    });
  }

  /* ============================================================
     TITLE & NAVIGATION
     ============================================================ */
  function titleText() {
    var d = currentDate;
    if (viewMode === 'day') {
      return DAYS_FULL[d.getDay() === 0 ? 6 : d.getDay() - 1] + ', ' +
        d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    }
    if (viewMode === 'week') {
      var start = startOfWeek(d);
      var end = new Date(start);
      end.setDate(end.getDate() + 6);
      return start.getDate() + ' ' + MONTHS[start.getMonth()].slice(0, 3) + ' – ' +
        end.getDate() + ' ' + MONTHS[end.getMonth()].slice(0, 3) + ' ' + end.getFullYear();
    }
    // month
    return MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  function goPrev() {
    if (viewMode === 'day') currentDate.setDate(currentDate.getDate() - 1);
    else if (viewMode === 'week') currentDate.setDate(currentDate.getDate() - 7);
    else currentDate.setMonth(currentDate.getMonth() - 1);
    refresh();
  }

  function goNext() {
    if (viewMode === 'day') currentDate.setDate(currentDate.getDate() + 1);
    else if (viewMode === 'week') currentDate.setDate(currentDate.getDate() + 7);
    else currentDate.setMonth(currentDate.getMonth() + 1);
    refresh();
  }

  function goToday() {
    currentDate = new Date();
    refresh();
  }

  /* ============================================================
     REFRESH
     ============================================================ */
  function refresh() {
    if (!_container) return;
    var titleEl = _container.querySelector('#cal-title');
    if (titleEl) titleEl.textContent = titleText();

    var wrap = _container.querySelector('#cal-view-wrap');
    if (!wrap) return;

    if (viewMode === 'month') wrap.innerHTML = renderMonth();
    else if (viewMode === 'week') wrap.innerHTML = renderWeek();
    else wrap.innerHTML = renderDay();
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    _container = container;
    currentDate = new Date();

    container.innerHTML = '' +
      '<div class="calendar-wrap">' +
        '<div class="calendar-toolbar">' +
          '<div class="calendar-nav">' +
            '<button type="button" class="calendar-nav-btn" id="cal-prev" aria-label="Sebelumnya">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z"/></svg>' +
            '</button>' +
            '<h3 class="calendar-title" id="cal-title">' + esc(titleText()) + '</h3>' +
            '<button type="button" class="calendar-nav-btn" id="cal-next" aria-label="Berikutnya">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4L13.2 12z"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="calendar-view-switch" role="tablist">' +
            '<button type="button" class="calendar-view-btn is-active" data-view="month">Bulan</button>' +
            '<button type="button" class="calendar-view-btn" data-view="week">Minggu</button>' +
            '<button type="button" class="calendar-view-btn" data-view="day">Hari</button>' +
          '</div>' +
          '<button type="button" class="calendar-today-btn" id="cal-today">Hari Ini</button>' +
        '</div>' +
        '<div class="calendar-legend">' +
          '<span class="calendar-legend-item"><span class="calendar-legend-dot rent"></span>Penyewaan</span>' +
          '<span class="calendar-legend-item"><span class="calendar-legend-dot return"></span>Pengembalian</span>' +
          '<span class="calendar-legend-item"><span class="calendar-legend-dot conflict"></span>Terlambat</span>' +
          '<span class="calendar-legend-item"><span class="calendar-legend-dot today"></span>Hari Ini</span>' +
        '</div>' +
        '<div id="cal-view-wrap"></div>' +
      '</div>';

    refresh();

    // Bind events (delegasi sekali)
    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      container.addEventListener('click', function (e) {
        var t = e.target;

        // Nav
        if (t.closest('#cal-prev')) { goPrev(); return; }
        if (t.closest('#cal-next')) { goNext(); return; }
        if (t.closest('#cal-today')) { goToday(); return; }

        // View switch
        var vb = t.closest('.calendar-view-btn');
        if (vb) {
          var v = vb.getAttribute('data-view');
          if (v && v !== viewMode) {
            viewMode = v;
            container.querySelectorAll('.calendar-view-btn').forEach(function (b) {
              b.classList.toggle('is-active', b.getAttribute('data-view') === viewMode);
            });
            refresh();
          }
          return;
        }

        // Klik event / day
        var evtEl = t.closest('[data-event-date]');
        if (evtEl) {
          openEventDetail(evtEl.getAttribute('data-event-date'));
          return;
        }
        var dayEl = t.closest('[data-day-click]');
        if (dayEl) {
          openEventDetail(dayEl.getAttribute('data-day-click'));
          return;
        }
        var dayCell = t.closest('.calendar-day');
        if (dayCell) {
          var iso = dayCell.getAttribute('data-day');
          if (iso) {
            currentDate = toDate(iso);
            viewMode = 'day';
            container.querySelectorAll('.calendar-view-btn').forEach(function (b) {
              b.classList.toggle('is-active', b.getAttribute('data-view') === 'day');
            });
            refresh();
          }
        }
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('calendar', {
    render: render
  });

})(window);