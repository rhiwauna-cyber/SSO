document.addEventListener("DOMContentLoaded", async () => {
  requestAnimationFrame(() => {
    document.body.classList.add("dashboard-ready");
  });

  const userNameDisplay = document.getElementById("userNameDisplay");
  const userAvatar = document.getElementById("userAvatar");
  const appCountText = document.getElementById("appCountText");
  const appsGrid = document.getElementById("appsGrid");
  const logoutBtn = document.getElementById("logoutBtn");
  const launchOverlay = document.getElementById("launchOverlay");
  const launchTargetText = document.getElementById("launchTargetText");

  // Elemen Modal OTP
  const otpModalBackdrop = document.getElementById("otpModalBackdrop");
  const otpModalCard = otpModalBackdrop.querySelector(".otp-modal-card");
  const closeOtpModalBtn = document.getElementById("closeOtpModal");
  const otpAppName = document.getElementById("otpAppName");
  const otpOwnerName = document.getElementById("otpOwnerName");
  const otpMaskedEmail = document.getElementById("otpMaskedEmail");
  const otpAlertBox = document.getElementById("otpAlertBox");
  const otpVerifyForm = document.getElementById("otpVerifyForm");
  const otpDigitInputs = Array.from(
    document.querySelectorAll(".otp-digit-input"),
  );
  const otpCountdown = document.getElementById("otpCountdown");
  const resendOtpBtn = document.getElementById("resendOtpBtn");
  const verifyOtpBtn = document.getElementById("verifyOtpBtn");
  const verifyBtnText = verifyOtpBtn.querySelector(".btn-verify-text");

  let selectedApp = null;
  let countdownInterval = null;

  function showOtpAlert(message, type = "info") {
    otpAlertBox.textContent = message;
    otpAlertBox.className = `otp-alert show ${type}`;
  }

  function clearOtpInputs() {
    otpDigitInputs.forEach((input) => {
      input.value = "";
    });
    if (otpDigitInputs[0]) otpDigitInputs[0].focus();
  }

  function startCountdown(seconds = 300) {
    if (countdownInterval) clearInterval(countdownInterval);
    let remaining = seconds;

    const renderTime = () => {
      const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
      const secs = String(remaining % 60).padStart(2, "0");
      otpCountdown.textContent = `${mins}:${secs}`;
    };

    renderTime();
    countdownInterval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(countdownInterval);
        otpCountdown.textContent = "00:00";
        showOtpAlert(
          'Waktu OTP habis. Klik "Kirim Ulang OTP" untuk kode baru.',
          "error",
        );
        return;
      }
      renderTime();
    }, 1000);
  }

  function openOtpModal(app) {
    selectedApp = app;
    otpAppName.textContent = app.name;
    otpOwnerName.textContent = app.owner;
    otpMaskedEmail.textContent = app.maskedEmail;
    otpAlertBox.className = "otp-alert";
    clearOtpInputs();

    otpModalBackdrop.classList.add("open");
    otpModalBackdrop.setAttribute("aria-hidden", "false");
    setTimeout(() => otpDigitInputs[0].focus(), 120);
  }

  function closeOtpModal() {
    otpModalBackdrop.classList.remove("open");
    otpModalBackdrop.setAttribute("aria-hidden", "true");
    if (countdownInterval) clearInterval(countdownInterval);
    selectedApp = null;
  }

  async function triggerSendOtp(app) {
    resendOtpBtn.disabled = true;
    showOtpAlert(`Mengirim kode OTP 6 digit ke Gmail ${app.owner}...`, "info");

    try {
      const res = await fetch(
        `/api/apps/${encodeURIComponent(app.id)}/request-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
      );
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Gagal mengirim OTP.");
      }

      otpMaskedEmail.textContent = data.maskedEmail || app.maskedEmail;
      showOtpAlert(data.message, "info");
      startCountdown(data.expiresInSeconds || 300);
    } catch (err) {
      showOtpAlert(err.message, "error");
    } finally {
      setTimeout(() => {
        resendOtpBtn.disabled = false;
      }, 4000);
    }
  }

  // Navigasi ketik otomatis & paste 6 digit pada kotak OTP
  otpDigitInputs.forEach((input, idx) => {
    input.addEventListener("input", (e) => {
      const clean = e.target.value.replace(/\D/g, "");
      e.target.value = clean.slice(-1);
      if (clean && idx < otpDigitInputs.length - 1) {
        otpDigitInputs[idx + 1].focus();
      }
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && idx > 0) {
        otpDigitInputs[idx - 1].focus();
      }
    });

    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData.getData("text") || "")
        .replace(/\D/g, "")
        .slice(0, 6);
      if (!pasted) return;
      pasted.split("").forEach((char, i) => {
        if (otpDigitInputs[i]) otpDigitInputs[i].value = char;
      });
      const focusIdx = Math.min(pasted.length, otpDigitInputs.length - 1);
      otpDigitInputs[focusIdx].focus();
    });
  });

  closeOtpModalBtn.addEventListener("click", closeOtpModal);
  otpModalBackdrop.addEventListener("click", (e) => {
    if (e.target === otpModalBackdrop) closeOtpModal();
  });

  resendOtpBtn.addEventListener("click", () => {
    if (selectedApp) {
      clearOtpInputs();
      triggerSendOtp(selectedApp);
    }
  });

  // Submit verifikasi 6 digit OTP
  otpVerifyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!selectedApp) return;

    const otpValue = otpDigitInputs.map((inp) => inp.value).join("");
    if (otpValue.length !== 6) {
      otpModalCard.classList.remove("shake");
      void otpModalCard.offsetWidth;
      otpModalCard.classList.add("shake");
      showOtpAlert("Lengkapi ke-6 digit kode OTP terlebih dahulu.", "error");
      return;
    }

    verifyOtpBtn.disabled = true;
    verifyOtpBtn.classList.add("loading");
    verifyBtnText.textContent = "Memverifikasi OTP...";

    try {
      const res = await fetch(
        `/api/apps/${encodeURIComponent(selectedApp.id)}/verify-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ otp: otpValue }),
        },
      );
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Kode OTP salah.");
      }

      showOtpAlert(data.message, "success");
      const targetName = selectedApp.name;

      setTimeout(() => {
        closeOtpModal();
        launchTargetText.textContent = `Otorisasi berhasil! Membuka ${targetName}...`;
        launchOverlay.classList.add("active");

        setTimeout(() => {
          window.location.href = data.launchUrl;
        }, 500);
      }, 450);
    } catch (err) {
      otpModalCard.classList.remove("shake");
      void otpModalCard.offsetWidth;
      otpModalCard.classList.add("shake");
      showOtpAlert(err.message, "error");
    } finally {
      verifyOtpBtn.disabled = false;
      verifyOtpBtn.classList.remove("loading");
      verifyBtnText.textContent = "Verifikasi & Buka Sistem";
    }
  });

  // Memuat sesi dan daftar 9 sistem
  let loadedApps = [];

  try {
    const response = await fetch("/api/session");
    if (response.status === 401 || response.redirected) {
      window.location.href = "/login";
      return;
    }

    const data = await response.json();
    const displayName = data.user.displayName || data.user.username;

    userNameDisplay.textContent = displayName;
    userAvatar.textContent = displayName.charAt(0).toUpperCase();

    loadedApps = data.apps || [];
    appCountText.textContent = `${loadedApps.length} Modul`;

    appsGrid.innerHTML = "";
    loadedApps.forEach((app, index) => {
      const card = document.createElement("article");
      card.className = "app-card";
      card.dataset.accent = app.accentType || "mint";

      card.innerHTML = `
        <div>
          <div class="app-top">
            <span class="app-badge">${app.badge || "Sistem"}</span>
            <span class="app-owner">Pemilik: ${app.owner || "Kelompok"}</span>
          </div>
          <h3 class="app-title">${app.name}</h3>
          <p class="app-desc">${app.description}</p>
          <div class="app-mail-hint">OTP via Gmail: <strong>${app.maskedEmail}</strong></div>
        </div>
        <button type="button" class="btn-launch" data-app-id="${app.id}">
          Verifikasi OTP &amp; Buka ${app.name} →
        </button>
      `;

      appsGrid.appendChild(card);

      setTimeout(
        () => {
          card.classList.add("card-visible");
        },
        100 + index * 90,
      );
    });

    appsGrid.addEventListener("click", (event) => {
      const btn = event.target.closest(".btn-launch");
      if (!btn) return;

      const app = loadedApps.find((item) => item.id === btn.dataset.appId);
      if (!app) return;

      openOtpModal(app);
      triggerSendOtp(app);
    });
  } catch (error) {
    appsGrid.innerHTML = `<p class="section-note">Gagal memuat daftar sistem: ${error.message}</p>`;
  }

  logoutBtn.addEventListener("click", async () => {
    try {
      const res = await fetch("/logout", { method: "POST" });
      const result = await res.json();
      window.location.href = result.redirectTo || "/login";
    } catch {
      window.location.href = "/login";
    }
  });
});
