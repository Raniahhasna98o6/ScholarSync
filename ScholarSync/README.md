# ScholarSync — Django + PostgreSQL

Versi ini mengganti backend Flask/SQLite menjadi **Django + PostgreSQL**. Frontend HTML, CSS, dan JavaScript dari project sebelumnya dipertahankan; endpoint `/api/...` tetap disediakan agar pemanggilan API di `frontend/app.js` tidak perlu dirombak.

## Arsitektur
- Frontend: HTML, CSS, JavaScript (folder `frontend/`, dipertahankan)
- Backend: Django 5.2
- Database: PostgreSQL 16
- ORM: Django ORM + migrations
- Autentikasi: Django session dan password hashing bawaan
- Admin: Django Admin (`/admin/`)

## Menjalankan di Windows

### 1. Jalankan PostgreSQL

**Cara praktis dengan Docker Desktop:** dari folder utama project jalankan:

```powershell
docker compose up -d db
```

Database lokal dibuat dengan konfigurasi development:
- Database: `scholarsync`
- User: `postgres`
- Password: `postgres`
- Host/port: `127.0.0.1:5432`

Jika memakai PostgreSQL yang sudah ter-install, buat database bernama `scholarsync`, lalu sesuaikan konfigurasi pada `backend/.env`.

### 2. Siapkan Python

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Buka `backend/.env` dan sesuaikan `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, serta `DB_PORT` dengan PostgreSQL milikmu.

### 3. Buat tabel dan jalankan Django

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Buka aplikasi: `http://127.0.0.1:8000`

Admin database: `http://127.0.0.1:8000/admin/`

## Alur penggunaan
1. Buka halaman ScholarSync.
2. Pilih **Create account** dan isi nama, NIM, email, serta password.
3. Akun disimpan ke PostgreSQL. Password disimpan sebagai hash oleh Django, bukan plaintext.
4. Login menggunakan NIM atau email dan password.
5. Mata kuliah dan kategori awal dibuat untuk akun baru. Data tugas, kategori, mata kuliah, dan profil disimpan di PostgreSQL dan dibatasi berdasarkan akun yang sedang login.

Tidak ada akun pengguna contoh atau tugas dummy yang dimasukkan otomatis. Data referensi awal (2 mata kuliah dan 5 kategori) dibuat saat pengguna mendaftar agar form tugas dapat langsung digunakan; pengguna bisa mengubah/menambah data lewat aplikasi.

## Catatan teknis
- `frontend/` dipertahankan dan tetap memakai endpoint `/api/...` yang sama.
- Model database berada di `backend/core/models.py`; perubahan skema berikutnya dikelola dengan `python manage.py makemigrations` lalu `python manage.py migrate`.
- `docker-compose.yml` menyimpan data PostgreSQL di named volume `scholarsync_pgdata`; jangan jalankan `docker compose down -v` jika ingin mempertahankan data.
- `.env` berisi kredensial lokal dan tidak boleh di-commit. Ganti `DJANGO_SECRET_KEY`, password DB, `DEBUG=False`, dan `ALLOWED_HOSTS` sebelum deployment.
- API JSON saat ini menggunakan pengecualian CSRF pada endpoint mutasi agar kompatibel dengan frontend fetch existing. Untuk deployment publik, sebaiknya aktifkan token CSRF pada request mutasi dan HTTPS.
- Tidak ada migrasi otomatis isi SQLite lama ke PostgreSQL. Jika database SQLite sebelumnya berisi data yang perlu dipertahankan, ekspor dan migrasikan secara terpisah sebelum memakai versi ini.
