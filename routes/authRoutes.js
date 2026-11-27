const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const db = require("../config/db");
const router = express.Router();

// Menampilkan halaman login SSO
router.get("/login", (req, res) => {
  if (req.session && req.session.ssoUser) {
    return res.redirect("/dashboard");
  }
  res.sendFile(path.join(__dirname, "../views/login.html"));
});

// Memproses login dengan mengecek langsung ke tabel users di MySQL
router.post("/login", async (req, res) => {
  const { username, password, redirect_uri } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: "Username dan password wajib diisi.",
    });
  }

  try {
    // Mencari user di tabel users berdasarkan username yang aktif
    const [rows] = await db.query(
      "SELECT id, username, display_name, email, password_hash, role FROM users WHERE username = ? AND is_active = 1 LIMIT 1",
      [username.trim()],
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Username tidak terdaftar atau akun nonaktif.",
      });
    }

    const user = rows[0];

    // Membandingkan password input dengan password_hash di database
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Password salah. Silakan periksa kembali.",
      });
    }

    // Menyimpan sesi user dari database ke session SSO
    req.session.ssoUser = {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      email: user.email,
      role: user.role,
      loginAt: new Date().toISOString(),
    };

    return res.json({
      success: true,
      message: `Selamat datang, ${user.display_name}! Mengalihkan...`,
      redirectTo: redirect_uri ? redirect_uri : "/dashboard",
    });
  } catch (error) {
    console.error("Error login DB:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan koneksi ke database SSO.",
    });
  }
});

// Proses logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({
      success: true,
      redirectTo: "/login",
    });
  });
});

module.exports = router;
