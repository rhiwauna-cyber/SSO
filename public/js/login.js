// Menjalankan skrip setelah struktur DOM halaman login siap
document.addEventListener("DOMContentLoaded", () => {
  // Memicu animasi masuk halaman secara halus
  requestAnimationFrame(() => {
    document.body.classList.add("page-ready");
  });

  // Mengambil elemen-elemen penting pada halaman login
  const loginForm = document.getElementById("ssoLoginForm");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const togglePassBtn = document.getElementById("togglePassword");
  const submitBtn = document.getElementById("submitBtn");
  const btnText = submitBtn.querySelector(".btn-text");
  const alertBox = document.getElementById("alertBox");

  // Mengambil parameter redirect_uri dari URL bila ada
  const urlParams = new URLSearchParams(window.location.search);
  const redirectUri = urlParams.get("redirect_uri") || "";

  // Fungsi bantuan untuk menampilkan pesan status/error
  function showAlert(message, type = "error") {
    alertBox.textContent = message;
    alertBox.className = `alert-box show ${type}`;
  }

  // Tombol toggle untuk melihat atau menyembunyikan password
  togglePassBtn.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    togglePassBtn.textContent = isHidden ? "Sembunyi" : "Lihat";
  });

  // Menangani pengiriman form login secara asynchronous
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    // Validasi input kosong di sisi klien
    if (!username || !password) {
      showAlert("Silakan isi username dan password terlebih dahulu.", "error");
      return;
    }

    // Mengaktifkan status loading pada tombol
    submitBtn.disabled = true;
    submitBtn.classList.add("loading");
    btnText.textContent = "Memverifikasi...";
    alertBox.className = "alert-box";

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          password,
          redirect_uri: redirectUri,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal masuk ke portal SSO.");
      }

      // Menampilkan notifikasi sukses lalu menjalankan transisi keluar halaman
      showAlert(data.message, "success");
      btnText.textContent = "Mengalihkan...";
      document.body.classList.add("page-leaving");

      setTimeout(() => {
        window.location.href = data.redirectTo || "/dashboard";
      }, 420);
    } catch (error) {
      showAlert(error.message, "error");
      submitBtn.disabled = false;
      submitBtn.classList.remove("loading");
      btnText.textContent = "Masuk ke Portal SSO";
    }
  });
});
