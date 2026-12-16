/* ============================================================
   RentTrack — Condition Documentation Module
   Bertanggung jawab atas:
   - Memilih transaksi & mencatat kondisi barang SEBELUM sewa
     dan SESUDAH pengembalian
   - Checklist kelengkapan (dapat disesuaikan)
   - Catatan kerusakan / keterangan
   - Foto dokumentasi via input file (preview sementara, base64)
   - Menyimpan record ke storage `conditions`
   - Terhubung ke rentals (rentalId) & inventory (itemId)

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackProtection
   ============================================================ */

(function (global) {
  'use strict';

  var K_RTN = 'rentals';
  var K_INV = 'inventory';
  var K_COND = 'conditions';
  var K_ACT = 'activity';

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
  function ensureConditions() {
    return global.RentTrackStorage.ensureSeed(K_COND, function () { return []; });
  }

  function getConditions() { return global.RentTrackStorage.get(K_COND, []); }
  function saveConditions(list) { global.RentTrackStorage.set(K_COND, list); }

  function getRentals() { return global.RentTrackStorage.get(K_RTN, []); }
  function getInventory() { return global.RentTrackStorage.get(K_INV, []); }

  function getConditionByRental(rentalId) {
    return getConditions().find(function (c) { return c.rentalId === rentalId; });
  }

  /* ============================================================
     CHECKLIST TEMPLATE
     ============================================================ */
  var DEFAULT_CHECKLIST = [
    'Barang utama lengkap',
    'Aksesori & kelengkapan sesuai',
    'Tidak ada kerusakan fisik',
    'Berfungsi normal'
  ];

  /* ============================================================
     STATE
     ============================================================ */
  var currentRentalId = null;
  var draftBefore = null;
  var draftAfter = null;
  var _container = null;

  /* ============================================================
     RENDER LIST RENTAL (pilihan)
     ============================================================ */
  function buildRentalOption(rental) {
    return '' +
      '<div class="condition-picker-item" data-rental-id="' + esc(rental.id) + '" ' +
      '     style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;border:1.5px solid #E2E8F0;background:#fff;cursor:pointer;transition:border-color .15s">' +
        '<div style="flex:1;min-width:0">' +
          '<p style="margin:0 0 2px;font-size:.86rem;font-weight:700;color:#0F2A4A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
            esc(rental.itemName || 'Barang') +
          '</p>' +
          '<p style="margin:0;font-size:.74rem;color:#64748B">' +
            esc(rental.code || '-') + ' • ' + esc(rental.customerName || '-') +
          '</p>' +
        '</div>' +
        '<span style="font-size:.68rem;font-weight:800;padding:3px 8px;border-radius:999px;background:#F1F5F9;color:#475569;text-transform:uppercase;letter-spacing:.3px">' +
          esc(rental.status || '-') +
        '</span>' +
      '</div>';
  }

  /* ============================================================
     BUILD PANEL (before / after)
     ============================================================ */
  function buildPanel(side, data) {
    var isBefore = side === 'before';
    var iconCls = isBefore ? 'before' : 'after';
    var title = isBefore ? 'Kondisi Sebelum Sewa' : 'Kondisi Setelah Kembali';

    var checklist = data.checklist || DEFAULT_CHECKLIST.map(function (label) {
      return { label: label, checked: false };
    });

    var checklistHtml = checklist.map(function (item, idx) {
      return '' +
        '<label class="condition-checklist-item' + (item.checked ? ' is-checked' : '') + '">' +
          '<input type="checkbox" data-side="' + side + '" data-idx="' + idx + '" ' +
            (item.checked ? 'checked' : '') + '>' +
          '<span>' + esc(item.label) + '</span>' +
        '</label>';
    }).join('');

    var photos = data.photos || [];
    var photosHtml = '';
    if (photos.length) {
      photosHtml = '<div class="condition-photos">' +
        photos.map(function (p, idx) {
          return '<img src="' + esc(p) + '" alt="Foto ' + (idx + 1) + '" class="condition-photo" ' +
            'data-side="' + side + '" data-photo-idx="' + idx + '" ' +
            'onclick="this.parentNode.parentNode && document.dispatchEvent(new CustomEvent(\'rt-photo-preview\',{detail:{src:this.src}}))">';
        }).join('') +
      '</div>';
    }

    return '' +
      '<div class="condition-panel" data-side="' + side + '">' +
        '<div class="condition-panel-header">' +
          '<div class="condition-panel-header-icon ' + iconCls + '">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm-1 15-4-4 1.4-1.4L11 14.2l6.6-6.6L19 9z"/></svg>' +
          '</div>' +
          '<h4 class="condition-panel-title">' + title + '</h4>' +
        '</div>' +
        '<div class="condition-panel-body">' +
          '<div>' +
            '<p class="condition-notes-label">Kelengkapan</p>' +
            '<div class="condition-checklist">' + checklistHtml + '</div>' +
          '</div>' +
          '<div>' +
            '<p class="condition-notes-label">Catatan' + (isBefore ? ' sebelum' : ' kerusakan / sesudah') + '</p>' +
            '<textarea class="form-textarea" data-side="' + side + '" data-field="notes" rows="2" ' +
              'placeholder="' + (isBefore ? 'Contoh: kondisi awal baik, tidak ada lecet.' : 'Contoh: ada goresan halus di sisi kanan.') + '">' +
              esc(data.notes || '') +
            '</textarea>' +
          '</div>' +
          '<div>' +
            '<p class="condition-notes-label">Foto Dokumentasi (maks 3)</p>' +
            photosHtml +
            '<input type="file" accept="image/*" class="inv-form-photo-input" data-side="' + side + '" ' +
              'data-field="photo" ' + (photos.length >= 3 ? 'disabled' : '') + '>' +
            '<p class="form-hint">Foto disimpan sementara di browser untuk demo — tidak permanen.</p>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     RENDER PANELS EDITOR
     ============================================================ */
  function renderPanels(rental) {
    if (!_container) return;
    var existing = getConditionByRental(rental.id);

    draftBefore = existing && existing.before
      ? JSON.parse(JSON.stringify(existing.before))
      : { notes: '', checklist: DEFAULT_CHECKLIST.map(function (l) { return { label: l, checked: false }; }), photos: [] };
    draftAfter = existing && existing.after
      ? JSON.parse(JSON.stringify(existing.after))
      : { notes: '', checklist: DEFAULT_CHECKLIST.map(function (l) { return { label: l, checked: false }; }), photos: [] };

    var wrap = _container.querySelector('#cond-editor-wrap');
    if (!wrap) return;

    wrap.innerHTML = '' +
      '<div class="condition-columns">' +
        buildPanel('before', draftBefore) +
        buildPanel('after', draftAfter) +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">' +
        '<button type="button" class="btn-primary" id="cond-save-btn">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7zm-5 16a3 3 0 1 1 3-3 3 3 0 0 1-3 3zm3-10H5V5h10z"/></svg>' +
          'Simpan Dokumentasi' +
        '</button>' +
        '<button type="button" class="btn-outline" id="cond-cancel-btn">Batal</button>' +
      '</div>';
  }

  /* ============================================================
     EVENT HANDLERS (delegated)
     ============================================================ */
  function handleChecklistChange(checkbox) {
    var side = checkbox.getAttribute('data-side');
    var idx = parseInt(checkbox.getAttribute('data-idx'), 10);
    if ((side !== 'before' && side !== 'after') || isNaN(idx)) return;

    var target = side === 'before' ? draftBefore : draftAfter;
    if (target.checklist[idx]) {
      target.checklist[idx].checked = checkbox.checked;
    }
    var label = checkbox.closest('.condition-checklist-item');
    if (label) label.classList.toggle('is-checked', checkbox.checked);
  }

  function handleNotesChange(textarea) {
    var side = textarea.getAttribute('data-side');
    if (side !== 'before' && side !== 'after') return;
    var target = side === 'before' ? draftBefore : draftAfter;
    target.notes = textarea.value;
  }

  function handlePhotoUpload(input) {
    var side = input.getAttribute('data-side');
    if (side !== 'before' && side !== 'after') return;
    var file = input.files && input.files[0];
    if (!file) return;

    var target = side === 'before' ? draftBefore : draftAfter;
    if (target.photos.length >= 3) {
      global.RentTrackApp.toast('Maksimal 3 foto per sisi', { type: 'warning' });
      input.value = '';
      return;
    }

    if (!/^image\//.test(file.type)) {
      global.RentTrackApp.toast('Hanya file gambar yang didukung', { type: 'warning' });
      input.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      global.RentTrackApp.toast('Ukuran foto maksimal 2MB', { type: 'warning' });
      input.value = '';
      return;
    }

    var reader = new FileReader();
    reader.onload = function (ev) {
      target.photos.push(ev.target.result);
      if (currentRentalId) {
        var rental = getRentals().find(function (r) { return r.id === currentRentalId; });
        if (rental) renderPanels(rental);
      }
    };
    reader.onerror = function () {
      global.RentTrackApp.toast('Gagal membaca foto', { type: 'error' });
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  function handleSave() {
    if (!currentRentalId) return;
    var rental = getRentals().find(function (r) { return r.id === currentRentalId; });
    if (!rental) return;

    var list = getConditions();
    var existingIdx = list.findIndex(function (c) { return c.rentalId === currentRentalId; });

    var record = {
      id: existingIdx >= 0 ? list[existingIdx].id : global.RentTrackApp.generateId('cond'),
      rentalId: rental.id,
      itemId: rental.itemId || '',
      itemName: rental.itemName || '',
      code: rental.code || '',
      before: draftBefore,
      after: draftAfter,
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      list[existingIdx] = record;
      logActivity('update', 'Dokumentasi kondisi <strong>' + esc(rental.code || rental.itemName) + '</strong> diperbarui');
    } else {
      list.unshift(record);
      logActivity('create', 'Dokumentasi kondisi <strong>' + esc(rental.code || rental.itemName) + '</strong> dibuat');
    }

    saveConditions(list);
    global.RentTrackApp.toast('Dokumentasi kondisi disimpan', { type: 'success' });

    // Re-render daftar rental + reset
    currentRentalId = null;
    render(_container);
  }

  /* ============================================================
     MAIN RENDER
     ============================================================ */
  function render(container) {
    ensureConditions();
    _container = container;

    var rentals = getRentals();

    if (!rentals.length) {
      container.innerHTML =
        '<div class="condition-wrap">' +
          '<div class="inv-empty">' +
            '<strong>Belum ada transaksi</strong>' +
            'Buat transaksi penyewaan terlebih dahulu untuk mencatat kondisi barang sebelum & sesudah sewa.' +
          '</div>' +
        '</div>';
      return;
    }

    var pickerHtml = '<div class="condition-picker">' +
      '<select class="form-select" id="cond-rental-picker" aria-label="Pilih transaksi">' +
        '<option value="">Pilih transaksi untuk didokumentasikan...</option>' +
        rentals.map(function (r) {
          return '<option value="' + esc(r.id) + '">' +
            esc(r.code || '') + ' — ' + esc(r.itemName || '') +
            ' (' + esc(r.customerName || '') + ')' +
          '</option>';
        }).join('') +
      '</select>' +
    '</div>';

    container.innerHTML = '' +
      '<div class="condition-wrap">' +
        pickerHtml +
        '<div id="cond-editor-wrap"></div>' +
      '</div>';

    // Bind picker
    var picker = container.querySelector('#cond-rental-picker');
    if (picker) {
      picker.addEventListener('change', function () {
        var val = picker.value;
        if (!val) {
          currentRentalId = null;
          var wrap = container.querySelector('#cond-editor-wrap');
          if (wrap) wrap.innerHTML = '';
          return;
        }
        currentRentalId = val;
        var rental = getRentals().find(function (r) { return r.id === val; });
        if (rental) renderPanels(rental);
      });
    }

    // Delegated events (bind sekali)
    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      container.addEventListener('change', function (e) {
        if (e.target && e.target.type === 'checkbox') {
          handleChecklistChange(e.target);
        } else if (e.target && e.target.type === 'file') {
          handlePhotoUpload(e.target);
        }
      });

      container.addEventListener('input', function (e) {
        if (e.target && e.target.tagName === 'TEXTAREA') {
          handleNotesChange(e.target);
        }
      });

      container.addEventListener('click', function (e) {
        if (e.target && e.target.id === 'cond-save-btn') {
          handleSave();
        } else if (e.target && e.target.id === 'cond-cancel-btn') {
          currentRentalId = null;
          render(container);
        }
      });
    }
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('condition', {
    seed: function () { ensureConditions(); },
    render: render
  });

  /* Ekspor helper — dipakai returns.js / documents.js bila perlu */
  global.RentTrackCondition = {
    getConditions: getConditions,
    saveConditions: saveConditions,
    getConditionByRental: getConditionByRental
  };

})(window);