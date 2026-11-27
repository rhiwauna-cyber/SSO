const nodemailer = require("nodemailer");
require("dotenv").config();

// Mengecek apakah kredensial Gmail SMTP sudah diisi dengan App Password asli
const isSmtpConfigured =
  process.env.SMTP_USER &&
  process.env.SMTP_APP_PASSWORD &&
  !process.env.SMTP_USER.includes("emailportal.sso@gmail.com") &&
  !process.env.SMTP_APP_PASSWORD.includes("abcd efgh");

// Membuat transporter Nodemailer untuk Gmail
const transporter = isSmtpConfigured
  ? nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_APP_PASSWORD.replace(/\s+/g, ""),
      },
    })
  : null;

/**
 * Mengirim kode OTP 6 digit ke Gmail pemilik sistem yang dipilih
 */
async function sendAppOtpEmail({
  toEmail,
  ownerName,
  appName,
  requesterName,
  otpCode,
}) {
  // Jika SMTP belum diisi App Password asli, tampilkan OTP di terminal agar tetap bisa dites
  if (!transporter) {
    console.log("====================================================");
    console.log(`[SIMULASI GMAIL OTP] Tujuan : ${toEmail} (${ownerName})`);
    console.log(`Sistem Diminta             : ${appName}`);
    console.log(`User yang Meminta Akses    : ${requesterName}`);
    console.log(`KODE OTP                   : ${otpCode}`);
    console.log("====================================================");
    return { simulated: true };
  }

  const mailOptions = {
    from: `"SSO Command Gateway" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: `[Kode OTP SSO] ${otpCode} — Permintaan Akses ke ${appName}`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #071930; color: #f0f9ff; border-radius: 20px; padding: 32px; border: 1px solid #1e4976;">
        <p style="color: #34d399; font-size: 12px; font-weight: 700; letter-spacing: 2px; margin: 0 0 8px;">SSO COMMAND GATEWAY</p>
        <h2 style="margin: 0 0 14px; font-size: 22px; color: #ffffff;">Permintaan Otorisasi Sistem</h2>
        <p style="color: #bae6fd; font-size: 14px; line-height: 1.6;">
          Halo <strong>${ownerName}</strong>, akun <strong>${requesterName}</strong> sedang meminta izin masuk ke sistem milikmu:
        </p>
        <div style="background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(186, 230, 253, 0.3); border-radius: 12px; padding: 12px 16px; margin: 16px 0; font-weight: 700; color: #f9a8d4;">
          Target Sistem: ${appName}
        </div>
        <p style="color: #bae6fd; font-size: 13px; margin-bottom: 10px;">Gunakan kode OTP berikut untuk membuka gerbang akses (berlaku 5 menit):</p>
        <div style="background: #0b2545; border: 2px dashed #34d399; border-radius: 14px; padding: 18px; text-align: center; font-size: 32px; font-weight: 800; letter-spacing: 10px; color: #34d399; margin-bottom: 18px;">
          ${otpCode}
        </div>
        <p style="color: #7dd3fc; font-size: 12px; margin: 0;">
          Abaikan email ini jika kamu tidak mengenal permintaan akses tersebut.
        </p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
  return { simulated: false };
}

module.exports = { sendAppOtpEmail };
