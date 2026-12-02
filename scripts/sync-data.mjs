/**
 * Mengambil data terbaru dari API resmi SSCASN BKN (/portal/api/event + /portal/api/spf/:event_id),
 * mengompresi/deduplikasi persyaratan, dan menyimpannya ke public/data/spf-compact.json
 * hanya jika isi data berubah.
 *
 * Penggunaan:
 *   npm run sync
 *   node scripts/sync-data.mjs --force
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const OUTPUT_PATH = path.join(ROOT_DIR, "public", "data", "spf-compact.json");
const BASE_API = "https://api-rekrutmen.bkn.go.id";

const HEADERS = {
  Origin: "https://sscasn.bkn.go.id",
  Referer: "https://sscasn.bkn.go.id/",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const forceWrite = process.argv.includes("--force");

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} (${url})`);
  }
  const json = await res.json();
  if (json.error !== false || !Array.isArray(json.data)) {
    throw new Error(`Respon API tidak valid (${url}): ${json.message || "unknown"}`);
  }
  return json.data;
}

function compactBknData(rawRows) {
  const syaratMap = {};

  const rows = rawRows.map((r) => {
    const sy = [];
    for (const p of r.persyaratan ?? []) {
      if (p?.id) {
        if (!syaratMap[p.id]) {
          syaratMap[p.id] = p.nama ?? "";
        }
        sy.push(p.id);
      }
    }

    return {
      i: r.instansi ?? "",
      jp: r.jenis_pengadaan ?? "",
      jf: r.jenis_formasi ?? "",
      ev: r.nama_event ?? "",
      kj: r.jabatan_kode ?? "",
      j: r.nama_jabatan ?? "",
      l: r.lokasi_formasi ?? "",
      gp: r.group_pendidikan ?? "",
      np: r.nama_pendidikan ?? "",
      q: r.jumlah ?? 0,
      u1: r.usia_min ?? null,
      u2: r.usia_max ?? null,
      g1: r.penghasilan_min ?? null,
      g2: r.penghasilan_max ?? null,
      dis: r.is_disabilitas ?? null,
      str: r.is_butuh_str ?? null,
      jd: r.jobdesc ?? "",
      sy,
    };
  });

  return { rows, syaratMap };
}

function hashContent(rows, syaratMap) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify({ rows, syaratMap }))
    .digest("hex");
}

async function main() {
  console.log(`Mengambil daftar event dari ${BASE_API}/portal/api/event ...`);
  const events = await fetchJson(`${BASE_API}/portal/api/event`);
  const validEvents = events.filter((e) => e?.event_id);

  if (validEvents.length === 0) {
    throw new Error("Daftar event kosong.");
  }

  const allRawRows = [];
  for (const ev of validEvents) {
    const url = `${BASE_API}/portal/api/spf/${encodeURIComponent(ev.event_id)}`;
    console.log(`Mengambil formasi: ${ev.nama_event || ev.event_id} ...`);
    const rows = await fetchJson(url);
    console.log(`  -> ${rows.length} formasi`);
    allRawRows.push(...rows);
  }

  if (allRawRows.length === 0) {
    throw new Error("Total data formasi kosong.");
  }

  const { rows, syaratMap } = compactBknData(allRawRows);
  const newHash = hashContent(rows, syaratMap);

  if (!forceWrite && fs.existsSync(OUTPUT_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));
      if (existing.contentHash === newHash) {
        console.log(
          `Tidak ada perubahan data (${rows.length} formasi, hash ${newHash.slice(0, 12)}). Skip penulisan file.`
        );
        return;
      }
    } catch {
      // Abaikan jika file lama rusak, tulis ulang
    }
  }

  const payload = {
    total: rows.length,
    fetchedAt: new Date().toISOString(),
    source: "live",
    contentHash: newHash,
    rows,
    syaratMap,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload), "utf8");

  const sizeMb = (fs.statSync(OUTPUT_PATH).size / (1024 * 1024)).toFixed(2);
  console.log(
    `Berhasil sinkronisasi: ${rows.length} formasi disimpan ke ${OUTPUT_PATH} (${sizeMb} MB, hash ${newHash.slice(0, 12)}).`
  );
}

main().catch((err) => {
  console.error("Sinkronisasi gagal:", err.message);
  process.exit(1);
});
