// Memuat variabel lingkungan dari file .env ke dalam process.env
require("dotenv").config();

// Mengekspor konfigurasi utama portal SSO agar mudah diakses modul lain
module.exports = {
  // Port server SSO (default 3000 jika tidak diatur di .env)
  port: process.env.PORT || 3000,

  // Kunci rahasia token JWT yang harus sama persis dengan aplikasi klien (seperti Monpay Ledger)
  ssoSecretKey:
    process.env.SSO_SECRET_KEY || "SSO_KELOMPOK_7_KUNCI_RAHASIA_2026",

  // Kunci rahasia session Express untuk menjaga status login user di portal SSO
  sessionSecret:
    process.env.SESSION_SECRET || "SESSION_SSO_PORTAL_RAHASIA_2026",

  // Masa berlaku token JWT saat dilempar ke aplikasi tujuan (misalnya 1 jam)
  tokenExpiresIn: "1h",

  // Daftar sistem/aplikasi kelompok (sementara di memori sebelum dihubungkan ke database)
  // Ubah URL callback sesuai port lokal atau URL hosting masing-masing anggota kelompok
  apps: [
    {
      id: "monpay-ledger",
      name: "Monpay Ledger",
      owner: "Hesron",
      badge: "Keuangan & Ledger",
      description:
        "Catatan transaksi pribadi, analisis saldo, dan manajemen anggaran terintegrasi.",
      callbackUrl: "http://localhost:5000/sso-callback",
      accentType: "mint",
    },
    {
      id: "sistem-b",
      name: "Sistem Aplikasi B",
      owner: "Rekan Kelompok B",
      badge: "Modul Operasional",
      description:
        "Layanan aplikasi anggota kelompok B yang terhubung langsung lewat gerbang SSO.",
      callbackUrl: "http://localhost:8000/sso-callback",
      accentType: "rose",
    },
    {
      id: "sistem-c",
      name: "Sistem Aplikasi C",
      owner: "Rekan Kelompok C",
      badge: "Modul Layanan",
      description:
        "Layanan aplikasi anggota kelompok C dengan autentikasi satu pintu tanpa login ulang.",
      callbackUrl: "http://localhost:8001/sso-callback",
      accentType: "sky",
    },
  ],
};
