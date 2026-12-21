# Statcall-System

Aplikasi web untuk reservasi layanan konsultasi dan permintaan data statistik, dikembangkan selama magang di BPS Kota Surabaya (Feb–Jun 2026). Masyarakat dapat memesan layanan secara online, sedangkan admin mengelola jadwal, penugasan operator, dan notulensi dari satu panel. Pengingat jadwal dikirim otomatis lewat WhatsApp.

## Fitur

**Untuk masyarakat**
- Registrasi dan login dengan email atau akun Google
- Katalog layanan dan formulir reservasi (metode online atau offline, jadwal, jumlah peserta, tujuan, materi, dan lampiran)
- Riwayat reservasi, pembatalan dengan alasan, serta pengiriman umpan balik (feedback) setelah layanan

**Untuk admin**
- Dashboard statistik reservasi
- Pengelolaan reservasi: status (pending, process, on going, completed, cancelled), penjadwalan, penugasan operator, pesan, dan notulensi
- Riwayat, notulensi, dan testimoni
- Pengelolaan layanan, pengguna, role, dan hak akses
- Pengelolaan tim, anggota, dan jadwal operator

**Notifikasi otomatis**
- Pengingat WhatsApp H-1 sebelum jadwal reservasi
- Pengingat WhatsApp H+2 bila notulensi belum terisi
- Dijalankan Laravel Scheduler setiap hari pukul 07.00

## Tampilan

![Beranda](docs/beranda.png)
![Form reservasi](docs/form-reservasi.png)
![Panel admin](docs/panel-admin.png)

> Tangkapan layar memakai data contoh. Data pengguna dan nomor telepon dikaburkan.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Backend | Laravel 13, PHP 8.3, REST API, Laravel Sanctum, Laravel Scheduler |
| Basis data | MySQL |
| Frontend | React 19, TypeScript, TanStack Start dan Router, TanStack Query, Vite, Tailwind CSS 4, shadcn/ui, react-hook-form, Zod, Recharts |
| Autentikasi | Email dan password, Google Sign-In |
| Notifikasi | Server WhatsApp terpisah yang dipanggil lewat endpoint `/send-notif` |

## Struktur repositori

```
Statcall-System/
├── backend-statcall/     # API Laravel (controller, model, migrasi, scheduler)
└── frontend-statcall/    # Aplikasi React (rute, komponen, hook)
```

Basis data memiliki tabel utama `users`, `services`, `reservations`, `messages`, `feedback`, `master_roles`, `role_permissions`, `teams`, `team_members`, dan `operator_schedules`.

## Instalasi

### Prasyarat
PHP 8.3 atau lebih baru, Composer, Node.js, dan MySQL (misalnya lewat XAMPP).

### Backend

```bash
cd backend-statcall
composer install
cp .env.example .env
php artisan key:generate
```

Atur koneksi MySQL di `.env`, lalu jalankan:

```bash
php artisan migrate
php artisan serve          # API di http://127.0.0.1:8000
php artisan schedule:work  # menjalankan pengingat WhatsApp terjadwal
```

### Frontend

```bash
cd frontend-statcall
npm install
npm run dev
```

## Variabel lingkungan

| Variabel | Lokasi | Keterangan |
| --- | --- | --- |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | backend `.env` | Koneksi MySQL |
| `WA_SERVER_URL` | backend `.env` | Alamat server WhatsApp, bawaannya `http://localhost:3001` |
| `VITE_GOOGLE_CLIENT_ID` | frontend `.env` | Client ID Google untuk Sign-In |

File `.env` berisi konfigurasi lokal dan tidak boleh diunggah ke GitHub. Salin dari `.env.example`.

## Catatan

- Aplikasi dibuat dalam rangka magang di BPS Kota Surabaya. Data, konfigurasi, dan kredensial instansi tidak disertakan.
- Server WhatsApp yang menerima permintaan `/send-notif` berjalan terpisah dan tidak termasuk dalam repositori ini.
- Antarmuka frontend dibangun dengan bantuan Lovable dan pustaka komponen shadcn/ui. File pada `src/integrations/lovable` dibuat otomatis.

## Penulis

Nurus Safa'ah, Sistem Informasi, Universitas Negeri Surabaya
[LinkedIn](#) | [Portofolio](#)
