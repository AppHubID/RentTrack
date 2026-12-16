/* ============================================================
   RentTrack — Settings Module
   Bertanggung jawab atas:
   - Profil usaha: nama usaha, jenis usaha, alamat, kontak
   - Preferensi tampilan: tema warna aksen (simple), reduced motion
   - Pengaturan harga: multiplier keterlambatan
   - Danger zone: reset semua data demo + ganti jenis usaha
   - Info: penyimpanan lokal, reset otomatis 00.00 WIB

   Dependensi: RentTrackApp, RentTrackStorage, RentTrackPricing,
               RentTrackReturns (multiplier)
   ============================================================ */

(function (global) {
  'use strict';

  var K_SETTINGS = 'settings';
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

  function getBusinessConfig() {
    return global.RentTrackApp.getBusinessConfig();
  }

  function getSettings() {
    var cfg = getBusinessConfig();
    return global.RentTrackStorage.get(K_SETTINGS, {
      businessName: cfg ? cfg.name : 'RentTrack Rental',
      address: '',
      phone: '',
      email: '',
      ownerName: '',
      themeAccent: 'blue',
      reducedMotion: false
    });
  }

  function saveSettings(s) {
    global.RentTrackStorage.set(K_SETTINGS, s);
  }

  function getMultiplier() {
    var cfg = global.RentTrackStorage.get('pricing_config', {});
    return typeof cfg.lateFeeMultiplier === 'number' ? cfg.lateFeeMultiplier : 0.5;
  }

  function saveMultiplier(val) {
    var cfg = global.RentTrackStorage.get('pricing_config', {});
    cfg.lateFeeMultiplier = val;
    global.RentTrackStorage.set('pricing_config', cfg);
  }

  /* ============================================================
     APPLY THEME ACCENT (simple)
     ============================================================ */
  function applyTheme(accent) {
    var palette = {
      blue: { primary: '#1E5BA8', light: '#2F74C8' },
      orange: { primary: '#FF8A00', light: '#FFB65C' },
      green: { primary: '#16A34A', light: '#4ADE80' }
    };
    var p = palette[accent] || palette.blue;
    try {
      document.documentElement.style.setProperty('--color-blue', p.primary);
      document.documentElement.style.setProperty('--color-blue-light', p.light);
    } catch (e) {}
  }

  /* ============================================================
     RENDER — form utama
     ============================================================ */
  function buildProfileSection(settings, cfg) {
    return '' +
      '<div class="settings-section">' +
        '<div class="settings-section-header">' +
          '<div class="settings-section-icon">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="settings-section-title">Profil Usaha</h3>' +
            '<p class="settings-section-sub">Nama usaha & kontak yang akan tampil di dokumen</p>' +
          '</div>' +
        '</div>' +
        '<div class="settings-section-body">' +
          '<div class="settings-business-badge">' +
            '<img src="assets/img/logo.png" alt="Logo" onerror="window.RentTrackProtection && window.RentTrackProtection.applyImageFallback(this)">' +
            '<div class="settings-business-badge-info">' +
              '<p class="settings-business-badge-label">Jenis Usaha Aktif</p>' +
              '<p class="settings-business-badge-value">' + esc(cfg ? cfg.name : 'Belum dipilih') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="settings-form-grid">' +
            '<div class="form-group form-group-full" style="margin:0">' +
              '<label class="form-label">Nama Usaha</label>' +
              '<input type="text" id="set-business-name" class="form-control" value="' + esc(settings.businessName || '') + '">' +
            '</div>' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Nama Pemilik</label>' +
              '<input type="text" id="set-owner-name" class="form-control" value="' + esc(settings.ownerName || '') + '">' +
            '</div>' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">No. WhatsApp</label>' +
              '<input type="tel" id="set-phone" class="form-control" value="' + esc(settings.phone || '') + '">' +
            '</div>' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Email</label>' +
              '<input type="email" id="set-email" class="form-control" value="' + esc(settings.email || '') + '">' +
            '</div>' +
            '<div class="form-group" style="margin:0">' +
              '<label class="form-label">Alamat</label>' +
              '<input type="text" id="set-address" class="form-control" value="' + esc(settings.address || '') + '">' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<button type="button" class="btn-primary" id="set-save-profile">Simpan Profil</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function buildPricingSection(settings) {
    var mult = getMultiplier();
    var pct = Math.round(mult * 100);

    return '' +
      '<div class="settings-section">' +
        '<div class="settings-section-header">' +
          '<div class="settings-section-icon" style="background:rgba(255,138,0,.1);color:#E07600;border-color:rgba(255,138,0,.25)">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm.3 15.5v.8h-1.2v-.8A5 5 0 0 1 7.6 15l1.5-.9a2.5 2.5 0 0 0 2.5 1.7c1.1 0 1.9-.6 1.9-1.4s-.7-1.3-2.1-1.7c-1.9-.5-3.2-1.1-3.2-2.8A2.9 2.9 0 0 1 11 8.2V7.5h1.2v.7a4 4 0 0 1 2.7 1.4l-1.3 1a2 2 0 0 0-1.8-1c-.9 0-1.6.4-1.6 1.2s.7 1.1 2.1 1.5c1.9.5 3.2 1.2 3.2 3a3 3 0 0 1-2.9 2.9z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="settings-section-title">Pengaturan Harga &amp; Keterlambatan</h3>' +
            '<p class="settings-section-sub">Multiplier tarif keterlambatan (berlaku untuk semua transaksi)</p>' +
          '</div>' +
        '</div>' +
        '<div class="settings-section-body">' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Multiplier Tarif Keterlambatan</label>' +
            '<div style="display:flex;gap:8px;align-items:center">' +
              '<input type="number" id="set-multiplier" class="form-control" min="0" max="5" step="0.1" ' +
              'value="' + mult + '" style="max-width:140px">' +
              '<span style="font-size:0.82rem;color:#64748B">= ' + pct + '% dari harga harian per hari keterlambatan</span>' +
            '</div>' +
            '<p class="form-hint">Contoh: nilai 0.5 artinya 50% dari harga harian barang per hari keterlambatan. Nilai 1.0 = 100%.</p>' +
          '</div>' +
          '<div>' +
            '<button type="button" class="btn-primary" id="set-save-pricing">Simpan</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function buildDisplaySection(settings) {
    var accents = [
      { v: 'blue', l: 'Biru' },
      { v: 'orange', l: 'Oranye' },
      { v: 'green', l: 'Hijau' }
    ];

    return '' +
      '<div class="settings-section">' +
        '<div class="settings-section-header">' +
          '<div class="settings-section-icon" style="background:rgba(15,42,74,.08);color:#0F2A4A;border-color:rgba(15,42,74,.15)">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm4-9h-4V7h-2v4H6v2h4v4h2v-4h4z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="settings-section-title">Preferensi Tampilan</h3>' +
            '<p class="settings-section-sub">Sesuaikan tampilan dasar aplikasi</p>' +
          '</div>' +
        '</div>' +
        '<div class="settings-section-body">' +
          '<div class="form-group" style="margin:0">' +
            '<label class="form-label">Warna Aksen</label>' +
            '<select class="form-select" id="set-accent">' +
              accents.map(function (a) {
                return '<option value="' + a.v + '"' + ((settings.themeAccent || 'blue') === a.v ? ' selected' : '') + '>' + a.l + '</option>';
              }).join('') +
            '</select>' +
            '<p class="form-hint">Mengubah warna aksen tombol dan elemen utama (opsional).</p>' +
          '</div>' +
          '<div class="settings-switch-row">' +
            '<div class="settings-switch-label">' +
              '<strong>Kurangi Animasi</strong>' +
              '<span>Matikan transisi/animasi untuk performa atau kenyamanan</span>' +
            '</div>' +
            '<button type="button" class="settings-switch" id="set-reduced-motion" role="switch" ' +
              'aria-checked="' + (settings.reducedMotion ? 'true' : 'false') + '"></button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function buildDangerSection(cfg) {
    return '' +
      '<div class="settings-section">' +
        '<div class="settings-section-header">' +
          '<div class="settings-section-icon" style="background:rgba(220,38,38,.1);color:#DC2626;border-color:rgba(220,38,38,.25)">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="settings-section-title">Zona Berbahaya</h3>' +
            '<p class="settings-section-sub">Tindakan yang menghapus data demo</p>' +
          '</div>' +
        '</div>' +
        '<div class="settings-section-body">' +
          '<div class="settings-danger-zone">' +
            '<p class="settings-danger-zone-title">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>' +
              'Reset Data Demo' +
            '</p>' +
            '<p class="settings-danger-zone-desc">' +
              'Semua data demo (inventaris, pelanggan, transaksi, dokumen, dll.) akan dikembalikan ke data awal sesuai jenis usaha aktif. ' +
              'Tindakan ini tidak dapat dibatalkan. Data demo juga direset otomatis setiap 00.00 WIB.' +
            '</p>' +
            '<div class="settings-danger-zone-actions">' +
              '<button type="button" class="btn-danger" id="set-reset-demo">Reset Sekarang</button>' +
            '</div>' +
          '</div>' +
          '<div class="settings-danger-zone">' +
            '<p class="settings-danger-zone-title">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>' +
              'Ganti Jenis Usaha' +
            '</p>' +
            '<p class="settings-danger-zone-desc">' +
              'Jenis usaha saat ini: <strong>' + esc(cfg ? cfg.name : '-') + '</strong>. ' +
              'Mengganti jenis usaha akan menghapus seluruh data demo yang ada dan memuat data awal sesuai jenis usaha baru.' +
            '</p>' +
            '<div class="settings-danger-zone-actions">' +
              '<button type="button" class="btn-outline" id="set-change-business">Ganti Jenis Usaha</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function buildInfoSection() {
    return '' +
      '<div class="settings-section">' +
        '<div class="settings-section-header">' +
          '<div class="settings-section-icon">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<h3 class="settings-section-title">Informasi Penyimpanan</h3>' +
            '<p class="settings-section-sub">Semua data tersimpan di browser lokal Anda</p>' +
          '</div>' +
        '</div>' +
        '<div class="settings-section-body">' +
          '<div class="about-info-list" style="display:flex;flex-direction:column;gap:8px">' +
            '<div class="document-info-row"><span class="label">Penyimpanan</span><span class="value">Browser LocalStorage</span></div>' +
            '<div class="document-info-row"><span class="label">Reset Otomatis</span><span class="value">Setiap 00.00 WIB</span></div>' +
            '<div class="document-info-row"><span class="label">Sinkronisasi Cloud</span><span class="value">Tidak tersedia (demo lokal)</span></div>' +
            '<div class="document-info-row"><span class="label">Pembayaran Nyata</span><span class="value">Tidak tersedia (simulasi)</span></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ============================================================
     EVENT HANDLERS
     ============================================================ */
  function handleSaveProfile() {
    var s = getSettings();
    s.businessName = (document.getElementById('set-business-name')?.value || '').trim();
    s.ownerName = (document.getElementById('set-owner-name')?.value || '').trim();
    s.phone = (document.getElementById('set-phone')?.value || '').trim();
    s.email = (document.getElementById('set-email')?.value || '').trim();
    s.address = (document.getElementById('set-address')?.value || '').trim();
    saveSettings(s);
    logActivity('setting', 'Profil usaha diperbarui');
    global.RentTrackApp.toast('Profil usaha disimpan', { type: 'success' });
  }

  function handleSavePricing() {
    var val = Math.max(0, Number(document.getElementById('set-multiplier')?.value) || 0.5);
    saveMultiplier(val);
    logActivity('setting', 'Multiplier keterlambatan diubah menjadi ' + Math.round(val * 100) + '%');
    global.RentTrackApp.toast('Pengaturan harga disimpan', { type: 'success' });
  }

  function handleAccentChange(val) {
    var s = getSettings();
    s.themeAccent = val;
    saveSettings(s);
    applyTheme(val);
    logActivity('setting', 'Warna aksen diubah menjadi ' + val);
    global.RentTrackApp.toast('Warna aksen diperbarui', { type: 'success' });
  }

  function handleReducedMotion() {
    var s = getSettings();
    s.reducedMotion = !s.reducedMotion;
    saveSettings(s);
    var btn = document.getElementById('set-reduced-motion');
    if (btn) btn.setAttribute('aria-checked', s.reducedMotion ? 'true' : 'false');

    // Toggle class untuk CSS
    if (s.reducedMotion) {
      document.documentElement.style.setProperty('--rt-reduced', '1');
      document.body.style.scrollBehavior = 'auto';
    } else {
      document.documentElement.style.removeProperty('--rt-reduced');
      document.body.style.scrollBehavior = '';
    }
    logActivity('setting', 'Preferensi gerakan dikurangi: ' + (s.reducedMotion ? 'aktif' : 'nonaktif'));
    global.RentTrackApp.toast('Preferensi animasi disimpan', { type: 'success' });
  }

  function handleResetDemo() {
    global.RentTrackApp.confirm({
      title: 'Reset Semua Data Demo?',
      message: 'Seluruh data demo akan dihapus dan dikembalikan ke data awal. Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Ya, Reset Sekarang',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      logActivity('setting', 'Data demo direset manual');
      global.RentTrackStorage.performReset({
        preserveBusiness: true,
        reason: 'manual',
        silent: false
      });
    });
  }

  function handleChangeBusiness() {
    global.RentTrackApp.confirm({
      title: 'Ganti Jenis Usaha?',
      message: 'Semua data demo akan dihapus dan diganti data awal sesuai jenis usaha baru.',
      confirmLabel: 'Lanjut Ganti',
      cancelLabel: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      // Delegate ke app (dialog modal pilihan jenis usaha)
      var btn = document.getElementById('btn-change-business');
      if (btn) btn.click();
    });
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render(container) {
    var settings = getSettings();
    var cfg = getBusinessConfig();

    // Apply theme yang tersimpan
    applyTheme(settings.themeAccent || 'blue');
    if (settings.reducedMotion) {
      document.documentElement.style.setProperty('--rt-reduced', '1');
    }

    container.innerHTML = '' +
      '<div class="settings-wrap">' +
        buildProfileSection(settings, cfg) +
        buildPricingSection(settings) +
        buildDisplaySection(settings) +
        buildDangerSection(cfg) +
        buildInfoSection() +
      '</div>';

    // Bind (langsung, karena elemen form unik di render ini)
    var saveProfile = container.querySelector('#set-save-profile');
    if (saveProfile) saveProfile.addEventListener('click', handleSaveProfile);

    var savePricing = container.querySelector('#set-save-pricing');
    if (savePricing) savePricing.addEventListener('click', handleSavePricing);

    var accentSel = container.querySelector('#set-accent');
    if (accentSel) {
      accentSel.addEventListener('change', function () {
        handleAccentChange(accentSel.value);
      });
    }

    var rmBtn = container.querySelector('#set-reduced-motion');
    if (rmBtn) rmBtn.addEventListener('click', handleReducedMotion);

    var resetBtn = container.querySelector('#set-reset-demo');
    if (resetBtn) resetBtn.addEventListener('click', handleResetDemo);

    var changeBizBtn = container.querySelector('#set-change-business');
    if (changeBizBtn) changeBizBtn.addEventListener('click', handleChangeBusiness);
  }

  /* ============================================================
     REGISTER
     ============================================================ */
  global.RentTrackApp.registerModule('settings', {
    render: render
  });

  /* Ekspor helper — dokumen & perjanjian memakai settings ini */
  global.RentTrackSettings = {
    getSettings: getSettings,
    saveSettings: saveSettings
  };

})(window);