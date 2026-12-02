"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { buildCsvContent, formatRupiah } from "@/lib/formasi";
import type { CompactFormasi, FilterState, FormasiPayload, SortOption } from "@/types/formasi";

const INITIAL_FILTERS: FilterState = {
  pengadaan: "",
  formasi: "",
  jenjang: "",
  jurusan: "",
  jurusanExact: false,
  instansi: "",
  jabatan: "",
  lokasi: "",
  keyword: "",
  gajiMin: "",
  usia: "",
  disabilitas: "",
  sort: "kuota_desc",
};

export default function FormasiExplorer() {
  const [payload, setPayload] = useState<FormasiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CompactFormasi | null>(null);

  const deferredFilters = useDeferredValue(filters);

  const fetchFormasi = useCallback(async (bustCache = false) => {
    const url = bustCache ? `/data/spf-compact.json?t=${Date.now()}` : "/data/spf-compact.json";
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as FormasiPayload;
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await fetchFormasi(true);
      setPayload(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data formasi.");
    } finally {
      setLoading(false);
    }
  }, [fetchFormasi]);

  useEffect(() => {
    let active = true;
    fetchFormasi()
      .then((json) => {
        if (active) setPayload(json);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat data formasi.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchFormasi]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const options = useMemo(() => {
    const rows = payload?.rows ?? [];
    const pengadaan = new Set<string>();
    const formasi = new Set<string>();
    const jenjang = new Set<string>();
    const instansi = new Set<string>();
    const jabatan = new Set<string>();
    const jurusan = new Set<string>();

    for (const r of rows) {
      if (r.jp) pengadaan.add(r.jp);
      if (r.jf) formasi.add(r.jf);
      if (r.i) instansi.add(r.i);
      if (r.j) jabatan.add(r.j);
      if (r.gp) {
        for (const g of r.gp.split("|")) {
          const t = g.trim();
          if (t) jenjang.add(t);
        }
      }
      if (r.np) {
        for (const p of r.np.split("|")) {
          const t = p.trim();
          if (t) jurusan.add(t);
        }
      }
    }

    return {
      pengadaan: [...pengadaan].sort(),
      formasi: [...formasi].sort(),
      jenjang: [...jenjang].sort(),
      instansi: [...instansi].sort(),
      jabatan: [...jabatan].sort(),
      jurusan: [...jurusan].sort(),
    };
  }, [payload]);

  const filtered = useMemo(() => {
    const rows = payload?.rows ?? [];
    const f = deferredFilters;
    const jur = f.jurusan.trim().toUpperCase();
    const inst = f.instansi.trim().toLowerCase();
    const jab = f.jabatan.trim().toLowerCase();
    const lok = f.lokasi.trim().toLowerCase();
    const kw = f.keyword.trim().toLowerCase();
    const gajiMin = Number(f.gajiMin) || 0;
    const usia = Number(f.usia) || 0;

    const result = rows.filter((r) => {
      if (f.pengadaan && r.jp !== f.pengadaan) return false;
      if (f.formasi && r.jf !== f.formasi) return false;
      if (f.jenjang && !r.gp.split("|").map((x) => x.trim()).includes(f.jenjang)) return false;
      if (jur) {
        if (!r.np) return false;
        if (f.jurusanExact) {
          const tokens = r.np.split("|").map((x) => x.trim().toUpperCase());
          if (!tokens.includes(jur)) return false;
        } else if (!r.np.toUpperCase().includes(jur)) {
          return false;
        }
      }
      if (inst && !r.i.toLowerCase().includes(inst)) return false;
      if (jab && !r.j.toLowerCase().includes(jab)) return false;
      if (lok && !r.l.toLowerCase().includes(lok)) return false;
      if (gajiMin && (r.g1 ?? 0) < gajiMin) return false;
      if (usia) {
        if (r.u1 !== null && usia < r.u1) return false;
        if (r.u2 !== null && usia > r.u2) return false;
      }
      if (f.disabilitas !== "" && String(r.dis) !== f.disabilitas) return false;
      if (kw) {
        const hay = `${r.i} ${r.j} ${r.l} ${r.jd} ${r.np}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      switch (f.sort) {
        case "kuota_desc":
          return (b.q || 0) - (a.q || 0);
        case "gaji_max_desc":
          return (b.g2 || 0) - (a.g2 || 0);
        case "gaji_min_desc":
          return (b.g1 || 0) - (a.g1 || 0);
        case "instansi_asc":
          return a.i.localeCompare(b.i);
        case "jabatan_asc":
          return a.j.localeCompare(b.j);
      }
    });

    return result;
  }, [payload, deferredFilters]);

  const stats = useMemo(() => {
    let kuota = 0;
    let maxGaji = 0;
    const instSet = new Set<string>();
    for (const r of filtered) {
      kuota += r.q || 0;
      if ((r.g2 || 0) > maxGaji) maxGaji = r.g2 || 0;
      instSet.add(r.i);
    }
    return {
      formasi: filtered.length,
      kuota,
      instansi: instSet.size,
      maxGaji,
    };
  }, [filtered]);

  const activeAdvancedCount = useMemo(() => {
    let c = 0;
    if (filters.jenjang) c++;
    if (filters.instansi) c++;
    if (filters.jabatan) c++;
    if (filters.gajiMin) c++;
    if (filters.usia) c++;
    if (filters.disabilitas !== "") c++;
    return c;
  }, [filters]);

  const hasAnyFilter = useMemo(() => {
    return (
      filters.pengadaan !== "" ||
      filters.formasi !== "" ||
      filters.jurusan !== "" ||
      filters.lokasi !== "" ||
      filters.keyword !== "" ||
      activeAdvancedCount > 0
    );
  }, [filters, activeAdvancedCount]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const applyMajorPreset = (jurusan: string) => {
    setFilters({
      ...INITIAL_FILTERS,
      pengadaan: "CPNS",
      formasi: "UMUM",
      jurusan,
      jurusanExact: true,
    });
    setPage(1);
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sscasn_formasi_terfilter.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Glassmorphic Topbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white shadow-sm">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                SSCASN Explorer
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Pencari Formasi CPNS &amp; PPPK BKN 2026
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {payload && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="hidden sm:inline">Update</span>{" "}
                {new Date(payload.fetchedAt).toLocaleString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                &bull; {payload.total.toLocaleString("id-ID")}
              </span>
            )}
            <button
              onClick={() => void handleRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <svg
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span className="hidden sm:inline">{loading ? "Memuat..." : "Perbarui"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="font-semibold">Gagal memuat data:</span> {error}
          </div>
        )}

        {/* KPI Summary Cards */}
        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Formasi Cocok</span>
              <span className="rounded-lg bg-sky-50 p-1.5 text-sky-600">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {loading ? "..." : stats.formasi.toLocaleString("id-ID")}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Kuota</span>
              <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {loading ? "..." : stats.kuota.toLocaleString("id-ID")}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Instansi</span>
              <span className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {loading ? "..." : stats.instansi.toLocaleString("id-ID")}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Gaji Tertinggi</span>
              <span className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
            </div>
            <div className="mt-2 truncate text-xl font-bold tracking-tight text-emerald-700 tabular-nums sm:text-2xl">
              {loading ? "..." : formatRupiah(stats.maxGaji)}
            </div>
          </div>
        </section>

        {/* Search & Filter Workspace */}
        <section className="mb-6 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          {/* Primary Search + Quick Presets */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <svg
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z" />
              </svg>
              <input
                type="text"
                value={filters.keyword}
                onChange={(e) => updateFilter("keyword", e.target.value)}
                placeholder="Cari cepat: nama jabatan, instansi, lokasi, atau kata di jobdesc..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "S-1 Ilmu Komputer", value: "S-1 ILMU KOMPUTER" },
                { label: "S-1 Teknik Sipil", value: "S-1 TEKNIK SIPIL" },
              ].map((preset) => {
                const isActive =
                  filters.pengadaan === "CPNS" &&
                  filters.formasi === "UMUM" &&
                  filters.jurusan.toUpperCase() === preset.value &&
                  filters.jurusanExact;
                return (
                  <button
                    key={preset.value}
                    onClick={() => applyMajorPreset(preset.value)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition ${
                      isActive
                        ? "bg-sky-600 text-white ring-sky-600"
                        : "bg-sky-50 text-sky-700 ring-sky-200/80 hover:bg-sky-100"
                    }`}
                  >
                    <span>Preset:</span> CPNS Umum &bull; {preset.label}
                  </button>
                );
              })}
              <button
                onClick={() => setShowAdvanced((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition ${
                  showAdvanced || activeAdvancedCount > 0
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                Filter Lanjutan
                {activeAdvancedCount > 0 && (
                  <span className="rounded-full bg-sky-500 px-1.5 py-0.2 text-[10px] text-white">
                    {activeAdvancedCount}
                  </span>
                )}
              </button>
              {hasAnyFilter && (
                <button
                  onClick={() => {
                    setFilters(INITIAL_FILTERS);
                    setPage(1);
                  }}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Core 4 Filters (Always Visible & Clean) */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Jenis Pengadaan
              </label>
              <select
                value={filters.pengadaan}
                onChange={(e) => updateFilter("pengadaan", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/15"
              >
                <option value="">Semua Pengadaan</option>
                {options.pengadaan.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Jenis Formasi
              </label>
              <select
                value={filters.formasi}
                onChange={(e) => updateFilter("formasi", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/15"
              >
                <option value="">Semua Formasi</option>
                {options.formasi.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-500">
                  Jurusan / Prodi
                </label>
                <label className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-500">
                  <input
                    type="checkbox"
                    checked={filters.jurusanExact}
                    onChange={(e) => updateFilter("jurusanExact", e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                  />
                  Persis
                </label>
              </div>
              <input
                type="text"
                list="jurusan-list"
                value={filters.jurusan}
                onChange={(e) => updateFilter("jurusan", e.target.value)}
                placeholder="Misal: S-1 Ilmu Komputer"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/15"
              />
              <datalist id="jurusan-list">
                {options.jurusan.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Lokasi / Daerah
              </label>
              <input
                type="text"
                value={filters.lokasi}
                onChange={(e) => updateFilter("lokasi", e.target.value)}
                placeholder="Misal: Jakarta, Jawa Barat..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/15"
              />
            </div>
          </div>

          {/* Collapsible Advanced Filters */}
          {showAdvanced && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Jenjang Pendidikan
                </label>
                <select
                  value={filters.jenjang}
                  onChange={(e) => updateFilter("jenjang", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Semua Jenjang</option>
                  {options.jenjang.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Instansi
                </label>
                <input
                  type="text"
                  list="instansi-list"
                  value={filters.instansi}
                  onChange={(e) => updateFilter("instansi", e.target.value)}
                  placeholder="Ketik nama instansi..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
                <datalist id="instansi-list">
                  {options.instansi.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Jabatan
                </label>
                <input
                  type="text"
                  list="jabatan-list"
                  value={filters.jabatan}
                  onChange={(e) => updateFilter("jabatan", e.target.value)}
                  placeholder="Ketik nama jabatan..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
                <datalist id="jabatan-list">
                  {options.jabatan.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Gaji Minimal &ge; (Rp)
                </label>
                <input
                  type="number"
                  step={500000}
                  value={filters.gajiMin}
                  onChange={(e) => updateFilter("gajiMin", e.target.value)}
                  placeholder="Contoh: 5000000"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Usia Anda (Tahun)
                </label>
                <input
                  type="number"
                  min={17}
                  max={60}
                  value={filters.usia}
                  onChange={(e) => updateFilter("usia", e.target.value)}
                  placeholder="Contoh: 25"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Formasi Disabilitas
                </label>
                <select
                  value={filters.disabilitas}
                  onChange={(e) => updateFilter("disabilitas", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Semua</option>
                  <option value="1">Ya (Ramah Disabilitas)</option>
                  <option value="0">Tidak</option>
                </select>
              </div>
            </div>
          )}

          {/* Bottom Bar: Sort & Export */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Urutkan:</span>
              <select
                value={filters.sort}
                onChange={(e) => updateFilter("sort", e.target.value as SortOption)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
              >
                <option value="kuota_desc">Kuota Terbanyak</option>
                <option value="gaji_max_desc">Gaji Maksimal Tertinggi</option>
                <option value="gaji_min_desc">Gaji Minimal Tertinggi</option>
                <option value="instansi_asc">Instansi (A-Z)</option>
                <option value="jabatan_asc">Jabatan (A-Z)</option>
              </select>
            </div>

            <div className="flex items-center gap-2.5">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Jumlah baris per halaman"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
              >
                <option value={50}>50 / hal</option>
                <option value={100}>100 / hal</option>
                <option value={200}>200 / hal</option>
              </select>

              <button
                onClick={handleExportCsv}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800 disabled:opacity-40"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Export CSV ({filtered.length.toLocaleString("id-ID")})
              </button>
            </div>
          </div>
        </section>

        {/* Results: Mobile Cards + Desktop Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
          {/* Mobile Card View (< md) */}
          <div className="divide-y divide-slate-100 md:hidden">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-2.5 p-4">
                  <div className="h-4 w-2/3 rounded bg-slate-100" />
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))
            ) : pageRows.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-slate-600">
                  Tidak ada formasi yang cocok dengan filter saat ini.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Coba kurangi filter atau klik Reset untuk melihat semua data.
                </p>
              </div>
            ) : (
              pageRows.map((r, idx) => {
                const globalIndex = (safePage - 1) * pageSize + idx + 1;
                const isCpns = r.jp === "CPNS";
                const isUmum = r.jf === "UMUM";
                return (
                  <div
                    key={`m-${r.kj}-${globalIndex}`}
                    onClick={() => setSelected(r)}
                    className="cursor-pointer p-4 transition active:bg-sky-50/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-400">
                          #{globalIndex}
                        </span>
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            isCpns
                              ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80"
                              : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80"
                          }`}
                        >
                          {r.jp}
                        </span>
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            isUmum
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {r.jf}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 tabular-nums">
                        {r.q} kuota
                      </span>
                    </div>

                    <div className="mt-2 font-semibold text-slate-900">{r.i}</div>
                    <div className="mt-0.5 text-xs font-medium text-slate-700">{r.j}</div>
                    <div className="mt-1.5 text-xs text-slate-500">{r.l || "-"}</div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                      <div className="text-slate-600 tabular-nums">
                        <span className="font-medium text-emerald-700">
                          {r.g1 || r.g2
                            ? `${formatRupiah(r.g1)} – ${formatRupiah(r.g2)}`
                            : "Gaji: -"}
                        </span>
                        <span className="mx-1.5 text-slate-300">&bull;</span>
                        <span>
                          {r.u1 ?? "-"}-{r.u2 ?? "-"} th
                        </span>
                      </div>
                      <span className="font-semibold text-sky-700">Detail &rarr;</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">#</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Instansi &amp; Jabatan</th>
                  <th className="px-4 py-3.5">Lokasi Penempatan</th>
                  <th className="px-4 py-3.5 text-center">Kuota</th>
                  <th className="px-4 py-3.5">Usia</th>
                  <th className="px-4 py-3.5">Estimasi Penghasilan</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-4 py-4" colSpan={8}>
                        <div className="h-4 w-full rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        Tidak ada formasi yang cocok dengan filter saat ini.
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Coba kurangi filter atau klik Reset untuk melihat semua data.
                      </p>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((r, idx) => {
                    const globalIndex = (safePage - 1) * pageSize + idx + 1;
                    const isCpns = r.jp === "CPNS";
                    const isUmum = r.jf === "UMUM";
                    return (
                      <tr
                        key={`${r.kj}-${globalIndex}`}
                        onClick={() => setSelected(r)}
                        className="cursor-pointer transition hover:bg-sky-50/40"
                      >
                        <td className="px-4 py-3.5 text-xs text-slate-400 tabular-nums">
                          {globalIndex}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                isCpns
                                  ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80"
                                  : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80"
                              }`}
                            >
                              {r.jp}
                            </span>
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                isUmum
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {r.jf}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">{r.i}</div>
                          <div className="mt-0.5 text-xs font-medium text-slate-600">{r.j}</div>
                        </td>
                        <td className="max-w-xs px-4 py-3.5 text-xs text-slate-600">
                          {r.l || "-"}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex min-w-[2rem] items-center justify-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 tabular-nums">
                            {r.q}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                          {r.u1 ?? "-"}-{r.u2 ?? "-"} th
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                          {r.g1 || r.g2
                            ? `${formatRupiah(r.g1)} – ${formatRupiah(r.g2)}`
                            : "-"}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(r);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
            <div>
              {filtered.length > 0
                ? `Menampilkan ${((safePage - 1) * pageSize + 1).toLocaleString("id-ID")}–${Math.min(
                    safePage * pageSize,
                    filtered.length
                  ).toLocaleString("id-ID")} dari ${filtered.length.toLocaleString("id-ID")} formasi (Hal ${safePage}/${totalPages})`
                : "0 formasi ditampilkan"}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={safePage <= 1}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                &laquo; Sebelumnya
              </button>
              <button
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={safePage >= totalPages}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya &raquo;
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Detail Modal */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-slate-200 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="mb-1.5 flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                    {selected.jp}
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    {selected.jf}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selected.j}</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {selected.i} &bull; {selected.l || "-"}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200"
              >
                Tutup (Esc)
              </button>
            </div>

            <div className="mt-4 space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-slate-400">Kuota Formasi</div>
                  <div className="mt-0.5 font-bold text-slate-900">{selected.q} orang</div>
                </div>
                <div>
                  <div className="text-slate-400">Rentang Usia</div>
                  <div className="mt-0.5 font-bold text-slate-900">
                    {selected.u1 ?? "-"} &ndash; {selected.u2 ?? "-"} tahun
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Penghasilan</div>
                  <div className="mt-0.5 font-bold text-emerald-700">
                    {selected.g1 || selected.g2
                      ? `${formatRupiah(selected.g1)} – ${formatRupiah(selected.g2)}`
                      : "-"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Disabilitas</div>
                  <div className="mt-0.5 font-bold text-slate-900">
                    {selected.dis === "1" ? "Ya" : "Tidak"}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Uraian Tugas (Jobdesc)
                </h3>
                <p className="leading-relaxed text-slate-700">{selected.jd || "-"}</p>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Kualifikasi Pendidikan
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {selected.np ? (
                    selected.np
                      .split("|")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((p) => {
                        const target = filters.jurusan.trim().toUpperCase();
                        const isMatch = target && p.toUpperCase().includes(target);
                        return (
                          <span
                            key={p}
                            className={`rounded-lg px-2.5 py-1 text-xs ${
                              isMatch
                                ? "bg-emerald-50 font-semibold text-emerald-700 ring-1 ring-emerald-300"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {p}
                          </span>
                        );
                      })
                  ) : (
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                      Sesuai ketentuan instansi / semua jurusan
                    </span>
                  )}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Persyaratan Pendaftaran
                </h3>
                <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-700">
                  {selected.sy.length > 0 ? (
                    selected.sy.map((id) => (
                      <li
                        key={id}
                        dangerouslySetInnerHTML={{
                          __html: payload?.syaratMap[id] || "",
                        }}
                      />
                    ))
                  ) : (
                    <li>Tidak ada rincian persyaratan</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
