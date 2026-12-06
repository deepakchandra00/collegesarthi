/**
 * Download NIRF 2025 rankings (official data from nirfindia.org).
 * Pages are plain HTML with embedded tables; requires Referer header.
 * Fetches: all 17 category main pages + rank-band pages + participating lists.
 */
import fs from "fs";
import path from "path";

const BASE = "https://www.nirfindia.org/Rankings/2025";
const OUT = path.join(process.cwd(), "data", "nirf");
fs.mkdirSync(OUT, { recursive: true });

const CATEGORIES = [
  "Overall", "University", "College", "Research", "Engineering", "Management",
  "Pharmacy", "Medical", "Dental", "Law", "Architecture", "Agriculture",
  "Innovation", "OPENUNIVERSITY", "SKILLUNIVERSITY", "STATEPUBLICUNIVERSITY",
  "SDGInstitutions",
];

// band suffixes used by some categories
const BAND_SUFFIXES = ["150", "200", "300"];

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

async function fetchPage(url: string): Promise<string | null> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": UA,
          Referer: `${BASE}/Ranking.html`,
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 403 || res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text.length < 500) throw new Error("tiny page");
      return text;
    } catch (e: any) {
      if (attempt === 3) return null;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  return null;
}

function countRankedRows(html: string): number {
  return (html.match(/<td>(IR-[A-Z]-[^<]{2,20})<\/td>/g) || []).length;
}

async function main() {
  const manifest: { file: string; category: string; kind: string; rows: number }[] = [];

  for (const cat of CATEGORIES) {
    // main ranking page (ranks 1..100 typically)
    const mainUrl = `${BASE}/${cat}Ranking.html`;
    const html = await fetchPage(mainUrl);
    if (html) {
      const file = `${cat}-main.html`;
      fs.writeFileSync(path.join(OUT, file), html);
      const rows = countRankedRows(html);
      manifest.push({ file, category: cat, kind: "main", rows });
      console.log(`${cat} main: ${rows} ranked rows`);
    } else {
      console.log(`${cat} main: FAILED`);
    }

    // band pages 101-150, 151-200, 201-300
    for (const suffix of BAND_SUFFIXES) {
      const bandUrl = `${BASE}/${cat}Ranking${suffix}.html`;
      const bandHtml = await fetchPage(bandUrl);
      if (bandHtml) {
        const file = `${cat}-band${suffix}.html`;
        fs.writeFileSync(path.join(OUT, file), bandHtml);
        const rows = countRankedRows(bandHtml);
        manifest.push({ file, category: cat, kind: `band${suffix}`, rows });
        console.log(`${cat} band${suffix}: ${rows} rows`);
      }
    }

    // participating institutions list (ALL)
    const allUrl = `${BASE}/${cat}RankingALL.html`;
    const allHtml = await fetchPage(allUrl);
    if (allHtml) {
      const file = `${cat}-all.html`;
      fs.writeFileSync(path.join(OUT, file), allHtml);
      const rows = countRankedRows(allHtml);
      manifest.push({ file, category: cat, kind: "all", rows });
      console.log(`${cat} ALL: ${rows} rows`);
    }

    // be polite to the govt server
    await new Promise((r) => setTimeout(r, 600));
  }

  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
  const totalRanked = manifest.filter((m) => m.kind !== "all").reduce((s, m) => s + m.rows, 0);
  console.log(`\nDone. Files: ${manifest.length}, total ranked rows (excl. ALL lists): ${totalRanked}`);
}

main();
