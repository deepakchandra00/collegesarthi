/**
 * Merge near-duplicate AISHE rows into curated (UGC/NIRF) rows.
 *
 * Safety rules:
 *   - Only 1:1 normalized(name)+state matches (skip ambiguous generic names)
 *   - City/district must agree textually (or one side empty)
 *   - Never touches "UGC Fake List" curated rows
 *   - Never overwrites a non-empty field on the curated row
 *   - Refuses to delete an AISHE row that has courses/enquiries attached
 *
 * Usage: node scripts/merge-aishe-duplicates.mjs [--dry]
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DRY = process.argv.includes("--dry");
const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function main() {
  const curated = await prisma.college.findMany({
    where: { dataSource: { in: ["UGC", "NIRF"] }, aisheCode: null },
    select: { id: true, name: true, state: true, city: true, district: true, slug: true },
  });
  const aisheRows = await prisma.college.findMany({
    where: { dataSource: null, aisheCode: { not: null } },
    select: { id: true, name: true, state: true, city: true, district: true, slug: true, aisheCode: true },
  });
  console.log(`curated (no code): ${curated.length}, AISHE rows: ${aisheRows.length}`);

  // group both sides by normalized name+state
  const curByKey = new Map(), aisByKey = new Map();
  for (const r of curated) {
    const k = `${norm(r.name)}|${norm(r.state)}`;
    (curByKey.get(k) || curByKey.set(k, []).get(k)).push(r);
  }
  for (const r of aisheRows) {
    const k = `${norm(r.name)}|${norm(r.state)}`;
    (aisByKey.get(k) || aisByKey.set(k, []).get(k)).push(r);
  }

  let tierA = [], tierB = 0;
  for (const [k, curList] of curByKey) {
    const aisList = aisByKey.get(k);
    if (!aisList) continue;
    if (curList.length !== 1 || aisList.length !== 1) { tierB++; continue; } // ambiguous
    const c = curList[0], a = aisList[0];
    const nc = norm(c.city), nd = norm(a.district);
    if (nc && nd && nc !== nd) { tierB++; continue; } // city/district contradiction
    tierA.push({ curated: c, aishe: a });
  }
  console.log(`safe 1:1 merges: ${tierA.length}, skipped (ambiguous/contradictory): ${tierB}`);

  if (DRY) {
    for (const m of tierA.slice(0, 10)) {
      console.log(`  ${m.curated.name} [${m.curated.city || "-"}] <- ${m.aishe.name} [${m.aishe.district}] (${m.aishe.aisheCode})`);
    }
    await prisma.$disconnect();
    return;
  }

  // safety: which AISHE rows have courses or enquiries attached?
  const aisIds = tierA.map((m) => m.aishe.id);
  const [coursesOnAis, enquiriesOnAis] = await Promise.all([
    prisma.course.groupBy({ by: ["collegeId"], where: { collegeId: { in: aisIds } } }),
    prisma.enquiry.groupBy({ by: ["collegeId"], where: { collegeId: { in: aisIds } } }),
  ]);
  const blocked = new Set([...coursesOnAis, ...enquiriesOnAis].map((g) => g.collegeId));
  console.log(`AISHE rows with attached courses/enquiries (kept, not merged): ${blocked.size}`);

  let merged = 0, blockedSkipped = 0;
  for (const m of tierA) {
    if (blocked.has(m.aishe.id)) { blockedSkipped++; continue; }
    // delete duplicate first, then stamp the code on the curated row
    // (aisheCode is unique — both rows must never hold it at once)
    await prisma.college.delete({ where: { id: m.aishe.id } });
    const patch = { aisheCode: m.aishe.aisheCode };
    if (!m.curated.district) patch.district = m.aishe.district || null;
    await prisma.college.update({ where: { id: m.curated.id }, data: patch });
    merged++;
  }
  console.log(`Merged & deleted duplicates: ${merged}, blocked: ${blockedSkipped}`);

  const total = await prisma.college.count();
  const withCode = await prisma.college.count({ where: { aisheCode: { not: null } } });
  console.log(`Total colleges now: ${total.toLocaleString()}, with AISHE code: ${withCode.toLocaleString()}`);

  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
