/**
 * Convert AISHE institutions.json -> importer-ready CSV.
 *
 * Source: brahmjotsingh0/aishe-institutions-list (70,865 rows, fields:
 *   aishe_code, name, state, district)
 *
 * Transformations:
 *   - code prefix -> type:  C=College, U=University, S=Standalone Institution, R=Research Institute
 *   - name keywords -> streams tag (Engineering, Medical, Nursing, ...)
 *   - district -> city (site displays city on cards; district is the best proxy)
 *   - dedup within file by aishe_code (keep first)
 */
import * as fs from "fs";

const SRC = "data/aishe-institutions.json";
const OUT = "data/aishe-full.csv";

const TYPE_BY_PREFIX = { C: "College", U: "University", S: "Standalone Institution", R: "Research Institute" };

const STREAM_RULES = [
  [/nursing/i, "Nursing,Medical"],
  [/medical|medicine|\bdental\b|ayurved|homeopath|siddha|unani|physiotherapy|\bhospital\b|paramedical/i, "Medical"],
  [/pharmacy|pharmaceutical/i, "Pharmacy"],
  [/law|legal stud/i, "Law"],
  [/polytechnic|engineering|institute of technology|technolog|technical educ|industrial training|\biti\b|craftsman/i, "Engineering"],
  [/architecture|planning/i, "Engineering,Arts"],
  [/management|business admin|\bmba\b|\bb\.?ed\b|business school|hotel manage|catering|commerce|co-?operative/i, "Management"],
  [/teacher|education|educational train/i, "Education"],
  [/agricultur|horticultur|veterinar|fisher|animal husband|forestry|dairy/i, "Agriculture"],
  [/social work|fine arts|art & craft|design|music|fashion/i, "Arts"],
  [/research|scientific ind|csir|\bisro\b|\bdrdo\b|survey of india/i, "Science"],
];

function streamsFromName(name) {
  for (const [re, streams] of STREAM_RULES) {
    if (re.test(name)) return streams;
  }
  return "Arts,Science,Commerce";
}

function cleanCity(district) {
  if (!district) return "";
  return district.replace(/\s+district\s*$/i, "").trim();
}

function csvCell(v) {
  v = String(v ?? "");
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const raw = JSON.parse(fs.readFileSync(SRC, "utf-8"));
console.log(`Source rows: ${raw.length}`);

const byCode = new Map();
let dupRows = 0, noCode = 0, noName = 0;
for (const r of raw) {
  const name = (r.name || "").trim();
  const code = (r.aishe_code || "").trim();
  if (!name) { noName++; continue; }
  if (!code) { noCode++; continue; }
  if (byCode.has(code)) { dupRows++; continue; }
  byCode.set(code, {
    name,
    aisheCode: code,
    type: TYPE_BY_PREFIX[code[0]] || "College",
    state: (r.state || "").trim(),
    district: (r.district || "").trim(),
  });
}

console.log(`Unique by aishe_code: ${byCode.size} (dups removed: ${dupRows}, no name: ${noName}, no code: ${noCode})`);

const header = "name,aisheCode,type,streams,state,district,city";
const lines = [header];
const streamCounts = {};
for (const r of byCode.values()) {
  const streams = streamsFromName(r.name);
  streamCounts[streams] = (streamCounts[streams] || 0) + 1;
  const city = cleanCity(r.district);
  lines.push([r.name, r.aisheCode, r.type, streams, r.state, r.district, city].map(csvCell).join(","));
}
fs.writeFileSync(OUT, lines.join("\n"), "utf-8");
console.log(`Wrote ${lines.length - 1} rows to ${OUT}`);
console.log("Stream tag distribution:");
for (const [k, v] of Object.entries(streamCounts).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${k}: ${v.toLocaleString()}`);
}
