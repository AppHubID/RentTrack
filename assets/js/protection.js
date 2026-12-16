/* ============================================================
   RentTrack — Protection Module
   Bertanggung jawab atas:
   - Memastikan watermark AppHub Nusantara selalu ada di seluruh
     halaman (running bar, footer, credit)
   - Menyediakan helper untuk menandai elemen sebagai DEMO
   - Menyediakan pesan resmi demo ("INI HANYA CONTOH")
   - Menjaga agar AppHub Nusantara dapat diklik (WA)
   - Menyediakan fallback gambar rusak
   - Menambahkan "running watermark" bila halaman belum memilikinya
     (mis. 404 atau halaman lain)
   - Banner peringatan demo global (opsional, dapat dipicu app)

   API publik: window.RentTrackProtection
   ============================================================ */

(function (global) {
  'use strict';

  /* ---------- Konstanta ---------- */
  var APPHUB_WA = 'https://wa.me/6288970200455';
  var DEMO_TEXT = 'INI HANYA CONTOH — BUKAN TRANSAKSI NYATA';
  var WATERMARK_TEXT = 'Website dibuat oleh AppHub Nusantara • HANYA DEMO';
  var APPHUB_NAME = 'AppHub Nusantara';

  var FALLBACK_SVG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250" width="400" height="250">' +
      '<rect fill="#E2E8F0" width="400" height="250"/>' +
      '<rect x="140" y="70" width="120" height="100" rx="10" fill="#CBD5E1"/>' +
      '<circle cx="170" cy="105" r="12" fill="#94A3B8"/>' +
      '<path d="M150 155 L185 120 L205 140 L225 125 L250 155 Z" fill="#94A3B8"/>' +
      '<text x="200" y="195" font-family="Inter,sans-serif" font-size="14" fill="#64748B" text-anchor="middle" font-weight="600">Foto tidak tersedia</text>' +
      '<text x="200" y="215" font-family="Inter,sans-serif" font-size="11" fill="#94A3B8" text-anchor="middle">(Demo — data contoh)</text>' +
      '</svg>'
    );

  /* ============================================================
     RUNNING WATERMARK
     ============================================================ */
  function ensureRunningWatermark() {
    if (document.querySelector('.running-watermark')) return;

    var bar = document.createElement('div');
    bar.className = 'running-watermark';
    bar.setAttribute('aria-hidden', 'true');

    var track = document.createElement('div');
    track.className = 'running-watermark-track';

    for (var i = 0; i < 4; i++) {
      var span = document.createElement('span');
      span.innerHTML =
        'Website dibuat oleh ' +
        '<a href="' + APPHUB_WA + '" target="_blank" rel="noopener">AppHub Nusantara</a>' +
        ' • HANYA DEMO';
      track.appendChild(span);
    }

    bar.appendChild(track);

    if (document.body) {
      document.body.insertBefore(bar, document.body.firstChild);
    } else {
      document.addEventListener('DOMContentLoaded', function () {
        document.body.insertBefore(bar, document.body.firstChild);
      });
    }
  }

  /* ============================================================
     FOOTER CREDIT (untuk halaman yang tidak punya .footer)
     ============================================================ */
  function ensureFooterCredit() {
    if (document.querySelector('.footer') || document.querySelector('.error-footer')) {
      return; // sudah ada footer
    }
    var foot = document.createElement('footer');
    foot.className = 'watermark-footer-bar';
    foot.innerHTML =
      'Website dibuat oleh ' +
      '<a href="' + APPHUB_WA + '" target="_blank" rel="noopener">AppHub Nusantara</a>' +
      ' • HANYA DEMO';

    if (document.body) {
      document.body.appendChild(foot);
    }
  }

  /* ============================================================
     STAMP HELPER — tandai elemen sebagai DEMO
     ============================================================ */
  function stampElement(el, opts) {
    if (!el || !(el instanceof Element)) return;
    opts = opts || {};
    var variant = opts.variant || 'card'; // 'card' | 'stamp' | 'document'

    if (variant === 'document') {
      el.classList.add('watermark-document');
    } else if (variant === 'stamp') {
      el.classList.add('watermark-stamp');
      if (opts.large) el.classList.add('watermark-stamp-lg');
    } else {
      el.classList.add('watermark-card');
    }
  }

  /* ============================================================
     BADGE HELPER — pill "HANYA DEMO"
     ============================================================ */
  function createDemoBadge(text) {
    var el = document.createElement('span');
    el.className = 'watermark-badge';
    el.textContent = text || 'Hanya Demo';
    return el;
  }

  /* ============================================================
     FALLBACK GAMBAR
     ============================================================ */
  function getFallbackImage() {
    return FALLBACK_SVG;
  }

  function applyImageFallback(imgEl) {
    if (!imgEl || !(imgEl instanceof HTMLImageElement)) return;
    if (imgEl.dataset.fallbackApplied === '1') return;
    imgEl.dataset.fallbackApplied = '1';
    imgEl.src = FALLBACK_SVG;
    imgEl.classList.add('img-fallback');
  }

  /* ============================================================
     IMAGE GUARD — pasang listener sekali untuk semua img gagal
     ============================================================ */
  function setupImageGuard() {
    document.addEventListener(
      'error',
      function (e) {
        var t = e.target;
        if (t && t.tagName === 'IMG') {
          applyImageFallback(t);
        }
      },
      true // capture phase — error tidak bubble
    );

    // Untuk img yang sudah gagal sebelum listener terpasang
    document.querySelectorAll('img').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0) {
        applyImageFallback(img);
      }
    });
  }

  /* ============================================================
     FORCE LINK APPHUB — pastikan semua <a> AppHub bisa diklik
     ============================================================ */
  function forceAppHubLinks() {
    var links = document.querySelectorAll('a');
    links.forEach(function (a) {
      var txt = (a.textContent || '').trim();
      if (txt.indexOf('AppHub Nusantara') !== -1 &&
          !a.getAttribute('href')) {
        a.setAttribute('href', APPHUB_WA);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
      }
    });
  }

  /* ============================================================
     DEMO BOUNDARY — guard tombol yang tidak boleh benar-benar
     melakukan aksi "nyata"
     - Semua tombol di aplikasi ini sudah simulasi, tapi kita
       menambahkan peringatan bila ada elemen <form> dengan
       atribut action eksternal, atau tombol submit yang tidak
       diblok JS.
     ============================================================ */
  function setupFormGuard() {
    document.addEventListener('submit', function (e) {
      var form = e.target;
      if (!form || form.tagName !== 'FORM') return;
      var action = form.getAttribute('action');
      if (action && action.indexOf('http') === 0) {
        e.preventDefault();
        console.warn('[RentTrack Demo] Form submit eksternal diblokir:', action);
        if (global.RentTrackApp && typeof global.RentTrackApp.toast === 'function') {
          global.RentTrackApp.toast(
            'Form eksternal diblokir — RentTrack adalah demo',
            { type: 'warning' }
          );
        }
      }
    });
  }

  /* ============================================================
     WATCH DYNAMIC CONTENT — pantau elemen baru untuk stempel/guards
     ============================================================ */
  function setupMutationWatch() {
    if (typeof MutationObserver !== 'function') return;

    var observer = new MutationObserver(function (mutations) {
      var needsLinkFix = false;
      mutations.forEach(function (m) {
        if (m.type === 'childList' && m.addedNodes.length) {
          m.addedNodes.forEach(function (node) {
            if (node.nodeType !== 1) return;
            // Cek link AppHub baru
            if (node.tagName === 'A') {
              var txt = (node.textContent || '').trim();
              if (txt.indexOf('AppHub Nusantara') !== -1 &&
                  !node.getAttribute('href')) {
                needsLinkFix = true;
              }
            }
            // Cek img baru yang langsung gagal
            if (node.tagName === 'IMG' &&
                node.complete && node.naturalWidth === 0) {
              applyImageFallback(node);
            }
          });
        }
      });
      if (needsLinkFix) forceAppHubLinks();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  /* ============================================================
     ROUTE PROTECTION — blokir navigasi ke skema berbahaya
     (javascript: pada href, form tanpa handler, dll.)
     ============================================================ */
  function setupLinkGuard() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (href.indexOf('javascript:') === 0) {
        e.preventDefault();
        console.warn('[RentTrack Demo] Link javascript: diblokir');
      }
    });
  }

  /* ============================================================
     DEMO BANNER GLOBAL (opsional — dipanggil app)
     ============================================================ */
  function injectDemoBanner(opts) {
    opts = opts || {};
    var target = opts.target || null;
    if (!target) return;

    if (target.querySelector('.protection-demo-banner')) return;

    var banner = document.createElement('div');
    banner.className = 'dashboard-demo-banner protection-demo-banner';
    banner.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' +
      '<path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/>' +
      '</svg>' +
      '<div><strong>Free Demo.</strong> Semua data, harga, dan transaksi di sini adalah ' +
      '<strong>contoh simulasi</strong>. Tidak ada pemesanan, pembayaran, atau kontrak sungguhan. ' +
      DEMO_TEXT + '.</div>';
    target.insertBefore(banner, target.firstChild);
  }

  /* ============================================================
     INISIALISASI
     ============================================================ */
  function init() {
    ensureRunningWatermark();
    ensureFooterCredit();
    setupImageGuard();
    setupFormGuard();
    setupLinkGuard();
    setupMutationWatch();
    forceAppHubLinks();
  }

  /* ============================================================
     API PUBLIK
     ============================================================ */
  global.RentTrackProtection = {
    // Teks resmi
    DEMO_TEXT: DEMO_TEXT,
    WATERMARK_TEXT: WATERMARK_TEXT,
    APPHUB_NAME: APPHUB_NAME,
    APPHUB_WA: APPHUB_WA,

    // Helpers
    ensureRunningWatermark: ensureRunningWatermark,
    ensureFooterCredit: ensureFooterCredit,
    stampElement: stampElement,
    createDemoBadge: createDemoBadge,
    injectDemoBanner: injectDemoBanner,

    // Fallback gambar
    getFallbackImage: getFallbackImage,
    applyImageFallback: applyImageFallback,

    // Init
    init: init
  };

  /* ---------- Auto-init ---------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})(window);