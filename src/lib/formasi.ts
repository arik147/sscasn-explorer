import type { CompactFormasi, FormasiPayload, RawFormasiRow } from "@/types/formasi";

export function compactBknData(
  rawRows: RawFormasiRow[],
  source: "live" | "fallback",
  fetchedAt = new Date().toISOString()
): FormasiPayload {
  const syaratMap: Record<string, string> = {};

  const rows: CompactFormasi[] = rawRows.map((r) => {
    const sy: string[] = [];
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

  return {
    total: rows.length,
    fetchedAt,
    source,
    rows,
    syaratMap,
  };
}

export function formatRupiah(amount: number | null | undefined): string {
  if (!amount) return "-";
  return "Rp " + Number(amount).toLocaleString("id-ID");
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const str = String(val ?? "").replace(/\r?\n/g, " ");
  if (/[",\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(rows: CompactFormasi[]): string {
  const headers = [
    "Pengadaan",
    "Jenis Formasi",
    "Instansi",
    "Kode Jabatan",
    "Jabatan",
    "Lokasi",
    "Kuota",
    "Usia Min",
    "Usia Max",
    "Penghasilan Min",
    "Penghasilan Max",
    "Kualifikasi Pendidikan",
    "Jobdesc",
  ];

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) =>
      [
        r.jp,
        r.jf,
        r.i,
        r.kj,
        r.j,
        r.l,
        r.q,
        r.u1,
        r.u2,
        r.g1,
        r.g2,
        r.np,
        r.jd,
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  return "\uFEFF" + lines.join("\n");
}
