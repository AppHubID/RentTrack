/* ============================================================
   RentTrack — Rental Packages Module
   Bertanggung jawab atas:
   - Daftar paket penyewaan (dari business config seed)
   - CRUD paket
   - Paket berisi beberapa item (referensi itemId + qty)
   - Tombol "Buat Transaksi" → navigate ke Transaksi dengan
     prefill paket (pakai storage flag)

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackInventory
   ============================================================ */

(function (global) {
  'use strict';

  var K_PKG = 'packages';
  var K_INV = 'inventory';
  var K_ACT = 'activity';

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }
  function rp(n) { return global.RentTrackApp.formatRp(n); }

  function logActivity(type, text) {
    var list = global.RentTrackStorage.get(K_ACT, []);
    list.unshift({
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      type: type, text: text, timestamp: new Date().toISOString()
    });
    if (list.length > 200) list = list.slice(0, 200);
    global.RentTrackStorage.set(K_ACT, list);
  }

  /* ============================================================
     STORAGE
     ============================================================ */
  function ensurePackages() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    if (!cfg) return [];
    return global.RentTrackStorage.ensureSeed(K_PKG, function () {
      var seed = cfg.seedPackages || [];
      return seed.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          description: p.description || '',
          price: Number(p.price) || 0,
          priceUnit: p.priceUnit || 'hari',
          items: (p.items || []).map(function (itemId) {
            return { itemId: itemId, quantity: 1 };
          }),
          createdAt: new Date().toISOString()
        };
      });
    });
  }

  function getPackages() { return global.RentTrackStorage.get(K_PKG, []); }
  function savePackages(list) { global.RentTrackStorage.set(K_PKG, list); }

  function getInventory() { return global.RentTrackStorage.get(K_INV, []); }

  /* ============================================================
     BUILD CARD
     ============================================================ */
  function buildCard(pkg) {
    var items = getInventory();

    var itemsHtml = '';
    if (pkg.items && pkg.items.length) {
      itemsHtml = pkg.items.map(function (ref) {
        var item = items.find(function (i) { return i.id === ref.itemId; });
        var name = item ? item.name : '(barang dihapus)';
        var qty = ref.quantity || 1;
        return '' +
          '<div class="package-item-row">' +
            '<span class="dot">◆</span>' +
            '<span class="item-name">' + esc(name) + '</span>' +
            '<span class="item-qty">×' + qty + '</span>' +
          '</div>';
      }).join('');
    } else {
      itemsHtml = '<p style="margin:0;font-size:0.78rem;color:#64748B">Paket ini belum berisi barang.</p>';
    }

    return '' +
      '<div class="package-card" data-id="' + esc(pkg.id) + '">' +
        '<div class="package-card-header">' +
          '<h3 class="package-card-title">' + esc(pkg.name) + '</h3>' +
          '<p class="package-card-desc">' + esc(pkg.description || 'Paket penyewaan.') + '</p>' +
        '</div>' +
        '<div class="package-card-items">' + itemsHtml + '</div>' +
        '<div class="package-card-footer">' +
          '<div class="package-card-price-row">' +
            '<span class="package-card-price">' + rp(pkg.price || 0) + '</span>' +
            '<span class="package-card-price-unit">/ ' + esc(pkg.priceUnit || 'hari') + '</span>' +
          '</div>' +
          '<div class="package-card-actions">' +
            '<button type="button" class="btn-primary btn-sm" data-action="create-rental" data-id="' + esc(pkg.id) + '">Buat Transaksi</button>' +
            '<button type="button" class="btn-outline btn-sm" data-action="edit" data-id="' + esc(pkg.id) + '">Edit</button>' +
            '<button type="button" class="btn-danger btn-sm" data-action="delete" data-id="' + esc(pkg.id) + '">Hapus</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     MODAL: TAMBAH / EDIT
     ============================================================ */
  function openModal(pkg, isEdit) {
    pkg = pkg || {};
    var items = getInventory();

    if (!items.length) {
      global.RentTrackApp.toast('Belum ada barang. Tambahkan barang di menu Inventaris dulu.', { type: 'warning' });
      return;
    }

    var initialItems = (pkg.items || []).map(function (ref) {
      return { itemId: ref.itemId, quantity: ref.quantity || 1 };
    });

    var itemChoicesHtml = items.map(function (i) {
      return '' +
        '<label class="form-check" style="padding:8px 10px;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:6px;cursor:pointer;display:flex;align-items:center;gap:8px">' +
          '<input type="checkbox" class="pkg-item-check" value="' + esc(i.id) + '" ' +
            (initialItems.some(function (r) { return r.itemId === i.id; }) ? 'checked' : '') + '>' +
          '<div style="flex:1;min-width:0">' +
            '<strong style="display:block;color:#0F2A4A;font-size:.86rem">' + esc(i.name) + '</strong>' +
            '<span style="font-size:.72rem;color:#64748B">' + rp(i.price || 0) + ' / ' + esc(i.priceUnit || 'hari') + '</span>' +
          '</div>' +
          '<input type="number" class="form-control pkg-item-qty" min="1" value="' +
            (initialItems.find(function (r) { return r.itemId === i.id; }) || {}).quantity || 1 +
          '" style="width:70px;min-height:36px;padding:6px 8px;font-size:.82rem">' +
        '</label>';
    }).join('');

    var body = '' +
      '<form id="pkg-form" novalidate>' +
        '<div class="form-group">' +
          '<label class="form-label">Nama Paket <span class="req">*</span></label>' +
          '<input type="text" name="name" class="form-control" required value="' + esc(pkg.name || '') + '">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Deskripsi</label>' +
          '<textarea name="description" class="form-textarea" rows="2">' + esc(pkg.description || '') + '</textarea>' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="form-group">' +
            '<label class="form-label">Harga Paket <span class="req">*</span></label>' +
            '<input type="number" name="price" class="form-control" required min="0" value="' + (Number(pkg.price) || 0) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Satuan</label>' +
            '<select name="priceUnit" class="form-select">' +
              ['jam', '6jam', '12jam', 'hari', 'minggu', 'bulan', 'acara'].map(function (u) {
                return '<option value="' + u + '"' +
                  ((pkg.priceUnit || 'hari') === u ? ' selected' : '') + '>' + u + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Barang dalam Paket</label>' +
          '<div style="max-height:280px;overflow-y:auto;padding:4px;border:1px solid #E2E8F0;border-radius:8px">' +
            itemChoicesHtml +
          '</div>' +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: isEdit ? 'Edit Paket' : 'Tambah Paket',
      size: 'lg',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: isEdit ? 'Simpan Perubahan' : 'Tambah Paket',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#pkg-form');
            if (!form.checkValidity()) { form.reportValidity(); return true; }

            var fd = new FormData(form);
            var data = {
              name: (fd.get('name') || '').toString().trim(),
              description: (fd.get('description') || '').toString().trim(),
              price: Math.max(0, Number(fd.get('price')) || 0),
              priceUnit: (fd.get('priceUnit') || 'hari').toString(),
              items: []
            };

            if (!data.name) {
              global.RentTrackApp.toast('Nama paket wajib diisi', { type: 'warning' });
              return true;
            }

            // Kumpulkan item terpilih + qty
            var checks = root.querySelectorAll('.pkg-item-check');
            checks.forEach(function (cb) {
              if (cb.checked) {
                var itemId = cb.value;
                var qtyInput = cb.closest('label').querySelector('.pkg-item-qty');
                var qty = Math.max(1, Number(qtyInput && qtyInput.value) || 1);
                data.items.push({ itemId: itemId, quantity: qty });
              }
            });

            if (!data.items.length) {
              global.RentTrackApp.toast('Pilih minimal 1 barang dalam paket', { type: 'warning' });
              return true;
            }

            var list = getPackages();
            if (isEdit && pkg.id) {
              var idx = list.findIndex(function (x) { return x.id === pkg.id; });
              if (idx >= 0) {
                list[idx] = Object.assign({}, list[idx], data, { updatedAt: new Date().toISOString() });
                logActivity('update', 'Paket <strong>' + esc(data.name) + '</strong> diperbarui');
                global.RentTrackApp.toast('Paket diperbarui', { type: 'success' });
              }
            } else {
              data.id = global.RentTrackApp.generateId('pkg');
              data.createdAt = new Date().toISOString();
              list.unshift(data);
              logActivity('create', 'Paket <strong>' + esc(data.name) + '</strong> ditambahkan');
              global.RentTrackApp.toast('Paket ditambahkan', { type: 'success' });
            }
            savePackages(list);
            global.RentTrackApp.refreshCurrentPage();
          }
        }
      ]
    });
  }

  /* ============================================================
     DELETE
     ============================================================ */
  function confirmDelete(pkg) {
    global.RentTrackApp.confirm({
      title: 'Hapus Paket?',
      message: 'Paket "' + (pkg.name || '') + '" akan dihapus dari daftar. Transaksi yang sudah dibuat tidak terpengaruh.',
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      savePackages(getPackages().filter(function (p) { return p.id !== pkg.id; }));
      logActivity('delete', 'Paket <strong>' + esc(pkg.name) + '</strong> dihapus');
      global.RentTrackApp.toast('Paket dihapus', { type: 'info' });
      global.RentTrackApp.refreshCurrentPage();
    });
  }

  /* ============================================================
     BUAT TRANSAKSI DARI PAKET
     Simpan prefill ke storage → arahkan ke rentals.
     Form rentals akan membaca `rental_prefill` (lihat notes).
     Karena rentals.js belum mendukung prefill, kita buka langsung
     memicu modal di rentals via event buatan.
     ============================================================ */
  function createRentalFromPackage(pkg) {
    var items = getInventory();
    // Ambil item pertama paket sebagai default (karena form single-item)
    var first = pkg.items && pkg.items[0];
    if (!first) {
      global.RentTrackApp.toast('Paket ini belum berisi barang', { type: 'warning' });
      return;
    }
    var item = items.find(function (i) { return i.id === first.itemId; });
    if (!item) {
      global.RentTrackApp.toast('Barang dalam paket tidak ditemukan', { type: 'warning' });
      return;
    }

    // Prefill data via storage — rentals.js akan membaca saat render
    // Kita juga langsung buka form rentals jika sudah siap
    try {
      global.RentTrackStorage.set('rental_prefill', {
        itemId: first.itemId,
        quantity: first.quantity || 1,
        price: pkg.price,
        priceUnit: pkg.priceUnit,
        notes: 'Paket: ' + pkg.name
      });
    } catch (e) {}

    global.RentTrackApp.goToPage('rentals');

    // Karena rentals.js tidak otomatis membaca prefill di render,
    // kita trigger tombol "Buat Transaksi" agar form terbuka.
    setTimeout(function () {
      var btn = document.getElementById('btn-add-rental');
      if (btn) btn.click();
    }, 200);

    global.RentTrackApp.toast('Paket "' + pkg.name + '" siap — pilih tanggal & pelanggan.', {
      type: 'info',
      title: 'Buat Transaksi Paket'
    });
  }

  /* ============================================================
     RENDER UTAMA
     ============================================================ */
  function render(container) {
    ensurePackages();
    var pkgs = getPackages();

    if (!pkgs.length) {
      container.innerHTML =
        '<div class="packages-grid">' +
          '<div class="inv-empty" style="grid-column:1/-1">' +
            '<strong>Belum ada paket</strong>' +
            'Buat paket penyewaan (mis. Kamera + Tripod) untuk mempercepat transaksi.' +
          '</div>' +
        '</div>' +
        '<div style="text-align:center;margin-top:16px">' +
          '<button type="button" class="btn-primary" id="pkg-add-btn">Tambah Paket</button>' +
        '</div>';
    } else {
      container.innerHTML = '' +
        '<div class="packages-grid">' +
          pkgs.map(buildCard).join('') +
        '</div>' +
        '<div style="text-align:center;margin-top:16px">' +
          '<button type="button" class="btn-primary" id="pkg-add-btn">Tambah Paket</button>' +
        '</div>';
    }

    var addBtn = container.querySelector('#pkg-add-btn');
    if (addBtn) addBtn.addEventListener('click', function () { openModal(null, false); });

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var pkg = getPackages().find(function (p) { return p.id === id; });
        if (!pkg) return;
        if (action === 'edit') openModal(pkg, true);
        else if (action === 'delete') confirmDelete(pkg);
        else if (action === 'create-rental') createRentalFromPackage(pkg);
      });
    }
  }

  /* ============================================================
     REGISTER + EKSPOR
     ============================================================ */
  global.RentTrackApp.registerModule('rental-packages', {
    seed: function () { ensurePackages(); },
    render: render
  });

  global.RentTrackPackages = {
    getPackages: getPackages,
    savePackages: savePackages,
    ensurePackages: ensurePackages
  };

})(window);