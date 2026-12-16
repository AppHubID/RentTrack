/* ============================================================
   RentTrack — Navigation Module
   Bertanggung jawab atas:
   - Membangun menu sidebar (grup + item)
   - Menangani klik navigasi (→ RentTrackApp.goToPage)
   - Mobile drawer (buka/tutup + overlay + ESC)
   - Menandai item aktif saat halaman berganti
   - Update judul topbar & aria
   - Mendukung klik keyboard & aria-current

   API publik: window.RentTrackNav
   ============================================================ */

(function (global) {
  'use strict';

  /* ============================================================
     KONFIGURASI MENU
     Urutan grup & item di sidebar. Ikon berupa SVG inline.
     ============================================================ */

  var ICONS = {
    dashboard:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z"/></svg>',
    inventory:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20.5 7.3 12 2 3.5 7.3 12 12.6zm-16 1.4v8.6L11 21v-8.6zm7 0v8.6L19 21v-8.6z"/></svg>',
    category:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"/></svg>',
    availability:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm-1 15-4-4 1.4-1.4L11 14.2l6.6-6.6L19 9z"/></svg>',
    qr:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm4 0h3v3h-3zm-4 4h3v3h-3zm4 0h3v3h-3z"/></svg>',
    condition:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm4 18H6V4h7v5h5zM8 12h8v2H8zm0 4h8v2H8z"/></svg>',
    maintenance:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>',
    customers:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3zm-8 0c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5c0-2.3-4.7-3.5-7-3.5zm8 0c-.3 0-.6 0-1 .1 1.2.9 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z"/></svg>',
    'customer-history':
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9.1.1L9 12H6a7 7 0 1 1 7 7 6.9 6.9 0 0 1-4.9-2l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z"/></svg>',
    rentals:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14zM7 10h5v5H7z"/></svg>',
    packages:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M21 6.5 12 2 3 6.5v11L12 22l9-4.5zM12 4.3 17.7 7 12 9.7 6.3 7zm-7 3.6 6 3v8.3l-6-3zm8 11.3v-8.3l6-3v8.3z"/></svg>',
    calendar:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14z"/></svg>',
    returns:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20 8h-3V4H3v13h2v3h14v-3h2zm-2 6H5V6h13zM8 20v-2h8v2z"/></svg>',
    deposit:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm.3 15.5v.8h-1.2v-.8A5 5 0 0 1 7.6 15l1.5-.9a2.5 2.5 0 0 0 2.5 1.7c1.1 0 1.9-.6 1.9-1.4s-.7-1.3-2.1-1.7c-1.9-.5-3.2-1.1-3.2-2.8A2.9 2.9 0 0 1 11 8.2V7.5h1.2v.7a4 4 0 0 1 2.7 1.4l-1.3 1a2 2 0 0 0-1.8-1c-.9 0-1.6.4-1.6 1.2s.7 1.1 2.1 1.5c1.9.5 3.2 1.2 3.2 3a3 3 0 0 1-2.9 2.9z"/></svg>',
    late:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>',
    documents:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm4 18H6V4h7v5h5zM8 12h8v2H8zm0 4h8v2H8z"/></svg>',
    agreements:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3 5h18v2H3zm0 4h12v2H3zm0 4h18v2H3zm0 4h12v2H3z"/></svg>',
    reminders:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.9V4a1 1 0 0 0-2 0v1.1A6 6 0 0 0 6 11v5l-2 2v1h16v-1z"/></svg>',
    reports:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z"/></svg>',
    analytics:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V5h14zM7 10h2v7H7zm4-3h2v10h-2zm4 6h2v4h-2z"/></svg>',
    activity:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9.1.1L9 12H6a7 7 0 1 1 7 7 6.9 6.9 0 0 1-4.9-2l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z"/></svg>',
    settings:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19.4 13a7.8 7.8 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2L16.7 6a7.7 7.7 0 0 0-1.7-1l-.3-2.2a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0-.5.5L9.4 5a7.7 7.7 0 0 0-1.7 1L5.4 5.1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L5 11a7.8 7.8 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5a.5.5 0 0 0 .6.2l2.3-.8c.5.4 1.1.7 1.7 1l.3 2.2a.5.5 0 0 0 .5.5h4a.5.5 0 0 0 .5-.5l.3-2.2c.6-.3 1.2-.6 1.7-1l2.3.8a.5.5 0 0 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6zM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5z"/></svg>',
    about:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>'
  };

  var MENU_GROUPS = [
    {
      label: null, // tanpa grup (bagian utama)
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' }
      ]
    },
    {
      label: 'Inventaris',
      items: [
        { id: 'inventory', label: 'Inventaris', icon: 'inventory' },
        { id: 'categories', label: 'Kategori', icon: 'category' },
        { id: 'availability', label: 'Ketersediaan', icon: 'availability' },
        { id: 'qr-inventory', label: 'QR Inventaris', icon: 'qr' },
        { id: 'condition', label: 'Dokumentasi Kondisi', icon: 'condition' },
        { id: 'maintenance', label: 'Perawatan', icon: 'maintenance' }
      ]
    },
    {
      label: 'Pelanggan',
      items: [
        { id: 'customers', label: 'Pelanggan', icon: 'customers' },
        { id: 'customer-history', label: 'Riwayat Pelanggan', icon: 'customer-history' }
      ]
    },
    {
      label: 'Penyewaan',
      items: [
        { id: 'rentals', label: 'Transaksi Penyewaan', icon: 'rentals' },
        { id: 'rental-packages', label: 'Paket Penyewaan', icon: 'packages' },
        { id: 'calendar', label: 'Kalender', icon: 'calendar' },
        { id: 'returns', label: 'Pengembalian', icon: 'returns' },
        { id: 'deposit', label: 'Deposit', icon: 'deposit' },
        { id: 'late-fees', label: 'Biaya Keterlambatan', icon: 'late' }
      ]
    },
    {
      label: 'Dokumen',
      items: [
        { id: 'documents', label: 'Dokumen', icon: 'documents' },
        { id: 'agreements', label: 'Surat Perjanjian', icon: 'agreements' }
      ]
    },
    {
      label: 'Laporan & Analisis',
      items: [
        { id: 'reminders', label: 'Pengingat', icon: 'reminders' },
        { id: 'reports', label: 'Laporan', icon: 'reports' },
        { id: 'analytics', label: 'Analisis', icon: 'analytics' },
        { id: 'activity-log', label: 'Riwayat Aktivitas', icon: 'activity' }
      ]
    },
    {
      label: 'Sistem',
      items: [
        { id: 'settings', label: 'Pengaturan', icon: 'settings' },
        { id: 'about', label: 'Tentang Aplikasi', icon: 'about' }
      ]
    }
  ];

  /* ============================================================
     STATE
     ============================================================ */
  var navEl = null;
  var overlayEl = null;
  var toggleBtn = null;
  var closeBtn = null;
  var sidebarEl = null;
  var isDrawerOpen = false;

  /* ============================================================
     BUILD MENU HTML
     ============================================================ */
  function buildMenuItem(item) {
    var icon = ICONS[item.icon] || ICONS.dashboard;
    return '' +
      '<a href="#' + item.id + '" class="nav-item" ' +
      '   data-page="' + item.id + '" ' +
      '   data-nav-id="' + item.id + '" ' +
      '   aria-label="' + item.label + '">' +
        '<span class="nav-item-icon" aria-hidden="true">' + icon + '</span>' +
        '<span class="nav-item-label">' + item.label + '</span>' +
      '</a>';
  }

  function buildMenuHtml() {
    var html = '';
    MENU_GROUPS.forEach(function (group) {
      if (group.label) {
        html += '<div class="nav-group-label">' + group.label + '</div>';
      }
      group.items.forEach(function (item) {
        html += buildMenuItem(item);
      });
    });
    return html;
  }

  /* ============================================================
     RENDER MENU
     ============================================================ */
  function renderMenu() {
    if (!navEl) return;
    navEl.innerHTML = buildMenuHtml();
    attachMenuListeners();
    setActive(getActivePage());
  }

  function attachMenuListeners() {
    if (!navEl) return;
    var items = navEl.querySelectorAll('.nav-item');
    items.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var page = a.getAttribute('data-page');
        if (!page) return;

        if (window.RentTrackApp && typeof window.RentTrackApp.goToPage === 'function') {
          window.RentTrackApp.goToPage(page);
        }

        // Tutup drawer di mobile
        if (isDrawerOpen) closeDrawer();
      });
    });
  }

  /* ============================================================
     ACTIVE STATE
     ============================================================ */
  function getActivePage() {
    if (window.RentTrackApp && window.RentTrackApp.currentPage) {
      return window.RentTrackApp.currentPage;
    }
    return 'dashboard';
  }

  function setActive(pageName) {
    if (!navEl) return;
    navEl.querySelectorAll('.nav-item').forEach(function (a) {
      var isActive = a.getAttribute('data-page') === pageName;
      a.classList.toggle('is-active', isActive);
      if (isActive) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }

  /* ============================================================
     MOBILE DRAWER
     ============================================================ */
  function openDrawer() {
    if (!sidebarEl) return;
    sidebarEl.classList.add('is-open');
    if (overlayEl) overlayEl.hidden = false;
    document.body.style.overflow = 'hidden';
    isDrawerOpen = true;

    // Fokus ke item pertama untuk a11y
    setTimeout(function () {
      var first = sidebarEl.querySelector('.nav-item');
      if (first) first.focus({ preventScroll: true });
    }, 50);
  }

  function closeDrawer() {
    if (!sidebarEl) return;
    sidebarEl.classList.remove('is-open');
    if (overlayEl) overlayEl.hidden = true;
    document.body.style.overflow = '';
    isDrawerOpen = false;
  }

  function toggleDrawer() {
    if (isDrawerOpen) closeDrawer();
    else openDrawer();
  }

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia('(max-width: 1023px)').matches;
  }

  /* ============================================================
     EVENT LISTENERS
     ============================================================ */
  function attachShellListeners() {
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        toggleDrawer();
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', closeDrawer);
    }

    if (overlayEl) {
      overlayEl.addEventListener('click', closeDrawer);
    }

    // ESC untuk menutup drawer
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isDrawerOpen) {
        closeDrawer();
      }
    });

    // Tutup drawer saat resize ke desktop
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (!isMobileViewport() && isDrawerOpen) {
          closeDrawer();
        }
      }, 150);
    });

    // Klik link internal (hash) di dalam konten → close drawer
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      if (isDrawerOpen) closeDrawer();
    });
  }

  /* ============================================================
     LISTEN APP EVENTS
     ============================================================ */
  function attachAppEvents() {
    if (!window.RentTrackApp) return;

    // Saat halaman berganti → update active state di menu
    window.RentTrackApp.on('page-change', function (data) {
      if (data && data.page) {
        setActive(data.page);
        // Sinkronkan title di dokumen
        var pageEl = document.querySelector('.page[data-page="' + data.page + '"]');
        if (pageEl) {
          var t = pageEl.querySelector('.page-title');
          if (t) document.title = t.textContent + ' — RentTrack';
        }
      }
    });

    // Saat business siap → segarkan label jenis usaha di sidebar
    window.RentTrackApp.on('business-ready', function () {
      if (window.RentTrackApp && typeof window.RentTrackApp.updateBusinessUi === 'function') {
        window.RentTrackApp.updateBusinessUi();
      }
    });
  }

  /* ============================================================
     HANDLE HASH CHANGE (back/forward browser)
     ============================================================ */
  function attachHashListener() {
    window.addEventListener('hashchange', function () {
      var hash = window.location.hash.replace('#', '');
      if (!hash) return;
      var target = document.querySelector('.page[data-page="' + hash + '"]');
      if (target && window.RentTrackApp && window.RentTrackApp.goToPage) {
        // Hindari loop: hanya panggil jika berbeda dari current
        if (window.RentTrackApp.currentPage !== hash) {
          window.RentTrackApp.goToPage(hash);
        }
      }
    });
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    navEl = document.getElementById('sidebar-nav');
    sidebarEl = document.getElementById('sidebar');
    overlayEl = document.getElementById('sidebar-overlay');
    toggleBtn = document.getElementById('topbar-menu');
    closeBtn = document.getElementById('sidebar-close');

    if (!navEl) {
      // Bukan halaman dengan sidebar (mis. 404) — tidak perlu init
      return;
    }

    renderMenu();
    attachShellListeners();
    attachAppEvents();
    attachHashListener();

    // Set active awal (jika app sudah siap)
    setActive(getActivePage());
  }

  /* ---------- Auto-init ---------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ============================================================
     API PUBLIK
     ============================================================ */
  global.RentTrackNav = {
    init: init,
    renderMenu: renderMenu,
    setActive: setActive,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    toggleDrawer: toggleDrawer,
    MENU_GROUPS: MENU_GROUPS
  };

})(window);