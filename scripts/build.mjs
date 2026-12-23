// Mirror guide EPG Open-EPG (.xml.gz per negara) ke GitHub Pages.
// Tanpa dependency: Node.js >= 20 (global fetch + node:zlib).
//
// Hasil (folder dist/):
//   files/<negara>.xml.gz  -> persis struktur Open-EPG, jadi DeMuvie cukup
//                             diarahkan lewat OPEN_EPG_BASE_URL
//   index.json             -> manifest (negara, ukuran, jumlah channel/acara)
//   index.html             -> halaman daftar file sederhana
//
// Kalau satu negara gagal diambil (setelah retry), build GAGAL dan deploy
// tidak jalan: file terakhir yang bagus tetap terpublish di Pages,
// tidak tertimpa hasil setengah jadi.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const UPSTREAM = (process.env.UPSTREAM_BASE || 'https://www.open-epg.com/files').replace(/\/+$/, '');
const OUT = process.env.OUT_DIR || 'dist';
const REPO = process.env.GITHUB_REPOSITORY || ''; // owner/repo, diisi Actions
const [owner, repo] = REPO.split('/');
const BASE_URL = (process.env.BASE_URL || (owner && repo ? `https://${owner.toLowerCase()}.github.io/${repo}` : '')).replace(/\/+$/, '');

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function normalizeCountries(input) {
  const list = Array.isArray(input) ? input : input?.countries;
  if (!Array.isArray(list)) throw new Error('config/countries.json harus array nama file negara');
  const countries = [...new Set(list.map((name) => String(name).trim().toLowerCase()).filter(Boolean))];
  for (const name of countries) {
    if (!/^[a-z0-9-]+$/.test(name)) {
      throw new Error(`Nama negara tidak valid: "${name}" (pakai nama file Open-EPG, mis. indonesia, unitedkingdom)`);
    }
  }
  if (countries.length === 0) throw new Error('config/countries.json kosong, isi minimal satu negara');
  return countries;
}

export function inspectGuide(buffer, country) {
  if (buffer.length < 2 || buffer[0] !== 0x1f || buffer[1] !== 0x8b) {
    throw new Error(`${country}: respons upstream bukan file gzip (.xml.gz)`);
  }
  let xml;
  try {
    xml = gunzipSync(buffer).toString('utf8');
  } catch {
    throw new Error(`${country}: file .xml.gz rusak, tidak bisa dibuka`);
  }
  if (!xml.includes('<tv') || !xml.includes('<channel')) {
    throw new Error(`${country}: isi file bukan guide XMLTV (tidak ada <tv>/<channel>)`);
  }
  return {
    channels: (xml.match(/<channel[\s>]/g) || []).length,
    programmes: (xml.match(/<programme[\s>]/g) || []).length,
    xml_bytes: Buffer.byteLength(xml),
  };
}

async function fetchGuide(country) {
  const url = `${UPSTREAM}/${country}.xml.gz`;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': 'demuvie-epg-mirror (GitHub Actions; once daily)' },
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      return { buffer, info: inspectGuide(buffer, country) };
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
  throw new Error(`Fetch ${url} gagal setelah 3x coba: ${lastError?.message || lastError}`);
}

async function main() {
  const countries = process.env.COUNTRIES
    ? normalizeCountries(process.env.COUNTRIES.split(','))
    : normalizeCountries(JSON.parse(await readFile(path.join(rootDir, 'config/countries.json'), 'utf8')));

  await rm(OUT, { recursive: true, force: true });
  await mkdir(path.join(OUT, 'files'), { recursive: true });

  const guides = [];
  for (const country of countries) {
    const { buffer, info } = await fetchGuide(country);
    await writeFile(path.join(OUT, 'files', `${country}.xml.gz`), buffer);
    guides.push({
      country,
      file: `files/${country}.xml.gz`,
      url: BASE_URL ? `${BASE_URL}/files/${country}.xml.gz` : `files/${country}.xml.gz`,
      bytes: buffer.length,
      ...info,
    });
    console.log(`${country}: ${info.channels} channel, ${info.programmes} acara, ${buffer.length} byte`);
  }

  const manifest = {
    name: 'DeMuvie EPG Mirror',
    version: '1.0.0',
    generated_at: new Date().toISOString(),
    base_url: BASE_URL || null,
    upstream: 'https://www.open-epg.com/app/guides.php',
    update_schedule: 'once daily (Open-EPG recommends fetching once per day)',
    guides,
  };
  await writeFile(path.join(OUT, 'index.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const rows = guides
    .map((g) => `<li><a href="${g.file}">${g.country}.xml.gz</a> — ${g.channels} channel, ${g.programmes} acara</li>`)
    .join('\n');
  await writeFile(path.join(OUT, 'index.html'), `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>DeMuvie EPG Mirror</title></head>
<body><h1>DeMuvie EPG Mirror</h1>
<p>Mirror guide Open-EPG, update otomatis 1x sehari. Manifest: <a href="index.json">index.json</a></p>
<ul>\n${rows}\n</ul></body></html>\n`);

  console.log(`Selesai: ${guides.length} negara -> ${OUT}/`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}
