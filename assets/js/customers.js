/* ============================================================
   RentTrack — Customers Module
   Bertanggung jawab atas:
   - CRUD pelanggan
   - Kartu pelanggan (avatar inisial, nama, WA, alamat)
   - Statistik: jumlah transaksi & total biaya per pelanggan
   - Pencarian nama / nomor WA
   - Ekspor `RentTrackCustomers` untuk modul lain

   Dependensi: RentTrackApp, RentTrackStorage
   ============================================================ */

(function (global) {
  'use strict';

  var K_CUST = 'customers';
  var K_RTN = 'rentals';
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
  function ensureCustomers() {
    return global.RentTrackStorage.ensureSeed(K_CUST, function () {
      return [
        { id: 'cust-demo-1', name: 'Budi Santoso', phone: '0812-3456-7890', address: 'Jakarta Selatan', note: 'Pelanggan contoh', createdAt: new Date().toISOString() },
        { id: 'cust-demo-2', name: 'Siti Nurhaliza', phone: '0812-3456-7891', address: 'Bandung', note: 'Pelanggan setia', createdAt: new Date().toISOString() },
        { id: 'cust-demo-3', name: 'Andi Wijaya', phone: '0812-3456-7892', address: 'Surabaya', note: '', createdAt: new Date().toISOString() }
      ];
    });
  }

  function getCustomers() { return global.RentTrackStorage.get(K_CUST, []); }
  function saveCustomers(list) { global.RentTrackStorage.set(K_CUST, list); }

  function getRentals() { return global.RentTrackStorage.get(K_RTN, []); }

  /* ============================================================
     STATS PER CUSTOMER
     ============================================================ */
  function getCustomerStats(customerId) {
    var rentals = getRentals().filter(function (r) { return r.customerId === customerId; });
    var total = rentals.reduce(function (s, r) { return s + (Number(r.total) || 0); }, 0);
    return { txCount: rentals.length, totalCost: total };
  }

  /* ============================================================
     AVATAR CLASS (deterministik)
     ============================================================ */
  function avatarClass(name) {
    var classes = ['', 'avatar-orange', 'avatar-green', 'avatar-muted'];
    var code = 0;
    for (var i = 0; i < (name || '').length; i++) {
      code += name.charCodeAt(i);
    }
    return classes[code % classes.length] || '';
  }

  function avatarInitials(name) {
    var parts = (name || '?').trim().split(/\s+/).slice(0, 2);
    return parts.map(function (p) { return p.charAt(0); }).join('').toUpperCase() || '?';
  }

  /* ============================================================
     BUILD CARD
     ============================================================ */
  function buildCard(customer) {
    var stats = getCustomerStats(customer.id);
    var init = avatarInitials(customer.name);
    var avCls = avatarClass(customer.name);

    return '' +
      '<div class="customer-card" data-id="' + esc(customer.id) + '">' +
        '<div class="customer-card-header">' +
          '<div class="customer-avatar ' + avCls + '">' + esc(init) + '</div>' +
          '<div class="customer-info">' +
            '<p class="customer-name">' + esc(customer.name) + '</p>' +
            '<p class="customer-phone">' +
              '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">' +
                '<path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.3 1.2.4 2.5.6 3.8.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A18 18 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.6.6 3.8.1.4 0 .8-.3 1.1z"/>' +
              '</svg>' +
              '<span>' + esc(customer.phone || '-') + '</span>' +
            '</p>' +
          '</div>' +
        '</div>' +
        '<div class="customer-stats">' +
          '<div class="customer-stat">' +
            '<p class="customer-stat-label">Transaksi</p>' +
            '<p class="customer-stat-value">' + stats.txCount + 'x</p>' +
          '</div>' +
          '<div class="customer-stat">' +
            '<p class="customer-stat-label">Total Biaya</p>' +
            '<p class="customer-stat-value">' + rp(stats.totalCost) + '</p>' +
          '</div>' +
        '</div>' +
        (customer.address ? '<p class="customer-address">' + esc(customer.address) + '</p>' : '') +
        '<div class="customer-actions">' +
          '<button type="button" class="btn-outline btn-sm" data-action="edit" data-id="' + esc(customer.id) + '">Edit</button>' +
          (customer.phone
            ? '<a href="https://wa.me/' + esc(String(customer.phone).replace(/[^0-9]/g, '')) + '" target="_blank" rel="noopener" class="btn-ghost btn-sm" style="text-decoration:none">WA</a>'
            : '') +
          '<button type="button" class="btn-danger btn-sm" data-action="delete" data-id="' + esc(customer.id) + '">Hapus</button>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     MODAL: TAMBAH / EDIT
     ============================================================ */
  function openModal(customer, isEdit) {
    customer = customer || {};
    var body = '' +
      '<form id="cust-form" novalidate>' +
        '<div class="form-group">' +
          '<label class="form-label">Nama Lengkap <span class="req">*</span></label>' +
          '<input type="text" name="name" class="form-control" required value="' + esc(customer.name || '') + '">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Nomor WhatsApp</label>' +
          '<input type="tel" name="phone" class="form-control" placeholder="08xx-xxxx-xxxx" value="' + esc(customer.phone || '') + '">' +
          '<p class="form-hint">Dipakai untuk tombol WhatsApp (simulasi — tidak mengirim notifikasi otomatis).</p>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Alamat (opsional)</label>' +
          '<textarea name="address" class="form-textarea" rows="2">' + esc(customer.address || '') + '</textarea>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Catatan (opsional)</label>' +
          '<textarea name="note" class="form-textarea" rows="2">' + esc(customer.note || '') + '</textarea>' +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: isEdit ? 'Edit Pelanggan' : 'Tambah Pelanggan',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: isEdit ? 'Simpan Perubahan' : 'Tambah',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#cust-form');
            if (!form.checkValidity()) { form.reportValidity(); return true; }
            var fd = new FormData(form);
            var data = {
              name: (fd.get('name') || '').toString().trim(),
              phone: (fd.get('phone') || '').toString().trim(),
              address: (fd.get('address') || '').toString().trim(),
              note: (fd.get('note') || '').toString().trim()
            };
            if (!data.name) {
              global.RentTrackApp.toast('Nama wajib diisi', { type: 'warning' });
              return true;
            }

            var list = getCustomers();
            if (isEdit && customer.id) {
              var idx = list.findIndex(function (x) { return x.id === customer.id; });
              if (idx >= 0) {
                list[idx] = Object.assign({}, list[idx], data, { updatedAt: new Date().toISOString() });
                logActivity('update', 'Pelanggan <strong>' + esc(data.name) + '</strong> diperbarui');
                global.RentTrackApp.toast('Pelanggan diperbarui', { type: 'success' });
              }
            } else {
              data.id = global.RentTrackApp.generateId('cust');
              data.createdAt = new Date().toISOString();
              list.unshift(data);
              logActivity('create', 'Pelanggan <strong>' + esc(data.name) + '</strong> ditambahkan');
              global.RentTrackApp.toast('Pelanggan ditambahkan', { type: 'success' });
            }
            saveCustomers(list);
            global.RentTrackApp.refreshCurrentPage();
          }
        }
      ]
    });
  }

  /* ============================================================
     DELETE
     ============================================================ */
  function confirmDelete(customer) {
    var stats = getCustomerStats(customer.id);
    var msg = 'Pelanggan "' + customer.name + '" akan dihapus.';
    if (stats.txCount > 0) {
      msg += ' Terdapat ' + stats.txCount + ' transaksi terkait — data transaksi tidak ikut terhapus, tapi pelanggan tidak lagi terhubung.';
    }
    global.RentTrackApp.confirm({
      title: 'Hapus Pelanggan?',
      message: msg,
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      saveCustomers(getCustomers().filter(function (c) { return c.id !== customer.id; }));
      logActivity('delete', 'Pelanggan <strong>' + esc(customer.name) + '</strong> dihapus');
      global.RentTrackApp.toast('Pelanggan dihapus', { type: 'info' });
      global.RentTrackApp.refreshCurrentPage();
    });
  }

  /* ============================================================
     STATE & RENDER
     ============================================================ */
  var _container = null;
  var searchQuery = '';

  function reRenderList() {
    if (!_container) return;
    var all = getCustomers();
    var f = searchQuery.toLowerCase();
    var filtered = !f ? all : all.filter(function (c) {
      return ((c.name || '') + ' ' + (c.phone || '')).toLowerCase().indexOf(f) !== -1;
    });

    var gridWrap = _container.querySelector('#cust-grid-wrap');
    if (!gridWrap) return;

    if (!filtered.length) {
      gridWrap.innerHTML =
        '<div class="inv-empty">' +
          '<strong>' + (all.length === 0 ? 'Belum ada pelanggan' : 'Tidak ditemukan') + '</strong>' +
          (all.length === 0
            ? 'Tambahkan pelanggan pertama Anda.'
            : 'Coba ubah kata kunci pencarian.') +
        '</div>';
      return;
    }

    gridWrap.innerHTML = '<div class="customers-list">' +
      filtered.map(buildCard).join('') +
    '</div>';
  }

  function render(container) {
    ensureCustomers();
    _container = container;

    container.innerHTML = '' +
      '<div class="customers-toolbar">' +
        '<div class="search-bar">' +
          '<span class="search-bar-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
              '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
            '</svg>' +
          '</span>' +
          '<input type="text" class="form-control" id="cust-search" placeholder="Cari nama atau nomor WA..." value="' + esc(searchQuery) + '">' +
        '</div>' +
        '<button type="button" class="btn-primary" id="cust-add-btn">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z"/></svg>' +
          'Tambah Pelanggan' +
        '</button>' +
      '</div>' +
      '<div id="cust-grid-wrap"></div>';

    reRenderList();

    var addBtn = container.querySelector('#cust-add-btn');
    if (addBtn) addBtn.addEventListener('click', function () { openModal(null, false); });

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'cust-search') {
          searchQuery = e.target.value;
          reRenderList();
        }
      });
      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var c = getCustomers().find(function (x) { return x.id === id; });
        if (!c) return;
        if (action === 'edit') openModal(c, true);
        else if (action === 'delete') confirmDelete(c);
      });
    }
  }

  /* ============================================================
     REGISTER + EKSPOR
     ============================================================ */
  global.RentTrackApp.registerModule('customers', {
    seed: function () { ensureCustomers(); },
    render: render
  });

  global.RentTrackCustomers = {
    getCustomers: getCustomers,
    saveCustomers: saveCustomers,
    ensureCustomers: ensureCustomers,
    getCustomerStats: getCustomerStats
  };

})(window);