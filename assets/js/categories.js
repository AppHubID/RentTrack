/* ============================================================
   RentTrack — Categories Module
   Bertanggung jawab atas:
   - Daftar kategori (kartu) + jumlah barang per kategori
   - Tambah / Edit / Hapus kategori
   - Validasi nama unik
   - Log aktivitas

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackInventory
   ============================================================ */

(function (global) {
  'use strict';

  var K_CAT = 'categories';
  var K_INV = 'inventory';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) {
    return global.RentTrackApp.escapeHtml(s);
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
  function ensureCategories() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    if (!cfg) return [];
    return global.RentTrackStorage.ensureSeed(K_CAT, function () {
      return cfg.categories.slice();
    });
  }

  function getCategories() {
    return global.RentTrackStorage.get(K_CAT, []);
  }

  function saveCategories(cats) {
    global.RentTrackStorage.set(K_CAT, cats);
  }

  function getItems() {
    return global.RentTrackStorage.get(K_INV, []);
  }

  /* ============================================================
     ITEM COUNT PER KATEGORI
     ============================================================ */
  function countItemsInCategory(catId, items) {
    return items.filter(function (i) { return i.categoryId === catId; }).length;
  }

  /* ============================================================
     BUILD CARD
     ============================================================ */
  function buildCategoryCard(cat, items) {
    var count = countItemsInCategory(cat.id, items);
    var initial = (cat.name || '?').charAt(0).toUpperCase();

    return '' +
      '<div class="cat-card" data-id="' + esc(cat.id) + '">' +
        '<div class="cat-card-icon">' + esc(initial) + '</div>' +
        '<div class="cat-card-body">' +
          '<p class="cat-card-name">' + esc(cat.name) + '</p>' +
          '<p class="cat-card-count"><strong>' + count + '</strong> barang</p>' +
        '</div>' +
        '<div class="cat-card-actions">' +
          '<button type="button" class="btn-icon btn-ghost" data-action="edit" data-id="' + esc(cat.id) + '" aria-label="Edit kategori">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">' +
              '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z"/>' +
            '</svg>' +
          '</button>' +
          '<button type="button" class="btn-icon btn-ghost" data-action="delete" data-id="' + esc(cat.id) + '" aria-label="Hapus kategori">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">' +
              '<path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z"/>' +
            '</svg>' +
          '</button>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     MODAL: EDIT KATEGORI
     ============================================================ */
  function openEditModal(cat) {
    var body = '' +
      '<form id="cat-edit-form" novalidate>' +
        '<div class="form-group">' +
          '<label class="form-label">Nama Kategori <span class="req">*</span></label>' +
          '<input type="text" name="name" class="form-control" required value="' + esc(cat.name || '') + '">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Deskripsi</label>' +
          '<textarea name="description" class="form-textarea" rows="2">' + esc(cat.description || '') + '</textarea>' +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: 'Edit Kategori',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: 'Simpan',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#cat-edit-form');
            if (!form.checkValidity()) {
              form.reportValidity();
              return true;
            }
            var fd = new FormData(form);
            var name = (fd.get('name') || '').toString().trim();
            if (!name) {
              global.RentTrackApp.toast('Nama kategori wajib diisi', { type: 'warning' });
              return true;
            }
            var cats = getCategories();
            var dup = cats.find(function (c) {
              return c.id !== cat.id &&
                c.name.toLowerCase() === name.toLowerCase();
            });
            if (dup) {
              global.RentTrackApp.toast('Nama kategori sudah dipakai', { type: 'warning' });
              return true;
            }
            var idx = cats.findIndex(function (c) { return c.id === cat.id; });
            if (idx >= 0) {
              cats[idx] = Object.assign({}, cats[idx], {
                name: name,
                description: (fd.get('description') || '').toString().trim()
              });
              saveCategories(cats);
              logActivity('update', 'Kategori <strong>' + esc(name) + '</strong> diperbarui');
              global.RentTrackApp.toast('Kategori diperbarui', { type: 'success' });
              global.RentTrackApp.refreshCurrentPage();
            }
          }
        }
      ]
    });
  }

  /* ============================================================
     DELETE KATEGORI
     ============================================================ */
  function confirmDelete(cat) {
    var count = countItemsInCategory(cat.id, getItems());
    var msg = 'Kategori "' + cat.name + '" akan dihapus.';
    if (count > 0) {
      msg += ' Terdapat ' + count + ' barang dalam kategori ini — barang TIDAK ikut terhapus, hanya kehilangan kategorinya (akan muncul sebagai "tanpa kategori").';
    }

    global.RentTrackApp.confirm({
      title: 'Hapus Kategori?',
      message: msg,
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var cats = getCategories().filter(function (c) { return c.id !== cat.id; });
      saveCategories(cats);
      logActivity('delete', 'Kategori <strong>' + esc(cat.name) + '</strong> dihapus');
      global.RentTrackApp.toast('Kategori dihapus', { type: 'info' });
      global.RentTrackApp.refreshCurrentPage();
    });
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    ensureCategories();
    var cats = getCategories();
    var items = getItems();

    var gridHtml;
    if (!cats.length) {
      gridHtml =
        '<div class="inv-empty">' +
          '<strong>Belum ada kategori</strong>' +
          'Tambahkan kategori untuk mengelompokkan barang Anda sesuai jenis usaha.' +
        '</div>';
    } else {
      gridHtml = '<div class="categories-grid">' +
        cats.map(function (c) { return buildCategoryCard(c, items); }).join('') +
      '</div>';
    }

    container.innerHTML = '' +
      '<div class="categories-wrap">' +
        '<div class="categories-add-bar">' +
          '<input type="text" class="form-control" id="cat-new-name" placeholder="Nama kategori baru" aria-label="Nama kategori baru">' +
          '<button type="button" class="btn-primary" id="cat-add-btn">Tambah</button>' +
        '</div>' +
        gridHtml +
      '</div>';

    // Bind input & add button
    var addBtn = container.querySelector('#cat-add-btn');
    var nameInput = container.querySelector('#cat-new-name');

    function handleAdd() {
      var name = (nameInput && nameInput.value || '').trim();
      if (!name) {
        global.RentTrackApp.toast('Isi nama kategori dulu', { type: 'warning' });
        if (nameInput) nameInput.focus();
        return;
      }
      var catsNow = getCategories();
      if (catsNow.some(function (c) {
        return c.name.toLowerCase() === name.toLowerCase();
      })) {
        global.RentTrackApp.toast('Kategori "' + name + '" sudah ada', { type: 'warning' });
        return;
      }
      catsNow.push({
        id: global.RentTrackApp.generateId('cat'),
        name: name,
        description: ''
      });
      saveCategories(catsNow);
      logActivity('create', 'Kategori <strong>' + esc(name) + '</strong> ditambahkan');
      global.RentTrackApp.toast('Kategori ditambahkan', { type: 'success' });
      global.RentTrackApp.refreshCurrentPage();
    }

    if (addBtn) addBtn.addEventListener('click', handleAdd);
    if (nameInput) {
      nameInput.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAdd();
        }
      });
    }

    // Delegation untuk edit/delete di kartu
    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var cat = getCategories().find(function (c) { return c.id === id; });
        if (!cat) return;
        if (action === 'edit') openEditModal(cat);
        else if (action === 'delete') confirmDelete(cat);
      });
    }
  }

  /* ============================================================
     REGISTRASI
     ============================================================ */
  global.RentTrackApp.registerModule('categories', {
    seed: function () { ensureCategories(); },
    render: render
  });

})(window);