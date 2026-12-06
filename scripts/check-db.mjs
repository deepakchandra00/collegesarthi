// Status check: DB counts + sample rows for the collegedekho app
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient({ datasources: { db: { url: 'file:/home/z/my-project/collegedekho/prisma/dev.db' } } });

const models = ['college', 'university', 'nirfRanking', 'course', 'enquiry'];

try {
  console.log('=== TABLE COUNTS ===');
  for (const name of models) {
    try {
      const n = await db[name].count();
      console.log(`${name}: ${n}`);
    } catch (e) {
      console.log(`${name}: ERROR ${e.message.split('\n')[0]}`);
    }
  }

  console.log('\n=== SAMPLE COLLEGES (first 5) ===');
  const colleges = await db.college.findMany({ take: 5, orderBy: { id: 'asc' } });
  colleges.forEach(c => console.log(`#${c.id} ${c.name} | ${c.city || '-'} ${c.state || '-'} | ${c.type || '-'} | nirf: ${c.nirfRank ?? '-'}`));

  console.log('\n=== SAMPLE NIRF RANKINGS (first 5) ===');
  try {
    const ranks = await db.nirfRanking.findMany({ take: 5 });
    ranks.forEach(r => console.log(JSON.stringify(r).slice(0, 200)));
  } catch (e) { console.log('skip:', e.message.split('\n')[0]); }

  console.log('\n=== STATE DISTRIBUTION (top 10) ===');
  const grouped = await db.college.groupBy({ by: ['state'], _count: { _all: true }, orderBy: { _count: { state: 'desc' } }, take: 10 });
  grouped.forEach(g => console.log(`${g.state || 'null'}: ${g._count._all}`));

  console.log('\n=== NIRF YEAR/CATEGORY CHECK ===');
  try {
    const rk = await db.nirfRanking.groupBy({ by: ['year', 'category'], _count: { _all: true }, take: 15 });
    rk.forEach(r => console.log(`${r.year} ${r.category}: ${r._count._all}`));
  } catch (e) { console.log('skip:', e.message.split('\n')[0]); }
} finally {
  await db.$disconnect();
}
