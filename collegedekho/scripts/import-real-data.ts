/**
 * Master real-data importer.
 * Sources (all official, downloaded by scripts/download-nirf.ts + manual curls):
 *   1. UGC universities API dumps  (data/ugc-type*.json)         ~1,360 universities
 *   2. UGC 2(f)/12(B) colleges list (data/ugc-colleges.html)    ~14,996 colleges
 *   3. NIRF India Rankings 2025 pages (data/nirf/*.html)        ~1,435 ranked + participants
 *   4. UGC fake universities list  (data/ugc-fake.html)            ~73 fake entries
 *
 * Merge strategy:
 *   - Normalized-name matching (case/punctuation-insensitive) against existing DB rows
 *   - Existing rows (incl. demo seed) are ENRICHED, never duplicated
 *   - NIRF-only institutions (IITs, NITs, IIMs, INIs) become new rows
 *   - Fake universities are flagged fakeUniversity=true
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();
const DATA = path.join(process.cwd(), "data");

// ---------- helpers ----------

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[^;]+;/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 90);
}

function clean(s: string | undefined | null): string {
  if (!s) return "";
  return s
    .replace(/&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[^;]+;/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^,|,$/g, "")
    .trim();
}

function stripTags(s: string): string {
  return clean(s.replace(/<[^>]+>/g, " "));
}

/** Normalize Indian state names so "Jammu & Kashmir" == "Jammu and Kashmir" etc. */
function stateNorm(s: string): string {
  return norm(s)
    .replace(/\band\b/g, " ")
    .replace(/\bthe\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CITY_JUNK_RE =
  /\b(po|p\s+o|post|ps|p\s+s|tehsil|teh|taluk|taluka|dist|distt|dt|vill|village|ward|block|sector|phase|plot|flat|house|near|opp|opposite|behind|beside|via|pin|pincode|road|marg|street|lane|campus|highway|bypass|nh|sh|station|police|colony|enclave|complex|apartment|area|locality|extension|extn|layout|chowk|chowky|circle|mouza|gram|khasra|gata|survey|holding|door|no|number)\b/;
const STATE_ABBREV_RE = /^[humpjktasmncogwbr]{1,2}$/i; // "H.P" -> "h p", "M.H", "U.P" etc.

function collapseDup(seg: string): string {
  // "BathindaBathinda" -> "Bathinda"; "Patan Patan" -> "Patan"
  const glued = seg.match(/^([A-Za-z]{4,})\1$/);
  if (glued) return glued[1];
  const spaced = seg.match(/^([A-Za-z]{4,}) \1$/i);
  if (spaced) return spaced[1];
  return seg;
}

function stripPin(seg: string): string {
  return seg
    .replace(/[-\s]*\d{6}[.\s]*$/g, "")
    .replace(/[-\s]*\d{3}\s*[-\s]\d{3}[.\s]*$/g, "")
    .replace(/[-\s]*\d{5}[.\s]*$/g, "")
    .trim();
}

/**
 * UGC address strings glue tokens together ("GorakhpurPIN - 273 009",
 * "NagarDehradun", "SaraniKolkata", "MangpuDist.- Darjeeling"). Insert comma
 * boundaries at the usual glue points before splitting on commas.
 */
function preSplitAddress(a: string): string {
  return a
    .replace(/\(/g, ", ") // "(U.P.)" / "(Sub P.O)Gandhinagar" become segment boundaries
    .replace(/\)/g, " ")
    .replace(/(?<=[a-z0-9])(?=PIN\b)/gi, ", ") // "641046PIN"
    .replace(/(?<=[a-z0-9])(?=Distt?\b|Dt\.)/gi, ", ") // "Mhow-453441Dist-Indore", "RahuriDt."
    .replace(/(?<=[a-zA-Z])(?=[A-Z][a-z]{3})/g, ", ") // "GUJARATKoba" -> "GUJARAT, Koba"
    .replace(/(?<=\d)\.(?=[A-Z])/g, ", ") // "500 085.Andhra Pradesh" -> "500 085, Andhra Pradesh"
    .replace(/\s*,?\s*INDIA\b\s*$/i, "");
}

/**
 * Derive a real city name from an official address string by walking comma
 * segments from the end and skipping junk (PIN codes, PO/PS/Tehsil markers,
 * road/campus fragments, state repetitions, state abbreviations).
 */
function cityFromAddress(address: string, state: string): string {
  if (!address) return "";
  const parts = preSplitAddress(address)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const stateN = stateNorm(state);
  // common UGC state spellings that differ from the state column
  const stateTypos: Record<string, string> = {
    karnatka: "karnataka",
    orissa: "odisha",
    pondicherry: "puducherry",
    uttaranchal: "uttarakhand",
    chattisgarh: "chhattisgarh",
  };
  for (let i = parts.length - 1; i >= 0; i--) {
    let seg = collapseDup(stripPin(parts[i]))
      .replace(/^\s*\d+[\s/-]*/, "") // leading house number "30 ..."
      .replace(/^(district|distt?)\b\s*[:.\-–—]?\s*/i, "") // longest alternative first!
      .replace(/^dt\b\.?\s*[:.\-–—]?\s*/i, "")
      .replace(/[.\-–—]+\s*$/, "")
      .trim();
    if (!seg) continue;
    const n = norm(seg);
    if (!n) continue;
    if ((stateTypos[n] || n) === stateN) continue; // "... , Delhi - 110007" city==state: useless segment
    if (STATE_ABBREV_RE.test(n)) continue; // "H.P 171013" -> "h p"
    const words = n.split(" ");
    if (words.every((w) => w.length <= 1)) continue; // "C. H", "U.P"
    if (CITY_JUNK_RE.test(n)) continue; // po/tehsil/road/campus/... fragments
    if (words.length >= 3 && /\b(nagar|pur|pura)\b/.test(n)) continue; // "R Venkat Raman Nagar"
    if (n.length < 3 || n.length > 40) continue;
    return seg;
  }
  return "";
}

/** Band/all pages repeat the state in the city cell: "Gurugram, Haryana". */
function stripStateSuffix(city: string, state: string): string {
  const c = city.trim();
  const s = state.trim();
  if (!c || !s) return c;
  const esc = s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const noSuffix = c.replace(new RegExp(`,\\s*${esc}\\s*$`, "i"), "").trim() || c;
  // "Kelambakkam, Chengalpattu District" style cells: keep the town part
  const firstPart = noSuffix.split(",")[0].trim();
  return firstPart.length >= 3 ? firstPart : noSuffix;
}

function guessStreams(name: string, category?: string): string {
  const n = norm(name);
  const c = norm(category || "");
  if (c.includes("engineering") || n.includes("engineering") || NIT_IIT(name)) return "Engineering,Science";
  if (c.includes("medical") || n.includes("medical") || n.includes("ayurved") || n.includes("dental")) return "Medical,Science";
  if (c.includes("management") || n.includes("management") || n.includes("business school")) return "Management";
  if (c.includes("law") || n.includes("law ")) return "Law";
  if (c.includes("pharmacy") || n.includes("pharmac")) return "Pharmacy";
  if (c.includes("architecture")) return "Architecture";
  if (c.includes("agricultur")) return "Agriculture";
  if (n.includes("nursing")) return "Nursing";
  if (n.includes("education") || n.includes("b ed") || n.includes("teacher")) return "Education";
  return "Arts,Science,Commerce";
}

function NIT_IIT(name: string): boolean {
  const n = norm(name);
  return (
    n.includes("indian institute of technology") ||
    n.includes("national institute of technology") ||
    n.includes("indian institute of information technology") ||
    n.includes("iiit")
  );
}

function categoryFromName(name: string, nirfCategory?: string): string | null {
  const n = norm(name);
  if (n.includes("indian institute of technology")) return "IIT";
  if (n.includes("national institute of technology")) return "NIT";
  if (n.includes("indian institute of information technology") || n.startsWith("iiit")) return "IIIT";
  if (n.includes("indian institute of management")) return "Management";
  if (n.includes("aiims") || n.includes("all india institute of medical sciences")) return "Medical";
  if (n.includes("national law") || n.includes("law university") || n.includes("law school")) return "Law";
  if (nirfCategory) {
    const c = nirfCategory.toLowerCase();
    if (c.includes("engineer")) return "Engineering";
    if (c.includes("medical")) return "Medical";
    if (c.includes("dental")) return "Dental";
    if (c.includes("manage")) return "Management";
    if (c.includes("pharma")) return "Pharmacy";
    if (c.includes("law")) return "Law";
    if (c.includes("archi")) return "Architecture";
    if (c.includes("agri")) return "Agriculture";
    if (c.includes("research")) return "Research Institute";
    if (c.includes("college")) return "Arts & Science";
    if (c.includes("innovation")) return "Innovation";
    if (c.includes("open university")) return "Open University";
    if (c.includes("skill")) return "Skill University";
    if (c.includes("state public")) return "State University";
    if (c.includes("sdg")) return "SDG Institution";
  }
  return null;
}

// ---------- source 1: UGC universities ----------

type UgcUni = {
  name: string; type: string; address: string; state: string;
  status: string; url: string; estd: string; aishe: string; city: string;
};

async function parseUgcUniversities(): Promise<UgcUni[]> {
  const out: UgcUni[] = [];
  const files = ["ugc-type1.json", "ugc-type2.json", "ugc-priv.json", "ugc-type4.json", "ugc-type6.json"];
  const typeMap: Record<string, string> = {
    Central: "Central University",
    State: "State University",
    Private: "State Private University",
    "Deemed to be Universities": "Deemed University",
    Other: "Institution of National Importance",
  };
  for (const f of files) {
    const p = path.join(DATA, f);
    if (!fs.existsSync(p)) continue;
    const data = JSON.parse(fs.readFileSync(p, "utf-8"));
    for (const u of data.List || []) {
      const uniType = clean(u.uni_type);
      const addr = [
        clean(u.address),
        clean(u.address1) !== "None" ? clean(u.address1) : "",
        clean(u.address2) !== "None" ? clean(u.address2) : "",
      ].filter(Boolean).join(", ");
      const state = clean(u.state);
      out.push({
        name: clean(u.uni_name),
        type: typeMap[uniType] || uniType,
        address: addr || null,
        state,
        status: clean(u.status),
        url: clean(u.url),
        estd: u.ESTD && u.ESTD !== "None" ? clean(u.ESTD) : "",
        aishe: u.AIshe_code && u.AIshe_code !== "None" ? clean(u.AIshe_code) : "",
        city: cityFromAddress(addr, state),
      });
    }
  }
  return out;
}

// ---------- source 2: UGC colleges 2(f)/12(B) ----------

type UgcCollege = {
  name: string; university: string; address: string; district: string;
  state: string; status: string; year: string; teaching: string; govt: string; aided: string;
};

function parseUgcColleges(): UgcCollege[] {
  const html = fs.readFileSync(path.join(DATA, "ugc-colleges.html"), "utf-8");
  const trs = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || [];
  const out: UgcCollege[] = [];
  for (const tr of trs.slice(1)) {
    const tds = tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) || [];
    if (tds.length < 8) continue;
    const cells = tds.map((td) => stripTags(td));
    const [sr, name, affiliated, address, district, state, status, year, teaching, govt, aided] = cells;
    if (!name || !state) continue;
    // affiliated like "University of Mumbai, Mumbai" - keep full, trim city tail
    let uni = clean(affiliated);
    const lastComma = uni.lastIndexOf(",");
    if (lastComma > 0 && lastComma > uni.length - 30) uni = uni.slice(0, lastComma).trim();
    out.push({
      name: clean(name),
      university: uni,
      address: clean(address),
      district: clean(district),
      state: clean(state),
      status: clean(status),
      year: clean(year),
      teaching: clean(teaching),
      govt: clean(govt),
      aided: clean(aided),
    });
  }
  return out;
}

// ---------- source 3: NIRF 2025 ----------

type NirfEntry = {
  name: string; city: string; state: string; score?: number; rank?: number;
  band?: string; category: string; participantOnly?: boolean;
};

function parseNirf(): { ranked: NirfEntry[]; participants: NirfEntry[] } {
  const dir = path.join(DATA, "nirf");
  const files = fs.existsSync(path.join(dir, "manifest.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf-8"))
    : [];
  const ranked: NirfEntry[] = [];
  const participants: NirfEntry[] = [];

  for (const m of files) {
    const html = fs.readFileSync(path.join(dir, m.file), "utf-8");
    const cat = m.category;

    if (m.kind === "main") {
      // The University page (and any future page) may append parameter sub-tables
      // (TLR/RPC/GO/OI/PR rankings) after the main table. Restrict parsing to the
      // tbl_overall chunk so sub-scores never pollute ranks/categories.
      const m0 = /<table[^>]*id="tbl_overall"/.exec(html);
      let scopeHtml = html;
      if (m0) {
        const rest = html.slice(m0.index);
        const m1 = /<table[^>]*id="tbl_(tlr|rpc|go|oi|pr)"/.exec(rest);
        scopeHtml = m1 ? rest.slice(0, m1.index) : rest;
      }
      // Rows: <tr><td>IR-...</td><td>Name<div>(hidden nested table)</div></td><td>City</td><td>State</td><td>Score</td><td>Rank</td></tr>
      // Some category pages (Overall, Medical, Pharmacy, Research...) format the
      // same markup with newlines/attributes between tags, so allow both.
      // Strategy: find row starts (ID + name), then read the 4 tds after the LAST </table> of each row.
      const rowRe =
        /<tr[^>]*>\s*<td[^>]*>\s*(IR-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\s*<\/td>\s*<td[^>]*>\s*([^<]+?)(?=\s*(?:<div|<\/td>))/g;
      const starts: { idx: number; name: string }[] = [];
      let rm: RegExpExecArray | null;
      while ((rm = rowRe.exec(scopeHtml))) {
        starts.push({ idx: rm.index, name: clean(rm[2]) });
      }
      const tailRe =
        /<td[^>]*>([^<]*)<\/td>\s*<td[^>]*>([^<]*)<\/td>\s*<td[^>]*>([\d.]+)\s*<\/td>\s*<td[^>]*>\s*(\d+)\s*<\/td>/;
      for (let i = 0; i < starts.length; i++) {
        const rowText = scopeHtml.slice(starts[i].idx, starts[i + 1]?.idx ?? scopeHtml.length);
        const lastTable = rowText.lastIndexOf("</table>");
        const tail = lastTable >= 0 ? rowText.slice(lastTable) : rowText;
        const tm = tail.match(tailRe);
        if (tm) {
          const cityRaw = clean(tm[1]);
          const stateRaw = clean(tm[2]);
          ranked.push({
            name: starts[i].name,
            city: stripStateSuffix(cityRaw, stateRaw),
            state: stateRaw,
            score: parseFloat(tm[3]),
            rank: parseInt(tm[4], 10),
            category: cat,
          });
        }
      }
    } else if (m.kind.startsWith("band")) {
      // rows: Name | City | State (no ranks)
      const band = m.kind.replace("band", "");
      const bandLabel =
        band === "150" ? "101-150" : band === "200" ? "151-200" : "201-300";
      const trs = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || [];
      for (const tr of trs.slice(1)) {
        const tds = tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) || [];
        if (tds.length < 3) continue;
        const name = stripTags(tds[0]);
        if (!name) continue;
        const bstate = stripTags(tds[2]);
        ranked.push({
          name,
          city: stripStateSuffix(stripTags(tds[1]), bstate),
          state: bstate,
          band: bandLabel,
          category: cat,
        });
      }
    } else if (m.kind === "all") {
      const trs = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || [];
      for (const tr of trs.slice(1)) {
        const tds = tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) || [];
        if (tds.length < 3) continue;
        const name = stripTags(tds[0]);
        if (!name) continue;
        const astate = stripTags(tds[2]);
        participants.push({
          name,
          city: stripStateSuffix(stripTags(tds[1]), astate),
          state: astate,
          category: cat,
          participantOnly: true,
        });
      }
    }
  }
  return { ranked, participants };
}

// ---------- source 4: fake universities ----------

function parseFakeUniversities(): { name: string; state: string }[] {
  const html = fs.readFileSync(path.join(DATA, "ugc-fake.html"), "utf-8");
  // The page holds 4 tables; only TABLE 0 is the fake-universities list
  // (tables 1-3 are PhD-regulation defaulters, ombudsperson defaulters etc.)
  const tables = html.match(/<table[^>]*>[\s\S]*?<\/table>/g) || [];
  const out: { name: string; state: string }[] = [];
  if (!tables.length) return out;
  const trs = tables[0].match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || [];
  for (const tr of trs.slice(1)) {
    const tds = tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) || [];
    if (tds.length < 3) continue;
    const name = stripTags(tds[2]);
    const state = stripTags(tds[1]);
    if (name && !/university name/i.test(name)) out.push({ name, state });
  }
  return out;
}

// Demo-seed names -> official NIRF/UGC names (colloquial -> official)
const NAME_ALIASES: Record<string, string> = {
  "national institute of technology trichy": "national institute of technology tiruchirappalli",
  "delhi technological university": "delhi technological university",
  "christ university bangalore": "christ university",
  "manipal institute of technology": "manipal institute of technology manipal",
  "srm institute of science and technology": "srm institute of science and technology chennai",
  "vellore institute of technology": "vellore institute of technology vellore",
  "national institute of technology karnataka surathkal": "national institute of technology karnataka surathkal",
  "government medical college and hospital chandigarh": "government medical college and hospital chandigarh",
  // demo-seed colloquial names -> official UGC/NIRF names
  "indian institute of science bangalore": "indian institute of science",
  "st xavier s college mumbai": "st xavier s college",
  "all india institute of medical sciences new delhi": "all india institute of medical sciences delhi",
  "amity university noida": "amity university",
  "sri ram college of commerce": "shri ram college of commerce",
  "loyola college chennai": "loyola college",
};

function aliasNorm(name: string): string {
  const n = norm(name);
  return NAME_ALIASES[n] || n;
}

// rough type guess for NIRF participants without rank
function guessType(name: string, nirfCategory: string): string {
  const n = norm(name);
  if (nirfCategory === "College") return "College";
  if (
    n.includes("university") ||
    n.includes("indian institute of technology") ||
    n.includes("national institute of technology") ||
    n.includes("indian institute of management") ||
    n.includes("institute of national importance")
  )
    return "University";
  if (n.includes("college") || n.includes("school") || n.includes("polytechnic")) return "College";
  return "University"; // institutes (IISc, research insts) act as degree-granting bodies
}

// ---------- merge into DB ----------

type Record = {
  name: string; type: string; category: string | null; streams: string;
  city: string; district: string | null; state: string; address: string | null;
  university: string | null; established: number | null; website: string | null;
  nirfRank: number | null; nirfScore: number | null; nirfCategories: string | null;
  nirfParticipant: boolean; teachingUpto: string | null; govtType: string | null;
  aidedStatus: string | null; ugcStatus: string | null; fakeUniversity: boolean;
  dataSource: string; approvalBody: string | null;
  aisheCode: string | null;
  // transient NIRF merge fields
  nirfCat?: string; nirfCatRank?: number | null; nirfCatBand?: string | null;
};

async function main() {
  console.log("Parsing official sources...");
  const unis = await parseUgcUniversities();
  const colleges = parseUgcColleges();
  const { ranked, participants } = parseNirf();
  const fakes = parseFakeUniversities();

  console.log(`  UGC universities: ${unis.length}`);
  console.log(`  UGC 2(f)/12(B) colleges: ${colleges.length}`);
  console.log(`  NIRF 2025 ranked: ${ranked.length}, participating: ${participants.length}`);
  console.log(`  Fake universities: ${fakes.length}`);

  // build a merged working set keyed by normalized name+state, then name
  const byNormName = new Map<string, Record>();

  function upsertRec(r: Record, mergeKey: "nameState" | "name" = "nameState") {
    // Key on normalized name + state so same-named institutions in different
    // states stay distinct (Hindu College Delhi vs Hindu College Punjab).
    const key = mergeKey === "nameState" ? `${aliasNorm(r.name)}|${stateNorm(r.state)}` : aliasNorm(r.name);
    const existing = byNormName.get(key);
    if (!existing) {
      byNormName.set(key, r);
      return;
    }
    // merge: fill blanks, prefer better data
    for (const field of ["address", "website", "university", "teachingUpto", "govtType", "aidedStatus", "ugcStatus", "district", "city"] as const) {
      if (!existing[field] && r[field]) (existing as any)[field] = r[field];
    }
    if (!existing.established && r.established) existing.established = r.established;
    if (!existing.aisheCode && r.aisheCode) existing.aisheCode = r.aisheCode;
    if (!existing.category && r.category) existing.category = r.category;
    // NIRF merge
    if (r.nirfCatRank != null || r.nirfCatBand != null) {
      const tag = r.nirfCatBand ? `#${r.nirfCatBand}` : `#${r.nirfCatRank}`;
      if (r.nirfCat) {
        existing.nirfCategories = existing.nirfCategories
          ? `${existing.nirfCategories},${r.nirfCat}:${tag}`
          : `${r.nirfCat}:${tag}`;
      }
      if (r.nirfCatRank != null && (existing.nirfRank == null || r.nirfCatRank < existing.nirfRank)) {
        existing.nirfRank = r.nirfCatRank;
        if (r.nirfScore != null) existing.nirfScore = r.nirfScore;
      }
    }
    if (r.nirfParticipant) existing.nirfParticipant = true;
    if (r.fakeUniversity) existing.fakeUniversity = true;
    // streams union
    const s1 = new Set(existing.streams.split(",").filter(Boolean));
    r.streams.split(",").filter(Boolean).forEach((s) => s1.add(s));
    existing.streams = [...s1].slice(0, 8).join(",");
  }

  // 1. UGC universities first (authoritative for universities)
  for (const u of unis) {
    upsertRec({
      name: u.name, type: "University", category: null,
      streams: guessStreams(u.name),
      city: u.city || u.state, district: null, state: u.state,
      address: u.address || null, university: null,
      established: u.estd && /^\d{4}$/.test(u.estd) ? parseInt(u.estd, 10) : null,
      website: u.url && u.url.startsWith("http") ? u.url : null,
      nirfRank: null, nirfScore: null, nirfCategories: null, nirfParticipant: false,
      teachingUpto: null, govtType: null, aidedStatus: null,
      ugcStatus: u.status && u.status !== "None" ? u.status : null,
      fakeUniversity: false, approvalBody: "UGC", aisheCode: u.aishe || null,
      dataSource: "UGC",
    });
  }

  // 2. UGC colleges
  for (const c of colleges) {
    // Prefer the UGC district column (clean, authoritative); fall back to an
    // address-derived city only when the district is missing/meaningless.
    const dist =
      c.district && c.district.length >= 3 && norm(c.district) !== norm(c.state)
        ? c.district
        : "";
    upsertRec({
      name: c.name, type: "College", category: categoryFromName(c.name) || "Arts & Science",
      streams: guessStreams(c.name),
      city: dist || cityFromAddress(c.address, c.state) || c.district || c.state, district: c.district || null, state: c.state,
      address: c.address || null, university: c.university || null,
      established: c.year && /^\d{4}$/.test(c.year) ? parseInt(c.year, 10) : null,
      website: null,
      nirfRank: null, nirfScore: null, nirfCategories: null, nirfParticipant: false,
      teachingUpto: c.teaching || null, govtType: c.govt || null, aidedStatus: c.aided || null,
      ugcStatus: c.status || null, fakeUniversity: false,
      approvalBody: "UGC", aisheCode: null,
      dataSource: "UGC",
    });
  }

  // 3. NIRF ranked (creates IITs/NITs/IIMs/INIs that UGC lists don't cover)
  for (const n of ranked) {
    const rec: Record = {
      name: n.name, type: n.category === "College" ? "College" : "University",
      category: categoryFromName(n.name, n.category),
      streams: guessStreams(n.name, n.category),
      city: n.city || n.state, district: null, state: n.state || "India",
      address: null, university: null, established: null, website: null,
      nirfRank: n.rank ?? null, nirfScore: n.score ?? null, nirfCategories: null,
      nirfParticipant: true, teachingUpto: null, govtType: null, aidedStatus: null,
      ugcStatus: null, fakeUniversity: false,
      approvalBody: null, aisheCode: null, dataSource: "NIRF",
      nirfCat: n.category, nirfCatRank: n.rank ?? null, nirfCatBand: n.band ?? null,
    };
    if (n.rank != null) rec.nirfCategories = `${n.category}:#${n.rank}`;
    if (n.band) rec.nirfCategories = `${n.category}:#${n.band}`;
    upsertRec(rec);
  }

  // 4. NIRF participants (mark only; create if unknown)
  for (const p of participants) {
    const key = `${aliasNorm(p.name)}|${stateNorm(p.state)}`;
    const existing = byNormName.get(key);
    if (existing) {
      existing.nirfParticipant = true;
    } else {
      upsertRec({
        name: p.name,
        type: guessType(p.name, p.category),
        category: categoryFromName(p.name, p.category),
        streams: guessStreams(p.name, p.category),
        city: p.city || p.state, district: null, state: p.state || "India",
        address: null, university: null, established: null, website: null,
        nirfRank: null, nirfScore: null, nirfCategories: null,
        nirfParticipant: true, teachingUpto: null, govtType: null, aidedStatus: null,
        ugcStatus: null, fakeUniversity: false, approvalBody: null, aisheCode: null,
        dataSource: "NIRF",
      });
    }
  }

  // 5. Fake universities - flag if exists, else create a flagged record
  for (const f of fakes) {
    const key = `${norm(f.name)}|${stateNorm(f.state)}`;
    const existing = byNormName.get(key);
    if (existing) {
      existing.fakeUniversity = true;
    } else {
      byNormName.set(key, {
        name: f.name, type: "University", category: "Fake University (UGC Alert)",
        streams: "Arts,Science,Commerce",
        city: f.state, district: null, state: f.state,
        address: null, university: null, established: null, website: null,
        nirfRank: null, nirfScore: null, nirfCategories: null, nirfParticipant: false,
        teachingUpto: null, govtType: null, aidedStatus: null, ugcStatus: null,
        fakeUniversity: true, approvalBody: null, aisheCode: null,
        dataSource: "UGC Fake List",
      });
    }
  }

  console.log(`\nMerged working set: ${byNormName.size} unique institutions`);

  // ---- write to DB ----
  const existingDb = await prisma.college.findMany({ select: { id: true, name: true, state: true, slug: true } });
  const dbByNS = new Map<string, { id: string; name: string }>();
  const dbByName = new Map<string, { id: string; stateN: string }[]>();
  for (const row of existingDb) {
    const ns = `${aliasNorm(row.name)}|${stateNorm(row.state)}`;
    if (!dbByNS.has(ns)) dbByNS.set(ns, { id: row.id, name: row.name });
    const arr = dbByName.get(aliasNorm(row.name)) || [];
    arr.push({ id: row.id, stateN: stateNorm(row.state) });
    dbByName.set(aliasNorm(row.name), arr);
  }

  let created = 0, updated = 0;
  const slugTries = new Set<string>(existingDb.map((r) => r.slug));
  const creates: any[] = [];

  for (const rec of byNormName.values()) {
    if (!rec.name || !rec.state) continue;
    // Match DB rows by name+state first; fall back to same-name rows whose
    // state matches. Never inject a rank into a different-state institution.
    const stateN = stateNorm(rec.state);
    const byNS = dbByNS.get(`${aliasNorm(rec.name)}|${stateN}`);
    const byNameState = !byNS
      ? (dbByName.get(aliasNorm(rec.name)) || []).find((r) => r.stateN === stateN)
      : undefined;
    const match = byNS ?? (byNameState ? { id: byNameState.id, name: rec.name } : undefined);
    if (match) {
      // enrich existing row (incl. demo seed rows)
      const patch: any = {};
      if (rec.nirfRank != null && rec.nirfRank > 0) patch.nirfRank = rec.nirfRank;
      if (rec.nirfScore != null) patch.nirfScore = rec.nirfScore;
      if (rec.nirfCategories) patch.nirfCategories = rec.nirfCategories;
      if (rec.nirfParticipant) patch.nirfParticipant = true;
      if (rec.fakeUniversity) patch.fakeUniversity = true;
      if (rec.ugcStatus && !rec.fakeUniversity) patch.ugcStatus = rec.ugcStatus;
      if (rec.district) patch.district = rec.district;
      if (rec.university) patch.university = rec.university;
      if (rec.established) patch.established = rec.established;
      if (rec.teachingUpto) patch.teachingUpto = rec.teachingUpto;
      if (rec.govtType) patch.govtType = rec.govtType;
      if (rec.aidedStatus) patch.aidedStatus = rec.aidedStatus;
      if (rec.website) patch.website = rec.website;
      if (rec.address) patch.address = rec.address;
      if (rec.aisheCode) patch.aisheCode = rec.aisheCode;
      if (Object.keys(patch).length) {
        await prisma.college.update({ where: { id: match.id }, data: patch });
        updated++;
      }
    } else {
      let slug = slugify(rec.name);
      let s = slug, i = 2;
      while (slugTries.has(s)) s = `${slug}-${i++}`;
      slugTries.add(s);
      creates.push({
        slug: s,
        name: rec.name.slice(0, 190),
        type: rec.type,
        category: rec.category,
        streams: rec.streams,
        established: rec.established,
        university: rec.university?.slice(0, 180) || null,
        approvalBody: rec.approvalBody,
        nirfRank: rec.nirfRank,
        nirfScore: rec.nirfScore,
        nirfCategories: rec.nirfCategories?.slice(0, 300) || null,
        nirfParticipant: rec.nirfParticipant,
        teachingUpto: rec.teachingUpto,
        govtType: rec.govtType,
        aidedStatus: rec.aidedStatus,
        ugcStatus: rec.ugcStatus,
        fakeUniversity: rec.fakeUniversity,
        city: (rec.city || rec.state).slice(0, 80),
        district: rec.district?.slice(0, 80) || null,
        state: rec.state.slice(0, 80),
        address: rec.address?.slice(0, 300) || null,
        website: rec.website,
        aisheCode: rec.aisheCode || null,
        dataSource: rec.dataSource,
        completeness: rec.nirfRank ? 45 : 35,
      });
    }
  }

  // batch create
  for (let i = 0; i < creates.length; i += 500) {
    await prisma.college.createMany({ data: creates.slice(i, i + 500) });
    created += Math.min(500, creates.length - i);
    console.log(`  created ${Math.min(i + 500, creates.length)}/${creates.length}`);
  }

  // ---- final stats ----
  const [total, unisDb, collegesDb, rankedDb, fakesDb, nirfPart] = await Promise.all([
    prisma.college.count(),
    prisma.college.count({ where: { type: "University" } }),
    prisma.college.count({ where: { type: "College" } }),
    prisma.college.count({ where: { nirfRank: { not: null } } }),
    prisma.college.count({ where: { fakeUniversity: true } }),
    prisma.college.count({ where: { nirfParticipant: true } }),
  ]);
  console.log(`\n=== DONE ===`);
  console.log(`created: ${created}, updated existing: ${updated}`);
  console.log(`DB now: ${total} institutions | ${unisDb} universities | ${collegesDb} colleges`);
  console.log(`NIRF ranked: ${rankedDb} | NIRF participants: ${nirfPart} | fake-flagged: ${fakesDb}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
