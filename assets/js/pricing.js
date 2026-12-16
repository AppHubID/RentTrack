/* ============================================================
   RentTrack — Pricing Module
   Bertanggung jawab atas:
   - Tabel harga semua barang (inline edit harga & satuan)
   - Kalkulator simulasi (barang × durasi × jumlah → biaya)
   - Menyimpan perubahan harga ke inventory
   - Log aktivitas perubahan harga
   - Menyimpan konfigurasi estimasi (multiplier late fee)
     yang dibaca late-fees.js

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackInventory
   ============================================================ */

(function (global) {
  'use strict';

  var K_INV = 'inventory';
  var K_ACT = 'activity';
  var K_PRICING = 'pricing_config';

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
  function ensureInventory() {
    var cfg = global.RentTrackApp.getBusinessConfig();
    if (!cfg) return [];
    return global.RentTrackStorage.ensureSeed(K_INV, function () {
      return cfg.seedItems.slice();
    });
  }

  function getItems() { return global.RentTrackStorage.get(K_INV, []); }
  function saveItems(list) { global.RentTrackStorage.set(K_INV, list); }

  function getConfig() {
    return global.RentTrackStorage.ensureSeed(K_PRICING, function () {
      return { lateFeeMultiplier: 0.5 };
    });
  }

  function saveConfig(cfg) {
    global.RentTrackStorage.set(K_PRICING, cfg);
  }

  /* ============================================================
     CALCULATION (mirror of rentals.js)
     ============================================================ */
  var UNITS = ['jam', '6jam', '12jam', 'hari', 'minggu', 'bulan', 'acara'];

  function calcDuration(unit, amount) {
    amount = Math.max(1, Number(amount) || 1);
    var dailyEquiv = {
      jam: 1 / 24,
      '6jam': 6 / 24,
      '12jam': 12 / 24,
      hari: 1,
      minggu: 7,
      bulan: 30,
      acara: 1
    };
    return amount * (dailyEquiv[unit] || 1);
  }

  /* ============================================================
     TABLE
     ============================================================ */
  function buildTableRow(item) {
    var unitOpts = UNITS.map(function (u) {
      return '<option value="' + u + '"' +
        ((item.priceUnit || 'hari') === u ? ' selected' : '') + '>' + u + '</option>';
    }).join('');

    return '' +
      '<tr data-id="' + esc(item.id) + '">' +
        '<td class="item-name-cell">' + esc(item.name) +
          (item.brand ? '<br><span style="font-size:0.72rem;color:#64748B">' + esc(item.brand) + '</span>' : '') +
        '</td>' +
        '<td class="item-code-cell">' + esc(item.code || '-') + '</td>' +
        '<td>' +
          '<input type="number" class="pricing-edit-input" data-field="price" data-id="' + esc(item.id) + '" ' +
          'value="' + (Number(item.price) || 0) + '" min="0" step="1000">' +
        '</td>' +
        '<td>' +
          '<select class="form-select" style="min-height:34px;padding:4px 28px 4px 8px;font-size:0.8rem" ' +
          'data-field="priceUnit" data-id="' + esc(item.id) + '">' + unitOpts + '</select>' +
        '</td>' +
        '<td class="price-cell">' + (Number(item.quantity) || 0) + ' unit</td>' +
      '</tr>';
  }

  function buildTable(items) {
    if (!items.length) {
      return '<div class="inv-empty">' +
        '<strong>Belum ada barang</strong>' +
        'Tambahkan barang di menu Inventaris untuk mengatur harga.' +
      '</div>';
    }
    return '' +
      '<div class="pricing-table-wrap">' +
        '<table class="pricing-table">' +
          '<thead><tr>' +
            '<th>Barang</th>' +
            '<th>Kode</th>' +
            '<th>Harga</th>' +
            '<th>Satuan</th>' +
            '<th>Stok</th>' +
          '</tr></thead>' +
          '<tbody>' +
            items.map(buildTableRow).join('') +
          '</tbody>' +
        '</table>' +
      '</div>';
  }

  /* ============================================================
     SIMULATOR
     ============================================================ */
  function buildSimulatorHtml(items) {
    var itemOpts = '<option value="">Pilih barang...</option>' +
      items.map(function (i) {
        return '<option value="' + esc(i.id) + '">' +
          esc(i.name) + ' — ' + rp(i.price || 0) + ' / ' + esc(i.priceUnit || 'hari') + '</option>';
      }).join('');

    return '' +
      '<div class="pricing-simulator">' +
        '<h3 class="pricing-simulator-title">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V5h14zM7 10h2v7H7zm4-3h2v10h-2zm4 6h2v4h-2z"/></svg>' +
          'Kalkulator Simulasi Biaya' +
        '</h3>' +
        '<div class="pricing-simulator-grid">' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Barang</label>' +
            '<select class="form-select" id="sim-item">' + itemOpts + '</select>' +
          '</div>' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Jumlah Unit</label>' +
            '<input type="number" class="form-control" id="sim-qty" value="1" min="1">' +
          '</div>' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Durasi Sewa</label>' +
            '<input type="number" class="form-control" id="sim-duration" value="1" min="1">' +
          '</div>' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Satuan Durasi</label>' +
            '<select class="form-select" id="sim-unit">' +
              UNITS.map(function (u) {
                return '<option value="' + u + '"' + (u === 'hari' ? ' selected' : '') + '>' + u + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="pricing-simulator-result">' +
          '<p class="pricing-simulator-result-label">Estimasi Total</p>' +
          '<p class="pricing-simulator-result-value" id="sim-result">Rp 0</p>' +
        '</div>' +
        '<p class="pricing-simulator-note">' +
          'Estimasi ini adalah simulasi demo. Harga dapat berbeda berdasarkan lokasi, kondisi, dan kebijakan pemilik rental.' +
        '</p>' +
      '</div>';
  }

  function computeSimulation() {
    var itemId = document.getElementById('sim-item')?.value;
    if (!itemId) return 0;

    var items = getItems();
    var item = items.find(function (i) { return i.id === itemId; });
    if (!item) return 0;

    var qty = Math.max(1, Number(document.getElementById('sim-qty')?.value) || 1);
    var duration = Math.max(1, Number(document.getElementById('sim-duration')?.value) || 1);
    var unit = document.getElementById('sim-unit')?.value || 'hari';

    // Konversi: harga per unit item → total kalau durasi berbeda satuan
    var itemDaily = calcDuration(item.priceUnit || 'hari', 1);
    var requestedDaily = calcDuration(unit, duration);
    var ratio = requestedDaily / itemDaily;

    var total = (Number(item.price) || 0) * ratio * qty;
    return Math.round(total);
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    ensureInventory();
    var items = getItems();

    container.innerHTML = '' +
      '<div class="pricing-wrap">' +
        '<div class="pricing-toolbar">' +
          '<div class="search-bar">' +
            '<span class="search-bar-icon" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
                '<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/>' +
              '</svg>' +
            '</span>' +
            '<input type="text" class="form-control" id="price-search" placeholder="Cari nama atau kode barang...">' +
          '</div>' +
          '<span class="inventory-toolbar-count" id="price-count"></span>' +
        '</div>' +
        '<div id="price-table-wrap">' + buildTable(items) + '</div>' +
        buildSimulatorHtml(items) +
      '</div>';

    // Update counter
    function updateCount() {
      var c = container.querySelector('#price-count');
      if (c) c.innerHTML = '<strong>' + items.length + '</strong> barang';
    }
    updateCount();

    // Bind search + inline edits (delegation once)
    if (container.dataset.rtBound !== '1') {
      container.dataset.rtBound = '1';

      var searchTimer = null;
      container.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'price-search') {
          if (searchTimer) clearTimeout(searchTimer);
          searchTimer = setTimeout(function () {
            var q = e.target.value.toLowerCase();
            var filtered = !q ? items : items.filter(function (i) {
              return ((i.name || '') + ' ' + (i.code || '')).toLowerCase().indexOf(q) !== -1;
            });
            var wrap = container.querySelector('#price-table-wrap');
            if (wrap) wrap.innerHTML = buildTable(filtered);
          }, 160);
        } else if (e.target && e.target.id === 'sim-item') {
          updateSim();
        } else if (e.target && (e.target.id === 'sim-qty' ||
                   e.target.id === 'sim-duration' ||
                   e.target.id === 'sim-unit')) {
          updateSim();
        }
      });

      container.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'sim-item') updateSim();
      });

      // Inline edit: blur (price) atau change (unit)
      container.addEventListener('change', function (e) {
        var t = e.target;
        if (!t || !t.dataset || !t.dataset.field) return;
        var field = t.dataset.field;
        var id = t.dataset.id;
        var itemsNow = getItems();
        var idx = itemsNow.findIndex(function (x) { return x.id === id; });
        if (idx < 0) return;

        if (field === 'price') {
          var val = Math.max(0, Number(t.value) || 0);
          if (val !== Number(itemsNow[idx].price)) {
            itemsNow[idx].price = val;
            saveItems(itemsNow);
            logActivity('update', 'Harga <strong>' + esc(itemsNow[idx].name) + '</strong> diubah menjadi ' + rp(val));
            global.RentTrackApp.toast('Harga diperbarui', { type: 'success' });
            items = itemsNow;
            updateSim();
          }
        } else if (field === 'priceUnit') {
          itemsNow[idx].priceUnit = t.value;
          saveItems(itemsNow);
          logActivity('update', 'Satuan harga <strong>' + esc(itemsNow[idx].name) + '</strong> → ' + t.value);
          global.RentTrackApp.toast('Satuan harga diperbarui', { type: 'success' });
          items = itemsNow;
          updateSim();
        }
      });
    }

    function updateSim() {
      var resEl = container.querySelector('#sim-result');
      if (resEl) resEl.textContent = rp(computeSimulation());
    }
    updateSim();
  }

  /* ============================================================
     REGISTER + EXPORT
     ============================================================ */
  global.RentTrackApp.registerModule('pricing', {
    seed: function () { ensureInventory(); ensureSeedConfig(); },
    render: render
  });

  function ensureSeedConfig() {
    return global.RentTrackStorage.ensureSeed(K_PRICING, function () {
      return { lateFeeMultiplier: 0.5 };
    });
  }

  global.RentTrackPricing = {
    getItems: getItems,
    saveItems: saveItems,
    getConfig: getConfig,
    saveConfig: saveConfig,
    calcDuration: calcDuration,
    UNITS: UNITS
  };

})(window);