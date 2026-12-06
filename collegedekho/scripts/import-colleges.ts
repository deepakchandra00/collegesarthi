/**
 * CSV Importer - loads college lists into the database.
 *
 * Usage:
 *   npm run import-colleges path/to/file.csv [--upsert]
 *
 * Designed for:
 *   - AISHE institutional directory exports (aisheCode = master dedup key)
 *   - UGC / AICTE / NAAC lists
 *   - Your research team's filled spreadsheets (fees, courses...)
 *
 * Expected CSV columns (case-insensitive, all optional except name):
 *   name, aisheCode, type, category, streams, established, university,
 *   approvalBody, accreditation, city, district, state, website, phone,
 *   email, feesMin, feesMax, examsAccepted, campusSize, hostel (yes/no),
 *   rating, nirfRank, profileSummary
 *
 * Behavior:
 *   - Dedup: if a row's aisheCode matches an existing college -> skip
 *     (or update non-empty fields with --upsert)
 *   - Fuzzy name+state dedup as fallback when aisheCode is missing
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";

const prisma = new PrismaClient();

const HEADERS: Record<string, string> = {
  name: "name",
  collegename: "name",
  "institution name": "name",
  aishecode: "aisheCode",
  aishe: "aisheCode",
  type: "type",
  "institution type": "type",
  category: "category",
  streams: "streams",
  stream: "streams",
  established: "established",
  year: "established",
  university: "university",
  affiliatinguniversity: "university",
  approvalbody: "approvalBody",
  accreditation: "accreditation",
  naac: "accreditation",
  city: "city",
  district: "district",
  state: "state",
  "state name": "state",
  website: "website",
  url: "website",
  phone: "phone",
  email: "email",
  feesmin: "feesMin",
  minfees: "feesMin",
  feesmax: "feesMax",
  maxfees: "feesMax",
  examsaccepted: "examsAccepted",
  exams: "examsAccepted",
  campussize: "campusSize",
  hostel: "hostelAvailable",
  rating: "rating",
  nirfrank: "nirfRank",
  nirf: "nirfRank",
  profilesummary: "profileSummary",
  summary: "profileSummary",
  description: "profileSummary",
};

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let cur = [""];
  let inQuotes = false;
  let i = 0;
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cur[cur.length - 1] += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      cur[cur.length - 1] += ch; i++; continue;
    }
    if (ch === '"') { inQuotes = true; i++; continue; }
    if (ch === ",") { cur.push(""); i++; continue; }
    if (ch === "\n") { rows.push(cur); cur = [""]; i++; continue; }
    cur[cur.length - 1] += ch; i++;
  }
  if (cur.length > 1 || cur[0].trim()) rows.push(cur);

  if (rows.length < 2) return [];
  const headerCells = rows[0].map((h) => h.trim());
  const mapped = headerCells.map((h) => HEADERS[h.toLowerCase()] || null);

  const skipped: string[] = [];
  headerCells.forEach((h, idx) => { if (!mapped[idx]) skipped.push(h); });
  if (skipped.length) console.log(`  (ignored unmapped columns: ${skipped.join(", ")})`);

  const out: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    if (rows[r].every((c) => !c.trim())) continue;
    const obj: Record<string, string> = {};
    mapped.forEach((key, idx) => {
      if (key) obj[key] = (rows[r][idx] || "").trim();
    });
    out.push(obj);
  }
  return out;
}

function toInt(v?: string): number | null {
  if (!v) return null;
  const n = parseInt(v.replace(/[,\s]/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

function toFloat(v?: string): number | null {
  if (!v) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

async function main() {
  const args = process.argv.slice(2);
  const upsert = args.includes("--upsert");
  const file = args.find((a) => !a.startsWith("--"));

  if (!file || !fs.existsSync(file)) {
    console.error("Usage: npm run import-colleges <file.csv> [--upsert]");
    process.exit(1);
  }

  console.log(`Reading ${file}...`);
  const rows = parseCSV(fs.readFileSync(file, "utf-8"));
  console.log(`Parsed ${rows.length} data rows.`);

  let created = 0, updated = 0, skipped = 0;

  for (const row of rows) {
    const name = row.name?.trim();
    if (!name) { skipped++; continue; }

    // dedupe checks
    const existing = row.aisheCode
      ? await prisma.college.findUnique({ where: { aisheCode: row.aisheCode } })
      : await prisma.college.findFirst({ where: { name: { equals: name }, state: row.state || undefined } });

    if (existing && !upsert) { skipped++; continue; }

    const data = {
      name,
      aisheCode: row.aisheCode || null,
      type: row.type || "College",
      category: row.category || null,
      streams: row.streams || null,
      established: toInt(row.established) || null,
      university: row.university || null,
      approvalBody: row.approvalBody || null,
      accreditation: row.accreditation || null,
      city: row.city || "",
      district: row.district || null,
      state: row.state || "",
      website: row.website || null,
      phone: row.phone || null,
      email: row.email || null,
      feesMin: toInt(row.feesMin),
      feesMax: toInt(row.feesMax),
      examsAccepted: row.examsAccepted || null,
      campusSize: toInt(row.campusSize),
      hostelAvailable: /^(y|yes|true|1)$/i.test(row.hostelAvailable || ""),
      rating: toFloat(row.rating),
      nirfRank: toInt(row.nirfRank),
      profileSummary: row.profileSummary || null,
    };

    if (!data.streams) {
      // default stream guess from category
      const cat = (data.category || "").toLowerCase();
      if (cat.includes("engineer")) data.streams = "Engineering";
      else if (cat.includes("medical")) data.streams = "Medical";
      else if (cat.includes("management") || cat.includes("b-school")) data.streams = "Management";
      else if (cat.includes("law")) data.streams = "Law";
      else data.streams = "Arts,Science,Commerce";
    }

    if (existing) {
      // upsert: only fill fields that are currently empty
      const patch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) {
        if (v === null || v === "" || v === false) continue;
        if ((existing as any)[k] === null || (existing as any)[k] === "") patch[k] = v;
      }
      if (Object.keys(patch).length) {
        await prisma.college.update({ where: { id: existing.id }, data: patch });
        updated++;
      } else skipped++;
    } else {
      // unique slug: try base, then base-2, base-3, ... (same-name colleges
      // are common in AISHE, so a single state suffix is not enough)
      const base = slugify(name);
      let slug = base;
      let n = 1;
      while (await prisma.college.findUnique({ where: { slug } })) {
        n++;
        slug = `${base}-${n}`;
      }
      await prisma.college.create({ data: { ...data, slug } });
      created++;
    }
  }

  console.log(`\nDone: ${created} created, ${updated} updated, ${skipped} skipped.`);
  console.log(`Tip: re-run with --upsert to merge new data into existing colleges.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
