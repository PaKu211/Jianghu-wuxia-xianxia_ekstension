# World Studio - 0.44.0-alpha.1

## Mulai bermain

Cadangkan save lama. Pasang MAIN_EXTENSION, buka chat dan buat karakter atau gunakan campaign yang sudah mempunyai source profile. Di Creator Tools buka World Studio dan pilih Enable. Aktivasi tidak memberikan uang, XP, item, atau pemulihan dan tidak memajukan tick. Save lama tidak diaktifkan secara otomatis.

### NPC dan aktivitas dunia

- NPC publik yang hadir mengikuti jadwal yang telah dipetakan. World Studio menghitung jumlah shift kerja, latihan dan istirahat sejak diaktifkan. Satu shift = 8 tick; empat shift membentuk siklus berbasis role dan seed. Ini proyeksi aktivitas deterministik, bukan simulasi inventaris, XP, pertempuran, cultivation rank, keuangan, perjalanan baru, atau politik NPC.
- Observe mencatat snapshot NPC publik yang hadir; pertemuan publik yang sah melalui MEET_NPC juga mencatat snapshot sebelum aksi. Satu snapshot terakhir per identitas. Narator dapat menerima ringkasan yang dibatasi budget, tidak boleh menganggap proyeksi sebagai hadiah atau kemajuan realm nyata.
- Buat NPC custom dengan ID slug huruf kecil sepanjang 3-48 karakter, nama unik (maks. 80), role (maks. 80) dan deskripsi (maks. 600). Lokasinya adalah area/lokasi publik saat pembuatan. NPC itu nonkanonik dan bukan pengganti tokoh sumber. Edit memakai ID yang sama, tidak memindahkan lokasi atau menghapus memori. Perubahan role menutup shift lama yang selesai; bagian shift yang belum selesai tidak dibawa ke role baru.
- Meet mencatat satu pertemuan, menambah satu tick, hanya saat NPC hadir di lokasi/area yang sama. Tidak menciptakan persahabatan, loot, XP, combat, atau dialog otomatis. Maksimal 64 NPC custom.

### Teknik custom

Buat teknik dengan ID unik dan nama unik, deskripsi, salah satu efek `restore_hp` atau `restore_meridians`, amount 1-1.000.000, biaya Qi 0-1.000.000, cooldown 1-1.000 tick. Maksimal 64 teknik. Contoh: Gentle Breath, restore_hp 20, biaya Qi 3, cooldown 3. Cast memerlukan karakter hidup, resource kurang dari kapasitas, Qi cukup, dan cooldown siap. Efek tidak melewati kapasitas. Biaya Qi positif tunduk pada Qi seal. Biaya nol adalah aksi pemulihan mundane yang sengaja dibuat pemain. Cast memajukan satu tick. Edit definisi tidak menghapus riwayat pemakaian atau cooldown aktif. Tidak ada damage/summon/kode arbitrer pada teknik ini; gunakan Creator Restore terpisah untuk revive.

### Quest dan AI

Quest Studio (maks. 32 quest, tiga objective) menambahkan `custom_meeting` dengan target ID NPC custom dan `custom_technique` dengan target ID teknik. Definisi harus ada saat quest dibuat; gunakan ID stabil. Hanya pertemuan/cast yang berhasil setelah quest diterima memberi progres; edit definisi bukan bukti, reward diklaim sekali.

Creator manual selalu tersedia. Agent Off mematikan edit agent; Review memerlukan Confirm; Auto berlaku pada permintaan edit Creator yang eksplisit. Definisi NPC/teknik V4 mengikuti izin Creator. Gameplay V3 selalu melalui review. Contoh perintah: `Saya ingin menemui Bao Ming sekarang.` atau `gunakan jurus Gentle Breath` (nama sesuai definisi). Pertanyaan, kondisi, dan beberapa tindakan dalam satu permintaan tidak dipaksakan menjadi command lokal. Model dapat salah: periksa proposal dan hasil mekanik sebelum Confirm.

## Reproduksi

```sh
npm run test:studio
npm run test:studio:stress
npm run test:studio:browser
JIANGHU_BASELINE_043=/path/to/extracted/jianghu-engine node scripts/verify_world_studio_043_upgrade.mjs
node scripts/world_studio_ai_acceptance.mjs --prompts
```

Browser test memakai Chromium offline dan repository Node sungguhan melalui bridge uji, bukan host native. Untuk endpoint asli, konfigurasi `JIANGHU_AI_BASE_URL` (URL yang sudah mencakup prefix API, misalnya http://127.0.0.1:8080/v1), `JIANGHU_AI_MODEL`, dan `JIANGHU_AI_API_KEY` bila diperlukan, lalu jalankan `node scripts/world_studio_ai_acceptance.mjs`. Hanya kirim fixture sintetis ke endpoint yang memang Anda izinkan. HTTPS atau HTTP loopback diwajibkan. Tanpa konfigurasi skrip gagal secara eksplisit (exit 2), bukan mock. Mode `--manual <responses.json>` adalah transfer respons manual, tidak memanggil provider.

World Studio dan Quest Studio tidak memodifikasi raw world source. Save V1/V2 menyimpan state dan event baru; engine lama tidak mendukung replay perintah baru. Cadangkan sebelum opt-in. Penggunaan perangkat low-spec, seluruh suite, native host, dan model melalui API memerlukan verifikasi terpisah. Lihat laporan rilis untuk hasil aktual.
