/* ============================================================
   RentTrack — Application Core
   Bertanggung jawab atas:
   - Konfigurasi jenis usaha (7 tipe) + seed item contoh
   - Loading screen
   - Pemilihan jenis usaha
   - Routing halaman & render modul
   - Toast system
   - Modal system (dengan konfirmasi)
   - Event bus internal
   - Registrasi modul (modul daftar dirinya sendiri)
   - Handling reset & business change
   - Helper umum (escapeHtml, formatRp, dll.)

   API publik: window.RentTrackApp
   ============================================================ */

(function (global) {
  'use strict';

  /* ============================================================
     KONSTANTA & STATE
     ============================================================ */
  var APPHUB_WA = 'https://wa.me/6288970200455';
  var LOADING_MIN_MS = 650; // durasi minimum agar animasi terlihat

  var state = {
    ready: false,
    modules: {},
    businessType: null,
    currentPage: 'dashboard',
    modalStack: [],
    listeners: {},
    bootTime: Date.now()
  };

  /* ============================================================
     KONFIGURASI JENIS USAHA
     Setiap tipe memiliki seed items, kategori, dan paket contoh.
     Modul inventory/kategori/paket akan memakai seed ini saat
     pertama kali dijalankan (via ensureSeed).
     ============================================================ */

  var IMG = {
    motor: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=70',
    motor2: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=70',
    motor3: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=70',
    motor4: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&w=800&q=70',
    mobil: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=70',
    mobil2: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=70',
    mobil3: 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=800&q=70',
    mobil4: 'https://images.unsplash.com/photo-1502877338535-766e1452684a?auto=format&fit=crop&w=800&q=70',
    kamera: 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=800&q=70',
    kamera2: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=70',
    kamera3: 'https://images.unsplash.com/photo-1606986628253-05620e9b67d1?auto=format&fit=crop&w=800&q=70',
    kamera4: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=70',
    pesta: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=70',
    pesta2: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=70',
    pesta3: 'https://images.unsplash.com/photo-1478146896981-b80fe463b330?auto=format&fit=crop&w=800&q=70',
    pesta4: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=800&q=70',
    elektronik: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=800&q=70',
    elektronik2: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=70',
    elektronik3: 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=800&q=70',
    elektronik4: 'https://images.unsplash.com/photo-1612198188060-c7c2a3b66eae?auto=format&fit=crop&w=800&q=70',
    perkakas: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=800&q=70',
    perkakas2: 'https://images.unsplash.com/photo-1581147036324-c1c88bb6a6c8?auto=format&fit=crop&w=800&q=70',
    perkakas3: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=70',
    perkakas4: 'https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=800&q=70',
    lainnya: 'https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=800&q=70'
  };

  function makeItem(opts) {
    return {
      id: opts.id,
      name: opts.name,
      brand: opts.brand || '',
      model: opts.model || '',
      categoryId: opts.categoryId,
      code: opts.code,
      price: opts.price,
      priceUnit: opts.priceUnit || 'hari',
      condition: opts.condition || 'baik',
      quantity: opts.quantity || 1,
      location: opts.location || 'Gudang',
      description: opts.description || '',
      image: opts.image,
      status: opts.status || 'available',
      createdAt: new Date().toISOString()
    };
  }

  var BUSINESS_CONFIGS = {

    /* ---------- RENTAL MOTOR ---------- */
    motor: {
      key: 'motor',
      name: 'Rental Motor',
      shortName: 'Motor',
      tagline: 'Kelola penyewaan motor harian & bulanan.',
      dashboardSubtitle: 'Ringkasan aktivitas rental motor Anda.',
      categories: [
        { id: 'cat-honda', name: 'Honda', description: 'Motor Honda' },
        { id: 'cat-yamaha', name: 'Yamaha', description: 'Motor Yamaha' },
        { id: 'cat-suzuki', name: 'Suzuki', description: 'Motor Suzuki' },
        { id: 'cat-kawasaki', name: 'Kawasaki', description: 'Motor Kawasaki' }
      ],
      seedItems: [
        makeItem({ id: 'inv-mtr-001', name: 'Honda BeAT', brand: 'Honda', model: 'BeAT CBS 2023', categoryId: 'cat-honda', code: 'MTR-HND-001', price: 75000, priceUnit: 'hari', quantity: 3, location: 'Gudang A', description: 'Motor matic irit untuk harian dalam kota.', image: IMG.motor }),
        makeItem({ id: 'inv-mtr-002', name: 'Honda Vario 125', brand: 'Honda', model: 'Vario 125 CBS-ISS', categoryId: 'cat-honda', code: 'MTR-HND-002', price: 95000, priceUnit: 'hari', quantity: 2, location: 'Gudang A', description: 'Motor matic nyaman untuk perjalanan jauh.', image: IMG.motor2 }),
        makeItem({ id: 'inv-mtr-003', name: 'Honda PCX 160', brand: 'Honda', model: 'PCX 160 ABS', categoryId: 'cat-honda', code: 'MTR-HND-003', price: 150000, priceUnit: 'hari', quantity: 2, location: 'Gudang B', description: 'Skutik premium dengan kenyamanan maksimal.', image: IMG.motor3 }),
        makeItem({ id: 'inv-mtr-004', name: 'Yamaha NMAX', brand: 'Yamaha', model: 'NMAX 155 Connected', categoryId: 'cat-yamaha', code: 'MTR-YMH-001', price: 160000, priceUnit: 'hari', quantity: 2, location: 'Gudang B', description: 'Skutik Yamaha favorit untuk touring.', image: IMG.motor4 }),
        makeItem({ id: 'inv-mtr-005', name: 'Yamaha Aerox', brand: 'Yamaha', model: 'Aerox 155 Standard', categoryId: 'cat-yamaha', code: 'MTR-YMH-002', price: 130000, priceUnit: 'hari', quantity: 2, location: 'Gudang B', description: 'Motor sporty dengan handling lincah.', image: IMG.motor2 }),
        makeItem({ id: 'inv-mtr-006', name: 'Honda Scoopy', brand: 'Honda', model: 'Scoopy Prestige 2024', categoryId: 'cat-honda', code: 'MTR-HND-004', price: 85000, priceUnit: 'hari', quantity: 2, location: 'Gudang A', description: 'Skutik retro modern, cocok untuk gaya harian.', image: IMG.motor })
      ],
      seedPackages: [
        { id: 'pkg-mtr-001', name: 'Paket Motor + Helm', description: 'Motor + 2 helm standar.', price: 85000, priceUnit: 'hari', items: ['inv-mtr-001'] }
      ]
    },

    /* ---------- RENTAL MOBIL ---------- */
    mobil: {
      key: 'mobil',
      name: 'Rental Mobil',
      shortName: 'Mobil',
      tagline: 'Kelola penyewaan mobil untuk semua kebutuhan.',
      dashboardSubtitle: 'Ringkasan aktivitas rental mobil Anda.',
      categories: [
        { id: 'cat-citycar', name: 'City Car', description: 'Mobil kecil untuk dalam kota.' },
        { id: 'cat-suv', name: 'SUV', description: 'Sport Utility Vehicle.' },
        { id: 'cat-mpv', name: 'MPV Keluarga', description: 'Multi Purpose Vehicle.' },
        { id: 'cat-sedan', name: 'Sedan & Premium', description: 'Sedan dan mobil premium.' }
      ],
      seedItems: [
        makeItem({ id: 'inv-mbl-001', name: 'Honda Brio', brand: 'Honda', model: 'Brio RS AT 2023', categoryId: 'cat-citycar', code: 'MBL-HND-001', price: 275000, priceUnit: 'hari', quantity: 2, location: 'Garasi 1', description: 'City car irit dan lincah untuk dalam kota.', image: IMG.mobil }),
        makeItem({ id: 'inv-mbl-002', name: 'Toyota Agya', brand: 'Toyota', model: 'Agya G AT', categoryId: 'cat-citycar', code: 'MBL-TYT-001', price: 250000, priceUnit: 'hari', quantity: 2, location: 'Garasi 1', description: 'City car ekonomis untuk perjalanan singkat.', image: IMG.mobil2 }),
        makeItem({ id: 'inv-mbl-003', name: 'Toyota Rush', brand: 'Toyota', model: 'Rush S GR Sport', categoryId: 'cat-suv', code: 'MBL-TYT-002', price: 450000, priceUnit: 'hari', quantity: 2, location: 'Garasi 2', description: 'SUV 7 penumpang, tangguh untuk segala medan.', image: IMG.mobil3 }),
        makeItem({ id: 'inv-mbl-004', name: 'Toyota Avanza', brand: 'Toyota', model: 'Avanza 1.5 G CVT', categoryId: 'cat-mpv', code: 'MBL-TYT-003', price: 400000, priceUnit: 'hari', quantity: 3, location: 'Garasi 2', description: 'MPV keluarga terlaris di Indonesia.', image: IMG.mobil4 }),
        makeItem({ id: 'inv-mbl-005', name: 'Toyota Innova Zenix', brand: 'Toyota', model: 'Innova Zenix Hybrid', categoryId: 'cat-mpv', code: 'MBL-TYT-004', price: 650000, priceUnit: 'hari', quantity: 1, location: 'Garasi 3', description: 'MPV premium hybrid nyaman untuk perjalanan jauh.', image: IMG.mobil }),
        makeItem({ id: 'inv-mbl-006', name: 'BMW Series 3', brand: 'BMW', model: '320i M Sport', categoryId: 'cat-sedan', code: 'MBL-BMW-001', price: 1500000, priceUnit: 'hari', quantity: 1, location: 'Garasi VIP', description: 'Sedan premium untuk perjalanan bisnis atau acara.', image: IMG.mobil2 })
      ],
      seedPackages: [
        { id: 'pkg-mbl-001', name: 'Paket City Car + Driver', description: 'City car + sopir harian.', price: 400000, priceUnit: 'hari', items: ['inv-mbl-001'] }
      ]
    },

    /* ---------- RENTAL KAMERA ---------- */
    kamera: {
      key: 'kamera',
      name: 'Rental Kamera',
      shortName: 'Kamera',
      tagline: 'Kelola penyewaan kamera & perlengkapan foto/video.',
      dashboardSubtitle: 'Ringkasan aktivitas rental kamera Anda.',
      categories: [
        { id: 'cat-dslr', name: 'DSLR', description: 'Kamera DSLR' },
        { id: 'cat-mirrorless', name: 'Mirrorless', description: 'Kamera mirrorless' },
        { id: 'cat-lensa', name: 'Lensa', description: 'Lensa kamera' },
        { id: 'cat-gimbal', name: 'Gimbal', description: 'Stabilizer/gimbal' },
        { id: 'cat-lighting', name: 'Lighting', description: 'Peralatan pencahayaan' },
        { id: 'cat-aksesori', name: 'Aksesori', description: 'Aksesori kamera' }
      ],
      seedItems: [
        makeItem({ id: 'inv-kmr-001', name: 'Canon EOS 90D', brand: 'Canon', model: 'EOS 90D Body', categoryId: 'cat-dslr', code: 'KMR-CAN-001', price: 350000, priceUnit: 'hari', quantity: 2, location: 'Rak A', description: 'DSLR semi-pro untuk foto dan video.', image: IMG.kamera }),
        makeItem({ id: 'inv-kmr-002', name: 'Sony A7 III', brand: 'Sony', model: 'A7 III Body', categoryId: 'cat-mirrorless', code: 'KMR-SNY-001', price: 500000, priceUnit: 'hari', quantity: 2, location: 'Rak A', description: 'Full-frame mirrorless untuk profesional.', image: IMG.kamera2 }),
        makeItem({ id: 'inv-kmr-003', name: 'Fujifilm X-T4', brand: 'Fujifilm', model: 'X-T4 Body', categoryId: 'cat-mirrorless', code: 'KMR-FJF-001', price: 450000, priceUnit: 'hari', quantity: 1, location: 'Rak A', description: 'Mirrorless APS-C dengan warna khas Fujifilm.', image: IMG.kamera3 }),
        makeItem({ id: 'inv-kmr-004', name: 'Lensa Canon 24-70mm f/2.8', brand: 'Canon', model: 'EF 24-70mm f/2.8L II', categoryId: 'cat-lensa', code: 'KMR-CAN-002', price: 275000, priceUnit: 'hari', quantity: 2, location: 'Rak B', description: 'Lensa serbaguna untuk wedding & event.', image: IMG.kamera4 }),
        makeItem({ id: 'inv-kmr-005', name: 'DJI Ronin-S', brand: 'DJI', model: 'Ronin-S Gimbal', categoryId: 'cat-gimbal', code: 'KMR-DJI-001', price: 200000, priceUnit: 'hari', quantity: 2, location: 'Rak B', description: 'Gimbal stabilizer untuk video cinematic.', image: IMG.kamera }),
        makeItem({ id: 'inv-kmr-006', name: 'Godox SL-60W', brand: 'Godox', model: 'SL-60W LED Video Light', categoryId: 'cat-lighting', code: 'KMR-GDX-001', price: 100000, priceUnit: 'hari', quantity: 3, location: 'Rak C', description: 'LED video light untuk studio/indoor.', image: IMG.kamera2 })
      ],
      seedPackages: [
        { id: 'pkg-kmr-001', name: 'Paket Kamera + Tripod', description: 'Mirrorless + tripod standar.', price: 580000, priceUnit: 'hari', items: ['inv-kmr-002'] }
      ]
    },

    /* ---------- RENTAL PERLENGKAPAN PESTA ---------- */
    pesta: {
      key: 'pesta',
      name: 'Rental Perlengkapan Pesta',
      shortName: 'Pesta',
      tagline: 'Kelola penyewaan perlengkapan acara dan pesta.',
      dashboardSubtitle: 'Ringkasan aktivitas rental perlengkapan pesta Anda.',
      categories: [
        { id: 'cat-tenda', name: 'Tenda', description: 'Tenda acara' },
        { id: 'cat-kursi', name: 'Kursi', description: 'Kursi acara' },
        { id: 'cat-meja', name: 'Meja', description: 'Meja acara' },
        { id: 'cat-sound', name: 'Sound System', description: 'Sound system' },
        { id: 'cat-dekorasi', name: 'Dekorasi', description: 'Dekorasi acara' },
        { id: 'cat-lighting', name: 'Lighting', description: 'Pencahayaan acara' }
      ],
      seedItems: [
        makeItem({ id: 'inv-pst-001', name: 'Tenda Sarnafil 5x10', brand: 'Sarnafil', model: 'Tenda 5x10 m', categoryId: 'cat-tenda', code: 'PST-SRN-001', price: 2500000, priceUnit: 'hari', quantity: 2, location: 'Gudang Tenda', description: 'Tenda besar untuk acara pernikahan atau gathering.', image: IMG.pesta }),
        makeItem({ id: 'inv-pst-002', name: 'Kursi Tiffany', brand: 'Tiffany', model: 'Kursi tiffany putih', categoryId: 'cat-kursi', code: 'PST-TFY-001', price: 15000, priceUnit: 'hari', quantity: 100, location: 'Gudang Kursi', description: 'Kursi tiffany putih untuk acara formal.', image: IMG.pesta2 }),
        makeItem({ id: 'inv-pst-003', name: 'Meja Bulat 120cm', brand: 'Standar', model: 'Meja bulat 120 cm + taplak', categoryId: 'cat-meja', code: 'PST-MJ-001', price: 50000, priceUnit: 'hari', quantity: 20, location: 'Gudang Meja', description: 'Meja bundar dengan taplak standar.', image: IMG.pesta3 }),
        makeItem({ id: 'inv-pst-004', name: 'Sound System 2000W', brand: 'Yamaha', model: 'Sound system aktif 2000W', categoryId: 'cat-sound', code: 'PST-YMH-001', price: 1500000, priceUnit: 'hari', quantity: 2, location: 'Gudang Sound', description: 'Sound system lengkap dengan mixer & speaker.', image: IMG.pesta4 }),
        makeItem({ id: 'inv-pst-005', name: 'Dekorasi Pelaminan', brand: 'Custom', model: 'Dekorasi pelaminan standar', categoryId: 'cat-dekorasi', code: 'PST-DEK-001', price: 3500000, priceUnit: 'acara', quantity: 1, location: 'Gudang Dekorasi', description: 'Paket dekorasi pelaminan standar untuk akad & resepsi.', image: IMG.pesta }),
        makeItem({ id: 'inv-pst-006', name: 'Lampu Par LED 18W', brand: 'Standar', model: 'Par LED 18W RGB', categoryId: 'cat-lighting', code: 'PST-LGT-001', price: 25000, priceUnit: 'hari', quantity: 30, location: 'Gudang Lighting', description: 'Lampu panggung LED untuk dekorasi & panggung.', image: IMG.pesta2 })
      ],
      seedPackages: [
        { id: 'pkg-pst-001', name: 'Paket Tenda + Kursi + Meja', description: 'Tenda 5x10 + 50 kursi + 5 meja.', price: 4000000, priceUnit: 'hari', items: ['inv-pst-001', 'inv-pst-002', 'inv-pst-003'] }
      ]
    },

    /* ---------- RENTAL ELEKTRONIK ---------- */
    elektronik: {
      key: 'elektronik',
      name: 'Rental Elektronik',
      shortName: 'Elektronik',
      tagline: 'Kelola penyewaan perangkat elektronik.',
      dashboardSubtitle: 'Ringkasan aktivitas rental elektronik Anda.',
      categories: [
        { id: 'cat-laptop', name: 'Laptop', description: 'Laptop' },
        { id: 'cat-proyektor', name: 'Proyektor', description: 'Proyektor' },
        { id: 'cat-monitor', name: 'Monitor', description: 'Monitor' },
        { id: 'cat-printer', name: 'Printer', description: 'Printer' },
        { id: 'cat-tv', name: 'Televisi', description: 'TV' },
        { id: 'cat-tablet', name: 'Tablet', description: 'Tablet' }
      ],
      seedItems: [
        makeItem({ id: 'inv-elk-001', name: 'MacBook Pro 14"', brand: 'Apple', model: 'MacBook Pro M3 14"', categoryId: 'cat-laptop', code: 'ELK-APL-001', price: 400000, priceUnit: 'hari', quantity: 2, location: 'Rak Elektronik', description: 'Laptop profesional untuk creative work.', image: IMG.elektronik }),
        makeItem({ id: 'inv-elk-002', name: 'Epson EB-X51', brand: 'Epson', model: 'EB-X51 Proyektor', categoryId: 'cat-proyektor', code: 'ELK-EPS-001', price: 200000, priceUnit: 'hari', quantity: 2, location: 'Rak Elektronik', description: 'Proyektor 3800 lumens untuk meeting & event.', image: IMG.elektronik2 }),
        makeItem({ id: 'inv-elk-003', name: 'Monitor LG 27"', brand: 'LG', model: 'LG 27UL500 4K', categoryId: 'cat-monitor', code: 'ELK-LG-001', price: 150000, priceUnit: 'hari', quantity: 3, location: 'Rak Elektronik', description: 'Monitor 4K untuk editing & desain.', image: IMG.elektronik3 }),
        makeItem({ id: 'inv-elk-004', name: 'Printer Canon', brand: 'Canon', model: 'PIXMA G3020', categoryId: 'cat-printer', code: 'ELK-CAN-001', price: 100000, priceUnit: 'hari', quantity: 3, location: 'Rak Elektronik', description: 'Printer multifungsi untuk kantor kecil.', image: IMG.elektronik4 }),
        makeItem({ id: 'inv-elk-005', name: 'Smart TV 55"', brand: 'Samsung', model: 'Samsung 55" 4K Smart TV', categoryId: 'cat-tv', code: 'ELK-SMS-001', price: 350000, priceUnit: 'hari', quantity: 2, location: 'Rak Elektronik', description: 'TV 4K untuk acara & presentasi.', image: IMG.elektronik }),
        makeItem({ id: 'inv-elk-006', name: 'iPad Pro 12.9"', brand: 'Apple', model: 'iPad Pro M2 12.9"', categoryId: 'cat-tablet', code: 'ELK-APL-002', price: 250000, priceUnit: 'hari', quantity: 3, location: 'Rak Elektronik', description: 'Tablet profesional untuk ilustrasi & presentasi.', image: IMG.elektronik2 })
      ],
      seedPackages: [
        { id: 'pkg-elk-001', name: 'Paket Presentasi Lengkap', description: 'Proyektor + laptop + layar.', price: 700000, priceUnit: 'hari', items: ['inv-elk-001', 'inv-elk-002'] }
      ]
    },

    /* ---------- RENTAL PERKAKAS ---------- */
    perkakas: {
      key: 'perkakas',
      name: 'Rental Peralatan & Perkakas',
      shortName: 'Perkakas',
      tagline: 'Kelola penyewaan alat dan perkakas kerja.',
      dashboardSubtitle: 'Ringkasan aktivitas rental perkakas Anda.',
      categories: [
        { id: 'cat-bor', name: 'Bor Listrik', description: 'Bor listrik' },
        { id: 'cat-gerinda', name: 'Gerinda', description: 'Gerinda' },
        { id: 'cat-las', name: 'Mesin Las', description: 'Mesin las' },
        { id: 'cat-genset', name: 'Genset', description: 'Genset' },
        { id: 'cat-kompresor', name: 'Kompresor', description: 'Kompresor' },
        { id: 'cat-konstruksi', name: 'Alat Konstruksi', description: 'Peralatan konstruksi' }
      ],
      seedItems: [
        makeItem({ id: 'inv-prk-001', name: 'Bor Hammer Bosch', brand: 'Bosch', model: 'GBH 2-26 DRE', categoryId: 'cat-bor', code: 'PRK-BSH-001', price: 100000, priceUnit: 'hari', quantity: 3, location: 'Gudang Perkakas', description: 'Bor hammer listrik untuk dinding beton.', image: IMG.perkakas }),
        makeItem({ id: 'inv-prk-002', name: 'Gerinda Tangan Makita', brand: 'Makita', model: '9553B 4"', categoryId: 'cat-gerinda', code: 'PRK-MKT-001', price: 75000, priceUnit: 'hari', quantity: 4, location: 'Gudang Perkakas', description: 'Gerinda tangan 4 inch untuk potong & poles.', image: IMG.perkakas2 }),
        makeItem({ id: 'inv-prk-003', name: 'Mesin Las Inverter', brand: 'Lakoni', model: 'Inverter 200A', categoryId: 'cat-las', code: 'PRK-LKN-001', price: 120000, priceUnit: 'hari', quantity: 2, location: 'Gudang Perkakas', description: 'Mesin las inverter ringan untuk pekerjaan ringan.', image: IMG.perkakas3 }),
        makeItem({ id: 'inv-prk-004', name: 'Genset 5000W', brand: 'Honda', model: 'EU70is Inverter', categoryId: 'cat-genset', code: 'PRK-HND-001', price: 350000, priceUnit: 'hari', quantity: 2, location: 'Gudang Genset', description: 'Genset 5000W untuk outdoor event & konstruksi.', image: IMG.perkakas4 }),
        makeItem({ id: 'inv-prk-005', name: 'Kompresor Angin', brand: 'Shark', model: 'Kompresor 2HP', categoryId: 'cat-kompresor', code: 'PRK-SHK-001', price: 150000, priceUnit: 'hari', quantity: 2, location: 'Gudang Perkakas', description: 'Kompresor angin 2HP untuk bengkel & proyek.', image: IMG.perkakas }),
        makeItem({ id: 'inv-prk-006', name: 'Mesin Molen Cor', brand: 'Standar', model: 'Molen beton 350L', categoryId: 'cat-konstruksi', code: 'PRK-MLN-001', price: 200000, priceUnit: 'hari', quantity: 2, location: 'Gudang Konstruksi', description: 'Mesin molen cor untuk proyek bangunan kecil.', image: IMG.perkakas2 })
      ],
      seedPackages: [
        { id: 'pkg-prk-001', name: 'Paket Renovasi Rumah', description: 'Bor hammer + gerinda + kompresor.', price: 300000, priceUnit: 'hari', items: ['inv-prk-001', 'inv-prk-002', 'inv-prk-005'] }
      ]
    },

    /* ---------- RENTAL BARANG LAINNYA ---------- */
    lainnya: {
      key: 'lainnya',
      name: 'Rental Barang Lainnya',
      shortName: 'Barang Lainnya',
      tagline: 'Kelola penyewaan barang apapun sesuai usaha Anda.',
      dashboardSubtitle: 'Ringkasan aktivitas rental Anda.',
      categories: [
        { id: 'cat-umum', name: 'Umum', description: 'Kategori umum' },
        { id: 'cat-khusus', name: 'Khusus', description: 'Kategori khusus' }
      ],
      seedItems: [
        makeItem({ id: 'inv-lny-001', name: 'Contoh Barang A', brand: 'Merek A', model: 'Model A', categoryId: 'cat-umum', code: 'LNY-001', price: 50000, priceUnit: 'hari', quantity: 3, location: 'Gudang', description: 'Contoh barang yang bisa Anda ganti sesuai usaha Anda.', image: IMG.lainnya }),
        makeItem({ id: 'inv-lny-002', name: 'Contoh Barang B', brand: 'Merek B', model: 'Model B', categoryId: 'cat-umum', code: 'LNY-002', price: 75000, priceUnit: 'hari', quantity: 2, location: 'Gudang', description: 'Ganti nama, kategori, dan foto sesuai kebutuhan.', image: IMG.lainnya }),
        makeItem({ id: 'inv-lny-003', name: 'Contoh Barang C', brand: 'Merek C', model: 'Model C', categoryId: 'cat-khusus', code: 'LNY-003', price: 100000, priceUnit: 'hari', quantity: 1, location: 'Gudang', description: 'Anda dapat menambah, mengedit, dan menghapus item sebanyak yang dibutuhkan.', image: IMG.lainnya })
      ],
      seedPackages: [
        { id: 'pkg-lny-001', name: 'Paket Custom', description: 'Paket contoh yang bisa Anda sesuaikan.', price: 150000, priceUnit: 'hari', items: ['inv-lny-001', 'inv-lny-002'] }
      ]
    }
  };

  /* ============================================================
     HELPER UMUM
     ============================================================ */

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRp(num) {
    num = Number(num) || 0;
    var str = Math.round(num).toString();
    var parts = str.split('').reverse();
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (i > 0 && i % 3 === 0) out = '.' + out;
      out = parts[i] + out;
    }
    return 'Rp ' + out;
  }

  function formatNumber(num) {
    var n = Number(num) || 0;
    var parts = n.toString().split('').reverse();
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (i > 0 && i % 3 === 0) out = '.' + out;
      out = parts[i] + out;
    }
    return out;
  }

  function generateId(prefix) {
    prefix = prefix || 'id';
    return prefix + '-' + Date.now().toString(36) + '-' +
      Math.random().toString(36).slice(2, 8);
  }

  function generateCode(prefix, length) {
    prefix = prefix || 'XX';
    length = length || 4;
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    var s = '';
    for (var i = 0; i < length; i++) {
      s += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return prefix + '-' + s;
  }

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' +
      Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Format tanggal relatif ---------- */
  function timeAgo(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var diff = Date.now() - d.getTime();
    var min = Math.floor(diff / 60000);
    if (min < 1) return 'baru saja';
    if (min < 60) return min + ' menit lalu';
    var h = Math.floor(min / 60);
    if (h < 24) return h + ' jam lalu';
    var day = Math.floor(h / 24);
    if (day < 7) return day + ' hari lalu';
    if (window.RentTrackStorage && window.RentTrackStorage.formatDateID) {
      return window.RentTrackStorage.formatDateID(d);
    }
    return d.toLocaleDateString('id-ID');
  }

  function todayISO() {
    return new Date().toISOString();
  }

  function todayWIB() {
    if (window.RentTrackStorage) {
      return window.RentTrackStorage.getWIBDate();
    }
    return new Date().toISOString().slice(0, 10);
  }

  /* ============================================================
     EVENT BUS INTERNAL
     ============================================================ */
  function on(eventName, callback) {
    if (typeof eventName !== 'string' || typeof callback !== 'function') return;
    if (!state.listeners[eventName]) state.listeners[eventName] = [];
    state.listeners[eventName].push(callback);
  }

  function off(eventName, callback) {
    var list = state.listeners[eventName];
    if (!list) return;
    var i = list.indexOf(callback);
    if (i > -1) list.splice(i, 1);
  }

  function emit(eventName, data) {
    var list = state.listeners[eventName];
    if (list) {
      list.forEach(function (cb) {
        try { cb(data); } catch (e) {
          console.error('[RentTrack] listener error for ' + eventName, e);
        }
      });
    }
    try {
      global.dispatchEvent(new CustomEvent('renttrack:' + eventName, { detail: data }));
    } catch (e) {}
  }

  /* ============================================================
     TOAST
     ============================================================ */
  var TOAST_ICONS = {
    success: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    error: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M11 7h2v6h-2zm0 8h2v2h-2zM12 2 1 21h22z"/></svg>',
    warning: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>'
  };

  function toast(message, options) {
    options = options || {};
    var type = options.type || 'info';
    var title = options.title || '';
    var duration = typeof options.duration === 'number' ? options.duration : 3200;

    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      container.setAttribute('aria-atomic', 'true');
      document.body.appendChild(container);
    }

    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.setAttribute('role', 'status');

    var icon = TOAST_ICONS[type] || TOAST_ICONS.info;

    el.innerHTML =
      '<span class="toast-icon" aria-hidden="true">' + icon + '</span>' +
      '<div class="toast-body">' +
        (title ? '<p class="toast-title">' + escapeHtml(title) + '</p>' : '') +
        '<p class="toast-message">' + escapeHtml(message) + '</p>' +
      '</div>';

    container.appendChild(el);

    var remove = function () {
      el.classList.add('is-leaving');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    };

    el.addEventListener('click', remove);

    if (duration > 0) {
      setTimeout(remove, duration);
    }

    return { close: remove };
  }

  /* ============================================================
     MODAL
     ============================================================ */
  function getModalRoot() {
    var root = document.getElementById('modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'modal-root';
      root.className = 'modal-root';
      root.hidden = true;
      document.body.appendChild(root);
    }
    return root;
  }

  function closeAllModals() {
    var root = getModalRoot();
    root.innerHTML = '';
    root.hidden = true;
    state.modalStack = [];
  }

  function closeModal() {
    if (state.modalStack.length === 0) {
      closeAllModals();
      return;
    }
    var m = state.modalStack.pop();
    if (typeof m.onClose === 'function') {
      try { m.onClose(); } catch (e) {}
    }
    if (state.modalStack.length === 0) {
      closeAllModals();
    } else {
      // Tampilkan modal sebelumnya (biasanya tidak, tapi jaga-jaga)
      renderTopModal();
    }
  }

  function renderTopModal() {
    var root = getModalRoot();
    if (state.modalStack.length === 0) {
      root.innerHTML = '';
      root.hidden = true;
      return;
    }
    var m = state.modalStack[state.modalStack.length - 1];
    root.innerHTML = buildModalHtml(m);
    root.hidden = false;
    wireModalEvents(root, m);
    if (typeof m.onOpen === 'function') {
      setTimeout(function () { try { m.onOpen(root); } catch (e) {} }, 0);
    }
  }

  function buildModalHtml(m) {
    var sizeClass = '';
    if (m.size === 'lg') sizeClass = ' modal-lg';
    if (m.size === 'sm') sizeClass = ' modal-sm';

    var footerHtml = '';
    if (m.footer === false) {
      footerHtml = '';
    } else if (typeof m.footer === 'string') {
      footerHtml = '<div class="modal-footer">' + m.footer + '</div>';
    } else if (Array.isArray(m.buttons) && m.buttons.length) {
      footerHtml = '<div class="modal-footer">';
      m.buttons.forEach(function (b, idx) {
        var cls = b.variant === 'primary' ? 'btn-primary'
                : b.variant === 'danger' ? 'btn-danger'
                : b.variant === 'success' ? 'btn-success'
                : b.variant === 'ghost' ? 'btn-ghost'
                : 'btn-outline';
        footerHtml += '<button type="button" class="' + cls + '" data-modal-btn="' + idx + '">' +
          escapeHtml(b.label || 'OK') + '</button>';
      });
      footerHtml += '</div>';
    }

    return '' +
      '<div class="modal' + sizeClass + '" role="dialog" aria-modal="true">' +
        '<div class="modal-header">' +
          '<div>' +
            '<h3 class="modal-title">' + escapeHtml(m.title || '') + '</h3>' +
            (m.subtitle ? '<p class="modal-subtitle">' + escapeHtml(m.subtitle) + '</p>' : '') +
          '</div>' +
          '<button type="button" class="modal-close" data-modal-close aria-label="Tutup">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="modal-body">' + (m.body || '') + '</div>' +
        footerHtml +
      '</div>';
  }

  function wireModalEvents(root, m) {
    root.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });

    root.querySelectorAll('[data-modal-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-modal-btn'), 10);
        var config = m.buttons && m.buttons[idx];
        if (!config) return;
        if (typeof config.onClick === 'function') {
          var keepOpen = config.onClick(root, closeModal);
          if (keepOpen === true) return;
        }
        if (config.autoClose !== false) closeModal();
      });
    });

    // Backdrop click
    root.addEventListener('click', function (e) {
      if (e.target === root) {
        closeModal();
      }
    }, { once: true });
  }

  /**
   * openModal — membuka modal.
   * options:
   *   title, subtitle, body (html string), footer (string | false),
   *   buttons: [{ label, variant, onClick, autoClose, closeLabel }]
   *   size: 'sm' | 'md' | 'lg'
   *   onOpen(root), onClose()
   */
  function openModal(options) {
    options = options || {};
    var m = {
      title: options.title || 'Konfirmasi',
      subtitle: options.subtitle || '',
      body: options.body || '',
      footer: options.footer,
      buttons: options.buttons || [],
      size: options.size || 'md',
      onOpen: options.onOpen,
      onClose: options.onClose
    };

    // Bila modal sebelumnya terbuka, tambahkan ke stack
    if (state.modalStack.length === 0) {
      state.modalStack.push(m);
      renderTopModal();
    } else {
      state.modalStack.push(m);
      renderTopModal();
    }
    return { close: closeModal, get root() { return getModalRoot(); } };
  }

  function confirmDialog(options) {
    options = options || {};
    return new Promise(function (resolve) {
      openModal({
        title: options.title || 'Konfirmasi',
        subtitle: options.subtitle || '',
        body: '<p style="margin:0;line-height:1.55;color:#334155">' +
              escapeHtml(options.message || 'Apakah Anda yakin?') + '</p>',
        size: 'sm',
        buttons: [
          {
            label: options.cancelLabel || 'Batal',
            variant: 'ghost',
            onClick: function () { resolve(false); }
          },
          {
            label: options.confirmLabel || 'Lanjutkan',
            variant: options.danger ? 'danger' : 'primary',
            onClick: function () { resolve(true); }
          }
        ],
        onClose: function () {
          // Bila ditutup via backdrop/ESC tanpa memilih → resolve false
          // tapi jika sudah resolve, tidak berefek
          resolve(false);
        }
      });
    });
  }

  /* ============================================================
     MODULE REGISTRATION
     ============================================================ */
  function registerModule(name, module) {
    if (!name || typeof name !== 'string') {
      console.warn('[RentTrack] registerModule: nama tidak valid');
      return;
    }
    if (!module || typeof module !== 'object') {
      console.warn('[RentTrack] registerModule: module tidak valid untuk ' + name);
      return;
    }
    state.modules[name] = module;
  }

  function getModule(name) {
    return state.modules[name] || null;
  }

  /* ============================================================
     SEED SEMUA MODUL
     ============================================================ */
  function seedAllModules() {
    var bt = RentTrackStorage.getBusinessType();
    if (!bt) return;

    Object.keys(state.modules).forEach(function (name) {
      var mod = state.modules[name];
      if (mod && typeof mod.seed === 'function') {
        try {
          mod.seed(bt);
        } catch (e) {
          console.error('[RentTrack] seed error in module "' + name + '":', e);
        }
      }
    });
  }

  /* ============================================================
     ROUTING HALAMAN
     ============================================================ */
  function getAllPageElements() {
    return document.querySelectorAll('.page[data-page]');
  }

  function goToPage(pageName) {
    if (!pageName) return;

    var target = document.querySelector('.page[data-page="' + pageName + '"]');
    if (!target) {
      console.warn('[RentTrack] Halaman tidak ditemukan:', pageName);
      return;
    }

    // Sembunyikan semua
    getAllPageElements().forEach(function (p) {
      p.hidden = true;
    });

    // Tampilkan target
    target.hidden = false;

    state.currentPage = pageName;

    // Update topbar title
    var titleEl = document.getElementById('topbar-title');
    var pageTitleEl = target.querySelector('.page-title');
    if (titleEl) {
      titleEl.textContent = pageTitleEl ? pageTitleEl.textContent : pageName;
    }

    // Render modul
    renderCurrentPage();

    // Update URL hash
    try {
      if (history.replaceState) {
        history.replaceState(null, '', '#' + pageName);
      }
    } catch (e) {}

    emit('page-change', { page: pageName });
  }

  function renderCurrentPage() {
    var pageName = state.currentPage;
    var pageEl = document.querySelector('.page[data-page="' + pageName + '"]');
    if (!pageEl) return;

    var body = pageEl.querySelector('.page-body');
    if (!body) return;

    var mod = state.modules[pageName];
    if (!mod) {
      body.innerHTML =
        '<div class="empty-state">' +
        '<div class="empty-state-icon">' +
        '<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>' +
        '</div>' +
        '<h4 class="empty-state-title">Halaman belum siap</h4>' +
        '<p class="empty-state-desc">Modul <strong>' + escapeHtml(pageName) + '</strong> belum dimuat atau belum tersedia.</p>' +
        '</div>';
      return;
    }

    if (typeof mod.render === 'function') {
      try {
        mod.render(body, {
          businessType: state.businessType,
          businessConfig: getBusinessConfig(),
          page: pageName
        });
      } catch (e) {
        console.error('[RentTrack] render error in module "' + pageName + '":', e);
        body.innerHTML =
          '<div class="empty-state">' +
          '<div class="empty-state-icon">' +
          '<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M12 2 1 21h22zM13 17h-2v-2h2zm0-4h-2V9h2z"/></svg>' +
          '</div>' +
          '<h4 class="empty-state-title">Gagal memuat halaman</h4>' +
          '<p class="empty-state-desc">Terjadi kesalahan saat merender <strong>' + escapeHtml(pageName) + '</strong>. Coba muat ulang atau laporkan bila berulang.</p>' +
          '</div>';
      }
    }
  }

  function refreshCurrentPage() {
    renderCurrentPage();
  }

  /* ============================================================
     BUSINESS SELECTION FLOW
     ============================================================ */
  var selectedBusinessKey = null;

  function setupBusinessSelection() {
    var grid = document.getElementById('bs-grid');
    var startBtn = document.getElementById('btn-start-rental');

    if (!grid) return;

    grid.addEventListener('click', function (e) {
      var card = e.target.closest('.business-card');
      if (!card) return;

      // Hapus pilihan sebelumnya
      grid.querySelectorAll('.business-card').forEach(function (c) {
        c.classList.remove('is-selected');
        c.setAttribute('aria-checked', 'false');
      });

      // Tandai pilihan baru
      card.classList.add('is-selected');
      card.setAttribute('aria-checked', 'true');
      selectedBusinessKey = card.getAttribute('data-business');

      if (startBtn) startBtn.disabled = false;
    });

    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (!selectedBusinessKey) return;
        if (!BUSINESS_CONFIGS[selectedBusinessKey]) {
          toast('Jenis usaha tidak dikenali', { type: 'error' });
          return;
        }

        // Simpan jenis usaha
        RentTrackStorage.setBusinessType(selectedBusinessKey);
        state.businessType = selectedBusinessKey;

        // Update UI (nama usaha di sidebar)
        updateBusinessUi();

        // Sembunyikan pemilihan, tampilkan app
        hideBusinessSelection();
        showApp();

        // Seed semua modul
        seedAllModules();

        // Render dashboard
        goToPage('dashboard');

        emit('app-ready', { businessType: selectedBusinessKey });
        emit('business-ready', { businessType: selectedBusinessKey });

        toast('Selamat datang di RentTrack!', {
          type: 'success',
          title: BUSINESS_CONFIGS[selectedBusinessKey].name,
          duration: 3500
        });
      });
    }
  }

  function showBusinessSelection() {
    var sel = document.getElementById('business-selection');
    if (sel) sel.hidden = false;
  }

  function hideBusinessSelection() {
    var sel = document.getElementById('business-selection');
    if (sel) sel.hidden = true;
  }

  function showApp() {
    var app = document.getElementById('app');
    if (app) app.hidden = false;
  }

  function hideApp() {
    var app = document.getElementById('app');
    if (app) app.hidden = true;
  }

  /* ============================================================
     LOADING SCREEN
     ============================================================ */
  function hideLoadingScreen() {
    var ls = document.getElementById('loading-screen');
    if (!ls) return;
    ls.classList.add('is-hidden');
    setTimeout(function () {
      if (ls.parentNode) ls.parentNode.removeChild(ls);
    }, 450);
  }

  /* ============================================================
     BUSINESS UI UPDATE
     ============================================================ */
  function updateBusinessUi() {
    var cfg = getBusinessConfig();
    var sidebarName = document.getElementById('sidebar-business-name');
    var badge = document.getElementById('topbar-business-badge');
    var dashSub = document.getElementById('dashboard-subtitle');

    if (sidebarName && cfg) {
      sidebarName.textContent = cfg.name;
    }
    if (badge && cfg) {
      badge.textContent = cfg.shortName || 'Free Demo';
    }
    if (dashSub && cfg) {
      dashSub.textContent = cfg.dashboardSubtitle || 'Ringkasan aktivitas rental Anda.';
    }
  }

  /* ============================================================
     GET BUSINESS CONFIG
     ============================================================ */
  function getBusinessConfig() {
    var key = state.businessType || RentTrackStorage.getBusinessType();
    if (!key) return null;
    return BUSINESS_CONFIGS[key] || null;
  }

  function getBusinessType() {
    return state.businessType || RentTrackStorage.getBusinessType();
  }

  /* ============================================================
     HANDLING RESET & BUSINESS CHANGE
     ============================================================ */
  function handleReset(meta) {
    meta = meta || {};

    // Re-seed semua modul (ensureSeed akan isi ulang karena data kosong)
    // Tapi khusus business-change, businessType baru sudah disimpan
    if (meta.reason === 'business-change') {
      state.businessType = RentTrackStorage.getBusinessType();
      updateBusinessUi();
    }

    seedAllModules();

    // Refresh halaman aktif
    if (state.ready) {
      // Jika business berubah, arahkan ke dashboard
      if (meta.reason === 'business-change') {
        goToPage('dashboard');
      } else {
        refreshCurrentPage();
      }
    }

    // Tampilkan toast sesuai alasan
    if (meta.reason === 'auto') {
      toast('Data demo telah direset otomatis (00.00 WIB)', {
        type: 'info',
        title: 'Reset Otomatis',
        duration: 5000
      });
    } else if (meta.reason === 'manual') {
      toast('Data demo berhasil direset.', {
        type: 'success',
        title: 'Reset Selesai',
        duration: 3500
      });
    } else if (meta.reason === 'business-change') {
      var cfg = getBusinessConfig();
      toast('Jenis usaha diubah menjadi ' + (cfg ? cfg.name : 'baru'), {
        type: 'success',
        title: 'Jenis Usaha Diperbarui',
        duration: 4000
      });
    }
  }

  function setupResetHandling() {
    RentTrackStorage.onReset(handleReset);
  }

  /* ============================================================
     TOPBAR ACTIONS
     ============================================================ */
  function setupTopbarActions() {
    var resetBtn = document.getElementById('btn-reset-demo');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        confirmDialog({
          title: 'Reset Data Demo?',
          message: 'Seluruh data simulasi (inventaris, pelanggan, transaksi, dll.) akan dihapus dan dikembalikan ke data awal. Tindakan ini tidak dapat dibatalkan.',
          confirmLabel: 'Ya, Reset Sekarang',
          cancelLabel: 'Batal',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          RentTrackStorage.performReset({
            preserveBusiness: true,
            reason: 'manual',
            silent: false
          });
        });
      });
    }

    var changeBtn = document.getElementById('btn-change-business');
    if (changeBtn) {
      changeBtn.addEventListener('click', function () {
        confirmDialog({
          title: 'Ganti Jenis Usaha?',
          message: 'Semua data demo (inventaris, pelanggan, transaksi) akan dihapus dan diganti dengan data awal sesuai jenis usaha yang baru. Data sebelumnya tidak dapat dikembalikan.',
          confirmLabel: 'Ya, Ganti Jenis Usaha',
          cancelLabel: 'Batal',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          openChangeBusinessModal();
        });
      });
    }
  }

  function openChangeBusinessModal() {
    var keys = Object.keys(BUSINESS_CONFIGS);
    var cardsHtml = keys.map(function (k) {
      var c = BUSINESS_CONFIGS[k];
      return '<label class="form-check" style="padding:10px 12px;border:1.5px solid #E2E8F0;border-radius:10px;margin-bottom:8px;cursor:pointer;display:flex;align-items:center;gap:10px">' +
        '<input type="radio" name="new-bt" value="' + escapeHtml(k) + '">' +
        '<div><strong style="color:#0F2A4A">' + escapeHtml(c.name) + '</strong><br>' +
        '<span style="font-size:12px;color:#64748B">' + escapeHtml(c.tagline) + '</span></div>' +
        '</label>';
    }).join('');

    openModal({
      title: 'Pilih Jenis Usaha Baru',
      subtitle: 'Data demo akan diganti sesuai jenis usaha yang dipilih.',
      body: '<div id="change-bt-form">' + cardsHtml + '</div>',
      size: 'md',
      buttons: [
        { label: 'Batal', variant: 'ghost' },
        {
          label: 'Terapkan',
          variant: 'primary',
          onClick: function (root) {
            var picked = root.querySelector('input[name="new-bt"]:checked');
            if (!picked) {
              toast('Pilih salah satu jenis usaha dulu', { type: 'warning' });
              return true; // keep open
            }
            var val = picked.value;
            if (!BUSINESS_CONFIGS[val]) return false;
            RentTrackStorage.changeBusinessType(val);
          }
        }
      ]
    });
  }

  /* ============================================================
     NAVIGATION HASH SUPPORT
     ============================================================ */
  function applyHashIfAny() {
    var hash = window.location.hash.replace('#', '');
    if (!hash) return false;
    var page = document.querySelector('.page[data-page="' + hash + '"]');
    if (page) {
      goToPage(hash);
      return true;
    }
    return false;
  }

  /* ============================================================
     MODULE AUTO-SEED ON APP READY
     ============================================================ */
  function setupOnReady() {
    emit('app-ready', { businessType: state.businessType });
    emit('business-ready', { businessType: state.businessType });
  }

  /* ============================================================
     INJECT DEMO BANNER ke dashboard
     ============================================================ */
  function injectDashboardBanner() {
    var dashBody = document.querySelector('.page[data-page="dashboard"] .page-body');
    if (dashBody && window.RentTrackProtection &&
        typeof window.RentTrackProtection.injectDemoBanner === 'function') {
      window.RentTrackProtection.injectDemoBanner({ target: dashBody });
    }
  }

  /* ============================================================
     INIT
     ============================================================ */
  function initApp() {
    // 1) Cek reset saat startup
    var resetResult = RentTrackStorage.checkAndReset();
    if (resetResult.reset) {
      // Beri jeda agar UI sempat tampil, lalu tampilkan toast
      setTimeout(function () {
        toast('Data demo telah direset otomatis (00.00 WIB)', {
          type: 'info',
          title: 'Reset Otomatis',
          duration: 5000
        });
      }, 1400);
    }

    // 2) Hook reset listener & start monitor
    setupResetHandling();
    RentTrackStorage.startAutoResetMonitor();

    // 3) Topbar actions
    setupTopbarActions();

    // 4) Business selection handlers
    setupBusinessSelection();

    // 5) Setelah jeda minimal untuk animasi loading, hide loading & lanjut
    var elapsed = Date.now() - state.bootTime;
    var delay = Math.max(0, LOADING_MIN_MS - elapsed);

    setTimeout(function () {
      hideLoadingScreen();

      var bt = RentTrackStorage.getBusinessType();

      if (!bt) {
        // Pengguna baru: tampilkan pemilihan jenis usaha
        hideApp();
        showBusinessSelection();
        state.ready = true;
      } else {
        // Pengguna lama: langsung masuk app
        state.businessType = bt;
        updateBusinessUi();
        showApp();
        hideBusinessSelection();

        // Seed semua modul sebelum render
        seedAllModules();

        // Render awal
        var appliedHash = applyHashIfAny();
        if (!appliedHash) {
          goToPage('dashboard');
        }

        // Banner demo di dashboard
        setTimeout(injectDashboardBanner, 100);

        state.ready = true;
        setupOnReady();
      }
    }, delay);
  }

  /* ============================================================
     API PUBLIK
     ============================================================ */
  global.RentTrackApp = {
    // State (read-only access)
    get ready() { return state.ready; },
    get businessType() { return state.businessType; },
    get currentPage() { return state.currentPage; },
    get modules() { return state.modules; },

    // Config
    BUSINESS_CONFIGS: BUSINESS_CONFIGS,
    getBusinessConfig: getBusinessConfig,
    getBusinessType: getBusinessType,

    // Routing
    goToPage: goToPage,
    renderCurrentPage: renderCurrentPage,
    refreshCurrentPage: refreshCurrentPage,

    // Module registration
    registerModule: registerModule,
    getModule: getModule,

    // Events
    on: on,
    off: off,
    emit: emit,

    // Toast
    toast: toast,

    // Modal
    openModal: openModal,
    closeModal: closeModal,
    closeAllModals: closeAllModals,
    confirm: confirmDialog,

    // Helpers
    escapeHtml: escapeHtml,
    formatRp: formatRp,
    formatNumber: formatNumber,
    generateId: generateId,
    generateCode: generateCode,
    uid: uid,
    timeAgo: timeAgo,
    todayISO: todayISO,
    todayWIB: todayWIB,

    // Untuk UI
    updateBusinessUi: updateBusinessUi,

    // Constants
    APPHUB_WA: APPHUB_WA
  };

  /* ---------- Auto-init on DOM ready ---------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }

})(window);