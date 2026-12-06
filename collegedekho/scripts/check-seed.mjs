import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const c = async () => {
  const [
    total,
    universities,
    colleges,
    withNirf,
    withFees,
    courses,
    coursesWithFees,
    withStreams,
    withExams,
    fake,
    enquiries,
  ] = await Promise.all([
    prisma.college.count(),
    prisma.college.count({ where: { type: "University" } }),
    prisma.college.count({ where: { type: { not: "University" } } }),
    prisma.college.count({ where: { nirfRank: { not: null } } }),
    prisma.college.count({ where: { feesMin: { not: null } } }),
    prisma.course.count(),
    prisma.course.count({ where: { feesAnnual: { not: null } } }),
    prisma.college.count({ where: { streams: { not: "" } } }),
    prisma.college.count({ where: { examsAccepted: { not: "" } } }),
    prisma.college.count({ where: { fakeUniversity: true } }),
    prisma.enquiry.count(),
  ]);

  const bySource = await prisma.college.groupBy({
    by: ["dataSource"],
    _count: { dataSource: true },
  });

  const topStates = await prisma.college.groupBy({
    by: ["state"],
    where: { state: { not: "" } },
    _count: { state: true },
    orderBy: { _count: { state: "desc" } },
    take: 5,
  });

  const dbSizeRow = (await prisma.$queryRaw`SELECT page_count * page_size / 1024 / 1024 AS mb FROM pragma_page_count(), pragma_page_size()`)[0];
  const dbSize = Number(dbSizeRow.mb);

  console.log("=== CollegeSaarthi seed status ===");
  console.log(`DB size:              ${dbSize.toFixed(1)} MB`);
  console.log(`Total colleges:       ${total.toLocaleString()}`);
  console.log(`  Universities:       ${universities.toLocaleString()}`);
  console.log(`  Colleges (other):   ${colleges.toLocaleString()}`);
  console.log(`With NIRF rank:       ${withNirf}`);
  console.log(`With feesMin (top):   ${withFees}`);
  console.log(`With streams:         ${withStreams.toLocaleString()}`);
  console.log(`With exams accepted:  ${withExams.toLocaleString()}`);
  console.log(`Fake universities:    ${fake}`);
  console.log(`Course records:       ${courses.toLocaleString()}`);
  console.log(`Courses w/ fee data:  ${coursesWithFees}`);
  console.log(`Enquiries stored:     ${enquiries}`);
  console.log("--- by data source ---");
  for (const s of bySource) console.log(`  ${s.dataSource || "(none)"}: ${s._count.dataSource.toLocaleString()}`);
  console.log("--- top states ---");
  for (const s of topStates) console.log(`  ${s.state}: ${s._count.state.toLocaleString()}`);

  await prisma.$disconnect();
};

c().catch((e) => { console.error(e); process.exit(1); });
