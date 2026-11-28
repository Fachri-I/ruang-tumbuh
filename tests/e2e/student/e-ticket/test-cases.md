# Test Cases - E-Ticket Mahasiswa

## TC-TICKET-01: Unduh E-Ticket

**Deskripsi:** Mahasiswa mengunduh e-ticket setelah pendaftaran disetujui.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka detail pendaftaran yang status `REGISTERED` atau `ATTENDED`
3. Klik "Unduh E-Ticket" atau lihat e-ticket
4. Periksa QR code ditampilkan

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- E-ticket ditampilkan dengan QR code
- Informasi: nama acara, tanggal, lokasi, nama peserta

---

## TC-TICKET-02: E-Ticket untuk Pendaftaran Pending

**Deskripsi:** Mahasiswa mencoba melihat e-ticket untuk pendaftaran yang masih menunggu seleksi.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka detail pendaftaran dengan status `PENDING_SELECTION`
3. Periksa apakah e-ticket tersedia

**Hasil yang diharapkan:**
- E-ticket TIDAK tersedia (status belum disetujui)
- Pesan "Menunggu konfirmasi" ditampilkan

---

## TC-TICKET-03: Cetak E-Ticket

**Deskripsi:** Mahasiswa mencetak e-ticket ke PDF.

**Langkah:**
1. Buka e-ticket
2. Klik tombol cetak / print
3. Periksa hasil cetak

**Hasil yang diharapkan:**
- E-ticket dapat dicetak ke PDF
- QR code tetap terpindai dalam cetakan
