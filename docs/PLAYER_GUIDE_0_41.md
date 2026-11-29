# Panduan bermain Jianghu Engine 0.41.0-alpha.1

Panduan ini mengikuti tombol dan aturan yang benar-benar dijalankan engine. Angka biaya adalah biaya sebelum pemulihan waktu; bila pemulihan alami aktif, perubahan bersih pada HUD bisa lebih kecil. Satu **tick** adalah satuan waktu game, bukan detik nyata.

## 1. Mulai dari karakter yang sesuai

Buka tombol **江**, lalu **Create a character · choose your story**. Isi nama, pilih cerita, periksa lokasi/area/realm, traits, tiga skill awal dan atribut. Setiap atribut mulai 8; bagikan tepat 28 poin tambahan, maksimal 16 per atribut. Baca preview, lalu **Create character**.

| Tujuan bermain | Pilihan yang praktis |
| --- | --- |
| Mempelajari alur dasar | **White Jade Initiate**, lalu **Your adventure · next steps**. |
| Memulai sebagai manusia biasa dan awakening | **Turned Away at the Gate**; pilih Qi Circulation, Meditation dan Commerce. Broken Spirit Root yang diwajibkan cerita tetap dipertahankan. |
| Memulai hidup mortal di luar akademi | **An Ordinary Morning** atau **The Ferryman's Helper**. Gunakan Public-world navigator untuk mencapai kota, pekerjaan dan akademi. |
| Mencoba kultivasi dari realm tinggi | **The Verdict Tree** untuk Earth Immortal; **One Question, Prepared** untuk Heaven Immortal. Baca bagian asal tingkat tinggi dan batas ekonomi di bawah. |

**23 pilihan lama** mempertahankan aturan pembuatan versi lama; aktifkan RPG melalui tombol sesudah karakter dibuat. **71 pilihan tambahan** memakai pembuatan V2 dan secara eksplisit mengaktifkan RPG sejak awal. Seluruh **94 opening** sudah memiliki pembuatan karakter mekanis, tetapi ini tidak berarti seluruh alur quest cerita telah selesai diadaptasi.

Untuk opening V2, area tunggal mengikuti sumber. Jika sumber tidak memilih area tetapi lokasinya mempunyai beberapa area, Anda harus memilih salah satunya. Lokasi sederhana tanpa subarea menampilkan lokasi utuh. **Three Shadows at Dusk** menyediakan pilihan Earth Immortal, Celestial Foundation atau Saint Transformation.

Atribut dan sumber daya berasal dari traits yang benar-benar dipilih. Barang cerita, trait dan skill awal diberikan sesuai sumber; Spirit Stones masuk ke wallet. Belajar skill setelah permainan dimulai tidak mengulang hadiah barang atau uang awal. Misalnya, memilih **Commerce saat pembuatan** mempunyai grant sumber 200 Spirit Stones; membelinya sebagai pelajaran nanti tidak memberikan 200 stones itu.

### Save lama

Gunakan **Import save** untuk melanjutkan save lama. Buka **RPG actions → Source Systems · main campaign RPG**. Bila profil lama belum memiliki atribut dan character progression, selesaikan alokasi atribut lalu **Enable character progression**. Setelah itu buka **RPG progression & journeys → Enable RPG progression**.

Mengaktifkan RPG mengambil satu tick, menetapkan Willpower awal 40, dan menyelaraskan kapasitas berdasarkan traits saat ini. HP/Qi yang sedang terisi dipertahankan sejauh kapasitas mengizinkan. Sistem tambahan—kurikulum, efek ability, pemulihan alami, perjalanan dunia dan jaringan NPC—diaktifkan melalui tombol masing-masing. Membuka panel atau menekan Refresh tidak menjalankan giliran.

## 2. Alur pemula: The First Lesson

Pada **White Jade Initiate**, gunakan kartu **The First Lesson** di **Your adventure**:

1. Ikuti tombol rute menuju **White Jade Academy / Lecture Hall**, lalu temui **Headmaster Liang**.
2. Tekan **Accept the lesson**; waktunya satu tick.
3. Tekan **Study qi circulation**; gratis, delapan tick, memberikan satu sesi latihan. Bila belum mengenal Qi Circulation, pelajaran ini membukanya.
4. Ikuti petunjuk menuju **Disciple Yeon-Ah** di **Meditation Gardens**, temui dia, lalu lakukan latihan tanding delapan tick.
5. Kembali kepada Liang, isi **Your Dao**, lalu **Declare my Dao** untuk menyelesaikan bab.

Tanding terkendali ini menjaga HP minimal 1 dan tidak melukai NPC. Survival Jade sudah diberikan saat pembuatan; penyelesaian bab tidak menggandakan barang itu. Nama Dao dicatat sebagai pilihan karakter dan tidak otomatis menciptakan kemampuan baru.

Untuk latihan aman, gunakan kartu **Controlled sparring**. Tombol **Sword attack** atau **NPC attacks player** adalah pertarungan sungguhan dan dapat membunuh.

## 3. Uang, skill dan pertumbuhan

### Mendapat Spirit Stones tanpa Qi

Di **Your adventure → Earn Spirit Stones**, aktifkan **Enable living world**. Pergi ke **Amber Brew Village / Market Square**, temui **Ferry Captain Yoon** ketika hadir, lalu ikuti tiga tombol pekerjaan:

| Langkah Market day labor | Waktu | Hasil/biaya |
| --- | ---: | --- |
| Accept job | 1 tick | Menerima pekerjaan. |
| Do the work | 12 tick | 0 Qi. |
| Collect stones | 1 tick | +4 Spirit Stones. |

Ada jeda 32 tick sesudah pembayaran sebelum menerima shift berikutnya. Tombol tunggu menampilkan sisa waktunya. **All local jobs** juga menyediakan pekerjaan lain dengan syarat berbeda; hadiah baru masuk setelah diklaim kepada pemberi kerja yang hadir.

### Pekerjaan yang tersedia di setiap dunia

Untuk karakter di luar Mortal Realm atau yang ingin pekerjaan tanpa modal, buka **RPG progression & journeys**. Aktifkan **Enable public-world expeditions**, **Enable expanded public NPC network**, lalu kartu **World work and wages → Enable World work · no fee · 0 ticks**. Pilih **Work request** yang berada di dunia Anda:

| Dunia | Pekerjaan dan pemberi kerja | Lokasi asal NPC |
| --- | --- | --- |
| Mortal Realm | Brew-house service shift — **Brew Sister Yoon** | Amber Brew Village / Brew House |
| Earth Realm | Dockside service shift — **Dockmaster Pil-Du** | Stillwater Port / Reflection Dock |
| Heaven Realm | Market service shift — **Godfall Merchant Chae** | The Godfall Market / Market Floor |

Ikuti tombol rute, lalu **Meet [issuer]**. NPC dapat mengikuti rutinitasnya; tombol mengarahkan Anda ke area tempat dia hadir sekarang. Tekan **Accept work**, pilih **Work 32 ticks · earn 4 stones** atau **Work 128 ticks · earn 16 stones**, kemudian temui pemberi kerja dan tekan **Collect [amount] stones**. Accept dan collect masing-masing nol tick. Shift tidak memerlukan Qi, bahan atau deposit; uang masuk saat collect, sekali untuk shift itu. Setelah dibayar, pekerjaan dapat diterima lagi. Upah tidak memberikan XP, kekuatan, persetujuan sekte atau penyelesaian quest.

**Contoh dari wallet 0:** Array Breaker di Earth atau The Grader's Eye di Heaven. Selesaikan satu siklus 128 tick dan satu siklus 32 tick: total upah 20 stones, cukup untuk belajar Meditation yang belum dipilih pada kedua default tersebut. Alur perjalanan, pertemuan, kerja, pembayaran, pembelian pelajaran dan pengulangan pekerjaan sudah diuji dari pembuatan karakter asli. Identitas dan lokasi NPC berasal dari sumber; kontrak kerja serta tarif ini adalah aturan lokal engine yang dinyatakan eksplisit.

### Belajar dan berlatih adalah dua langkah

- **Your adventure → Learn a skill** membuka salah satu dari 58 skill dasar/lanjutan yang sudah didukung: biaya 20 stones, waktu 16 tick, earned level awal 0.
- **RPG actions → Practice skill → Practice selected skill** melatih skill yang sudah dikenal: delapan tick dan 50 skill XP per sesi. Kelompok 58 ini tidak memakai Qi atau uang untuk sesi latihan.
- **RPG progression & journeys → Enable additional skill curriculum** membuka kelompok 30 skill tambahan. Study tetap 20 stones/16 tick; latihan delapan tick/50 XP. Latihan bertipe internal dalam kelompok tambahan memakai 5 Qi, sehingga mortal dengan Qi 0 belum bisa menjalankannya.

Total ada **88 skill yang dapat dilatih**. **Luck** tetap innate. Membuka akses sebuah skill tidak otomatis mengimplementasikan seluruh kekuatan yang diceritakan dalam deskripsinya.

Dari earned level 0, **dua sesi** mencapai level 1 dan **tiga sesi total** mencapai level 2. Bonus trait/equipment dapat membuat angka efektif pada profil lebih tinggi; syarat kultivasi tertentu tetap meminta level yang diperoleh dari latihan.

Level skill yang diperoleh menghasilkan character XP. Character level memberi satu ability point setiap dua level, dua attribute point setiap tiga level, dan satu trait point setiap sepuluh level. Pilih teknik di **Learnable technique → Learn for 1 ability point**; pilih salah satu dari 20 progression traits di **Willpower, growth and traits**. Trait atau equipment yang menambah kapasitas tidak mengisi ulang sumber dayanya secara gratis.

## 4. Awakening mortal yang benar-benar tersedia

Untuk jalur yang langsung dapat diikuti, gunakan **Turned Away at the Gate** dengan Qi Circulation, Meditation dan Commerce. Pada opening ini Anda sudah berada di akademi dan memiliki Broken Spirit Root. Aktifkan **Enable RPG progression**.

1. Latih **Qi Circulation dua kali** dan **Meditation dua kali**: keduanya earned level 1. Latihan dasar ini tetap dapat dilakukan ketika Qi 0.
2. Temui **Headmaster Liang** di **White Jade Academy / Lecture Hall**. Kartu **Mortal awakening** menyediakan rute dan tombol pertemuan.
3. Pastikan HP minimal setengah maksimum, meridian minimal 70, dan wallet minimal 20 stones. Tekan **Consult Liang · 20 stones · 8 ticks**.
4. Latih masing-masing skill satu kali lagi sehingga keduanya earned level 2. Pastikan Willpower minimal 30, kesehatan tetap memenuhi syarat, dan Liang hadir di area yang sama.
5. Tekan **Awaken · 30 Willpower · 16 ticks**.

Awakening berhasil secara deterministik setelah seluruh syarat terpenuhi: realm menjadi **Qi Condensation**, Qi awal 20, meridian berkurang 10, cultivation progress kembali 0. Root asli tetap ada; ini tidak menggantinya dengan root superior. Pemulihan selama tindakan tidak mengisi Qi secara retroaktif dari kapasitas mortal yang sebelumnya 0.

Jalur mentor ini mendukung **Broken Spirit Root, Mortal Spirit Root dan Withered Spirit Root**. Enam opening mortal lama serta dua opening ordinary V2 memakai Broken Spirit Root yang diwajibkan. **Imperial Vanguard** dan **Siege Engineer** secara default menyarankan Mortal Spirit Root. Build mortal khusus tanpa root atau dengan root lain belum memiliki prosedur root-change/unsealing yang bisa menjamin awakening.

## 5. Memulihkan HP, Qi, Willpower dan meridian

Buka **Recovery and Spirit Stones → Enable natural recovery**. Pengaktifan ini membutuhkan RPG, memakai nol tick dan tidak langsung menyembuhkan.

| Sumber daya | Pemulihan normal per tick saat hidup | Cara tambahan |
| --- | ---: | --- |
| HP/Vitality | 1 jika natural recovery aktif | Full rest; ability penyembuhan yang sudah dipelajari; pil yang didukung. |
| Qi | 10 jika natural recovery aktif | Meditate; consume stone; full rest. |
| Willpower | 4 dari RPG | Rest biasa memberi 8 per tick; full rest mengembalikan sampai kapasitas. |
| Meridian | Tidak pulih dari waktu biasa | Recover safely atau efek ability meridian yang dipetakan. |

**Meditate** memakai satu tick, memulihkan hingga 10 Qi dan menambah cultivation progress 5. Mortal tetap mempunyai maksimum Qi 0. Dengan natural recovery aktif, pemulihan waktu setelah meditasi dapat memberi tambahan Qi, tetap dibatasi kapasitas.

**Consume 1 stone** memakai satu stones dan satu tick: hingga 30 Qi, lalu pemulihan waktu biasa. **Full rest** berlangsung 16 tick di shelter yang terdaftar dan mengembalikan HP/Qi/Willpower sampai kapasitas. Full rest tidak memperbaiki meridian. Kartu **Your adventure → Recover safely** memberi pemulihan dasar hingga 20 HP dan 10 meridian selama 16 tick, gratis, di area istirahat yang sesuai.

Contoh shelter: **Amber Brew Village / cottage** dan **White Jade Academy / Meditation Gardens**. Sepuluh shelter yang saat ini dipetakan berada di Mortal Realm. Karakter Earth/Heaven tetap dapat memakai pemulihan alami di tempatnya dan teknik pemulihan yang dipelajari.

Qi seal dapat menolak penggunaan atau pemulihan Qi; efek itu tidak dapat dilewati dengan meditasi atau stone. Kematian tidak dipulihkan oleh menunggu atau tidur. Save dapat diekspor melalui **Export save**, dan mekanik pemulihan tidak mengubah sejarah kejadian yang sudah tersimpan.

## 6. Dari Qi Condensation sampai Dao Seeking

Untuk breakthrough pertama ke **Foundation Establishment**, siapkan **Qi minimal 80, cultivation progress 100, meridian 70, dan satu starter spirit pill**. Beli pil di **Your adventure → Prepare a breakthrough** seharga **100 stones**. Ini berbeda dari source recovery pills.

Tekan **Breakthrough** di **Manual RPG actions**. Tindakan memakai 60 Qi, satu pil dan satu tick; d20 minimal 11 berhasil. Kegagalan tetap menghabiskan biaya serta mengurangi 15 HP dan 10 meridian. Dengan RPG aktif, keberhasilan major breakthrough memulihkan HP/Qi/Willpower sampai kapasitas realm baru.

Sesudah Foundation, buka **RPG actions → Mortal cultivation → Enable mortal substages**. Urutannya **Foundation Establishment → Core Formation → Nascent Soul → Spirit Severing → Dao Seeking**, masing-masing Early, Mid, Late, Peak.

- Semua advancement membutuhkan progress 100, Qi minimal 80 dan meridian minimal 70.
- Minor advancement memakai 40 Qi/satu tick dan tidak melempar d20.
- Major advancement memakai 60 Qi/satu pil/satu tick; d20 minimal 11. Cedera kegagalannya sama dengan breakthrough pertama.
- Latih Qi Circulation sesuai kebutuhan pada panel. Foundation Early→Mid memerlukan earned level 2; major berikutnya ke Core memerlukan 5, lalu ke Nascent 9, Spirit 13, Dao 17. Penyelesaian Dao Peak memerlukan 20.

Opening V2 yang sudah Foundation–Dao langsung memiliki anchor Early untuk realm asalnya. Anda tetap perlu memperoleh level skill dan progress untuk langkah berikutnya; engine tidak mengarang pengalaman sebelum cerita dimulai.

## 7. Kultivasi immortal dan opening tingkat tinggi

Dari **Dao Seeking Peak**, aktifkan **Immortal cultivation**. Urutannya **Earth Immortal → Celestial Foundation → Saint Transformation → Heaven Immortal → Ascendant → True Immortal**, masing-masing empat substage. Membuka sistem tidak memberikan realm atau teleport.

Semua langkah membutuhkan progress 100. Minor memerlukan Qi 80, Willpower 10, meridian 70; biayanya 40 Qi, 10 Willpower dan satu tick. Major memerlukan Qi 100, Willpower 30, meridian 90; biayanya 80 Qi, 30 Willpower, satu tick dan fee berikut:

| Major menuju | Fee stones | Earned Qi Circulation | Earned Meditation |
| --- | ---: | ---: | ---: |
| Earth Immortal | 100 | 22 | 10 |
| Celestial Foundation | 200 | 30 | 13 |
| Saint Transformation | 300 | 38 | 16 |
| Heaven Immortal | 400 | 46 | 19 |
| Ascendant | 500 | 54 | 22 |
| True Immortal | 600 | 62 | 25 |

Major berhasil pada d20 minimal 12. Kegagalan tetap menghabiskan seluruh biaya, mengurangi 10% maximum HP (dibulatkan turun, minimal 1) dan 10 meridian. Minor mempunyai syarat skill yang meningkat di setiap substage; angka persisnya ditampilkan pada kartu sebelum tindakan.

**Contoh yang telah diuji dari genesis V2:** The Verdict Tree, Earth Early, dengan Qi Circulation/Meditation/Commerce. Latih Qi Circulation sampai 30 dan Meditation sampai 13. Pelajari **Qi Circulation - Emergency Meridian Reset** melalui Learnable technique; syaratnya Qi Circulation efektif 3 dan satu ability point. Pilih teknik yang sudah dipelajari lalu **Cast selected combat ability**: biaya 3 Qi, satu tick, pemulihan hingga 4 meridian, cooldown tiga tick. Teknik ini dapat memperbaiki meridian di Earth tanpa shelter Mortal. Isi progress, lakukan tiga minor ke Earth Peak, lalu siapkan major menuju Celestial Foundation. Skenario nyata gagal, memperbaiki meridian, mencoba lagi dan berhasil telah diuji beserta save/replay/import.

**Rencanakan biaya akhir:** Three Shadows at Dusk asal Earth memberi 1.500 stones, sedangkan fee major minimum sampai True Immortal adalah 2.000, belum termasuk belajar dan kegagalan. Gunakan **World work and wages** di Stillwater Port untuk menambah dana. Sebanyak 32 siklus kerja 128 tick memberikan 512 stones, sehingga wallet menjadi 2.012; jalur nyata ini telah diuji tanpa mengubah state secara manual. Pekerjaan tetap dapat diulang untuk biaya pelajaran dan percobaan gagal. The Verdict Tree memberi 2.000 dan One Question, Prepared 5.000 sebelum grant skill/trait pilihan; modal awal tetap perlu dikelola. Tidak ada uang tambahan otomatis atau hadiah quest rekaan untuk menutup kekurangan.

## 8. Seclusion: gunakan depth dengan sengaja

Di **Seclusion and meditation depth**, pilih gua yang mempunyai rute dari dunia Anda dan pergi ke chamber tepatnya. Terdapat delapan chamber terdaftar, dengan tujuh yang saat ini dapat dicapai lewat peta publik: lima di Mortal, satu di Earth dan satu di Heaven. Contoh rute yang tersedia adalah **Stillwind Seclusion Cave / meditation-chamber** di Mortal, **Celestial Stillness Cave / constellation-chamber** di Earth, dan **Dreamroot Seclusion / lucid-chamber** di Heaven. Satu chamber terdaftar belum mempunyai rute publik. Perlu cultivator dengan kapasitas Qi positif, Meditation earned level 1, Willpower di atas 8 dan tidak dalam konflik efek yang menghalangi.

| Depth tujuan | Biaya Willpower | Efek lokal yang diberikan |
| --- | ---: | --- |
| 1, Enter seclusion | 0 | Hingga +5 Qi. |
| 2 | 5 | Hingga +10 Qi dan +2 meridian. |
| 3 | 12 | Hingga +15 Qi. |
| 4 | 18 | Hingga +20 Qi; tekanan 6 WP/tick. |
| 5 | 25 | Hingga +25 Qi dan +20 cultivation progress. |

Setiap tombol enter/advance/hold/emerge memakai satu tick. Untuk naik ke depth N, butuh Meditation earned level minimal N−1. Jika kurang, percobaan **falter**, memakai 8 WP tanpa kenaikan depth. Depth 5 mensyaratkan sisa WP **lebih dari 20 setelah membayar 25**, sebelum pemulihan.

Pada depth 4, tekanan 6 dan pemulihan 4 menghasilkan pengurangan bersih 2 WP/tick. Pada depth 3 ke atas, WP 8 atau kurang menyebabkan deviation: keluar dari seclusion, kehilangan hingga 20 Qi dan 10% maximum HP. Menunggu lama tidak melewati batas bahaya ini secara gratis.

Gunakan **Emerge** untuk keluar sengaja dan memulihkan hingga 10 WP sebelum pemulihan tick. Berjalan, mengubah equipment atau tindakan fisik lain menginterupsi sesi dan mengurangi hingga 10 WP. Mengganti mode narasi atau mengaktifkan konfigurasi nol-tick yang didukung mempertahankan sesi. Meditate biasa tidak menaikkan depth.

## 9. Ability, perjalanan dan ruang narasi

**RPG actions** menampilkan ability yang sudah dipelajari dan tombol **Cast selected combat ability** untuk pemetaan lama. **RPG progression & journeys → Enable additional ability effects** membuka kartu teknik tambahan, dengan target, biaya, cooldown, efek dan batasnya. Serangan pada musuh membutuhkan **Enable realm-based combat power**. Target harus hidup dan berada di area lokal yang sama.

Sumber memuat 632 ability; 49 nama saat ini memiliki efek terbatas yang benar-benar dieksekusi, terdiri dari 17 pemetaan lama dan 32 tambahan. Persyaratan terstruktur dapat diperiksa untuk seluruh katalog. Tombol **Use ability cost/cooldown only** hanya menjalankan biaya/cooldown: jangan menganggapnya melakukan seluruh efek naratif. Gear memengaruhi bonus yang terstruktur ketika benar-benar dipakai; membuka atau menyegarkan panel tidak menambah bonus berkali-kali.

Untuk perjalanan lengkap, buka **Public-world navigator → Enable public-world expeditions**. Pilih tujuan dan area, lalu ikuti satu langkah rute per klik. Ada 346 lokasi publik dalam tiga peta dunia, dengan rute yang terhubung di dalam masing-masing dunia. Perjalanan ini gratis dalam stones tetapi menghabiskan tick. Naik cultivation realm tidak memindahkan karakter ke Earth/Heaven Realm. Aktifkan **Enable expanded public NPC network** untuk pertemuan publik di lokasi sederhana dan kapasitas kenalan lebih besar; NPC yang ditemui tidak otomatis menjadi companion tempur.

**Enable journey chapters** membuka delapan chapter dengan bukti tindakan nyata: dua chapter terverifikasi dan enam tahap persiapan. Quest lain tetap dapat menjadi bahan narasi atau catatan. Penyelesaian tujuan, hadiah, akses sekte, kekuatan Dao, kebangkitan setelah mati, dan party combat hanya berubah bila ada tindakan mekanis yang mendukungnya. AI dapat bercerita dan mengusulkan tindakan; panel biaya, gate dan hasil commit tetap menentukan keadaan game.

## Rujukan implementasi dan pengujian

Angka di panduan ini berasal dari modul source-systems/rpg-progression, training, skill-learning, skill-curriculum, cultivation, higher-cultivation, resource-recovery dan ability-catalog; world/first-lesson, contracts, world-work, rest-recovery, journey-quests dan world-exploration. Jalur konkret diuji dalam character-creation-e2, extended-character-creation-v2, rpg-progression-integration, origin-cultivation-v2, world-work-integration dan higher-cultivation-integration. Untuk rincian origin per cerita, lihat **EXTENDED_CHARACTER_CREATION_V2.md**; untuk scope efek, lihat **ABILITY_COVERAGE_V1.md**.
