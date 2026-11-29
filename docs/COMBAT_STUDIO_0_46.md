# Combat Studio (0.46.0-alpha.1)

## Pemakaian

1. Export save lama. Buka Creator Tools > World Studio dan aktifkan bila belum aktif.
2. Klik Enable realm combat hierarchy jika belum aktif. Ini bukan pemberian resource.
3. Isi ID slug unik, nama, deskripsi, efek, amount, Qi cost, dan cooldown, lalu Save custom technique. Definisi baru merupakan konten custom, bukan perubahan data sumber.
4. Pilih teknik. Untuk efek ofensif, pilih combat actor hidup di area yang sama. Tombol akan menolak jika target tidak tersedia, Qi tidak cukup, cooldown belum selesai, atau syarat combat tidak terpenuhi.
5. Use technique menghabiskan 1 tick. Serangan ini dapat membunuh target; gunakan sparring lama untuk latihan aman. NPC katalog dan NPC custom World Studio belum otomatis menjadi combat actor.

## Efek dan aturan lokal

| Effect | Mekanik |
|---|---|
| damage_physical | Roll d20; amount sebagai base damage, mastery, atribut/equipment RPG, armor, dan realm hierarchy diterapkan. |
| damage_qi | Seperti physical, tetapi menggunakan modifier damage Qi dan skill Qi Circulation. |
| drain_qi | Roll; mengurangi Qi target sampai nol, tidak menembus realm yang lebih tinggi. |
| damage_meridians | Roll; mengurangi integritas meridian sampai nol, tidak menembus realm lebih tinggi. |
| ward | Tanpa roll; self, menyerap maksimal amount pada satu hit damaging, empat tick. |
| weaken | Roll; target, hit/defense -amount (maksimum 12), empat tick. |

Empat efek recovery lama tetap tersedia. Semua combat effects baru memerlukan realm hierarchy. Teknik nonfisik combat juga memerlukan cultivator dan Qi yang tidak disegel. Biaya dibayar pada miss; jumlah penggunaan dan cooldown tercatat. `damage_physical` memakai Fist Technique untuk mastery realm; legacy basic_sword mastery tetap menjadi dasar roll (kebijakan adaptasi engine). Aturan gap mengikuti engine sebelumnya: dua atau lebih realm di bawah tidak menembus, satu di bawah tidak membunuh. Drain/weaken/meridian damage tidak diterapkan ke realm di atas. Ward dan weaken masing-masing satu slot per campaign, cast ulang mengganti slot; perubahan definisi tidak mengubah snapshot aktif. Efek habis setelah tick kedaluwarsa, kematian PC, atau kematian target. Ward hanya dipakai oleh damage melalui jalur combat defense, bukan semua environmental damage. Tidak ada loot, summon, multi-target, script, atau NPC autonomous combat tambahan.

## Agent

V4 `CREATOR_DEFINE_ABILITY` menggunakan schema lama dengan enam pilihan effect tambahan. Mode Off/Review/Auto tetap berlaku. V3 `STUDIO_CAST_TARGET` memakai payload `{abilityId,targetId}` saja. Hanya gameplay yang direview dan dikonfirmasi. Contoh: `gunakan jurus Cloud Fist pada Training Disciple` jika keduanya tersedia. Tidak ada target default tersembunyi dalam parser bahasa natural. Quest `custom_technique` menghitung penggunaan yang tercatat, termasuk miss; bukan objective kemenangan. Narator melihat ringkasan status read-only.

## Reproduksi

`npm run test:combat-studio`, `npm run test:combat-studio:stress`, `npm run test:combat-studio:browser`. Untuk differential, set `JIANGHU_BASELINE_045` ke package root 0.45 yang diekstrak, lalu `npm run verify:combat-studio:upgrade`. Untuk model live, konfigurasi `JIANGHU_AI_BASE_URL`, `JIANGHU_AI_MODEL`, opsional `JIANGHU_AI_API_KEY` (jangan simpan token di evidence). Tes offline, model manual, dan host native bukan bukti yang sama. Source mengandung lore privat.

Live endpoint runner: `node scripts/combat_studio_ai_acceptance.mjs` (requires configured provider; exits 2 if unavailable). For a manually transferred model response, first run `node scripts/combat_studio_ai_acceptance.mjs --prompts`, then `node scripts/combat_studio_ai_acceptance.mjs --manual <responses.json>`, where each case ID maps to a response string. Manual tests are not independent model certification.
