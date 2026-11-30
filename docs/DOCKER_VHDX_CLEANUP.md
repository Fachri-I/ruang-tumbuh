# Panduan Pembersihan & Pengecilan Ukuran Docker VHDX (WSL2)

Dokumen ini menjelaskan prosedur untuk membersihkan cache/image Docker dan mengecilkan kembali file virtual disk WSL2 (`docker_data.vhdx` / `ext4.vhdx`) yang membengkak di Drive C.

---

## 1. Latar Belakang Masalah

Pada Windows dengan backend **WSL2**, Docker Desktop menyimpan seluruh sistem Linux, image, kontainer, cache build, dan volume di dalam satu file disk virtual berekstensi `.vhdx` (biasanya berukuran puluhan GB).

### Sifat File `.vhdx`:
- **Dynamic Growing:** Ukuran file `.vhdx` otomatis membesar seiring banyaknya image yang diunduh, cache build, dan kontainer yang berjalan.
- **Tidak Otomatis Menyusut (No Auto-shrink):** Ketika Anda menghapus image atau kontainer melalui Docker, ruang tersebut hanya ditandai "kosong" di dalam sistem Linux WSL2, **tetapi ukuran file di Windows Explorer (Drive C) tetap besar** dan tidak otomatis mengembalikan kapasitas hard disk.

---

## 2. Prosedur Pembersihan & Pengecilan (*Shrink/Compact*)

Ikuti langkah 3 tahap berikut secara berurutan:

### Langkah 1: Bersihkan Data Docker yang Tidak Terpakai
Buka PowerShell / Terminal dan jalankan:

```powershell
docker system prune -a
```
> **Catatan:** Perintah ini akan menghapus semua kontainer yang berhenti, jaringan yang tidak digunakan, dan image yang tidak sedang berjalan. Volume database (PostgreSQL/MinIO) **tetap aman** karena tidak menyertakan flag `--volumes`.

Jika Anda juga ingin membersihkan cache build yang menumpuk:
```powershell
docker builder prune -a
```

---

### Langkah 2: Matikan Docker Desktop & WSL2
Sebelum disk dapat dikompresi oleh Windows, disk tersebut harus dilepas (*detached*) dan tidak sedang digunakan oleh sistem operasi.

1. Tutup Docker Desktop (Klik kanan ikon Docker di taskbar → **Quit Docker Desktop**).
2. Buka **PowerShell sebagai Administrator** dan matikan engine WSL2:
   ```powershell
   wsl --shutdown
   ```

---

### Langkah 3: Cari Lokasi File `.vhdx`
Di PowerShell Administrator, jalankan perintah pencarian untuk memastikan path file disk Anda:

```powershell
Get-ChildItem -Path "$env:LOCALAPPDATA\Docker" -Recurse -Filter "*.vhdx" -ErrorAction SilentlyContinue | Select-Object FullName, @{Name="SizeGB";Expression={[math]::round($_.Length / 1GB, 2)}}
```

*Contoh lokasi umum:*
- `C:\Users\<Username>\AppData\Local\Docker\wsl\data\ext4.vhdx`
- `C:\Users\<Username>\AppData\Local\Docker\wsl\disk\docker_data.vhdx`
- `C:\Users\<Username>\AppData\Local\Docker\wsl\data\docker_data.vhdx`

---

### Langkah 4: Kompresi File Menggunakan `diskpart`
Setelah mengetahui path persisnya, jalankan utilitas Windows `diskpart` di PowerShell Administrator:

```powershell
diskpart
```

Di dalam prompt `DISKPART>`, masukkan perintah berikut satu per satu (ganti path sesuai hasil Langkah 3):

```cmd
select vdisk file="C:\Users\<Username>\AppData\Local\Docker\wsl\data\ext4.vhdx"
attach vdisk readonly
compact vdisk
detach vdisk
exit
```

> **Proses `compact vdisk`:** Memerlukan waktu beberapa menit tergantung performa SSD dan besarnya ruang kosong yang dikompresi. Setelah selesai, kapasitas Drive C akan langsung bertambah secara signifikan (misal: menyusut dari 40 GB kembali ke ~10-11 GB).

---

## 3. Pertanyaan yang Sering Diajukan (FAQ)

### Apakah ada kekurangan/efek negatif setelah dikompresi?
**Tidak ada.** Yang dihapus hanyalah *unused space*, file cache sementara, dan image yang tidak aktif. Kode sumber proyek Anda di Drive D maupun data penting lainnya tidak terpengaruh. Jika suatu saat dibutuhkan image baru, Docker hanya akan mengunduhnya ulang dari internet.

### Apakah ukurannya bisa kembali membesar ke 40 GB lagi?
**Ya, bisa.** Setiap kali ada aktivitas seperti rebuild image (`docker compose build`), instalasi paket baru di kontainer, atau penumpukan log kontainer, file `.vhdx` akan membesar secara perlahan.

### Seberapa sering langkah ini perlu dilakukan?
- Jalankan `docker system prune` secara berkala (misalnya 1-2 bulan sekali atau saat ruang disk mulai menipis).
- Jalankan `diskpart` (`compact vdisk`) hanya saat Anda merasa Drive C sudah terisi terlalu banyak oleh file `.vhdx`.
