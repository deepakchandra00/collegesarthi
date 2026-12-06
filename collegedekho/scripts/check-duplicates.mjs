/**
 * Detect near-duplicate colleges: existing UGC/NIRF rows vs newly imported
 * AISHE rows. Match on normalized(name) + state, then compare details.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function main() {
  // rows that had a data source (UGC / NIRF) = curated rows
  const curated = await prisma.college.findMany({
    where: { dataSource: { in: ["UGC", "NIRF", "UGC Fake List"] } },
    select: { id: true, name: true, state: true, city: true, slug: true, aisheCode: true },
  });
  const aisheRows = await prisma.college.findMany({
    where: { dataSource: null, aisheCode: { not: null } },
    select: { id: true, name: true, state: true, city: true, slug: true, aisheCode: true },
  });

  console.log(`curated rows: ${curated.length}, AISHE rows: ${aisheRows.length}`);

  const aisheByKey = new Map();
  for (const r of aisheRows) {
    const k = `${norm(r.name)}|${norm(r.state)}`;
    if (!aisheByKey.has(k)) aisheByKey.set(k, []);
    aisheByKey.get(k).push(r);
  }

  const matches = [];
  for (const c of curated) {
    const k = `${norm(c.name)}|${norm(c.state)}`;
    const hit = aisheByKey.get(k);
    if (hit) for (const h of hit) matches.push({ curated: c, aishe: h });
  }

  console.log(`normalized name+state matches: ${matches.length}`);
  console.log("sample matches (curated name -> AISHE name):");
  for (const m of matches.slice(0, 8)) {
    console.log(`  [${m.curated.city || "-"}] ${m.curated.name}  ->  [${m.aishe.city || "-"}] ${m.aishe.name} (${m.aishe.aisheCode})`);
  }

  // save full match list for the merge step
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
