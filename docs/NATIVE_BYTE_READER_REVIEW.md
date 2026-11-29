# Tauri byte-reader: pemeriksaan source dan bukti native

Tanggal review: 26 November 2026. Versi extension yang diperiksa: `0.41.0-alpha.1`.

## Kesimpulan dan batas pemeriksaan

Pesan `Failed to access byte reader: The resource id <rid> is invalid.` berasal dari kegagalan lookup resource native Tauri **sebelum operasi baca byte**. Penyebab lifecycle yang membuat RID tersebut tidak lagi dapat dipakai belum terbukti. Masalah ini masih terbuka: dua percobaan native baru yang dipertahankan gagal pada gate preflight karena pesan tersebut benar-benar tampil sebagai error toast. Run MAIN berikutnya lulus 15 gate, tetapi error yang sama kembali tercatat pada fase fault/lifecycle sesudah penambahan loader barrier. Ketiga gate fungsional fase fault itu lulus; fase tersebut tidak menguji gate bebas error toast. Hasil ini tidak boleh diklasifikasikan sebagai error yang telah diperbaiki, tidak berbahaya, atau tidak terkait extension.

Review ini membaca source, hasil final yang sudah direkam oleh runner native lain, dan seleksi berkas rilis. Review ini tidak menjalankan Tauri, provider, build host, atau pengujian native tambahan; tidak mengubah host maupun runtime extension. Pembaruan final mencakup 56 gate yang lulus dalam empat run final, dua percobaan MAIN sebelumnya yang gagal, serta observasi byte-reader pada fase fault yang lulus secara fungsional. Kelulusan gate dan ketiadaan error pada log adalah dua hasil yang dilaporkan terpisah.

## Identitas source dan artefak

Prefix `H/` di bawah berarti checkout TauriTavern pada commit **`fff9af0333be97697be2313981699ab0ce35c236`**, di `/workspace/scratch/e32c79358ea8/native_hosts/TauriTavern`. `git rev-parse HEAD` cocok dan working tree host bersih saat diperiksa. Prefix `E/` berarti repository Jianghu Engine. Nomor baris merujuk source yang diperiksa pada tanggal review.

Laporan baseline `baseline_evidence/NATIVE_ACCEPTANCE/JIANGHU_G11_NATIVE_REPORT.md`, bagian Host and environment, mengidentifikasi TauriTavern 2.4.0 dan official Linux x64 AppImage dengan SHA-256 `2bc142b38c2bf3fb903edbc8e3da49dda950c8bd018642f3880e1df56e6dda3e`. Review source ini memakai commit yang dicatat laporan; review ini bukan pembuktian reproducible build AppImage dari checkout tersebut. `H/src-tauri/Cargo.lock:8192–8195` mencatat dependency crate `tauri` 2.12.3; angka ini berbeda fungsi dari versi aplikasi 2.4.0.

Hasil native yang dibaca mengidentifikasi package extension SHA-256 `c2f0e3713adc0975634fddd7bb31ed2f31c9eea327cc1ed4670e8137621aa22a` dan host commit di atas. Ini mengikat observasi ke package yang diuji, bukan ke setiap build yang mungkin dibuat kemudian.

## Kondisi error yang terbukti dari source

Di `H/src-tauri/crates/tauritavern/src/presentation/commands/byte_reader_commands.rs:25–40`, command `read_bytes(rid, webview)` melakukan:

1. `webview.resources_table().get::<ByteResource>(rid)`.
2. Memetakan error lookup dengan konteks `Failed to access byte reader`.
3. Jika lookup berhasil, membuat buffer, memperoleh mutex reader, lalu melakukan `read`.
4. Error dari operasi baca sesungguhnya memakai konteks berbeda: `Failed to read bytes`.

Jadi observasi ini membuktikan bahwa command tidak memperoleh `ByteResource` yang diminta dari tabel webview pemanggil. Ia tidak, dengan sendirinya, membuktikan kerusakan isi save, kegagalan filesystem, atau kegagalan provider. RID yang sudah ditutup, RID yang tidak dimiliki tabel webview itu, atau lookup bertipe yang tidak cocok merupakan kondisi yang perlu dibedakan dengan trace. Log yang tersedia belum membedakan kondisi-kondisi tersebut.

Istilah “warning” dipertahankan hanya sebagai nama observasi historis. Severity native yang terlihat pada percobaan baru adalah **ERROR**. `H/.../presentation/errors.rs:82–85` mengubah `tauri::Error` menjadi `InternalServerError`; `H/.../commands/helpers.rs:34–65` meneruskan kasus tersebut ke target log user-visible. `H/.../infrastructure/logging/tracing_runtime.rs:68–97`, `H/.../app/backend_errors.rs:29–55`, dan `H/src/tauri/main/bootstrap/backend-error-bridge.js:25–55` menghubungkan error itu ke frontend. `H/src/script.js:554–564` menampilkannya dengan `toastr.error`. Karena itu error dapat terlihat sebagai toast walaupun tidak ada exception console JavaScript yang berisi pesan yang sama.

## Pembuat dan konsumen ByteResource

| Jalur host | Resource yang dibuat | Konsumen JavaScript |
| --- | --- | --- |
| `H/.../commands/chat_commands.rs:24–41`, `open_chat_payload_json` | Reader payload chat, chunk native 4 MiB | `H/src/tauri/main/routes/chat-routes.js:17–25,46,292`: response `/api/chats/get` dan `/api/chats/group/get` |
| `H/.../commands/extension_store_commands.rs:24–61`, `open_extension_store_entry` | Reader JSON/blob extension store, chunk 512 KiB | `H/src/tauri/main/api/extension-store.js:57–99,140–153`: `getJson`, `getBlob`, `getBlobStream` |
| `H/.../commands/chat_swipe_commands.rs:41–82`, `open_cold_chat` / `open_cold_swipe_record` | Reader proyeksi chat atau record swipe, chunk 4 MiB | `H/src/scripts/tauri/chat/cold-swipes.js:46–67` |
| `H/.../commands/chat_commands.rs:317–333`, `open_chat_backup_download` | Reader backup, chunk 512 KiB | `H/src/tauri/main/services/files/readable-file-stream-service.js:108–120` |

Semua jalur tersebut akhirnya memakai `createByteStream` dan `invoke('read_bytes', {rid})`. `createReadableFileStream` dalam file service yang sama memakai `plugin:fs|open`, `plugin:fs|fstat`, dan `plugin:fs|read`; itu jalur resource berbeda. Kesamaan factory JavaScript tidak cukup untuk menyamakan semua pembacaan file dengan `ByteResource`.

## Lifecycle dan kandidat race

**Penutupan normal oleh JavaScript.** `H/src/tauri/main/services/files/readable-file-stream-service.js:19–61` menyimpan flag `closed`. `closeOnce` mengubah flag itu sebelum menunggu RID, lalu memanggil `plugin:resources|close`. EOF, cancellation, dan penanganan read error memakai fungsi yang sama. `pull` memeriksa `closed` sebelum mengirim read dan setelah read selesai. Guard tersebut mencegah banyak penutupan dari instance stream yang sama dan mencegah enqueue setelah pembatalan. Ia tidak menunggu command `read_bytes` yang sudah dikirim memperoleh resource native sebelum menutup RID.

**Pembatalan setelah pembacaan prefix oleh extension merupakan jalur konkret yang relevan.** `E/src/host/tauri-readiness.js:39–57` membaca awal array JSON untuk memastikan chat sudah tersimpan, lalu selalu menjalankan `reader.cancel()` di `finally`. `:71–78` memperoleh response melalui compatibility route chat di tabel sebelumnya. `E/src/host/adapters.js:196–201` memanggil readiness ini sebelum menggunakan stable chat ID. Ini sengaja menghindari konstruksi string/JSON seluruh chat, tetapi juga membuat pembatalan dini sebagai bagian normal dari startup/chat activation.

Hipotesis yang perlu diuji adalah: stream telah mengirim pull/read berikutnya ketika consumer selesai membaca prefix; pembatalan mengirim close; native close selesai sebelum lookup dari read yang tertunda. Hasilnya cocok dengan pesan invalid RID. Guard JavaScript di atas tidak dengan sendirinya membuktikan ordering native tersebut aman. **Review source belum membuktikan bahwa ordering ini benar-benar terjadi pada RID dari percobaan gagal.** Jangan mengubah hipotesis ini menjadi kesimpulan akar penyebab tanpa jejak open/read/close yang berkorelasi.

**Penutupan saat navigasi halaman juga ada.** `H/src-tauri/crates/tauritavern/src/app/host/mod.rs:34–47` memanggil `close_page_byte_readers` pada `PageLoadEvent::Started`. Fungsi tersebut (`H/.../commands/byte_reader_commands.rs:45–55`) menutup semua resource bertipe `ByteResource` pada tabel webview. Komentar source menjelaskan bahwa operasi yang sudah memperoleh `Arc` mempertahankan resource-nya. Read yang belum melakukan lookup setelah resource dihapus dapat gagal. Akan tetapi bukti dua kegagalan baru tidak merekam callback page-load yang cocok; pergantian chat internal tidak boleh otomatis dianggap reload halaman.

**Overlap startup adalah kondisi terpisah.** `H/src/script.js:1290–1296` memulai `autoloadLastChat()` lalu mengirim `APP_READY` tanpa menunggu promise initial chat load. Menavigasi chat segera setelah APP_READY dapat bertumpang tindih dengan loader. Ini alasan sah untuk mengukur/menunggu loader pada harness, tetapi bukan pembuktian bahwa loader menutup RID tertentu. Hasil percobaan dengan readiness barrier harus dinilai tersendiri.

Penutupan `SwipeSourceResource` di `cold-swipes.js:18–43` juga tidak boleh langsung dianggap penutupan reader: native source ID dan reader ID dibuat sebagai dua resource berbeda.

## Apa yang dimiliki extension

Pencarian terhadap seluruh `E/src/**/*.js` tidak menemukan pemanggilan langsung `read_bytes`, `plugin:resources|close`, atau pembuatan `ByteResource`. Resource native, RID, dan command baca/tutup dimiliki implementasi host.

Namun extension **menggunakan** mekanisme itu secara tidak langsung. Selain readiness prefix/cancel di atas, `E/src/host/adapters.js:160–179` membaca dan memverifikasi save lewat `handle.store.getJson`; implementasi host API tersebut membuka ByteResource. Karena kedua hubungan ini konkret, ketiadaan pemanggilan IPC langsung tidak membuktikan masalah ini tidak terkait interaksi extension-host. Kernel RPG, biaya ability, world work, dan ledger gameplay tidak mengelola RID.

Preflight Tauri di `E/src/host/adapters.js:222–239` melakukan binding/readiness dan listing key, bukan menulis save atau memanggil provider. Kegagalan baru terjadi sebelum command gameplay pertama, sehingga tidak dapat dijadikan bukti bahwa fitur gameplay tertentu rusak ataupun bukti bahwa seluruh jalur save aman.

## Bukti yang dipertahankan

Baseline `baseline_evidence/NATIVE_ACCEPTANCE/proofs/native-log-observations.json` (SHA-256 `3b1547e495ed4569ea2ef5e73d479115a96826497f8d634fcbb5eb16ac41e887`) mencatat masing-masing satu kejadian pada provider run dan supplemental restart. Warning tidak ada pada dua log main acceptance yang dicatat. Tidak ada state assertion gagal pada run baseline tersebut; pemeriksaan toast di akhir provider run tidak membuktikan tidak ada toast sementara sebelumnya.

Dua hasil baru dibaca langsung dari direktori `verification/` di workspace, bukan hanya laporan lisan agent:

| Bukti | Error native UTC | Hasil strict gate |
| --- | --- | --- |
| `native-tauritavern-attempt-2-byte-reader/{native.log,results.json,failure-console.json,failure-ui.txt}` | `2026-11-26T11:32:59.874605Z` | Gagal `assert_no_backend_toasts` pada preflight; `gates: []` |
| `native-tauritavern-attempt-3-byte-reader/{native.log,results.json,failure-console.json,failure-ui.txt}` | `2026-11-26T11:33:44.424998Z` | Gagal pada gate yang sama; `gates: []` |

SHA-256 log attempt 2: `20a0797000c23266cdcf77a194d1f73e36b760a6eeb02fe031bd69ae6d8e049a`. SHA-256 results attempt 2: `5cead7699f601c2f0b56a6d183e496c6794f0ce4b9de5de53e55399641bc1d31`.

SHA-256 log attempt 3: `0e15180b0a87cc3e513935f97198d6f9741130fda119742ae2e71c19e2f59410`. SHA-256 results attempt 3: `e19432b16a2624d6b2bf6525feb5eefe2099b81884fbd810c05a08cf546de890`.

Trace console attempt 2 menunjukkan `chatLoaded` pada `11:32:59.682064Z`, kemudian error native, lalu `chat_id_changed` pada `11:33:00.073650Z`. Pada attempt 3 error terjadi setelah `chatLoaded` kedua (`11:33:44.317264Z`). Ini menempatkan masalah dekat aktivasi/pergantian chat awal. Trace tidak mencatat caller/open/close dari RID yang gagal, sehingga kedekatan waktu tidak menentukan sebab.

Gate yang gagal mempertahankan pengecualian lama yang spesifik untuk error updater GitHub. Byte-reader tidak masuk pengecualian itu. `E/scripts/native_acceptance/accept_tauritavern.py:42–51` pada kedua percobaan menolak toast byte-reader. Peringatan updater, error byte-reader, dan injeksi permission-denied baseline adalah tiga observasi berbeda.

### Hasil final sesudah kedua percobaan gagal

`verification/NATIVE_FINAL_SUMMARY.json` dan masing-masing `results.json` mencatat:

| Run final | Gate lulus | Observasi byte-reader pada log yang diperiksa |
| --- | --- | --- |
| SillyTavern | 34 | Tidak menggunakan jalur native Tauri yang dikaji ini |
| Tauri MAIN, attempt 4, run `0872b85d` | 15 | Tidak ada pada `native.log` dan `native-restart-1.log` sampai `native-restart-4.log` |
| Tauri provider | 4 | Tidak ada pada `native-tauri-provider/native.log` |
| Tauri fault/lifecycle | 3 | **Ada satu** pada `native-tauri-fault-lifecycle/native.log`; tidak ada pada `native-restart-1.log` |
| Total gate run final | **56** | Bukan klaim seluruh run bebas error |

MAIN attempt 4 memakai tambahan harness yang menunggu `loader.active().length === 0` sebelum dan sesudah navigasi karakter/chat. Extension, host, dan strict toast assertion tidak diubah. Seluruh **30** observasi readiness yang direkam mempunyai `activeBefore = 0` dan `activeAfter = 0`. Kelulusan MAIN beserta empat restart dan ketiadaan byte-reader dalam lima log tersebut adalah bukti positif untuk run itu, tetapi tidak membuktikan bahwa active loader menyebabkan kegagalan sebelumnya atau bahwa barrier memperbaikinya.

Fase fault/lifecycle kemudian mencatat error lagi pada **`2026-11-26T11:39:44.371940Z`**, RID `2080231226`, dalam `native-tauri-fault-lifecycle/native.log:4` (SHA-256 `c96ad368a53a81e3fc07fc40dde554da4244bfc7499aa4f2f7b3617aa9edd727`). Kejadian sesudah barrier ini menolak klaim bahwa masalah telah hilang karena perubahan readiness harness. Fase tersebut tidak memiliki gate bebas error toast; kelulusan tiga gate tidak memberikan bukti absennya toast byte-reader.

Error permission-denied yang sengaja diinjeksikan tercatat **kemudian**, pada `11:39:46.140238Z`, baris 5 log yang sama. Test memang mengubah permission direktori namespace campaign sintetis menjadi `0555`. Assertions membuktikan head dan berkas namespace tidak berubah, uncertainty fence tetap aktif, full restart memulihkan hash state yang sama, dan satu retry manual kemudian berhasil. Byte-reader pada baris 4 bukan error permission-denied yang diharapkan oleh test. Gate ketiga menguji disable/enable dan tidak ada dispatch ganda; ia juga tidak menilai penyebab byte-reader.

Catatan terstruktur final ada di `verification/native-log-observations.json`. Cakupannya sepuluh log proses Tauri dari dua percobaan gagal serta MAIN/provider/fault final. Ia mencatat **3 byte-reader errors**, **1 permission-denied yang diinjeksikan**, **10 updater failures**, dan **10 dbind warnings**, dengan path log, nomor baris, serta hash. Angka ini hanya untuk log rilis sekarang yang disebutkan, bukan gabungan dengan observasi baseline. Kegagalan updater jaringan dan peringatan accessibility bus tetap dicatat sebagai kondisi lingkungan; keduanya tidak dipakai untuk mengabaikan byte-reader.

## Diagnostik lanjutan yang diusulkan

Usulan ini belum dijalankan atau dipasang oleh review ini:

1. Rekam event terstruktur untuk open/read-start/read-resource-acquired/read-end/close, dengan RID, webview, page generation, nomor urut monotonic, dan kategori caller; rekam alasan close (EOF/cancel/page-load). Hindari teks chat, isi save, token, dan path pribadi.
2. Korelasikan `/api/chats/get` dari readiness, native extension-store read, initial autoload, navigasi chat, dan reader cancellation. Bedakan read yang sudah memperoleh Arc dari read yang hanya sudah terkirim di IPC.
3. Jalankan kasus pembanding terarah: prefix-read/cancel, konsumsi sampai EOF, pergantian chat sesudah loader idle, dan page reload saat read berlangsung. Pertahankan strict toast gate serta semua percobaan gagal. Satu run yang berhasil tidak membuktikan race hilang.
4. Jika kandidat cancellation terkonfirmasi, pilih perbaikan di lapisan yang memiliki lifecycle resource atau cara readiness host yang tidak memerlukan pembatalan reader aktif. Jangan menyembunyikan toast, mengabaikan invalid RID secara umum, atau mengganti gate lulus dengan pengecualian error ini.

`H/tests/readable-file-stream-service.test.mjs:164–205` memiliki mock test cancellation file-stream dan normal byte-stream backup. Source test tersebut dibaca, **tidak dijalankan** dalam review ini. Mock itu tidak membuktikan ordering IPC/Rust/WebKit native, page-load cleanup, atau penyebab historis warning.

## Audit read-only seleksi paket publik

Audit memuat konstanta seleksi dan fungsi `select` dari `E/scripts/package_main_release.py` tanpa memanggil `main()` atau menulis ZIP. Pada snapshot yang diperiksa:

- Versi manifest, package, dan runtime cocok: `0.41.0-alpha.1`.
- Seleksi publik tepat **132 berkas**: 123 JavaScript, 7 JSON termasuk manifest, 1 CSS, dan 1 install note; jumlah byte tanpa kompresi **5.179.665**.
- Seluruh 132 hash SHA-256 cocok dengan `verification/NATIVE_PACKAGE_IDENTITY.json` yang dipakai native run.
- Modul baru ability catalog, curriculum, recovery, RPG progression, higher cultivation, equipment discipline, ketiga modul extended origins, game modes, world map/network/exploration, NPC network, **world work**, reviewed-actions V3, dan RPG UI semuanya masuk seleksi. Seleksi `src/**/*.js` pada script `:19–21` memasukkan modul baru secara otomatis.
- Semua import relatif yang ditemukan oleh pemeriksaan statis terhadap source JavaScript merujuk berkas dalam seleksi. Ini pemeriksaan pola import statis, bukan klaim telah menjalankan seluruh jalur browser atau setiap URL dinamis.
- `worldpack/New World.json`, path bernama PRIVATE, tests, scripts, dan docs tidak ada dalam extension publik. Pencarian literal field `"hiddenInfo"` dan `"hiddenInstructions"` di seluruh berkas yang dipilih tidak menemukan hasil. Pemeriksaan nama/field ini tidak dianggap pembuktian semantik bahwa setiap narasi bebas spoiler.
- Raw source tetap memiliki SHA-256 kanonis `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`. Source itu sengaja hanya masuk paket source untuk pemilik, sesuai script `:54–58`; paket source tidak sama dengan extension publik.
- Dua lorebook PUBLIC dipilih untuk arsip lorebook terpisah. Dokumen review ini masuk cakupan paket source, bukan runtime extension.

Script juga menolak symlink/path tidak valid, memeriksa batas ukuran, mengecek raw-source SHA, serta memverifikasi CRC dan byte ZIP saat packaging. Review ini hanya memeriksa kode dan seleksi berkas; final ZIP, reproducibility, hash artefak akhir, serta hasil native terakhir tetap tanggung jawab verifikasi rilis terpisah.
