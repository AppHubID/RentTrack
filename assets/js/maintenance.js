/* ============================================================
   RentTrack — Maintenance Module
   Bertanggung jawab atas:
   - Jadwal perawatan barang (scheduled / in-progress / done / overdue)
   - Riwayat servis & catatan pemeriksaan
   - CRUD record perawatan
   - Status otomatis "overdue" bila scheduledDate < hari ini
     dan belum done
   - Pengingat: daftar perawatan yang jatuh tempo / lewat

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackProtection
   ============================================================ */

(function (global) {
  'use strict';

  var K_MAINT = 'maintenance';
  var K_INV = 'inventory';
  var K_ACT = 'activity';

  var STATUS_LABELS = {
    scheduled: 'Dijadwalkan',
    progress: 'Berjalan',
    done: 'Selesai',
    overdue: 'Terlambat'
  };

  var STATUS_ICONS = {
    scheduled: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14z"/></svg>',
    progress: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2z"/></svg>',
    done: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    overdue: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>'
  };

  /* ============================================================
     HELPERS
     ============================================================ */
  function esc(s) { return global.RentTrackApp.escapeHtml(s); }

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
  function ensureMaintenance() {
    return global.RentTrackStorage.ensureSeed(K_MAINT, function () { return []; });
  }
  function getList() { return global.RentTrackStorage.get(K_MAINT, []); }
  function saveList(list) { global.RentTrackStorage.set(K_MAINT, list); }

  function getInventory() { return global.RentTrackStorage.get(K_INV, []); }

  function todayWIB() { return global.RentTrackApp.todayWIB(); }

  /* ============================================================
     EFFECTIVE STATUS
     "overdue" bila scheduledDate < hari ini dan belum done.
     ============================================================ */
  function getEffectiveStatus(record) {
    if (record.status === 'done') return 'done';
    if (record.status === 'progress') return 'progress';
    var today = todayWIB();
    if (record.scheduledDate && record.scheduledDate < today && record.status !== 'done') {
      return 'overdue';
    }
    return record.status || 'scheduled';
  }

  /* ============================================================
     BUILD ROW
     ============================================================ */
  function buildRow(record) {
    var eff = getEffectiveStatus(record);
    var item = getInventory().find(function (i) { return i.id === record.itemId; });
    var itemName = record.itemName || (item ? item.name : 'Barang tidak ditemukan');

    return '' +
      '<div class="maintenance-row mt-' + eff + '" data-id="' + esc(record.id) + '">' +
        '<div class="maintenance-row-icon">' + (STATUS_ICONS[eff] || STATUS_ICONS.scheduled) + '</div>' +
        '<div class="maintenance-row-body">' +
          '<p class="maintenance-row-title">' + esc(record.title || 'Perawatan') + '</p>' +
          '<p class="maintenance-row-meta">' +
            '<strong>' + esc(itemName) + '</strong>' +
            (record.description ? ' • ' + esc(record.description) : '') +
          '</p>' +
          (record.technician ? '<p class="maintenance-row-meta">Teknisi: ' + esc(record.technician) + '</p>' : '') +
          '<div class="maintenance-row-actions">' +
            (eff !== 'done' ? '<button type="button" class="btn-success btn-sm" data-action="mark-done" data-id="' + esc(record.id) + '">Tandai Selesai</button>' : '') +
            (eff === 'scheduled' || eff === 'overdue' ? '<button type="button" class="btn-primary btn-sm" data-action="start" data-id="' + esc(record.id) + '">Mulai</button>' : '') +
            '<button type="button" class="btn-outline btn-sm" data-action="edit" data-id="' + esc(record.id) + '">Edit</button>' +
            '<button type="button" class="btn-danger btn-sm" data-action="delete" data-id="' + esc(record.id) + '">Hapus</button>' +
          '</div>' +
        '</div>' +
        '<span class="maintenance-row-date">' + esc(record.scheduledDate || '-') + '</span>' +
        '<span class="maintenance-row-status mt-' + eff + '">' + STATUS_LABELS[eff] + '</span>' +
      '</div>';
  }

  /* ============================================================
     MODAL: TAMBAH / EDIT
     ============================================================ */
  function openModal(record, isEdit) {
    var items = getInventory();
    if (!items.length) {
      global.RentTrackApp.toast('Belum ada barang. Tambahkan barang dulu di menu Inventaris.', { type: 'warning' });
      return;
    }

    record = record || {};
    var itemOpts = items.map(function (i) {
      return '<option value="' + esc(i.id) + '"' +
        (record.itemId === i.id ? ' selected' : '') + '>' +
        esc(i.name) + (i.code ? ' (' + esc(i.code) + ')' : '') + '</option>';
    }).join('');

    var statusOpts = ['scheduled', 'progress', 'done'].map(function (s) {
      return '<option value="' + s + '"' +
        ((record.status || 'scheduled') === s ? ' selected' : '') + '>' +
        STATUS_LABELS[s] + '</option>';
    }).join('');

    var body = '' +
      '<form id="maint-form" novalidate>' +
        '<div class="form-group">' +
          '<label class="form-label">Barang <span class="req">*</span></label>' +
          '<select name="itemId" class="form-select" required>' +
            '<option value="">Pilih barang...</option>' + itemOpts +
          '</select>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Judul Perawatan <span class="req">*</span></label>' +
          '<input type="text" name="title" class="form-control" required ' +
            'placeholder="Contoh: Servis rutin, Ganti oli, Cek kelistrikan" ' +
            'value="' + esc(record.title || '') + '">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Deskripsi</label>' +
          '<textarea name="description" class="form-textarea" rows="2">' + esc(record.description || '') + '</textarea>' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="form-group">' +
            '<label class="form-label">Tanggal Jadwal <span class="req">*</span></label>' +
            '<input type="date" name="scheduledDate" class="form-control" required value="' + esc(record.scheduledDate || todayWIB()) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">Status</label>' +
            '<select name="status" class="form-select">' + statusOpts + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">Teknisi / Petugas</label>' +
          '<input type="text" name="technician" class="form-control" value="' + esc(record.technician || '') + '">' +
        '</div>' +
      '</form>';

    global.RentTrackApp.openModal({
      title: isEdit ? 'Edit Perawatan' : 'Tambah Perawatan',
      body: body,
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: isEdit ? 'Simpan Perubahan' : 'Tambah',
          variant: 'primary',
          onClick: function (root) {
            var form = root.querySelector('#maint-form');
            if (!form.checkValidity()) { form.reportValidity(); return true; }
            var fd = new FormData(form);
            var data = {
              itemId: (fd.get('itemId') || '').toString(),
              itemName: '',
              title: (fd.get('title') || '').toString().trim(),
              description: (fd.get('description') || '').toString().trim(),
              scheduledDate: (fd.get('scheduledDate') || '').toString(),
              status: (fd.get('status') || 'scheduled').toString(),
              technician: (fd.get('technician') || '').toString().trim()
            };

            if (!data.itemId || !data.title) {
              global.RentTrackApp.toast('Barang & judul wajib diisi', { type: 'warning' });
              return true;
            }

            var item = items.find(function (i) { return i.id === data.itemId; });
            if (item) data.itemName = item.name;

            var list = getList();
            if (isEdit && record.id) {
              var idx = list.findIndex(function (x) { return x.id === record.id; });
              if (idx >= 0) {
                list[idx] = Object.assign({}, list[idx], data, { updatedAt: new Date().toISOString() });
                logActivity('update', 'Perawatan <strong>' + esc(data.title) + '</strong> diperbarui');
                global.RentTrackApp.toast('Perawatan diperbarui', { type: 'success' });
              }
            } else {
              data.id = global.RentTrackApp.generateId('mnt');
              data.createdAt = new Date().toISOString();
              list.unshift(data);
              logActivity('create', 'Perawatan <strong>' + esc(data.title) + '</strong> ditambahkan');
              global.RentTrackApp.toast('Perawatan ditambahkan', { type: 'success' });
            }

            saveList(list);
            global.RentTrackApp.refreshCurrentPage();
          }
        }
      ]
    });
  }

  /* ============================================================
     ACTIONS
     ============================================================ */
  function markDone(recordId) {
    var list = getList();
    var idx = list.findIndex(function (x) { return x.id === recordId; });
    if (idx < 0) return;
    list[idx].status = 'done';
    list[idx].completedAt = new Date().toISOString();
    saveList(list);
    logActivity('update', 'Perawatan <strong>' + esc(list[idx].title) + '</strong> selesai');
    global.RentTrackApp.toast('Perawatan ditandai selesai', { type: 'success' });
    global.RentTrackApp.refreshCurrentPage();
  }

  function startProgress(recordId) {
    var list = getList();
    var idx = list.findIndex(function (x) { return x.id === recordId; });
    if (idx < 0) return;
    list[idx].status = 'progress';
    saveList(list);
    logActivity('update', 'Perawatan <strong>' + esc(list[idx].title) + '</strong> dimulai');
    global.RentTrackApp.toast('Perawatan dimulai', { type: 'info' });
    global.RentTrackApp.refreshCurrentPage();
  }

  function confirmDelete(record) {
    global.RentTrackApp.confirm({
      title: 'Hapus Perawatan?',
      message: 'Perawatan "' + (record.title || '') + '" akan dihapus dari daftar.',
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      saveList(getList().filter(function (x) { return x.id !== record.id; }));
      logActivity('delete', 'Perawatan <strong>' + esc(record.title) + '</strong> dihapus');
      global.RentTrackApp.toast('Perawatan dihapus', { type: 'info' });
      global.RentTrackApp.refreshCurrentPage();
    });
  }

  /* ============================================================
     MAIN RENDER
     ============================================================ */
  function render(container) {
    ensureMaintenance();
    var list = getList();

    if (!list.length) {
      container.innerHTML =
        '<div class="maintenance-wrap">' +
          '<div class="maintenance-toolbar">' +
            '<button type="button" class="btn-primary" id="maint-add-btn">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z"/></svg>' +
              'Tambah Perawatan' +
            '</button>' +
          '</div>' +
          '<div class="inv-empty">' +
            '<strong>Belum ada jadwal perawatan</strong>' +
            'Tambahkan jadwal perawatan rutin atau catatan servis untuk barang Anda.' +
          '</div>' +
        '</div>';
    } else {
      // Urutkan: overdue → scheduled → progress → done
      var order = { overdue: 0, scheduled: 1, progress: 2, done: 3 };
      var sorted = list.slice().sort(function (a, b) {
        return order[getEffectiveStatus(a)] - order[getEffectiveStatus(b)];
      });

      container.innerHTML = '' +
        '<div class="maintenance-wrap">' +
          '<div class="maintenance-toolbar">' +
            '<button type="button" class="btn-primary" id="maint-add-btn">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z"/></svg>' +
              'Tambah Perawatan' +
            '</button>' +
          '</div>' +
          '<div class="maintenance-list">' +
            sorted.map(buildRow).join('') +
          '</div>' +
        '</div>';
    }

    // Bind
    var addBtn = container.querySelector('#maint-add-btn');
    if (addBtn) addBtn.addEventListener('click', function () { openModal(null, false); });

    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';
      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var record = getList().find(function (x) { return x.id === id; });
        if (!record) return;
        if (action === 'mark-done') markDone(id);
        else if (action === 'start') startProgress(id);
        else if (action === 'edit') openModal(record, true);
        else if (action === 'delete') confirmDelete(record);
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('maintenance', {
    seed: function () { ensureMaintenance(); },
    render: render
  });

  /* Ekspor helper — pengingat (reminders.js) memakai ini */
  global.RentTrackMaintenance = {
    getList: getList,
    saveList: saveList,
    getEffectiveStatus: getEffectiveStatus,
    STATUS_LABELS: STATUS_LABELS
  };

})(window);