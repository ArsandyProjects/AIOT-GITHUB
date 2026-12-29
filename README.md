# AIOT-GITHUB

AIOT-GITHUB merupakan aplikasi berbasis web yang dirancang untuk mengelola
inventaris peralatan dan aset Laboratorium AIOT secara terdigitalisasi.
Aplikasi ini dikembangkan menggunakan Node.js dengan framework Express,
basis data SQLite, serta antarmuka tampilan EJS, sehingga ringan, cepat,
dan mudah dijalankan pada infrastruktur lokal maupun server internal
laboratorium.

## Fitur Utama

- Pencatatan barang lengkap: ID berjenjang (mis. `KOM-001`), nama, kategori,
  jumlah, lokasi ruangan, kondisi fisik, asal perolehan, tahun perolehan,
  keterangan, tautan referensi, dan foto barang.
- Generate ID otomatis berdasarkan prefix kategori.
- Pencarian berdasarkan nama, penyaringan kategori, dan pengurutan cerdas.
- Tambah, edit, hapus, dan unggah gambar barang.
- Kategori, ruangan, dan kondisi dinamis (bisa ditambah dari formulir).
- Ekspor CSV dengan kop laporan dan tanggal ekspor.
- Impor massal dari CSV (pemisah titik koma).
- Autentikasi PIN + middleware sesi.

## Teknologi

Node.js · Express · SQLite · EJS

## Penulis

Arsandy Jati Pratama — NIM 662023003
Program Studi Matematika, Fakultas Sains dan Matematika
Universitas Kristen Satya Wacana
