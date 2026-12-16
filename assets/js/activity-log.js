/* ============================================================
   RentTrack — Activity Log Module
   Bertanggung jawab atas:
   - Menampilkan semua catatan aktivitas dari storage `activity`
   - Filter berdasarkan tipe
   - Pencarian teks
   - Urutkan terbaru dulu
   - Max 200 entri (di-trim di tiap modul)

   Dependensi: RentTrackApp, RentTrackStorage
   ============================================================ */

(function (global) {
  'use strict';

  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }

  function getActivity() {
    return global.RentTrackStorage.get(K_ACT, []);
  }

  function typeLabel(t) {
    var map = {
      create: 'Tambah',
      update: 'Ubah',
      delete: 'Hapus',
      rental: 'Transaksi',
      return: 'Pengembalian',
      setting: 'Pengaturan'
    };
    return map[t] || 'Aktivitas';
  }

  var TYPE_ICONS = {
    create: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z"/></svg>',
    update: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z"/></svg>',
    delete: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z"/></svg>',
    rental: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14z"/></svg>',
    return: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20 8h-3V4H3v13h2v3h14v-3h2zm-2 6H5V6h13zM8 20v-2h8v2z"/></svg>',
    setting: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19.4 13a7.8 7.8 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2L16.7 6a7.7 7.7 0 0 0-1.7-1l-.3-2.2a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0-.5.5L9.4 5a7.7 7.7 0 0 0-1.7 1L5.4 5.1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L5 11a7.8 7.8 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5a.5.5 0 0 0 .6.2l2.3-.8c.5.4 1.1.7 1.7 1l.3 2.2a.5.5 0 0 0 .5.5h4a.5.5 0 0 0 .5-.5l.3-2.2c.6-.3 1.2-.6 1.7-1l2.3.8a.5.5 0 0 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6zM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5z"/></svg>'
  };

  /* ============================================================
     STATE
     ============================================================ */
  var _container = null;
  var filterType = '';
  var searchQuery = '';

  /* ============================================================
     APPLY FILTERS
     ============================================================ */
  function applyFilters(list) {
    return list.filter(function (a) {
      if (filterType && a.type !== filterType) return false;
      if (searchQuery) {
        var q = searchQuery.toLowerCase();
        var hay = ((a.text || '') + ' ' + (a.type || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  /* ============================================================
     BUILD ROW
     ============================================================ */
  function buildRow(act) {
    var type = act.type || 'create';
    var icon = TYPE_ICONS[type] || TYPE_ICONS.create;
    return '' +
      '<div class="activity-row type-' + type + '">' +
        '<div class="activity-row-icon">' + icon + '</div>' +
        '<div class="activity-row-body">' +
          '<p class="activity-row-text">' + (act.text || '-') + '</p>' +
          '<p class="activity-row-meta">' +
            '<span>' + esc(typeLabel(type)) + '</span>' +
            '<span class="dot">•</span>' +
            '<span>' + esc(global.RentTrackApp.timeAgo(act.timestamp)) + '</span>' +
            '<span class="dot">•</span>' +
            '<span style="font-family:monospace;font-size:0.68rem">' + esc((act.timestamp || '').slice(11, 19)) + '</span>' +
          '</p>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     RE-RENDER LIST
     ============================================================ */
  function reRenderList() {
    if (!_container) return;
    var all = getActivity();
    var filtered = applyFilters(all);
    var sorted = filtered.slice().sort(function (a, b) {
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });

    var wrap = _container.querySelector('#act-list-wrap');
    if (!wrap) return;

    if (!sorted.length) {
      wrap.innerHTML =
        '<div class="inv-empty">' +
          '<strong>' + (all.length === 0 ? 'Belum ada aktivitas' : 'Tidak ditemukan') + '</strong>' +
          (all.length === 0
            ? 'Aktivitas akan tercatat otomatis saat Anda menambah barang, mengedit, atau membuat transaksi.'
            : 'Coba ubah filter atau kata kunci pencarian.') +
        '</div>';
      return;
    }

    wrap.innerHTML = '<div class="activity-list">' + sorted.map(buildRow).join('') + '</div>';
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    _container = container;

    container.innerHTML = '' +
      '<div class="activity-wrap">' +
        '<div class="activity-toolbar">' +
          '<div class="search-bar">' +
            '<span class="search-bar-icon" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
                '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
              '</svg>' +
            '</span>' +
            '<input type="text" class="form-control" id="act-search" placeholder="Cari aktivitas..." value="' + esc(searchQuery) + '">' +
          '</div>' +
          '<select class="form-select" id="act-type-filter" aria-label="Filter tipe aktivitas">' +
            '<option value="">Semua Tipe</option>' +
            '<option value="create"' + (filterType === 'create' ? ' selected' : '') + '>Tambah</option>' +
            '<option value="update"' + (filterType === 'update' ? ' selected' : '') + '>Ubah</option>' +
            '<option value="delete"' + (filterType === 'delete' ? ' selected' : '') + '>Hapus</option>' +
            '<option value="rental"' + (filterType === 'rental' ? ' selected' : '') + '>Transaksi</option>' +
            '<option value="return"' + (filterType === 'return' ? ' selected' : '') + '>Pengembalian</option>' +
            '<option value="setting"' + (filterType === 'setting' ? ' selected' : '') + '>Pengaturan</option>' +
          '</select>' +
          '<span class="inventory-toolbar-count" id="act-count"></span>' +
        '</div>' +
        '<div id="act-list-wrap"></div>' +
      '</div>';

    reRenderList();

    var countEl = container.querySelector('#act-count');
    if (countEl) {
      var all = getActivity();
      countEl.innerHTML = '<strong>' + all.length + '</strong> aktivitas tercatat';
    }

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      container.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'act-search') {
          searchQuery = e.target.value;
          reRenderList();
        }
      });

      container.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'act-type-filter') {
          filterType = e.target.value;
          reRenderList();
        }
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('activity-log', {
    render: render
  });

})(window);