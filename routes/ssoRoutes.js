const express = require("express");
const path = require("path");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const ssoConfig = require("../config/ssoConfig");
const { sendAppOtpEmail } = require("../config/mailer");
const router = express.Router();

function requireSsoLogin(req, res, next) {
  if (!req.session || !req.session.ssoUser) {
    return res.redirect("/login");
  }
  next();
}

// Fungsi menyamarkan alamat Gmail saat ditampilkan di UI (contoh: he***@gmail.com)
function maskEmail(email) {
  if (!email || !email.includes("@")) return "***@gmail.com";
  const [name, domain] = email.split("@");
  const visible = name.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(name.length - 2, 3))}@${domain}`;
}

router.get("/dashboard", requireSsoLogin, (req, res) => {
  res.sendFile(path.join(__dirname, "../views/dashboard.html"));
});

// Mengambil daftar 9 aplikasi dari database beserta info Gmail pemilik yang disamarkan
router.get("/api/session", requireSsoLogin, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT 
        app_slug AS id,
        app_name AS name,
        owner_name AS owner,
        owner_email AS ownerEmail,
        badge_label AS badge,
        description,
        callback_url AS callbackUrl,
        accent_type AS accentType
      FROM applications
      WHERE is_active = 1
      ORDER BY id ASC`,
    );

    const apps = rows.map((app) => ({
      id: app.id,
      name: app.name,
      owner: app.owner,
      maskedEmail: maskEmail(app.ownerEmail),
      badge: app.badge,
      description: app.description,
      accentType: app.accentType,
    }));

    res.json({
      user: req.session.ssoUser,
      apps,
    });
  } catch (error) {
    console.error("Error ambil aplikasi DB:", error);
    res
      .status(500)
      .json({ message: "Gagal memuat daftar sistem dari database." });
  }
});

// ENDPOINT 1: Mengirim kode OTP 6 digit ke Gmail pemilik sistem yang diklik
router.post(
  "/api/apps/:appId/request-otp",
  requireSsoLogin,
  async (req, res) => {
    const { appId } = req.params;
    const currentUser = req.session.ssoUser;

    try {
      const [rows] = await db.query(
        "SELECT app_slug, app_name, owner_name, owner_email FROM applications WHERE app_slug = ? AND is_active = 1 LIMIT 1",
        [appId],
      );

      if (rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Sistem tujuan tidak ditemukan.",
        });
      }

      const targetApp = rows[0];

      // Nonaktifkan OTP lama yang belum terpakai untuk kombinasi user & aplikasi ini
      await db.query(
        "UPDATE app_otps SET is_used = 1 WHERE user_id = ? AND app_slug = ? AND is_used = 0",
        [currentUser.id, targetApp.app_slug],
      );

      // Membuat kode OTP 6 digit acak secara kriptografis
      const otpCode = String(crypto.randomInt(100000, 999999));

      // Masa berlaku OTP 5 menit ke depan
      await db.query(
        `INSERT INTO app_otps (user_id, app_slug, target_email, otp_code, expires_at)
       VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 5 MINUTE))`,
        [currentUser.id, targetApp.app_slug, targetApp.owner_email, otpCode],
      );

      // Mengirim OTP ke Gmail pemilik sistem
      const mailResult = await sendAppOtpEmail({
        toEmail: targetApp.owner_email,
        ownerName: targetApp.owner_name,
        appName: targetApp.app_name,
        requesterName: currentUser.displayName || currentUser.username,
        otpCode,
      });

      return res.json({
        success: true,
        appName: targetApp.app_name,
        ownerName: targetApp.owner_name,
        maskedEmail: maskEmail(targetApp.owner_email),
        expiresInSeconds: 300,
        simulated: mailResult.simulated,
        message: mailResult.simulated
          ? `Mode uji aktif: kode OTP dicetak di terminal server (tujuan: ${maskEmail(targetApp.owner_email)}).`
          : `Kode OTP 6 digit telah dikirim ke Gmail pemilik sistem (${maskEmail(targetApp.owner_email)}).`,
      });
    } catch (error) {
      console.error("Error kirim OTP:", error);
      return res.status(500).json({
        success: false,
        message: "Gagal mengirim kode OTP ke Gmail pemilik sistem.",
      });
    }
  },
);

// ENDPOINT 2: Memverifikasi kode OTP yang diinput user pada form OTP
router.post(
  "/api/apps/:appId/verify-otp",
  requireSsoLogin,
  async (req, res) => {
    const { appId } = req.params;
    const { otp } = req.body;
    const currentUser = req.session.ssoUser;

    if (!otp || String(otp).trim().length !== 6) {
      return res.status(400).json({
        success: false,
        message: "Masukkan 6 digit kode OTP yang valid.",
      });
    }

    try {
      const [otpRows] = await db.query(
        `SELECT id, otp_code, expires_at
       FROM app_otps
       WHERE user_id = ? AND app_slug = ? AND is_used = 0 AND expires_at > NOW()
       ORDER BY id DESC
       LIMIT 1`,
        [currentUser.id, appId],
      );

      if (otpRows.length === 0) {
        return res.status(400).json({
          success: false,
          message:
            "Kode OTP sudah kedaluwarsa atau belum diminta. Silakan kirim ulang OTP.",
        });
      }

      const activeOtp = otpRows[0];

      if (activeOtp.otp_code !== String(otp).trim()) {
        return res.status(401).json({
          success: false,
          message:
            "Kode OTP tidak cocok! Periksa kembali Gmail pemilik sistem.",
        });
      }

      // Menandai OTP sudah terpakai agar tidak bisa dipakai ulang (anti-replay)
      await db.query("UPDATE app_otps SET is_used = 1 WHERE id = ?", [
        activeOtp.id,
      ]);

      // Membuat tiket persetujuan singkat (2 menit) untuk membuka rute /launch/:appId
      const approvalTicket = jwt.sign(
        {
          userId: currentUser.id,
          appSlug: appId,
          otpVerified: true,
        },
        ssoConfig.ssoSecretKey,
        { expiresIn: "2m" },
      );

      return res.json({
        success: true,
        message: "OTP terverifikasi! Membuka gerbang sistem tujuan...",
        launchUrl: `/launch/${encodeURIComponent(appId)}?ticket=${encodeURIComponent(approvalTicket)}`,
      });
    } catch (error) {
      console.error("Error verifikasi OTP:", error);
      return res.status(500).json({
        success: false,
        message: "Terjadi kesalahan saat memverifikasi kode OTP.",
      });
    }
  },
);

// ENDPOINT 3: Peluncuran ke aplikasi tujuan (WAJIB membawa tiket hasil verifikasi OTP)
router.get("/launch/:appId", requireSsoLogin, async (req, res) => {
  const { appId } = req.params;
  const { ticket } = req.query;

  if (!ticket) {
    return res
      .status(403)
      .send(
        "Akses ditolak: verifikasi OTP pemilik sistem diperlukan terlebih dahulu.",
      );
  }

  try {
    // Validasi tiket persetujuan OTP
    const decodedTicket = jwt.verify(ticket, ssoConfig.ssoSecretKey);
    if (
      !decodedTicket.otpVerified ||
      decodedTicket.appSlug !== appId ||
      decodedTicket.userId !== req.session.ssoUser.id
    ) {
      return res.status(403).send("Tiket OTP tidak valid untuk sistem ini.");
    }

    const [rows] = await db.query(
      "SELECT app_slug, app_name, callback_url FROM applications WHERE app_slug = ? AND is_active = 1 LIMIT 1",
      [appId],
    );

    if (rows.length === 0) {
      return res
        .status(404)
        .send("Aplikasi tujuan tidak ditemukan di database SSO.");
    }

    const targetApp = rows[0];

    // Token JWT SSO utama yang dikirim ke aplikasi tujuan
    const payload = {
      userId: req.session.ssoUser.id,
      username: req.session.ssoUser.username,
      displayName: req.session.ssoUser.displayName,
      email: req.session.ssoUser.email,
      role: req.session.ssoUser.role,
      issuer: "sso-portal-kelompok",
      targetApp: targetApp.app_slug,
      otpAuthorized: true,
    };

    const token = jwt.sign(payload, ssoConfig.ssoSecretKey, {
      expiresIn: ssoConfig.tokenExpiresIn,
    });

    const separator = targetApp.callback_url.includes("?") ? "&" : "?";
    const finalRedirectUrl = `${targetApp.callback_url}${separator}token=${encodeURIComponent(token)}`;

    return res.redirect(finalRedirectUrl);
  } catch (error) {
    console.error("Error launch app:", error);
    return res
      .status(403)
      .send(
        "Tiket OTP kedaluwarsa atau tidak sah. Silakan ulangi verifikasi OTP dari dashboard SSO.",
      );
  }
});

module.exports = router;
