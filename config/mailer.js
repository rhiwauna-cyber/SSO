require("dotenv").config();

const BREVO_API_KEY = process.env.BREVO_API_KEY;
const SENDER_EMAIL = process.env.SMTP_USER || "rhiwauna@gmail.com";
const SENDER_NAME = "Portal SSO";

async function sendBrevoMail({ toEmail, subject, htmlContent }) {
  if (!BREVO_API_KEY) {
    throw new Error("BREVO_API_KEY belum diatur di environment variables.");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: SENDER_NAME,
        email: SENDER_EMAIL,
      },
      to: [{ email: toEmail }],
      subject,
      htmlContent,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Brevo API gagal (${response.status}): ${errText}`);
  }

  return await response.json();
}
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
  if (!BREVO_API_KEY) {
    console.log("========================================");
    console.log(`[SIMULASI BREVO OTP] Tujuan : ${toEmail} (${ownerName})`);
    console.log(`Sistem Diminta         : ${appName}`);
    console.log(`User yang Meminta Akses: ${requesterName}`);
    console.log(`KODE OTP               : ${otpCode}`);
    console.log("========================================");
    return { simulated: true };
  }

  const subject = `[Kode OTP SSO] ${otpCode} - Permintaan Akses ke ${appName}`;
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b;">
      <h3>Verifikasi Akses Sistem via Portal SSO</h3>
      <p>Halo <strong>${ownerName || "Pemilik Sistem"}</strong>,</p>
      <p>Pengguna <strong>${requesterName || "Pengguna SSO"}</strong> meminta akses ke sistem <strong>${appName}</strong>.</p>
      <p>Gunakan kode OTP berikut untuk verifikasi:</p>
      <p style="font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #0f172a;">${otpCode}</p>
      <p>Jika permintaan ini tidak dikenali, abaikan email ini.</p>
    </div>
  `;

  return await sendBrevoMail({
    toEmail,
    subject,
    htmlContent,
  });
}

module.exports = { sendAppOtpEmail };
