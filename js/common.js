"use strict";

/**
 * VisionVerify AI — Shared Core Module (Storage, Assets, Forensic Canvas & Export)
 * Used across index.html, login.html, history.html, details.html, and settings.html.
 */

(function initVisionVerifyCore(globalScope) {
  const API_CONFIG = Object.freeze({
    analyzeEndpoint: "/api/analyze",
    useMockData: true,
    maxUploadBytes: 15 * 1024 * 1024,
    allowedExtensions: Object.freeze(["jpg", "jpeg", "png", "gif"]),
    allowedMimeTypes: Object.freeze(["image/jpeg", "image/png", "image/gif"]),
    pageSize: 5,
  });

  const STORAGE_KEYS = Object.freeze({
    user: "vv_user_profile_v2",
    prefs: "vv_user_prefs_v2",
    records: "vv_analysis_records_v2",
  });

  const FACE_PALETTE = Object.freeze(["#38BDF8", "#A855F7", "#10B981", "#F59E0B"]);
  const imageCache = new Map();
  let toastTimer = null;

  /* ------------------------------------------------------------------------
     Pure Formatting & DOM Helpers
     ------------------------------------------------------------------------ */

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (text !== undefined) {
      el.textContent = String(text);
    }
    return el;
  }

  function getExtension(filename) {
    const parts = String(filename || "").toLowerCase().split(".");
    return parts.length > 1 ? parts.pop() : "";
  }

  function formatBytes(bytes) {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${Math.round(bytes / 1024)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatDateStamp(dateObj) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(dateObj.getDate())}.${pad(dateObj.getMonth() + 1)}.${dateObj.getFullYear()} - ${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
  }

  function makeShortHash(seedText) {
    let h1 = 0x811c9dc5;
    let h2 = 0x1000193;
    for (let i = 0; i < seedText.length; i += 1) {
      const code = seedText.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (code + i), 0x27d4eb2d) >>> 0;
    }
    return `${h1.toString(16).padStart(8, "0")}...${h2.toString(16).padStart(8, "0")}`;
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  /* ------------------------------------------------------------------------
     Toast Notification Helper
     ------------------------------------------------------------------------ */

  function showToast(message, variant) {
    const banner = document.getElementById("toast-banner");
    const icon = document.getElementById("toast-icon");
    const msg = document.getElementById("toast-message");
    if (!banner || !icon || !msg) {
      return;
    }

    const iconMap = { error: "error", success: "check_circle", info: "info" };
    const tone = variant || "info";
    icon.textContent = iconMap[tone] || "info";
    msg.textContent = message;
    banner.className = `toast-banner toast-banner--${tone}`;

    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => {
      banner.classList.add("hidden");
    }, 4200);
  }

  /* ------------------------------------------------------------------------
     Procedural Offline Avatar & Sample Scenes
     ------------------------------------------------------------------------ */

  function generateStudentAvatar() {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, 160, 160);
    bg.addColorStop(0, "#E2E8F0");
    bg.addColorStop(1, "#CBD5E1");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 160, 160);

    ctx.fillStyle = "#3B5B82";
    ctx.beginPath();
    ctx.ellipse(80, 155, 58, 44, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#E2E8F0";
    ctx.beginPath();
    ctx.moveTo(64, 122);
    ctx.lineTo(96, 122);
    ctx.lineTo(80, 152);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#EAC09F";
    ctx.fillRect(70, 96, 20, 26);
    ctx.beginPath();
    ctx.ellipse(80, 72, 28, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.arc(80, 58, 30, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();

    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(58, 64, 18, 12);
    ctx.strokeRect(84, 64, 18, 12);
    ctx.beginPath();
    ctx.moveTo(76, 70);
    ctx.lineTo(84, 70);
    ctx.stroke();

    ctx.strokeStyle = "#7C4A32";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(80, 82, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    return canvas.toDataURL("image/png");
  }

  function drawSilhouette(ctx, cx, cy, scale, jacket, skin, hair) {
    ctx.save();
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 135 * scale, 82 * scale, 96 * scale, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin;
    ctx.fillRect(cx - 16 * scale, cy + 36 * scale, 32 * scale, 34 * scale);

    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2 * scale, 54 * scale, 64 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4 * scale, 44 * scale, 54 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(cx, cy - 16 * scale, 47 * scale, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.arc(cx - 15 * scale, cy - 4 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.arc(cx + 15 * scale, cy - 4 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#7A4835";
    ctx.lineWidth = 2.8 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy + 16 * scale, 14 * scale, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function generateSampleScene(theme, people) {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 450;
    const ctx = canvas.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, 720, 450);
    bg.addColorStop(0, theme.top);
    bg.addColorStop(1, theme.bottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 450);

    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    ctx.fillRect(45, 60, 195, 165);
    ctx.fillRect(465, 50, 210, 185);

    ctx.fillStyle = theme.glow;
    ctx.beginPath();
    ctx.arc(360, 90, 195, 0, Math.PI * 2);
    ctx.fill();

    people.forEach((p) => {
      drawSilhouette(ctx, p.cx * 0.75, p.cy * 0.75, p.scale * 0.75, p.jacket, p.skin, p.hair);
    });

    return canvas.toDataURL("image/jpeg", 0.82);
  }

  function buildSeedRecords() {
    const campusImg = generateSampleScene(
      { top: "#273B2C", bottom: "#3D4652", glow: "rgba(251, 191, 36, 0.09)" },
      [
        { cx: 345, cy: 255, scale: 1.25, jacket: "#2E5A88", skin: "#E8BC9E", hair: "#3B261C" },
        { cx: 585, cy: 300, scale: 1.12, jacket: "#4B647E", skin: "#E3B295", hair: "#4A2E20" },
      ]
    );
    const studentImg = generateSampleScene(
      { top: "#1F2937", bottom: "#334155", glow: "rgba(56, 189, 248, 0.09)" },
      [{ cx: 480, cy: 270, scale: 1.35, jacket: "#334155", skin: "#E6B89C", hair: "#1F1B18" }]
    );
    const groupImg = generateSampleScene(
      { top: "#2C3A2B", bottom: "#1E293B", glow: "rgba(16, 185, 129, 0.09)" },
      [
        { cx: 210, cy: 270, scale: 0.92, jacket: "#3B82F6", skin: "#E6B89C", hair: "#2B1D14" },
        { cx: 390, cy: 260, scale: 0.96, jacket: "#6366F1", skin: "#DDB094", hair: "#452B1D" },
        { cx: 570, cy: 265, scale: 0.94, jacket: "#0EA5E9", skin: "#E8BC9E", hair: "#221814" },
        { cx: 750, cy: 275, scale: 0.9, jacket: "#10B981", skin: "#D9A78B", hair: "#3A2318" },
      ]
    );
    const suspiciousImg = generateSampleScene(
      { top: "#2A1F2D", bottom: "#1C1F2A", glow: "rgba(245, 158, 11, 0.12)" },
      [{ cx: 480, cy: 265, scale: 1.32, jacket: "#4C1D95", skin: "#E3B59B", hair: "#2D1E18" }]
    );
    const docImg = generateSampleScene(
      { top: "#1E293B", bottom: "#0F172A", glow: "rgba(96, 165, 250, 0.10)" },
      [{ cx: 350, cy: 280, scale: 1.15, jacket: "#1E40AF", skin: "#EAC0A2", hair: "#1E293B" }]
    );

    return [
      {
        id: "VV-2026-0042",
        imageUrl: campusImg,
        filename: "kampus_fotograf.jpg",
        format: "JPEG",
        sizeBytes: 2516582,
        width: 1920,
        height: 1280,
        dateLabel: "14.12.2026 - 17:32",
        daysAgo: 0,
        sha256: "4a8b9c2d...3f1e9a0d",
        verified: true,
        trustScore: 93.6,
        classic: { isForged: false, copyMovePct: 1.9, thresholdPct: 15.0, matches: 54, riskLabel: "Çok Düşük Risk" },
        ai: { isAi: false, xceptionFakePct: 2.4, cnnFakePct: 3.1, verdict: "Doğal / AI Üretimi Değil" },
        metadata: {
          hasExif: true,
          hasAiTag: false,
          shortStatus: "EXIF Var • AI İzi Yok",
          camera: "Apple iPhone 15 Pro (24mm, f/1.78, ISO 50)",
          software: "Bulunmadı (Düzenleme yazılımı müdahalesi yok)",
          aiTagDetail: "Tarandı, AI üretici imzası bulunmadı (Doğal)",
          captureDate: "14.12.2026 14:15:22",
        },
        persons: [
          { index: 1, label: "Kişi #01", group: "Genç Yetişkin", age: 24, confidence: 95.2, bboxNorm: { x1: 0.27, y1: 0.27, x2: 0.45, y2: 0.59 } },
          { index: 2, label: "Kişi #02", group: "Genç Yetişkin", age: 28, confidence: 91.4, bboxNorm: { x1: 0.52, y1: 0.36, x2: 0.69, y2: 0.66 } },
        ],
        demographics: "Genç Yetişkin Grubu (18-30 Yaş)",
        forensicSummary: "Görsel klasik görüntü işleme, metadata ve derin öğrenme modelleri ile taranmıştır. Yapay zeka izi, copy-move sahteciliği veya meta manipülasyonu bulunmamıştır.",
      },
      {
        id: "VV-2026-0041",
        imageUrl: studentImg,
        filename: "ogrenci_profil_test.png",
        format: "PNG",
        sizeBytes: 1153433,
        width: 1080,
        height: 1080,
        dateLabel: "12.12.2026 - 11:15",
        daysAgo: 2,
        sha256: "7c3d1e4a...8b2f0c11",
        verified: true,
        trustScore: 89.2,
        classic: { isForged: false, copyMovePct: 3.2, thresholdPct: 15.0, matches: 41, riskLabel: "Düşük Risk" },
        ai: { isAi: false, xceptionFakePct: 5.8, cnnFakePct: 6.4, verdict: "Doğal / AI Üretimi Değil" },
        metadata: {
          hasExif: false,
          hasAiTag: false,
          shortStatus: "EXIF Yok • AI İzi Yok",
          camera: "Bilinmiyor (PNG dışa aktarım)",
          software: "Standart PNG kodlayıcı",
          aiTagDetail: "PNG tEXt/iTXt bloklarında AI etiketi bulunmadı",
          captureDate: "12.12.2026 11:10:04",
        },
        persons: [
          { index: 1, label: "Kişi #01", group: "Genç Yetişkin", age: 21, confidence: 94.0, bboxNorm: { x1: 0.41, y1: 0.28, x2: 0.59, y2: 0.62 } },
        ],
        demographics: "Üniversite / Genç Yetişkin (18-25 Yaş)",
        forensicSummary: "PNG chunk taraması ve derin öğrenme modelleri sonucunda sentetik üretim bulgusuna rastlanmadı.",
      },
      {
        id: "VV-2026-0040",
        imageUrl: groupImg,
        filename: "grup_etkinlik_2026.jpg",
        format: "JPEG",
        sizeBytes: 3984588,
        width: 2400,
        height: 1500,
        dateLabel: "09.12.2026 - 14:02",
        daysAgo: 5,
        sha256: "9e1a6b5f...2d4c7a90",
        verified: true,
        trustScore: 91.5,
        classic: { isForged: false, copyMovePct: 2.1, thresholdPct: 15.0, matches: 68, riskLabel: "Çok Düşük Risk" },
        ai: { isAi: false, xceptionFakePct: 3.5, cnnFakePct: 4.1, verdict: "Doğal / AI Üretimi Değil" },
        metadata: {
          hasExif: true,
          hasAiTag: false,
          shortStatus: "EXIF Var • AI İzi Yok",
          camera: "Canon EOS R6 (35mm, f/1.8, ISO 200)",
          software: "Bulunmadı (Orijinal kamera JPEG)",
          aiTagDetail: "C2PA / XMP taraması temiz",
          captureDate: "09.12.2026 13:45:19",
        },
        persons: [
          { index: 1, label: "Kişi #01", group: "Genç Yetişkin", age: 20, confidence: 92.8, bboxNorm: { x1: 0.16, y1: 0.32, x2: 0.28, y2: 0.56 } },
          { index: 2, label: "Kişi #02", group: "Genç Yetişkin", age: 22, confidence: 93.4, bboxNorm: { x1: 0.34, y1: 0.30, x2: 0.47, y2: 0.55 } },
          { index: 3, label: "Kişi #03", group: "Genç Yetişkin", age: 23, confidence: 91.1, bboxNorm: { x1: 0.53, y1: 0.31, x2: 0.66, y2: 0.56 } },
          { index: 4, label: "Kişi #04", group: "Genç Yetişkin", age: 25, confidence: 89.7, bboxNorm: { x1: 0.72, y1: 0.33, x2: 0.84, y2: 0.57 } },
        ],
        demographics: "Genç Yetişkin Grubu (20-25 Yaş)",
        forensicSummary: "Toplu etkinlik fotoğrafında 4 kişi başarıyla sayıldı; kamera EXIF imzası doğrulandı ve manipülasyon tespit edilmedi.",
      },
      {
        id: "VV-2026-0039",
        imageUrl: suspiciousImg,
        filename: "supheli_ornek_04.jpg",
        format: "JPEG",
        sizeBytes: 1782579,
        width: 1024,
        height: 1024,
        dateLabel: "08.12.2026 - 16:45",
        daysAgo: 6,
        sha256: "f3c2d8a1...5e9b4410",
        verified: false,
        trustScore: 44.8,
        classic: { isForged: true, copyMovePct: 24.6, thresholdPct: 15.0, matches: 142, riskLabel: "Yüksek Copy-Move Şüphesi" },
        ai: { isAi: true, xceptionFakePct: 78.4, cnnFakePct: 71.2, verdict: "AI Üretimi / Manipülasyon Şüphesi Yüksek" },
        metadata: {
          hasExif: false,
          hasAiTag: true,
          shortStatus: "EXIF Yok • AI Manipülasyon İzi",
          camera: "Bulunmadı (EXIF bloğu temizlenmiş)",
          software: "XMP: Stable Diffusion / ComfyUI İzleri",
          aiTagDetail: "Tespit Edildi: iptc:DigitalSourceType = trainedAlgorithmicMedia",
          captureDate: "Mevcut Değil",
        },
        persons: [
          { index: 1, label: "Kişi #01", group: "Yetişkin", age: 32, confidence: 88.6, bboxNorm: { x1: 0.41, y1: 0.27, x2: 0.59, y2: 0.61 } },
        ],
        demographics: "Yetişkin (30-40 Yaş)",
        forensicSummary: "DİKKAT: Xception ve Özel CNN modelleri yüksek yapay zeka olasılığı raporladı. Ayrıca XMP bloğunda algoritmik üretim etiketi ve yüksek ORB/AKAZE kopya eşleşmeleri bulundu.",
      },
      {
        id: "VV-2026-0038",
        imageUrl: docImg,
        filename: "kimlik_foto_belge.png",
        format: "PNG",
        sizeBytes: 972800,
        width: 1200,
        height: 900,
        dateLabel: "07.12.2026 - 09:30",
        daysAgo: 7,
        sha256: "1b9e4f22...6a0c8d71",
        verified: true,
        trustScore: 95.0,
        classic: { isForged: false, copyMovePct: 1.2, thresholdPct: 15.0, matches: 29, riskLabel: "Çok Düşük Risk" },
        ai: { isAi: false, xceptionFakePct: 1.8, cnnFakePct: 2.2, verdict: "Doğal / AI Üretimi Değil" },
        metadata: {
          hasExif: true,
          hasAiTag: false,
          shortStatus: "EXIF Var • AI İzi Yok",
          camera: "Sony Alpha A7 IV (50mm, f/2.0)",
          software: "Bulunmadı",
          aiTagDetail: "Temiz — Yapay zeka etiketi yok",
          captureDate: "07.12.2026 09:12:40",
        },
        persons: [
          { index: 1, label: "Kişi #01", group: "Genç Yetişkin", age: 20, confidence: 96.1, bboxNorm: { x1: 0.28, y1: 0.30, x2: 0.45, y2: 0.63 } },
        ],
        demographics: "Genç Yetişkin (18-24 Yaş)",
        forensicSummary: "Belge portresi yüksek güven skoruyla doğrulandı; kopyala-yapıştır ve AI manipülasyon izi tespit edilmedi.",
      },
      {
        id: "VV-2026-0037",
        imageUrl: suspiciousImg,
        filename: "test_doc_manipule.jpg",
        format: "JPEG",
        sizeBytes: 1468006,
        width: 1280,
        height: 853,
        dateLabel: "03.12.2026 - 18:10",
        daysAgo: 11,
        sha256: "c4d7a109...90be12f4",
        verified: false,
        trustScore: 38.4,
        classic: { isForged: true, copyMovePct: 31.4, thresholdPct: 15.0, matches: 186, riskLabel: "Manipülasyon Tespit Edildi" },
        ai: { isAi: true, xceptionFakePct: 81.2, cnnFakePct: 74.9, verdict: "AI / Dijital Manipülasyon Şüphesi" },
        metadata: {
          hasExif: false,
          hasAiTag: true,
          shortStatus: "EXIF Yok • AI Manipülasyon İzi",
          camera: "Bilinmiyor",
          software: "Adobe Firefly / Generative Fill",
          aiTagDetail: "C2PA içerik kimliğinde AI düzenleme tespit edildi",
          captureDate: "Mevcut Değil",
        },
        persons: [
          { index: 1, label: "Kişi #01", group: "Yetişkin", age: 35, confidence: 86.2, bboxNorm: { x1: 0.41, y1: 0.27, x2: 0.59, y2: 0.61 } },
        ],
        demographics: "Yetişkin (30-40 Yaş)",
        forensicSummary: "Hem klasik copy-move eşleşmesi hem de C2PA AI düzenleme imzası nedeniyle görsel yüksek riskli olarak işaretlendi.",
      },
    ];
  }

  /* ------------------------------------------------------------------------
     Cross-Page Store (localStorage)
     ------------------------------------------------------------------------ */

  const DEFAULT_USER = Object.freeze({
    fullName: "Emir Can Tahtalıoğlu",
    email: "242804011@ogr.cbu.edu.tr",
    role: "Öğrenci Hesabı",
  });

  const DEFAULT_PREFS = Object.freeze({
    autoPdf: true,
    saveHistory: true,
    emailAlerts: true,
    defaultMode: "standard",
    hardwarePolicy: "auto",
    minConfidence: 35,
  });

  const store = {
    getUser() {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.user) || "null");
        return parsed ? { ...DEFAULT_USER, ...parsed } : { ...DEFAULT_USER };
      } catch {
        return { ...DEFAULT_USER };
      }
    },
    saveUser(user) {
      try {
        localStorage.setItem(STORAGE_KEYS.user, JSON.stringify({ ...DEFAULT_USER, ...user }));
      } catch {
        // Ignore restricted storage
      }
    },
    getPrefs() {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.prefs) || "null");
        return parsed ? { ...DEFAULT_PREFS, ...parsed } : { ...DEFAULT_PREFS };
      } catch {
        return { ...DEFAULT_PREFS };
      }
    },
    savePrefs(prefs) {
      try {
        localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify({ ...DEFAULT_PREFS, ...prefs }));
      } catch {
        // Ignore restricted storage
      }
    },
    getRecords() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.records);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch {
        // Fallback to seed data
      }
      const seeded = buildSeedRecords();
      store.saveRecords(seeded);
      return seeded;
    },
    saveRecords(records) {
      try {
        localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records.slice(0, 25)));
      } catch {
        // Storage quota safeguard: keep compact records if image data URLs are large
      }
    },
    addRecord(record) {
      const records = store.getRecords();
      records.unshift(record);
      store.saveRecords(records);
      return records;
    },
    getRecordById(id) {
      const records = store.getRecords();
      return records.find((r) => r.id === id) || records[0] || null;
    },
  };

  /* ------------------------------------------------------------------------
     Shared Forensic Canvas Renderer
     ------------------------------------------------------------------------ */

  function loadImage(url) {
    if (imageCache.has(url)) {
      return Promise.resolve(imageCache.get(url));
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        imageCache.set(url, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error("Görsel yüklenemedi."));
      img.src = url;
    });
  }

  function drawPillTag(ctx, text, x, y, fillHex, fontSize) {
    ctx.save();
    ctx.font = `600 ${fontSize}px Inter, -apple-system, sans-serif`;
    const padX = Math.round(fontSize * 0.62);
    const padY = Math.round(fontSize * 0.36);
    const w = ctx.measureText(text).width + padX * 2;
    const h = fontSize + padY * 2;
    const safeX = Math.max(6, Math.min(x, ctx.canvas.width - w - 6));
    const safeY = y - h - 8 >= 6 ? y - h - 8 : Math.min(ctx.canvas.height - h - 6, y + 8);

    ctx.fillStyle = fillHex;
    ctx.beginPath();
    ctx.roundRect(safeX, safeY, w, h, 6);
    ctx.fill();

    ctx.fillStyle = "#0B0F17";
    ctx.textBaseline = "middle";
    ctx.fillText(text, safeX + padX, safeY + h / 2 + 0.5);
    ctx.restore();
  }

  function drawFaceLandmarks(ctx, box, color) {
    const bw = box.x2 - box.x1;
    const bh = box.y2 - box.y1;
    const points = [
      [0.32, 0.38], [0.68, 0.38], [0.50, 0.53], [0.43, 0.57], [0.57, 0.57],
      [0.36, 0.72], [0.50, 0.76], [0.64, 0.72], [0.18, 0.58], [0.82, 0.58], [0.50, 0.90],
    ];
    ctx.save();
    ctx.fillStyle = color;
    const r = Math.max(2, Math.round(Math.min(bw, bh) * 0.022));
    points.forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(box.x1 + bw * rx, box.y1 + bh * ry, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawFacesLayer(ctx, record, includeId) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.026));
    const lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.004));

    record.persons.forEach((person, idx) => {
      const color = FACE_PALETTE[idx % FACE_PALETTE.length];
      const b = person.bboxNorm;
      const box = {
        x1: Math.round(b.x1 * w),
        y1: Math.round(b.y1 * h),
        x2: Math.round(b.x2 * w),
        y2: Math.round(b.y2 * h),
      };

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.fillStyle = `${color}1C`;
      ctx.beginPath();
      ctx.roundRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawFaceLandmarks(ctx, box, color);

      const idSuffix = includeId ? ` (ID: #0${person.index})` : "";
      const conf = includeId ? person.confidence.toFixed(1) : Math.round(person.confidence);
      const label = `Kişi ${person.index}: ~${person.age} Yaş | Güven: %${conf}${idSuffix}`;
      const labelY = includeId ? box.y1 : (idx % 2 === 0 ? box.y2 + 6 : box.y1);
      drawPillTag(ctx, label, box.x1, labelY, color, fontSize);
    });
  }

  function drawHeatmapLayer(ctx, record) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.save();
    record.persons.forEach((person) => {
      const b = person.bboxNorm;
      const cx = ((b.x1 + b.x2) / 2) * w;
      const cy = ((b.y1 + b.y2) / 2) * h;
      const radius = Math.max((b.x2 - b.x1) * w, (b.y2 - b.y1) * h) * 0.85;
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
      if (record.verified) {
        grad.addColorStop(0, "rgba(56, 189, 248, 0.55)");
        grad.addColorStop(0.55, "rgba(16, 185, 129, 0.28)");
        grad.addColorStop(1, "rgba(16, 185, 129, 0)");
      } else {
        grad.addColorStop(0, "rgba(239, 68, 68, 0.65)");
        grad.addColorStop(0.5, "rgba(245, 158, 11, 0.35)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0)");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    ctx.restore();
  }

  function drawKeypointsLayer(ctx, record, drawMatches) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const count = Math.min(48, Math.max(18, Math.round(record.classic.matches * 0.6)));
    const pts = [];
    for (let i = 0; i < count; i += 1) {
      pts.push({
        x: (((i * 197 + 83) % 860) + 50) / 960 * w,
        y: (((i * 131 + 61) % 480) + 60) / 600 * h,
      });
    }

    ctx.save();
    if (drawMatches) {
      ctx.strokeStyle = record.classic.isForged ? "rgba(239, 68, 68, 0.82)" : "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.0025);
      const pairs = record.classic.isForged ? Math.floor(pts.length / 2) : 6;
      for (let i = 0; i < pairs; i += 1) {
        const a = pts[i];
        const b = pts[pts.length - 1 - i];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    pts.forEach((pt, idx) => {
      ctx.strokeStyle = idx % 2 === 0 ? "#38BDF8" : "#A855F7";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  async function renderForensicCanvas(canvas, record, layer, includeId) {
    if (!canvas || !record) {
      return;
    }
    try {
      const img = await loadImage(record.imageUrl);
      canvas.width = img.naturalWidth || 720;
      canvas.height = img.naturalHeight || 450;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (layer === "faces") {
        drawFacesLayer(ctx, record, includeId);
      } else if (layer === "heatmap") {
        drawHeatmapLayer(ctx, record);
      } else if (layer === "keypoints") {
        drawKeypointsLayer(ctx, record, false);
      } else if (layer === "copymove") {
        drawKeypointsLayer(ctx, record, true);
      }
    } catch (err) {
      showToast(err.message || "Görsel önizlemesi çizilemedi.", "error");
    }
  }

  /* ------------------------------------------------------------------------
     Export Helpers & Shared Topbar Hydration
     ------------------------------------------------------------------------ */

  function exportJson(record) {
    if (!record) {
      return;
    }
    const clean = { ...record, imageUrl: "[embedded_image_omitted]" };
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${record.id}_${record.filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${record.id} JSON raporu indirildi.`, "success");
  }

  function exportPdf(record) {
    if (!record) {
      return;
    }
    showToast(`${record.id} PDF yazdırma penceresi açılıyor...`, "info");
    window.print();
  }

  function initSharedChrome() {
    const user = store.getUser();
    const avatarUrl = generateStudentAvatar();

    const navName = document.getElementById("nav-user-name");
    const navAvatar = document.getElementById("nav-user-avatar");
    if (navName) {
      navName.textContent = user.fullName;
    }
    if (navAvatar) {
      navAvatar.src = avatarUrl;
    }

    const closeToastBtn = document.getElementById("btn-close-toast");
    const toastBanner = document.getElementById("toast-banner");
    if (closeToastBtn && toastBanner) {
      closeToastBtn.addEventListener("click", () => toastBanner.classList.add("hidden"));
    }

    return { user, avatarUrl };
  }

  globalScope.VV = Object.freeze({
    config: API_CONFIG,
    store,
    createEl,
    getExtension,
    formatBytes,
    formatDateStamp,
    makeShortHash,
    delay,
    showToast,
    renderForensicCanvas,
    exportJson,
    exportPdf,
    initSharedChrome,
  });
})(window);
