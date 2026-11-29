export interface RawPersyaratan {
  id?: string | null;
  nama?: string | null;
}

export interface RawFormasiRow {
  instansi?: string | null;
  jenis_pengadaan?: string | null;
  jenis_formasi?: string | null;
  nama_event?: string | null;
  jabatan_kode?: string | null;
  nama_jabatan?: string | null;
  lokasi_formasi?: string | null;
  group_pendidikan?: string | null;
  nama_pendidikan?: string | null;
  jumlah?: number | null;
  usia_min?: number | null;
  usia_max?: number | null;
  penghasilan_min?: number | null;
  penghasilan_max?: number | null;
  is_disabilitas?: string | null;
  is_butuh_str?: string | null;
  jobdesc?: string | null;
  persyaratan?: RawPersyaratan[] | null;
}

export interface CompactFormasi {
  /** instansi */
  i: string;
  /** jenis_pengadaan */
  jp: string;
  /** jenis_formasi */
  jf: string;
  /** nama_event */
  ev: string;
  /** jabatan_kode */
  kj: string;
  /** nama_jabatan */
  j: string;
  /** lokasi_formasi */
  l: string;
  /** group_pendidikan */
  gp: string;
  /** nama_pendidikan */
  np: string;
  /** jumlah kuota */
  q: number;
  /** usia_min */
  u1: number | null;
  /** usia_max */
  u2: number | null;
  /** penghasilan_min */
  g1: number | null;
  /** penghasilan_max */
  g2: number | null;
  /** is_disabilitas */
  dis: string | null;
  /** is_butuh_str */
  str: string | null;
  /** jobdesc */
  jd: string;
  /** persyaratan IDs */
  sy: string[];
}

export interface FormasiPayload {
  total: number;
  fetchedAt: string;
  source: "live" | "fallback";
  rows: CompactFormasi[];
  syaratMap: Record<string, string>;
}

export type SortOption =
  | "kuota_desc"
  | "gaji_max_desc"
  | "gaji_min_desc"
  | "instansi_asc"
  | "jabatan_asc";

export interface FilterState {
  pengadaan: string;
  formasi: string;
  jenjang: string;
  jurusan: string;
  jurusanExact: boolean;
  instansi: string;
  jabatan: string;
  lokasi: string;
  keyword: string;
  gajiMin: string;
  usia: string;
  disabilitas: string;
  sort: SortOption;
}
