/* ============================================================
   RentTrack — Storage Module
   Bertanggung jawab atas:
   - Operasi LocalStorage ber-namespace (renttrack_)
   - Penyimpanan jenis usaha yang dipilih
   - Reset otomatis setiap 00.00 WIB (Asia/Jakarta)
   - Event reset untuk memberi tahu modul lain
   - Helper tanggal WIB & formatting
   - Fallback memory-store bila localStorage tidak tersedia

   API publik: window.RentTrackStorage
   ============================================================ */

(function (global) {
  'use strict';

  /* ---------- Konstanta ---------- */
  const NS = 'renttrack_';
  const KEY_RESET_DATE = 'last_reset_date';
  const KEY_BUSINESS = 'business_type';
  const KEY_WELCOME_SEEN = 'welcome_seen';
  const TIMEZONE = 'Asia/Jakarta';
  const MONITOR_INTERVAL_MS = 30000; // cek reset tiap 30 detik

  /* ---------- State internal ---------- */
  const resetListeners = [];
  const memoryStore = {};
  let monitorStarted = false;
  let monitorInterval = null;

  /* ---------- Deteksi dukungan localStorage ---------- */
  const storageAvailable = (function () {
    try {
      const k = NS + '__test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  /* ============================================================
     PRIMITIF STORAGE (raw)
     ============================================================ */
  function rawGet(key) {
    if (!storageAvailable) {
      return Object.prototype.hasOwnProperty.call(memoryStore, key)
        ? memoryStore[key]
        : null;
    }
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function rawSet(key, value) {
    if (!storageAvailable) {
      memoryStore[key] = value;
      return true;
    }
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  function rawRemove(key) {
    if (!storageAvailable) {
      delete memoryStore[key];
      return true;
    }
    try {
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ============================================================
     API JSON (dipakai modul)
     ============================================================ */
  function get(key, defaultValue) {
    if (typeof key !== 'string' || !key) return defaultValue;
    const raw = rawGet(NS + key);
    if (raw === null || raw === undefined) return defaultValue;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return defaultValue;
    }
  }

  function set(key, value) {
    if (typeof key !== 'string' || !key) return false;
    try {
      return rawSet(NS + key, JSON.stringify(value));
    } catch (e) {
      return false;
    }
  }

  function remove(key) {
    if (typeof key !== 'string' || !key) return false;
    return rawRemove(NS + key);
  }

  function has(key) {
    if (typeof key !== 'string' || !key) return false;
    return rawGet(NS + key) !== null;
  }

  /**
   * ensureSeed — pastikan data ada di storage.
   * Bila belum ada (atau sudah dihapus oleh reset), seedFn dipanggil
   * dan hasilnya disimpan. Mengembalikan data terkini.
   */
  function ensureSeed(key, seedFn) {
    const existing = get(key);
    if (existing !== undefined && existing !== null) return existing;
    try {
      const seeded = seedFn();
      set(key, seeded);
      return seeded;
    } catch (e) {
      console.error('[RentTrack] ensureSeed error for key:', key, e);
      return null;
    }
  }

  /* ============================================================
     WIB DATE HELPERS
     ============================================================ */
  function getWIBDate(input) {
    const d = input instanceof Date ? input : new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(d);
    let y = '';
    let m = '';
    let dd = '';
    parts.forEach(function (p) {
      if (p.type === 'year') y = p.value;
      if (p.type === 'month') m = p.value;
      if (p.type === 'day') dd = p.value;
    });
    return y + '-' + m + '-' + dd;
  }

  function getWIBHour(input) {
    const d = input instanceof Date ? input : new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE,
      hour: '2-digit',
      hour12: false
    }).formatToParts(d);
    const h = parts.find(function (p) { return p.type === 'hour'; });
    return h ? parseInt(h.value, 10) % 24 : 0;
  }

  function getNextResetTime() {
    const todayWIB = getWIBDate();
    const parts = todayWIB.split('-').map(Number);
    const next = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    next.setUTCDate(next.getUTCDate() + 1);
    const y = next.getUTCFullYear();
    const m = String(next.getUTCMonth() + 1).padStart(2, '0');
    const d = String(next.getUTCDate()).padStart(2, '0');
    return new Date(y + '-' + m + '-' + d + 'T00:00:00+07:00');
  }

  function getTimeUntilReset() {
    return Math.max(0, getNextResetTime().getTime() - Date.now());
  }

  function formatDateID(input, opts) {
    let d;
    if (input instanceof Date) {
      d = input;
    } else if (typeof input === 'string') {
      d = input.length === 10
        ? new Date(input + 'T12:00:00+07:00')
        : new Date(input);
    } else {
      d = new Date();
    }
    if (isNaN(d.getTime())) return '-';
    const options = opts || {
      timeZone: TIMEZONE,
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    };
    try {
      return new Intl.DateTimeFormat('id-ID', options).format(d);
    } catch (e) {
      return d.toDateString();
    }
  }

  function formatDateTimeID(input) {
    return formatDateID(input, {
      timeZone: TIMEZONE,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }) + ' WIB';
  }

  /* ============================================================
     RESET MANAGEMENT
     ============================================================ */
  function getLastResetDate() {
    return rawGet(NS + KEY_RESET_DATE);
  }

  function setLastResetDate(dateStr) {
    rawSet(NS + KEY_RESET_DATE, dateStr || getWIBDate());
  }

  function collectDataKeys() {
    const keys = [];
    if (storageAvailable) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.indexOf(NS) === 0) keys.push(k);
        }
      } catch (e) {}
    }
    Object.keys(memoryStore).forEach(function (k) {
      if (k.indexOf(NS) === 0 && keys.indexOf(k) === -1) keys.push(k);
    });
    return keys;
  }

  /**
   * performReset — hapus semua data RentTrack, pertahankan business type
   * (opsional), perbarui tanggal reset, dan beri tahu listener.
   */
  function performReset(options) {
    options = options || {};
    const preserveBusiness = options.preserveBusiness !== false;
    const businessType = preserveBusiness ? getBusinessType() : null;

    collectDataKeys().forEach(function (k) { rawRemove(k); });

    if (businessType) setBusinessType(businessType);

    setLastResetDate(getWIBDate());

    if (!options.silent) {
      notifyReset({
        reason: options.reason || 'auto',
        firstTime: false
      });
    }
    return true;
  }

  /**
   * checkAndReset — cek apakah perlu reset karena tanggal WIB berubah.
   * Mengembalikan { reset: boolean, firstTime: boolean }.
   * Bila reset terjadi di sini, reset dilakukan SILENT
   * (tidak memicu notifyReset) — pemanggil yang menentukan notifikasi.
   */
  function checkAndReset() {
    const last = getLastResetDate();

    if (!last) {
      // Kunjungan pertama — set tanggal, jangan reset
      setLastResetDate(getWIBDate());
      return { reset: false, firstTime: true };
    }

    if (last !== getWIBDate()) {
      // Tanggal WIB berubah → reset
      performReset({ silent: true, reason: 'auto' });
      return { reset: true, firstTime: false };
    }

    return { reset: false, firstTime: false };
  }

  /* ============================================================
     RESET EVENT
     ============================================================ */
  function onReset(callback) {
    if (typeof callback === 'function') {
      resetListeners.push(callback);
    }
  }

  function offReset(callback) {
    const i = resetListeners.indexOf(callback);
    if (i > -1) resetListeners.splice(i, 1);
  }

  function notifyReset(meta) {
    const detail = Object.assign({ date: getWIBDate() }, meta || {});
    resetListeners.forEach(function (cb) {
      try {
        cb(detail);
      } catch (e) {
        console.error('[RentTrack] reset listener error:', e);
      }
    });
    try {
      global.dispatchEvent(new CustomEvent('renttrack:reset', { detail: detail }));
    } catch (e) {}
  }

  /* ============================================================
     BUSINESS TYPE
     ============================================================ */
  function getBusinessType() {
    const raw = rawGet(NS + KEY_BUSINESS);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function setBusinessType(type) {
    if (!type) {
      rawRemove(NS + KEY_BUSINESS);
      return;
    }
    rawSet(NS + KEY_BUSINESS, JSON.stringify(type));
  }

  function hasBusinessType() {
    return !!getBusinessType();
  }

  /**
   * changeBusinessType — dipakai saat pengguna mengganti jenis usaha
   * di Pengaturan. Semua data dihapus, jenis usaha disimpan,
   * lalu beri tahu listener supaya modul re-seed.
   */
  function changeBusinessType(newType) {
    collectDataKeys().forEach(function (k) { rawRemove(k); });
    setBusinessType(newType);
    setLastResetDate(getWIBDate());

    notifyReset({
      reason: 'business-change',
      firstTime: false,
      newBusinessType: newType
    });

    try {
      global.dispatchEvent(new CustomEvent('renttrack:business-change', {
        detail: { businessType: newType }
      }));
    } catch (e) {}
  }

  /* ============================================================
     WELCOME FLAG
     ============================================================ */
  function hasSeenWelcome() {
    return rawGet(NS + KEY_WELCOME_SEEN) === '1';
  }

  function setSeenWelcome() {
    rawSet(NS + KEY_WELCOME_SEEN, '1');
  }

  /* ============================================================
     AUTO-RESET MONITOR
     ============================================================ */
  function startAutoResetMonitor() {
    if (monitorStarted) return;
    monitorStarted = true;

    monitorInterval = setInterval(function () {
      const result = checkAndReset();
      if (result.reset) {
        notifyReset({ reason: 'auto', firstTime: false });
      }
    }, MONITOR_INTERVAL_MS);

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        const result = checkAndReset();
        if (result.reset) {
          notifyReset({ reason: 'auto', firstTime: false });
        }
      }
    });

    global.addEventListener('focus', function () {
      const result = checkAndReset();
      if (result.reset) {
        notifyReset({ reason: 'auto', firstTime: false });
      }
    });
  }

  function stopAutoResetMonitor() {
    if (monitorInterval) {
      clearInterval(monitorInterval);
      monitorInterval = null;
    }
    monitorStarted = false;
  }

  /* ============================================================
     DEBUG / INFO
     ============================================================ */
  function getStorageInfo() {
    return {
      available: storageAvailable,
      namespace: NS,
      businessType: getBusinessType(),
      lastResetDate: getLastResetDate(),
      todayWIB: getWIBDate(),
      nextReset: getNextResetTime().toISOString(),
      timeUntilResetMs: getTimeUntilReset(),
      keyCount: collectDataKeys().length
    };
  }

  /* ============================================================
     EXPORT
     ============================================================ */
  global.RentTrackStorage = {
    // Storage primitives
    get: get,
    set: set,
    remove: remove,
    has: has,
    ensureSeed: ensureSeed,

    // Reset
    checkAndReset: checkAndReset,
    performReset: performReset,
    onReset: onReset,
    offReset: offReset,

    // Business type
    getBusinessType: getBusinessType,
    setBusinessType: setBusinessType,
    hasBusinessType: hasBusinessType,
    changeBusinessType: changeBusinessType,

    // Welcome
    hasSeenWelcome: hasSeenWelcome,
    setSeenWelcome: setSeenWelcome,

    // WIB date helpers
    getWIBDate: getWIBDate,
    getWIBHour: getWIBHour,
    getNextResetTime: getNextResetTime,
    getTimeUntilReset: getTimeUntilReset,
    getLastResetDate: getLastResetDate,
    formatDateID: formatDateID,
    formatDateTimeID: formatDateTimeID,

    // Monitor
    startAutoResetMonitor: startAutoResetMonitor,
    stopAutoResetMonitor: stopAutoResetMonitor,

    // Debug
    getStorageInfo: getStorageInfo,

    // Konstanta
    TIMEZONE: TIMEZONE,
    NS: NS
  };

})(window);