# DeMuvie EPG Mirror (repo sendiri)

Mirror file guide EPG dari [Open-EPG](https://www.open-epg.com/app/guides.php)
ke GitHub Pages kamu sendiri, persis seperti repo IPTV kemarin: GitHub Actions
download file `.xml.gz` per negara dari Open-EPG, lalu publish ke Pages.
Project DeMuvie mengambil EPG dari GitHub kamu, bukan langsung ke Open-EPG.

Update otomatis **1x sehari** (19:10 UTC = 02:10 WIB). Bukan 6 jam seperti
IPTV, karena Open-EPG menganjurkan file-nya diambil sekali sehari dan isi
file-nya jadwal sampai 2 hari, jadi 1x sehari sudah cukup segar.

Negara default di `config/countries.json`: **indonesia, malaysia, singapore**.
Mau tambah negara: edit file itu, isi nama file Open-EPG-nya
(contoh `thailand`, `unitedkingdom`, `unitedstates` — tanpa spasi, huruf kecil),
commit, workflow jalan lagi sendiri. Jangan mirror semua 106 negara kalau
tidak dipakai: file-nya besar dan membebani Open-EPG percuma.

Kalau Open-EPG mati/gagal diambil, workflow gagal dan **file terakhir yang
bagus tetap terpublish** di Pages (tidak tertimpa hasil kosong/setengah).

## Hasil publish

Ganti `USERNAME` dengan username GitHub kamu, `epg` dengan nama repo:

- Manifest: `https://USERNAME.github.io/epg/index.json`
- File EPG Indonesia: `https://USERNAME.github.io/epg/files/indonesia.xml.gz`
- Daftar file: `https://USERNAME.github.io/epg/`

Struktur `files/<negara>.xml.gz` sengaja sama persis dengan Open-EPG,
jadi DeMuvie tinggal diarahkan base URL-nya (lihat langkah terakhir).

## Panduan step by step

### 1. Buat repo baru

1. Login GitHub → tombol **+** kanan atas → **New repository**.
2. **Repository name**: `epg` → pilih **Public** → **Create repository**.
   (Jangan centang README/gitignore/license, biar repo kosong bersih.)

### 2. Upload isi ZIP ini

1. Extract ZIP di komputer. Yang diupload **isi foldernya**, bukan ZIP-nya.
2. Di repo baru → **Add file** → **Upload files**.
3. Drag semua isi hasil extract: folder `.github`, `config`, `scripts`,
   `test`, dan file `README.md`, `package.json`, `.gitignore`.
   Kalau folder `.github` tidak kelihatan di Windows, aktifkan
   **View → Show → Hidden items** di File Explorer dulu.
4. Scroll bawah → **Commit changes**.

### 3. Aktifkan GitHub Pages

1. Tab **Settings** repo → menu kiri **Pages**.
2. Bagian **Build and deployment → Source** pilih **GitHub Actions**.
   (Ini Settings di dalam repo `epg`, bukan settings akun.)

### 4. Jalankan workflow pertama kali

1. Tab **Actions**. Kalau diminta mengaktifkan workflow, klik
   **I understand my workflows, go ahead and enable them**.
2. Klik **Update EPG Mirror** → **Run workflow** → **Run workflow** (hijau).
3. Tunggu sampai centang hijau (±1 menit).
4. Buka `https://USERNAME.github.io/epg/index.json`.
   Kalau manifest JSON muncul (ada daftar negara + jumlah channel/acara),
   mirror sudah live. Setelah ini update sendiri 1x sehari.

### 5. Sambungkan DeMuvie ke mirror ini

Di file `.env` project DeMuvie (sejajar `package.json`), tambah/ubah baris:

```env
OPEN_EPG_BASE_URL=https://USERNAME.github.io/epg/files
```

Lalu restart `npm run dev` dan hard refresh admin. Setelah itu channel
tanpa link jadwal manual mengambil EPG dari GitHub kamu. Catatan:

- Prioritas sumber tidak berubah: **link manual admin > guide MNC hasil
  Import IPTV > Open-EPG (sekarang lewat mirror)**. Channel yang link
  manualnya masih terisi (mis. ANTV `an.tv/en/schedule`) tetap pakai link
  itu; kosongkan lewat **Edit Sumber** di Live TV > Jadwal / EPG kalau mau
  pindah ke mirror, lalu klik **Grab Now**.
- Negara channel harus ada di `config/countries.json` repo ini. Channel
  negara lain yang belum dimirror akan gagal grab sampai negaranya
  ditambahkan ke config (langkah di atas).
- Kalau suatu saat mirror mau dimatikan: hapus baris `OPEN_EPG_BASE_URL`
  dari `.env`, restart, DeMuvie balik mengambil langsung ke Open-EPG.

## Tes lokal (opsional)

Butuh Node.js >= 20:

```bash
npm test       # unit test validasi guide
npm run build  # download Open-EPG, hasil di folder dist/
```

## Catatan

Data jadwal milik Open-EPG dan penyedia guide asalnya; repo ini hanya
mirror untuk kebutuhan DeMuvie sendiri. Script builder bebas dipakai.
