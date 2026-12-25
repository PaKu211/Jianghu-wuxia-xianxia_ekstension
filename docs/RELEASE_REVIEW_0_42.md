# Jianghu Engine 0.42.0-alpha.1 — laporan implementasi dan review

> **Historical release review:** Test, browser, host, and coverage counts below apply only to `0.42.0-alpha.1` (26 November 2026); they are not current `0.60.13-alpha.1` Gate 1 acceptance evidence. See the [current Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md).

Tanggal: 26 November 2026, Asia/Jakarta. Sumber proyek: **Sealed Heaven / New World**.

## Hasil yang dituju dan cakupan rilis

Rilis ini menambahkan **Creator Tools** agar pemain dan agent dapat melakukan edit kecil, membuat item, dan memakai cheat di dalam campaign. Editor terhubung ke sistem inventory, equipment, resource, save, dan replay. Edit manual langsung tersedia setelah karakter/source profile dibuat; tidak ada biaya akses, penalti cheat, atau label yang mendiskualifikasi save.

Rilis menggunakan dasar RPG dan dunia dari 0.41.0-alpha.1. Perubahan Creator tidak berarti seluruh narasi sumber telah berubah menjadi aturan mekanis. **Status tetap alpha; kesetaraan penuh dengan semua efek ability, quest, trait, dan campaign Sealed Heaven belum tercapai.** Angka cakupan di bawah membedakan pilihan awal, komponen mekanis, dan konten katalog.

**Implementasi, review, dan pengujian untuk cakupan rilis ini telah selesai.** Paket lulus 1.260 tes Node, 13 rangkaian browser, dan 62 gate host asli. Identitas paket dan bukti hasil dicatat dalam manifest serta evidence. Hasil percobaan yang gagal tetap dipertahankan; kelulusan ini tidak menyatakan seluruh sumber telah diimplementasikan.

## Kebebasan edit untuk pemain

| Fitur | Perilaku yang tersedia |
|---|---|
| Item katalog dan custom | Add, Remove, atau Set jumlah; Set 0 menghapus kepemilikan. |
| Uang | Add, Remove, atau Set wallet Spirit Stones dan copper. |
| Resource | Add, Remove, Set, atau Refill HP, Qi, Willpower yang tersedia, dan meridian integrity. |
| Restore character | Memulihkan resource ke kapasitas saat ini dan menghidupkan kembali PC. |
| Item buatan sendiri | Nama, deskripsi, slot opsional, jumlah, dan bonus numerik. Definisi yang sudah dibuat bisa dimuat kembali dan diubah. |
| Equipment custom | Equip/unequip melalui sistem biasa; bonus memengaruhi proyeksi karakter dan aturan RPG yang sudah aktif. |
| Agent edits | Pilihan Off, Review, atau Auto, dikendalikan pemain per campaign. |
| Save | Edit menjadi event yang bisa diekspor, diimpor, direplay, dan dibawa ke fork. |

Edit Creator tidak memajukan tick dan tidak melakukan roll RNG. Memberi item atau mengubah preferensi agent juga tidak memutus latihan seclusion. Perubahan kesehatan yang memang membuat karakter tidak mampu melanjutkan dapat mengakhiri latihan tanpa penalti tambahan buatan editor.

Wallet Spirit Stones dan item fisik bernama Spirit Stones adalah dua hal berbeda. Edit wallet langsung menyediakan dana untuk biaya permainan. Item fisik yang diberi melalui Creator dapat ditukar melalui mekanisme penukaran yang tersedia; rekonstruksi kepemilikan memperhitungkan hibah dan penukaran tersebut.

Menghapus salinan terakhir item yang sedang dipakai akan melepasnya. Mengubah slot definisi custom juga melepas referensi slot sebelumnya. Menambah kapasitas resource lewat equipment tidak memberikan pengisian gratis; pemain bisa memilih Restore. Melepas equipment yang menurunkan kapasitas menyesuaikan resource saat ini agar tetap valid.

### Contoh penggunaan

Buka **Creator Tools · items & cheats**. Untuk editor manual, pilih item atau resource, operasi, dan nilai. Untuk permintaan agent, pilih dan simpan mode Review atau Auto, lalu masukkan satu edit, misalnya:

```text
tambah item Healing Qi Pill x10
tambah 1000 Spirit Stones
atur copper menjadi 500
set hp 0
isi penuh qi
pulihkan karakter
buat item Batu Kenangan x2
```

Perintah singkat tersebut diproses lokal. Permintaan yang lebih bebas dapat menggunakan model yang dipilih dalam host. Hasil model harus sesuai schema yang sama dengan editor manual; keandalan interpretasi bahasa bebas tetap bergantung pada model.

Contoh equipment: buat **Pedang Pengembara**, slot `weapon`, jumlah 1, bonus `skill / Sword Art / 25`, `stat / damage / 40`, dan `resource / Qi / 100`. Setelah disimpan, pilih Equip. Aktifkan RPG progression untuk jalur efek resource/stat dan combat RPG yang lengkap.

### Mode agent

| Mode | Tindakan |
|---|---|
| Off, default | Pemain tetap dapat mengedit manual. Agent tidak dapat mengirim edit Creator. |
| Review | Permintaan menghasilkan pratinjau; Confirm diperlukan untuk commit. |
| Auto | Tombol khusus Apply creator request memvalidasi dan menerapkan satu permintaan eksplisit tanpa Confirm kedua. |

Agent tidak dapat mengubah konfigurasi izinnya sendiri. Tombol lama bernama Review/dry-run tetap berupa pratinjau dalam semua mode. Auto tidak mengamati seluruh chat lalu mengubah state diam-diam. Input berubah, Discard, generation host lain, atau pergantian chat membatalkan kelayakan hasil yang masih tertunda.

## Batas edit yang mempertahankan fungsi permainan

Creator mendukung sampai 256 definisi custom per campaign, nama sampai 80 karakter, deskripsi sampai 2.000 karakter, dan 32 bonus berbeda per item. Bonus dapat memakai jenis attribute, skill, resource, atau stat. Attribute/skill/resource menerima bonus negatif untuk equipment dengan kelemahan; damage dan armor mengikuti nilai nonnegatif.

Batas panjang nama/deskripsi dihitung dalam unit UTF-16, sesuai input JavaScript. Beberapa emoji menggunakan lebih dari satu unit.

Jumlah item dan uang menggunakan integer aman JavaScript sampai 9.007.199.254.740.991, selama hasil operasi valid. Angka yang membentuk proyeksi equipment atau resource di luar batas perhitungan engine ditolak sebelum state disimpan. Pemeriksaan ini menghindari item yang berhasil dibuat tetapi kemudian membuat panel karakter, combat, atau replay gagal.

Definisi item canonical tidak ditimpa; pemain bisa membuat nama baru untuk variannya. Deskripsi adalah teks, bukan script. Nama/deskripsi tidak mengeksekusi JavaScript atau macro host. Isi deskripsi juga tidak otomatis menciptakan ability, quest, status, atau efek naratif yang belum diimplementasikan.

Editor ini tidak mengubah asal-usul, earned XP, quest selesai, atau realm secara sembarang. Qi mortal tetap mengikuti awakening. Restore menyediakan pemulihan resource dan revive, bukan penghapus universal semua status/curse dalam sumber.

## Integrasi dengan sistem RPG dan data Sealed Heaven

Audit bersumber dari file proyek asli dengan SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`. Laporan machine-readable `IMPLEMENTATION_COVERAGE.json` mencatat nama entry dan batas per komponen.

| Sistem | Cakupan mekanis saat ini | Batas yang masih berlaku |
|---|---|---|
| Character starts | 94 pilihan: 23 jalur lama + 71 jalur extended, termasuk 73 kombinasi origin/realm extended. | Origin, lokasi, kondisi awal, dan starting grants bukan 94 campaign lengkap. |
| Belajar dan latihan | 88 skill: 58 jalur lama + 30 curriculum. | Luck adalah skill innate; level skill tidak mengeksekusi seluruh kekuatan dalam narasi. |
| Awakening dan cultivation | Awakening mortal tersedia; perkembangan tingkat lanjut mencakup 24 substage dalam 6 realm sampai True Immortal. | Biaya, ambang, dan sebagian ladder menggunakan kebijakan engine yang dinyatakan; bukan bukti kesetaraan seluruh progresi dunia. |
| Equipment | 181 item equippable, 220 bonus terstruktur, ditambah definisi custom pemain. | 87 bonus pada item tanpa slot tidak otomatis diterapkan; prose item tetap perlu implementasi khusus. |
| Ability | 49 nama memiliki komponen mekanis: 17 lama + 32 tambahan. | 583 ability belum memiliki komponen efek; tidak satu pun dari seluruh 632 ditandai sebagai padanan penuh semua efek prose. |
| Quest dan adventure | The First Lesson dan jurnal perjalanan; 62 subset objective pertama, 8 chapter jurnal. | Hanya 2 chapter berisi outcome terverifikasi; 6 chapter berupa persiapan. Seluruh 188 quest belum menjadi alur mekanis lengkap. |
| Perjalanan dunia | 346 lokasi publik dan 632 koneksi dalam jaringan perjalanan tiap realm. | 8 lokasi tersembunyi dikecualikan; izin menyeberangi realm dan akses faction tidak otomatis diberikan. |
| NPC | 343 identitas publik; 321 dapat diproyeksikan untuk pertemuan lokal. | 22 masih memiliki area yang tidak diketahui; keberadaan NPC bukan simulasi penuh relasi, combat, atau quest NPC. |
| Pendapatan | 3 pekerjaan publik lintas tiga realm; 32 tick memberi 4 stones, atau 128 tick memberi 16 stones. | Upah memerlukan pertemuan setempat, waktu kerja nyata, dan collect; angka upah adalah kebijakan engine. |
| Recovery | Pemulihan HP/Qi/Willpower, rest/shelter, konsumsi dan penukaran yang tersedia. | Recovery normal dan Creator restore punya fungsi berbeda; tidak seluruh efek status sumber mempunyai cure. |
| Mode permainan | 12 mode dapat dipilih sebagai panduan narasi dan intent. | Belum ada 12 paket aturan numerik otomatis untuk difficulty, loot, dan spawn. |

Sistem combat, training, pekerjaan, perjalanan, konsumsi, crafting yang tersedia, dan penggunaan ability tetap melewati reducer deterministik. Creator menambahkan jalan kepemilikan dan koreksi state yang eksplisit; engine tidak memerlukan pemain berpura-pura telah memperoleh item tersebut lewat gameplay.

## Review dan perbaikan yang dilakukan

Review menemukan dan memperbaiki beberapa interaksi yang tidak terlihat jika editor diuji sendirian:

1. Spirit Stones yang diberikan harus dapat ditukar tanpa memalsukan receipt pembuatan karakter. Rekonstruksi inventory sekarang membedakan starting grants dan penyesuaian Creator.
2. Hasil crafting yang kemudian dihapus sampai nol harus tetap dapat direplay. Key bernilai nol dinormalisasi.
3. Nama item legal seperti `toString`, `valueOf`, dan `hasOwnProperty` harus diperlakukan sebagai nama item biasa. Pembacaan jumlah memakai own-property checks.
4. Penjumlahan bonus equipment dapat menghasilkan nilai yang tidak valid walaupun setiap bonus sendiri valid. Proyeksi gabungan sekarang diperiksa sebelum commit.
5. Resource/skill yang sangat tinggi akibat Creator harus tetap dapat memenuhi persyaratan ability tanpa terhalang batas lama yang lebih rendah. Pengurangan biaya normal tetap berlaku.
6. Proyeksi UI tidak boleh mengembalikan array yang dapat memutasi definisi item tersimpan. Nilainya dipisahkan dari state.
7. Nama item custom bisa berisi sintaks macro host. Pembatas prompt mengubah delimiter menjadi teks literal pada konteks narrator dan handoff, sementara nama tersimpan tetap utuh.
8. Proposal agent ditangkap sebelum operasi asynchronous, diperiksa terhadap state/izin/scope terbaru, dan hasil terlambat tidak melakukan commit setelah konteks berubah.
9. Tombol impor/review dapat terlihat aktif ketika reload campaign masih berjalan, padahal handler menolak tindakan pada fase tersebut. Fixture dengan pembacaan storage yang ditunda mereproduksi satu klik yang diabaikan. Status tombol sekarang dihitung dari kesiapan session saat ini; penyelesaian operasi lama juga tidak boleh mengaktifkan tombol pada reload atau chat baru. Tidak ada tindakan yang diantrekan diam-diam.

Pengujian native juga menemukan predicate di skrip pengujian yang menerima tulisan “not bound to chat rollback” sebagai “bound to chat rollback”. Kedua harness sekarang menunggu label impor yang tepat dan input yang diharapkan, lalu mencatat bukti satu klik Review. Ini perbaikan harness; kegagalan awal tidak dihapus atau dihitung sebagai kelulusan.

Readiness Tauri sebelumnya membaca bagian awal payload chat lalu membatalkan stream. Source host dan probe dengan jadwal IPC terkontrol menunjukkan bahwa pembatalan itu dapat menutup resource ketika read berikutnya sudah diminta. Pemeriksaan baru memakai satu ringkasan chat dengan identitas tepat, batas respons 16 KiB, dan deadline logis lima detik per percobaan. Chat grup juga harus mempunyai metadata tersimpan yang valid. Jalur ini tidak membuat native byte-reader untuk readiness. Host masih dapat membaca file untuk membangun ringkasan dingin dan memperbarui cache turunannya. Perubahan ini menghilangkan jalur pembatalan yang ditemukan; atribusi semua error native historis tetap memerlukan trace resource yang tidak tersedia pada log lama.

## Optimasi dan karakteristik performa

UI menghindari pembangunan ulang katalog/proyeksi yang sama dengan cache yang terikat pada identitas state dan revisi. Draft dan fokus input dipertahankan selama scope campaign tetap sama. Pergantian chat membersihkan draft terkait scope lama.

State Creator menyimpan penyesuaian inventory agregat dan definisi custom. Setelah 1.004 commit pada skenario stress campuran, ledger Creator berukuran 509 byte, bertambah 8 byte dari checkpoint awal skenario; state terakhir berukuran 4.857 byte. Ini adalah ukuran skenario satu definisi custom, bukan batas ukuran semua campaign.

Pada eksekusi stress final sebelum perubahan integrasi host terakhir, dispatch memiliki p50 24 ms, p95 49 ms, dan maksimum 436 ms. Pengukuran ini berasal dari lingkungan pengujian yang tersedia dan bukan jaminan waktu respons perangkat fisik. Eksekusi terpisah sebelumnya menunjukkan variasi waktu; tidak ada klaim speedup persentase tanpa benchmark pembanding yang setara.

Riwayat event tetap tumbuh bersama jumlah tindakan. Save skenario tersebut berukuran 8.246.428 byte dalam format V1 dan 3.819.026 byte dalam V2. State yang ringkas tidak berarti history atau export berukuran tetap.

## Verifikasi dan arti hasilnya

Hasil lengkap dicatat dalam `VERIFICATION_SUMMARY_FINAL.json` di evidence. ZIP extension final berisi 138 berkas dan memiliki SHA-256 `4e8884a030cabba4c8eef594a2a7beb15b56ed0ee60da3764678020e59f66fb7`. Semua fase native memeriksa hash masing-masing berkas yang benar-benar dipasang terhadap ZIP tersebut.

| Pemeriksaan | Hasil | Cakupan dan arti |
|---|---:|---|
| Regression Node final | **1.260/1.260 lulus** | Tidak ada fail, skip, cancel, atau todo. |
| Strict TypeScript dan negative contracts | **128 kasus dalam 26 grup lulus** | Kasus negatif memverifikasi bahwa kontrak menolak bentuk data yang salah. |
| Stress deterministik | **22 rangkaian lulus** | Termasuk 10.000 commit utama, 2.621 commit pada dua campaign RPG, dan 1.004 commit Creator. |
| Browser/DOM final | **13/13 rangkaian lulus** | 23 eksekusi viewport; 0 uncaught page errors. Creator diuji pada lebar 390 dan 1.280 piksel. |
| Kompatibilitas 0.40.0-rc.1 | **7/7 skenario cocok** | 95 command dan 8 penolakan yang sesuai baseline; tidak ada selisih state/event. |
| Kompatibilitas 0.41.0-alpha.1 | **83/83 skenario cocok** | 10 alur campaign dan 73 kombinasi origin/realm dari 71 cerita extended. |
| Host asli dan provider | **62/62 gate lulus** | Lima fase dengan proses native nyata dan bukti penutupan proses pada namespace pengujian yang sama. |
| Audit log Tauri final | **0 error byte-reader pada 11 log proses** | Ini hasil pengamatan rangkaian final; bukan atribusi semua resource ID historis. |
| Pemeriksaan sumber dan kompilasi data | **Lulus** | Audit secara eksplisit berstatus cakupan semantik parsial. |

Rincian host asli:

| Fase | Gate lulus |
|---|---:|
| TauriTavern utama, termasuk Creator dan restart | 17/17 |
| Provider lokal pada TauriTavern | 4/4 |
| Kegagalan penyimpanan dan lifecycle TauriTavern | 3/3 |
| SillyTavern, termasuk dua viewport dan provider lokal | 36/36 |
| Chat grup TauriTavern, Creator, metadata, dan restart | 2/2 |
| **Jumlah** | **62/62** |

Perintah lengkap `npm run verify` beserta 22 stress suite selesai pada kandidat sebelum perbaikan integrasi host terakhir. Perbandingan byte menunjukkan perubahan berikutnya hanya pada `src/index.js`, readiness Tauri, dan deklarasi kemampuan metadata handle. Core, reducer Creator, proposal AI, source systems, world mechanics, dan data publik tetap identik. Regression Node lengkap, types, 13 rangkaian browser, dan lima fase native dijalankan ulang pada runtime final. Evidence tidak mengklaim bahwa seluruh 22 stress suite dijalankan ulang setelah perubahan host/UI itu; `CANDIDATE_LINEAGE.json` memuat perbandingan dan batas penggunaan bukti tersebut.

Angka 21.894 commit yang terdapat pada ringkasan stress adalah penjumlahan commit yang dilaporkan oleh beberapa suite independen. Angka itu bukan satu campaign kontinu, dan bukan hasil campaign panjang yang dimainkan manusia. Stress Creator mencakup 1.000 tindakan campuran setelah empat commit setup, pemeriksaan duplicate/rejection, fork, serta replay dan import kedua format.

Pengujian kompatibilitas membandingkan state, event, hash, kedua format export/import, replay, dan kelanjutan campaign dengan 0.40.0-rc.1 serta 0.41.0-alpha.1. Campaign tanpa Creator mempertahankan perilaku baseline dan tidak memperoleh ledger Creator tanpa edit.

Uji native memakai SillyTavern 1.19.1 serta TauriTavern 2.4.0 AppImage resmi di Linux dengan filesystem store Rust. Uji provider memakai Qwen2.5-1.5B-Instruct-Q5_K_M melalui llama.cpp b12760; identitas host, model, dan hash dicatat. Hasilnya tidak mengukur ketepatan semua instruksi bahasa bebas atau seluruh tindakan RPG.

Percobaan 0.42 yang memunculkan error byte-reader pada strict preflight tidak diberi status lulus. Diagnosis, perubahan readiness, dan hasil pengujian setelah perubahan dicatat terpisah agar temuan awal dan paket final dapat dibedakan. Tidak ada log error yang dinonaktifkan untuk meloloskan gate.

Evidence mempertahankan empat percobaan native yang tidak selesai: predicate impor yang ambigu, error byte-reader pada preflight, klik impor sebelum kesiapan UI, dan urutan setup skrip grup. Pada percobaan grup pertama, skrip menunggu Create aktif sebelum membuka formulir yang divalidasi secara lazy. Perbaikan membuka formulir sebelum assertion yang sama; runtime tidak berubah. Uji ulang grup lulus dengan 13 commit, 10 edit Creator, replay, metadata tersimpan, dan state hash yang sama setelah restart aplikasi.

Sebelas log proses final tetap mencatat kegagalan pemeriksaan update GitHub host akibat akses jaringan, serta satu permission-denied yang memang disuntikkan oleh uji kegagalan penyimpanan. Audit mengklasifikasikan keduanya terpisah; tidak ditemukan ERROR final lain yang belum diklasifikasikan. Pernyataan nol di tabel hanya berlaku untuk error byte-reader. Semua proses build dan pengujian rilis telah selesai; bukti cleanup tersedia per fase native dan pada ringkasan browser.

Pengujian ini belum mencakup perangkat fisik Android, Windows, macOS, hardware low-spec, maupun campaign panjang oleh pemain manusia. Narrow viewport dan campaign otomatis tidak menggantikan pengujian tersebut.

## Instalasi dan penggunaan

Gunakan ZIP **MAIN_EXTENSION** untuk pemasangan extension, lalu muat ulang host. Paket **MAIN_SOURCE** adalah bahan pengembangan milik pemilik proyek dan memuat sumber dunia mentah; jangan menganggapnya paket extension publik. Public lorebooks disediakan terpisah.

Alur awal tetap **White Jade Initiate → Your adventure → The First Lesson**. Creator Tools berada pada panel Jianghu. Manual editing tidak membutuhkan model; mode agent memakai konfigurasi host bila permintaannya tidak cocok dengan parser lokal.

Untuk upgrade, simpan export campaign sebelum mulai memakai perintah baru. Versi lama tidak memahami event Creator 0.42. Mengedit melalui Creator Tools menjaga rantai event; mengganti field mentah dalam JSON save tidak setara dengan menjalankan perintah yang dapat direplay.

## Berkas pendukung

- `CREATOR_GUIDE_0_42.md`: panduan pemain, contoh equipment dan JSON agent.
- `CREATOR_INDEPENDENT_REVIEW_0_42.md`: review integrasi, temuan dan pengujian adversarial.
- `NATIVE_ACCEPTANCE_0_42.md`: lingkungan dan cara mengulang pengujian host asli.
- `NATIVE_BYTE_READER_DIAGNOSIS_0_42.md`: diagnosis native dengan tingkat kepastian yang dinyatakan.
- `IMPLEMENTATION_COVERAGE.json` dalam evidence: status setiap ability dan item, cakupan dunia, serta pemeriksaan sumber.
- Manifest dan SHA256SUMS: identitas paket unduhan yang tepat.
