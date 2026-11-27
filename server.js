// Mengimpor modul utama Express dan express-session
const express = require("express");
const session = require("express-session");
const path = require("path");
const ssoConfig = require("./config/ssoConfig");
const authRoutes = require("./routes/authRoutes");
const ssoRoutes = require("./routes/ssoRoutes");

// Membuat instance aplikasi Express
const app = express();

// Mengaktifkan parser untuk data form (URL-encoded) dan JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Mengatur file statis (CSS dan JS) agar bisa diakses dari folder public/
app.use(express.static(path.join(__dirname, "public")));

// Mengonfigurasi middleware session untuk menyimpan status login di portal SSO
app.use(
  session({
    secret: ssoConfig.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 4, // Berlaku 4 jam
    },
  }),
);

// Rute akar (/) otomatis mengarah ke /dashboard jika sudah login, atau /login jika belum
app.get("/", (req, res) => {
  if (req.session && req.session.ssoUser) {
    return res.redirect("/dashboard");
  }
  return res.redirect("/login");
});

// Menghubungkan rute autentikasi (/login, /logout) dan rute SSO (/dashboard, /launch/:appId)
app.use("/", authRoutes);
app.use("/", ssoRoutes);

// Menjalankan server di port yang sudah ditentukan
app.listen(ssoConfig.port, () => {
  console.log(`Portal SSO aktif di http://localhost:${ssoConfig.port}`);
});
