/* ============================================================
   RentTrack — Inventory Module
   Bertanggung jawab atas:
   - Daftar barang (kartu) dengan pencarian & filter
   - Tambah / Edit / Hapus barang
   - Modal form lengkap
   - Log aktivitas (create/update/delete)
   - Ekspor helper getItems/saveItems untuk modul lain

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackProtection
   ============================================================ */

(function (global) {
  'use strict';

  var K_INV = 'inventory';
  var K_CAT = 'categories';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) {
    return global.RentTrackApp.escapeHtml(s);
  }

  function rp(n) {
    return global.RentTrackApp.formatRp(n);
  }

  function logActivity(type, text) {
    var list = global.RentTrackStorage.get(K_ACT, []);
    list.unshift({
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      type: type,
      text: text,
      timestamp: new Date().toISOString()
    });
    if (list.length > 200) list = list.slice(0, 200);
    global.RentTrackStorage.set(K_ACT, list);
  }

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

  function getItems() {
    return global.RentTrackStorage.get(K_INV, []);
  }

  function saveItems(items) {
    global.RentTrackStorage.set(K_INV, items);
  }

  function getCategories() {
    return global.RentTrackStorage.get(K_CAT, []);
  }

  /* ============================================================
     STATE
     ============================================================ */
  var filterState = { search: '', categoryId: '', status: '' };
  var _container = null;

  /* ============================================================
     BUILD CARD
     ============================================================ */
  var STATUS_LABELS = {
    available: 'Tersedia',
    booked: 'Dipesan',
    rented: 'Disewa',
    inspection: 'Pemeriksaan',
    maintenance: 'Perawatan',
    unavailable: 'Tidak Tersedia'
  };

  function condLabel(c) {
    if (c === 'fair') return 'Cukup';
    if (c === 'damaged') return 'Rusak';
    return 'Baik';
  }

  function condClass(c) {
    if (c === 'fair') return 'cond-fair';
    if (c === 'damaged') return 'cond-damaged';
    return 'cond-good';
  }

  function buildCard(item, categories) {
    var cat = categories.find(function (c) { return c.id === item.categoryId; });
    var catName = cat ? cat.name : (item.categoryId || 'Umum');
    var status = item.status || 'available';
    var statusLabel = STATUS_LABELS[status] || 'Tersedia';
    var img = item.image || global.RentTrackProtection.getFallbackImage();

    var brandLine = '';
    if (item.brand || item.model) {
      brandLine = esc(item.brand || '') +
        (item.brand && item.model ? ' <span class="dot">•</span> ' : '') +
        esc(item.model || '');
    }

    return '' +
      '<div class="inv-card" data-id="' + esc(item.id) + '">' +
        '<div class="inv-card-media">' +
          '<img src="' + esc(img) + '" alt="' + esc(item.name) + '" loading="lazy" ' +
          'onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
          '<span class="inv-card-status status-' + status + '">' + statusLabel + '</span>' +
          '<span class="inv-card-code">' + esc(item.code || '—') + '</span>' +
        '</div>' +
        '<div class="inv-card-body">' +
          '<h3 class="inv-card-title">' + esc(item.name) + '</h3>' +
          (brandLine ? '<p class="inv-card-brand">' + brandLine + '</p>' : '') +
          '<span class="inv-card-cat">' + esc(catName) + '</span>' +
          '<p class="inv-card-desc">' + esc(item.description || 'Tanpa deskripsi.') + '</p>' +
          '<div class="inv-card-price-row">' +
            '<span class="inv-card-price">' + rp(item.price || 0) + '</span>' +
            '<span class="inv-card-price-unit">/ ' + esc(item.priceUnit || 'hari') + '</span>' +
          '</div>' +
          '<div class="inv-card-meta-row">' +
            '<span class="inv-card-meta-item">Stok <strong>' + (Number(item.quantity) || 0) + '</strong></span>' +
            '<span class="inv-card-condition ' + condClass(item.condition) + '">' + condLabel(item.condition) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="inv-card-actions">' +
          '<button type="button" class="btn-outline btn-sm" data-action="edit" data-id="' + esc(item.id) + '">Edit</button>' +
          '<button type="button" class="btn-ghost btn-sm" data-action="qr" data-id="' + esc(item.id) + '">QR</button>' +
          '<button type="button" class="btn-danger btn-sm" data-action="delete" data-id="' + esc(item.id) + '">Hapus</button>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     FILTER LOGIC
     ============================================================ */
  function applyFilters(items) {
    return items.filter(function (it) {
      if (filterState.categoryId && it.categoryId !== filterState.categoryId) return false;
      if (filterState.status) {
        var s = it.status || 'available';
        if (s !== filterState.status) return false;
      }
      if (filterState.search) {
        var q = filterState.search.toLowerCase();
        var hay = [
          it.name || '',
          it.brand || '',
          it.model || '',
          it.code || ''
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  /* ============================================================
     TOOLBAR HTML
     ============================================================ */
  function renderToolbar(categories) {
    var catOpts = '<option value="">Semua Kategori</option>' +
      categories.map(function (c) {
        return '<option value="' + esc(c.id) + '"' +
          (filterState.categoryId === c.id ? ' selected' : '') + '>' +
          esc(c.name) + '</option>';
      }).join('');

    var statusOpts = [
      { v: '', l: 'Semua Status' },
      { v: 'available', l: 'Tersedia' },
      { v: 'booked', l: 'Dipesan' },
      { v: 'rented', l: 'Disewa' },
      { v: 'inspection', l: 'Pemeriksaan' },
      { v: 'maintenance', l: 'Perawatan' },
      { v: 'unavailable', l: 'Tidak Tersedia' }
    ].map(function (o) {
      return '<option value="' + esc(o.v) + '"' +
        (filterState.status === o.v ? ' selected' : '') + '>' +
        esc(o.l) + '</option>';
    }).join('');

    return '' +
      '<div class="inventory-toolbar">' +
        '<div class="search-bar">' +
          '<span class="search-bar-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
            '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
            '</svg>' +
          '</span>' +
          '<input type="text" class="form-control" id="inv-search" placeholder="Cari nama, merek, kode..." value="' + esc(filterState.search) + '">' +
        '</div>' +
        '<select class="form-select" id="inv-cat-filter" aria-label="Filter kategori">' + catOpts + '</select>' +
        '<select class="form-select" id="inv-status-filter" aria-label="Filter status">' + statusOpts + '</select>' +
        '<span class="inventory-toolbar-count" id="inv-count">-</span>' +
      '</div>';
  }

  /* ============================================================
     MODAL: ADD / EDIT
     ============================================================ */
  function openItemModal(item, categories, isEdit) {
    if (!categories.length) {
      global.RentTrackApp.toast('Belum ada kategori. Tambahkan kategori dulu di menu Kategori.', { type: 'warning' });
      return;
    }

    var catOpts = categories.map(function (c) {
      return '<option value="' + esc(c.id) + '"' +
        (item.categoryId === c.id ? ' selected' : '') + '>' +
        esc(c.name) + '</option>';
    }).join('');

    var condOpts = [
      { v: 'good', l: 'Baik' },
      { v: 'fair', l: 'Cukup' },
      { v: 'damaged', l: 'Rusak' }
    ].map(function (o) {
      return '<option value="' + o.v + '"' +
        (item.condition === o.v ? ' selected' : '') + '>' +
        o.l + '</option>';
    }).join('');

    var unitOpts = ['jam', '6jam', '12jam', 'hari', 'minggu', 'bulan', 'acara']
      .map(function (u) {
        return '<option value="' + u + '"' +
          (item.priceUnit === u ? ' selected' : '') + '>' +
          u + '</option>';
      }).join('');

    var body = '' +
      '<form id="inv-form" novalidate>' +
        '<div class="inv-form-grid">' +
          '<div class="form-group form-group-full">' +
            '<label class="form-label">Nama Barang <span class="req">*</span></label>' +
            '<input type="text" name="name" class="form-control" required value="' + esc(item.name || '') + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Merek</label>' +
            '<input type="text" name="brand" class="form-control" value="' + esc(item.brand || '') + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Model</label>' +
            '<input type="text" name="model" class="form-control" value="' + esc(item.model || '') + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Kategori <span class="req">*</span></label>' +
            '<select name="categoryId" class="form-select" required>' + catOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Kode Inventaris</label>' +
            '<input type="text" name="code" class="form-control" value="' + esc(item.code || '') + '" placeholder="Otomatis jika kosong">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Harga Sewa <span class="req">*</span></label>' +
            '<input type="number" name="price" class="form-control" required min="0" value="' + (Number(item.price) || 0) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Satuan Harga</label>' +
            '<select name="priceUnit" class="form-select">' + unitOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Jumlah Unit</label>' +
            '<input type="number" name="quantity" class="form-control" min="1" value="' + (Number(item.quantity) || 1) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Kondisi</label>' +
            '<select name="condition" class="form-select">' + condOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Lokasi</label>' +
            '<input type="text" name="location" class="form-control" value="' + esc(item.location || '') + '">' +
          '</div>' +
          '<div class="form-group form-group-full">' +
            '<label class="form-label">Deskripsi</label>' +
            '<textarea name="description" class="form-textarea" rows="2">' + esc(item.description || '') + '</textarea>' +
          '</div>' +
          '<div class="form-group form-group-full">' +
            '<label class="form-label">URL Foto (opsional)</label>' +
            '<input type="url" name="image" class="form-control" value="' + esc(item.image || '') + '" placeholder="https://...">' +
            '<p class="form-hint">Kosongkan untuk memakai gambar default. Foto eksternal butuh koneksi internet.</p>' +
          '</div>' +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: isEdit ? 'Edit Barang' : 'Tambah Barang',
      subtitle: isEdit ? 'Perubahan disimpan di penyimpanan browser lokal.' : 'Isi data barang yang akan disewakan.',
      size: 'lg',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: isEdit ? 'Simpan Perubahan' : 'Tambah Barang',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#inv-form');
            if (!form.checkValidity()) {
              form.reportValidity();
              return true;
            }
            var fd = new FormData(form);
            var data = {
              name: (fd.get('name') || '').toString().trim(),
              brand: (fd.get('brand') || '').toString().trim(),
              model: (fd.get('model') || '').toString().trim(),
              categoryId: (fd.get('categoryId') || '').toString(),
              code: (fd.get('code') || '').toString().trim(),
              price: Number(fd.get('price')) || 0,
              priceUnit: (fd.get('priceUnit') || 'hari').toString(),
              quantity: Number(fd.get('quantity')) || 1,
              condition: (fd.get('condition') || 'good').toString(),
              location: (fd.get('location') || '').toString().trim(),
              description: (fd.get('description') || '').toString().trim(),
              image: (fd.get('image') || '').toString().trim()
            };

            if (!data.name) {
              global.RentTrackApp.toast('Nama barang wajib diisi', { type: 'warning' });
              return true;
            }
            if (data.quantity < 1) data.quantity = 1;
            if (data.price < 0) data.price = 0;
            if (!data.code) {
              data.code = global.RentTrackApp.generateCode('INV', 4);
            }

            var items = getItems();

            if (isEdit) {
              var idx = items.findIndex(function (x) { return x.id === item.id; });
              if (idx >= 0) {
                data = Object.assign({}, items[idx], data);
                items[idx] = data;
                logActivity('update', 'Barang <strong>' + esc(data.name) + '</strong> diperbarui');
                global.RentTrackApp.toast('Barang diperbarui', { type: 'success' });
              }
            } else {
              data.id = global.RentTrackApp.generateId('inv');
              data.status = 'available';
              data.createdAt = new Date().toISOString();
              items.unshift(data);
              logActivity('create', 'Barang <strong>' + esc(data.name) + '</strong> ditambahkan');
              global.RentTrackApp.toast('Barang ditambahkan', { type: 'success' });
            }

            saveItems(items);
            global.RentTrackApp.refreshCurrentPage();
          }
        }
      ]
    });
  }

  /* ============================================================
     DELETE
     ============================================================ */
  function confirmDelete(item) {
    global.RentTrackApp.confirm({
      title: 'Hapus Barang?',
      message: 'Barang "' + (item.name || '') + '" akan dihapus dari inventaris demo. Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var items = getItems().filter(function (x) { return x.id !== item.id; });
      saveItems(items);
      logActivity('delete', 'Barang <strong>' + esc(item.name) + '</strong> dihapus');
      global.RentTrackApp.toast('Barang dihapus', { type: 'info' });
      global.RentTrackApp.refreshCurrentPage();
    });
  }

  /* ============================================================
     NAVIGATE TO QR
     ============================================================ */
  function goToQr(item) {
    try {
      global.RentTrackStorage.set('qr_pending_focus', item.id);
    } catch (e) {}
    global.RentTrackApp.goToPage('qr-inventory');
  }

  /* ============================================================
     RE-RENDER GRID (tanpa full page re-render)
     ============================================================ */
  function reRenderGrid() {
    if (!_container) return;
    var items = getItems();
    var categories = getCategories();
    var filtered = applyFilters(items);

    var gridWrap = _container.querySelector('#inv-grid-wrap');
    if (gridWrap) {
      if (!filtered.length) {
        gridWrap.innerHTML =
          '<div class="inv-empty">' +
            '<strong>' + (items.length === 0 ? 'Belum ada barang' : 'Tidak ada hasil') + '</strong>' +
            (items.length === 0
              ? 'Tambahkan barang pertama Anda untuk memulai.'
              : 'Coba ubah kata kunci atau filter yang aktif.') +
          '</div>';
      } else {
        gridWrap.innerHTML = '<div class="inventory-grid">' +
          filtered.map(function (it) { return buildCard(it, categories); }).join('') +
        '</div>';
      }
    }

    var count = _container.querySelector('#inv-count');
    if (count) {
      count.innerHTML = 'Menampilkan <strong>' + filtered.length + '</strong> dari ' + items.length + ' barang';
    }
  }

  /* ============================================================
     EVENT BINDING (container-level delegation, sekali)
     ============================================================ */
  function bindContainerEvents(container) {
    if (container.dataset.rtBound === '1') return;
    container.dataset.rtBound = '1';

    // Search input
    container.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'inv-search') {
        filterState.search = e.target.value;
        reRenderGrid();
      }
    });

    // Filter select
    container.addEventListener('change', function (e) {
      if (!e.target) return;
      if (e.target.id === 'inv-cat-filter') {
        filterState.categoryId = e.target.value;
        reRenderGrid();
      } else if (e.target.id === 'inv-status-filter') {
        filterState.status = e.target.value;
        reRenderGrid();
      }
    });

    // Klik action tombol di dalam card
    container.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');
      if (!id) return;
      var items = getItems();
      var item = items.find(function (x) { return x.id === id; });
      if (!item) return;

      if (action === 'edit') {
        openItemModal(item, getCategories(), true);
      } else if (action === 'delete') {
        confirmDelete(item);
      } else if (action === 'qr') {
        goToQr(item);
      }
    });
  }

  /* ============================================================
     HOOK TOMBOL "TAMBAH BARANG" (di page-actions)
     ============================================================ */
  function ensureAddButtonHandler() {
    var btn = document.getElementById('btn-add-inventory');
    if (btn && btn.dataset.rtBound !== '1') {
      btn.dataset.rtBound = '1';
      btn.addEventListener('click', function () {
        openItemModal({}, getCategories(), false);
      });
    }
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    ensureInventory();
    ensureCategories();

    _container = container;

    var items = getItems();
    var categories = getCategories();
    var filtered = applyFilters(items);

    var gridHtml;
    if (!filtered.length) {
      gridHtml =
        '<div class="inv-empty">' +
          '<strong>' + (items.length === 0 ? 'Belum ada barang' : 'Tidak ada hasil') + '</strong>' +
          (items.length === 0
            ? 'Tambahkan barang pertama Anda untuk memulai.'
            : 'Coba ubah kata kunci atau filter yang aktif.') +
        '</div>';
    } else {
      gridHtml = '<div class="inventory-grid">' +
        filtered.map(function (it) { return buildCard(it, categories); }).join('') +
      '</div>';
    }

    container.innerHTML =
      renderToolbar(categories) +
      '<div id="inv-grid-wrap">' + gridHtml + '</div>';

    var count = container.querySelector('#inv-count');
    if (count) {
      count.innerHTML = 'Menampilkan <strong>' + filtered.length + '</strong> dari ' + items.length + ' barang';
    }

    bindContainerEvents(container);
    ensureAddButtonHandler();
  }

  /* ============================================================
     REGISTRASI + EKSPOR
     ============================================================ */
  global.RentTrackApp.registerModule('inventory', {
    seed: function () { ensureInventory(); ensureCategories(); },
    render: render
  });

  /* Ekspor helper — dipakai modul lain (availability, rentals, qr) */
  global.RentTrackInventory = {
    getItems: getItems,
    saveItems: saveItems,
    getCategories: getCategories,
    ensureInventory: ensureInventory,
    ensureCategories: ensureCategories,
    logActivity: logActivity,
    STATUS_LABELS: STATUS_LABELS
  };

})(window);