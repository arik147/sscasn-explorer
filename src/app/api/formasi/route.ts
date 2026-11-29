import { NextResponse } from "next/server";
import { compactBknData } from "@/lib/formasi";
import type { FormasiPayload, RawFormasiRow } from "@/types/formasi";
import fallbackData from "@/data/fallback-spf.json";

const SSCASN_API_URL = "https://api-rekrutmen.bkn.go.id/portal/api/spf";

export async function GET() {
  try {
    const res = await fetch(SSCASN_API_URL, {
      headers: {
        Origin: "https://sscasn.bkn.go.id",
        Referer: "https://sscasn.bkn.go.id/",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(12000),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        error?: boolean;
        data?: RawFormasiRow[];
      };

      if (json.error === false && Array.isArray(json.data) && json.data.length > 0) {
        const payload = compactBknData(json.data, "live");
        return NextResponse.json(payload, {
          headers: {
            "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
          },
        });
      }
    }
  } catch {
    // Fallback ke snapshot lokal jika API BKN tidak merespons atau timeout
  }

  return NextResponse.json(fallbackData as FormasiPayload, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=1800",
    },
  });
}
