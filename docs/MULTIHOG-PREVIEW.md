# Jianghu • Multihog preview

Based on Jianghu 0.60.13-alpha.1. Tested against the narrator composer in MultihogAurelius/MultihogDnDFramework-Standalone at cec96fb. This is a preview. A local native character chat survived a server restart. Live model output and group chat still need verification.

## Pasang

1. Cadangkan chat dan ekstensi lama. Hentikan SillyTavern atau Multihog. Simpan salinan lama di luar direktori ekstensi supaya hanya satu Jianghu dimuat.
2. Ekstrak folder jianghu-engine ke public/scripts/extensions/third-party/ di instalasi yang dipakai. Pastikan jianghu-engine/manifest.json langsung berada di dalam folder tersebut. Untuk instalasi per pengguna, pilih data/<user-handle>/extensions/ sebagai gantinya.
3. Jalankan kembali aplikasi, muat ulang halaman, buka chat karakter baru dengan model yang sudah terhubung. Klik 江, buka Create a character, pilih White Jade Initiate, isi nama lalu klik Create character.
4. Aktifkan Share campaign context with narrator. Opsi ini berlaku selama sesi dan secara awal nonaktif. Sambungan API tetap dikelola oleh host. Pengaktifan memberi izin menyertakan ringkasan kampanye aktif saat berganti chat.
5. Kirim “Di mana aku berada dan bagaimana kondisi qi-ku?” Bandingkan jawaban dengan data di panel. Lakukan Wait di panel, periksa perubahan revisi, lalu kirim pesan lagi. Teks bebas saja belum menjalankan perintah mekanis Jianghu.
6. Pada peta, Your location menunjukkan posisi karakter. Inspecting menunjukkan tempat yang dipilih. Recenter membersihkan filter dan memusatkan kembali peta.

## Latihan sampai target

Buka Cultivation · train to a target di bawah status karakter. Masukkan persentase tujuan dan pilih Train offline. Untuk menjeda, pilih Stop after session. Sesi yang selesai tetap tersimpan. Target adalah ambang, sehingga sesi terakhir dapat melampaui angka pilihan hingga maksimal 100%. Tiap sesi memakai aturan meditasi dunia, termasuk perubahan waktu dan efek lokasi. Saat ada gangguan yang tercatat pada hasil aksi, progres terhenti atau karakter terluka, periksa hasil sebelum melanjutkan. Breakthrough dilakukan terpisah. Aksi panel ini tersimpan sebagai tindakan manual.

## Aksi dari percakapan

Setelah berbagi konteks aktif, kirim satu aksi sebagai pesan pemain. Contoh yang didukung termasuk “Aku duduk bersila dan bermeditasi.”, “Aku menunggu 2 giliran.” dan “Aku mencoba menembus ranah.” Tanda bintang untuk narasi juga diterima.

Tunggu respons selesai. Jika tombol 江 menampilkan nama aksi, buka panel dan pilih Review last turn. Lihat perubahan yang dihitung dari kampanye aktif. Pilih Confirm & commit untuk menyimpan atau Discard proposal untuk membatalkan. Narator menerima hasil pada giliran berikutnya. Tidak ada panggilan model tambahan untuk saran ini. Prasyarat breakthrough tetap berlaku. Untuk kalimat bebas atau beberapa aksi sekaligus, gunakan Action review.

## Membaca hasil

- Context staged berarti ekstensi sudah menyiapkan konteks. Host received a message berarti host memberi tahu ada pesan masuk. Keduanya belum membuktikan model memakai isinya.
- Jika status tetap off, aktifkan sakelar. Jika konteks dilewati, cek kampanye, chat aktif dan pengaturan skipWIAN. Periksa Configuration & diagnostics → Preview narrator context & cost.
- Multihog memproses input sebelum teks baru masuk ke riwayat. Ekstensi tidak membaca draf. Untuk kata kunci pada giliran yang sama, impor World Info opsional dan kaitkan hanya dengan chat uji. Hindari memuat dua lorebook dunia yang isinya sama.
- Untuk kembali ke versi lama, hentikan aplikasi dan pulihkan salinan ekstensi serta cadangan chat yang sesuai.

## Developer checks

The Quick Reply event and the script injection namespace are integration patterns. No third-party code ships in this package. Ordinary SillyTavern retains the named generation interceptor. Server-owned turns use GENERATION_AFTER_COMMANDS and script_inject_jianghu.engine.v1.narrator. No provider is contacted by the bridge.

Run MULTIHOG_ROOT=/path/to/Multihog python3 tests/multihog-narrator-ui.py after installing upstream dependencies to exercise the simulated browser host, upstream prompt composer and offline OpenAI and OpenRouter request builders. Generate an optional compact book using node scripts/export-compact-world-info.mjs "worldpack/New World.json" Sealed-Heaven-World-Info.json.

## RC4 • Pertarungan per giliran

Buka **Combat · choose one exchange**. Pilih latihan terkendali untuk berlatih. Serangan langsung bisa mematikan. Pilihan mengikuti lawan yang hadir, teknik, Qi, dan syarat duel. Jika tidak ada pilihan, periksa lokasi dan kondisi karakter.

Setelah satu gerakan, baca hasilnya lalu lanjutkan lewat chat dengan **Share campaign context with narrator** aktif. Beri narator giliran sebelum memilih aksi lain karena konteks menyorot kejadian terakhir. Jika rincian terpotong, gunakan anggaran 600 token. Narator bisa menggambarkan jarak dan pijakan secara kreatif. Engine tidak menyimulasikan posisi fisik. Setiap gerakan berikutnya tetap pilihan pemain.
