# Jianghu Engine 0.42.0-alpha.1 — Creator Tools dan cheat

Versi ini menambahkan alat edit yang dapat dipakai pemain dan agent di dalam campaign. Anda bisa memberi item, mengubah jumlah uang, memulihkan atau menghidupkan kembali karakter, serta membuat equipment sendiri. Hasil edit masuk ke save dan event history seperti tindakan permainan lainnya.

**Tidak ada label save “rusak” atau hukuman karena memakai cheat.** Angka dan referensi tetap diperiksa agar inventory, equipment, save, dan replay konsisten. Progress yang benar-benar diperoleh tetap dapat dibedakan dari edit kreatif.

## Mulai menggunakan

Pasang `JIANGHU_ENGINE_MAIN_EXTENSION_0.42.0-alpha.1.zip`, muat ulang host, buka panel Jianghu, lalu buka **Creator Tools · items & cheats**. Gunakan karakter yang sudah dibuat atau campaign yang sudah memiliki source profile. Alur pemula tetap **White Jade Initiate → Your adventure → The First Lesson**.

Manual editing langsung tersedia. Tidak perlu membeli akses, memajukan waktu, atau menyalakan seluruh modul RPG. Willpower dan efek kapasitas/stat equipment mengikuti modul RPG yang digunakan campaign; aktifkan **RPG progression** untuk rangkaian efek RPG lengkap.

## Item dan uang

Pilih item dari daftar katalog atau item custom. Pencarian menerima sebagian nama. Pilih operasi yang sesuai:

| Operasi | Contoh jika sekarang memiliki 3 item |
|---|---|
| Add 5 | Menjadi 8 |
| Remove 2 | Menjadi 1 |
| Set 10 | Menjadi 10 |
| Set 0 | Item dihapus dari inventory |

Item yang sedang dipakai akan dilepas otomatis jika jumlahnya menjadi nol. Mengubah jumlah tidak membuat salinan equipment yang dipakai di beberapa slot sekaligus.

Spirit Stones dan copper mempunyai kontrol Add, Remove, dan Set yang sama. Nilai bukan dibatasi oleh batas transaksi toko biasa. Sistem menerima bilangan bulat yang aman untuk perhitungan JavaScript, sampai `9.007.199.254.740.991`, selama hasil operasi tetap valid. Mengurangi uang atau barang melebihi jumlah yang dimiliki ditolak tanpa menyimpan sebagian perubahan.

**Spirit Stones di wallet** berbeda dari item fisik bernama **Spirit Stones**. Untuk langsung membayar biaya belajar, perjalanan, dan kultivasi, edit wallet. Item fisik yang diberikan melalui Creator juga bisa digunakan melalui mekanisme penukaran source yang sudah tersedia; riwayat penukarannya tetap diverifikasi.

Item katalog yang diberikan memiliki perilaku mekanis yang memang sudah diimplementasikan untuk item tersebut. Menambah item dengan deskripsi panjang tidak otomatis mengubah seluruh deskripsinya menjadi efek permainan.

## Resource dan revive

Kontrol resource menyediakan Add, Remove, Set, dan Refill untuk HP, Qi, Willpower, dan meridian integrity. Willpower muncul ketika RPG progression aktif.

- **Set HP 0** dapat membuat karakter tidak berdaya/mati sesuai state permainan.
- Pilih **Fill to maximum** untuk HP atau tekan **Restore everything / revive** untuk menghidupkan kembali PC.
- **Restore everything / revive** mengisi HP, Qi, Willpower yang tersedia, dan meridian integrity hingga kapasitas saat ini.
- Pengisian tidak menaikkan kapasitas maksimum. Untuk kapasitas lebih besar, gunakan equipment custom dengan bonus resource dan aktifkan RPG progression.
- Kapasitas Qi seorang mortal tetap mengikuti status mortalnya. Edit resource tidak membuat riwayat awakening palsu.

Perintah Creator tidak memajukan tick dunia. Edit biasa juga tidak memotong seclusion secara mendadak. Jika Anda sendiri mengatur HP menjadi nol atau Willpower ke tingkat yang tidak dapat mempertahankan seclusion, sesi tersebut ditutup tanpa tambahan penalti yang tidak diminta.

Restore adalah pemulihan resource dan revive. Efek ability yang masih aktif tetap mengikuti aturan dan durasinya sendiri; tidak ada klaim bahwa semua status atau kutukan dalam deskripsi source sudah mempunyai implementasi cure.

## Membuat dan mengubah equipment custom

Buka bagian item custom, isi nama, deskripsi, slot opsional, jumlah, dan bonus. Nama baru dapat menggunakan bahasa Indonesia atau emoji. Nama item canonical tidak ditimpa; gunakan nama baru untuk versi buatan Anda. Item custom yang sudah tersimpan dapat dimuat kembali ke editor dan diubah.

Contoh yang praktis:

| Isian | Nilai |
|---|---|
| Name | Pedang Pengembara |
| Description | Hadiah untuk petualangan santai. |
| Slot | weapon |
| Quantity | 1 |
| Bonus pertama | skill → Sword Art → 25 |
| Bonus kedua | stat → damage → 40 |
| Bonus ketiga | resource → Qi → 100 |

Simpan item, lalu pilih **Equip**. Dengan RPG progression aktif, bonus yang didukung memengaruhi profil, persyaratan ability, kapasitas resource, dan perhitungan combat. Bonus skill Sword Art juga memungkinkan weapon custom dikenali oleh jalur sword discipline yang relevan. Menambah kapasitas tidak langsung mengisi resource baru; tekan Restore bila itu yang Anda inginkan.

Tipe bonus yang tersedia:

| Tipe | Pengaruh |
|---|---|
| attribute | Atribut seperti body, agility, endurance, spirit, comprehension, presence |
| skill | Bonus terhadap skill source yang dipilih |
| resource | Kapasitas Vitality, Qi, atau Willpower |
| stat | Damage fisik atau armor |

Bonus attribute, skill, dan resource dapat negatif untuk membuat equipment dengan kekurangan. Damage dan armor mengikuti nilai nonnegatif. Modifier combat dari atribut tetap mengikuti rumus RPG; angka atribut yang besar tidak menghapus semua batas rumus atau aturan perbedaan realm.

Satu campaign mendukung sampai **256 definisi custom**, nama **80 karakter**, deskripsi **2.000 karakter**, dan **32 bonus berbeda** per item. Angka harus berupa integer aman. Kombinasi equipment yang akan melampaui batas aritmetika atau batas kapasitas/stat RPG ditolak sebelum commit. Item yang belum dipakai dapat disimpan, kemudian diperbaiki jika kombinasinya belum valid.

Batas panjang mengikuti unit UTF-16 pada input JavaScript; beberapa emoji menggunakan dua unit, sehingga 80 unit tidak selalu berarti 80 simbol yang terlihat.

Mengganti slot item custom yang sedang dipakai akan melepasnya dari slot lama. Melepas equipment yang memberi kapasitas resource menurunkan kapasitas dan menyesuaikan resource saat ini agar tidak melebihi maksimum baru.

Deskripsi item adalah teks milik pemain. Deskripsi tidak menjalankan JavaScript, mengeksekusi macro host, menambah quest, atau membangkitkan efek yang belum dibuat di engine.

## Membiarkan agent membantu

Buka **Ask the agent to edit**, pilih mode pada **Agent editing**, lalu klik **Save agent preference**:

| Mode | Perilaku |
|---|---|
| Off | Alat manual tetap dapat dipakai; agent tidak dapat melakukan edit Creator. |
| Review | Permintaan Creator menghasilkan pratinjau. Klik Confirm di panel Action review untuk menyimpannya. |
| Auto — pilih Apply requested edits · one click | Tombol Apply creator request memvalidasi dan menyimpan satu edit yang Anda minta tanpa klik Confirm kedua. |

Hanya pemain yang dapat mengubah mode. Agent tidak dapat menyalakan Auto sendiri lewat JSON atau teks prompt. Pengaturan disimpan bersama campaign dan dapat diubah kembali kapan saja.

**Tombol lama yang bernama Review atau dry-run selalu tetap pratinjau**, termasuk ketika Auto aktif. Auto berlaku pada tombol permintaan Creator yang jelas bertuliskan Apply.

Permintaan berikut dikenali secara lokal, sehingga tidak memerlukan panggilan model:

```text
tambah item Healing Qi Pill x10
tambah 1000 Spirit Stones
atur copper menjadi 500
set hp 0
isi penuh qi
pulihkan karakter
buat item Batu Kenangan x2
```

Padanan Inggris seperti `add item Healing Qi Pill x10`, `add 1000 Spirit Stones`, `set hp 0`, dan `restore character` juga didukung. Gunakan satu edit per permintaan.

Permintaan yang lebih bebas memakai model yang sudah dipilih di host. Contoh: “Buat satu Lucky Wanderer Sword di slot weapon dengan bonus Sword Art 10.” Ketepatan interpretasi tetap bergantung pada model; Anda bisa memakai Review untuk melihat hasil sebelum diterapkan. Engine memeriksa hasil JSON model melalui schema dan reducer yang sama dengan editor manual.

Natural-language input dibatasi 600 karakter untuk prompt yang ringkas. JSON Creator lengkap dapat sampai 16.384 karakter, termasuk definisi item dengan deskripsi panjang dan 32 bonus.

Contoh JSON yang dapat dipaste:

```json
{
  "version": 4,
  "action": {
    "kind": "CREATOR_DEFINE_ITEM",
    "payload": {
      "itemId": "Pedang Pengembara",
      "description": "Hadiah untuk petualangan santai.",
      "slot": "weapon",
      "bonuses": [
        {"type": "skill", "variable": "Sword Art", "value": 25},
        {"type": "stat", "variable": "damage", "value": 40},
        {"type": "resource", "variable": "Qi", "value": 100}
      ],
      "quantity": 1
    }
  }
}
```

Creator Auto tidak membaca seluruh chat lalu mengubah save secara diam-diam. Jalur ini berjalan saat Anda menekan tombol permintaan. Jika input berubah, request dibatalkan, host mulai generation lain, atau chat berganti, jawaban terlambat tidak boleh menyimpan edit ke campaign lama maupun campaign lain.

## Save, import, replay, dan upgrade

Edit manual dan agent menghasilkan event dengan perintah serta payload yang dapat dieksekusi ulang. Inventory memakai penyesuaian agregat yang ringkas, sementara seluruh event tetap ada dalam history. Karena itu item yang diberikan, kemudian dikonsumsi, dipakai crafting, ditukar, atau dilepas tetap dapat direkonstruksi.

Export dan import V1/V2 tetap digunakan. Fork membawa state, definisi custom, dan pengaturan campaign pada titik fork. Duplikasi pengiriman command tidak memberi hadiah dua kali. Event yang diubah secara manual dan di-hash ulang tetap harus lolos semantic replay.

Simpan export sebelum upgrade jika Anda ingin dapat kembali ke engine lama. Versi lama tidak memahami perintah Creator yang baru. Mengubah field mentah dalam file save berbeda dari memakai Creator Tools: edit melalui perintah menjaga rantai event tetap valid.

## Cakupan versi ini

Creator Tools menambah kebebasan bermain dan authoring pada sistem RPG yang sudah ada. Versi ini tetap **alpha**. Seluruh 94 origin dapat digunakan melalui jalur pembuatan karakter yang tersedia; itu tidak berarti 94 cerita sudah mempunyai campaign mekanis lengkap. Katalog 632 ability, 188 quest, dan efek naratif lain juga tetap perlu dibaca bersama audit implementasi.

Paket extension tidak memuat model, aplikasi host, atau private lore mentah. Source package memuat bahan pengembangan milik pemilik proyek. Laporan rilis mencantumkan hasil tes sebenarnya, lingkungan Linux yang diuji, serta hal yang belum diverifikasi pada perangkat fisik lain.
