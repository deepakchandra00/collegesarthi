import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultSqlitePath = path.resolve(__dirname, "../../db/custom.db");
const sqlitePath = process.env.SQLITE_PATH || defaultSqlitePath;

if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.startsWith("postgres")) {
  console.error("ERROR: Set DATABASE_URL to your PostgreSQL connection string before running.");
  process.exit(1);
}

const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
const prisma = new PrismaClient();

const toDate = (val, fallback = null) => {
  if (val === null || val === undefined || val === "") return fallback;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? fallback : d;
};

async function insertInBatches(label, rows, batchSize, insertFn) {
  console.log(`Migrating ${rows.length} ${label} rows...`);
  let done = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    await insertFn(chunk);
    done += chunk.length;
    if (done % 5000 === 0 || done === rows.length) {
      console.log(`  ${label}: ${done}/${rows.length}`);
    }
  }
}

async function main() {
  console.log(`Reading from SQLite: ${sqlitePath}`);

  const colleges = sqlite.prepare("SELECT * FROM College").all().map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    aisheCode: r.aisheCode ?? null,
    type: r.type,
    category: r.category ?? null,
    streams: r.streams ?? "",
    established: r.established ?? null,
    university: r.university ?? null,
    approvalBody: r.approvalBody ?? null,
    accreditation: r.accreditation ?? null,
    nirfRank: r.nirfRank ?? null,
    nirfScore: r.nirfScore ?? null,
    nirfCategories: r.nirfCategories ?? null,
    nirfParticipant: Boolean(r.nirfParticipant),
    teachingUpto: r.teachingUpto ?? null,
    govtType: r.govtType ?? null,
    aidedStatus: r.aidedStatus ?? null,
    ugcStatus: r.ugcStatus ?? null,
    fakeUniversity: Boolean(r.fakeUniversity),
    dataSource: r.dataSource ?? null,
    city: r.city,
    district: r.district ?? null,
    state: r.state,
    address: r.address ?? null,
    website: r.website ?? null,
    phone: r.phone ?? null,
    email: r.email ?? null,
    latitude: r.latitude ?? null,
    longitude: r.longitude ?? null,
    rating: r.rating ?? null,
    reviewsCount: r.reviewsCount ?? 0,
    feesMin: r.feesMin ?? null,
    feesMax: r.feesMax ?? null,
    examsAccepted: r.examsAccepted ?? null,
    campusSize: r.campusSize ?? null,
    hostelAvailable: Boolean(r.hostelAvailable),
    verified: Boolean(r.verified),
    lastVerifiedAt: toDate(r.lastVerifiedAt, null),
    completeness: r.completeness ?? 0,
    profileSummary: r.profileSummary ?? null,
    imageUrl: r.imageUrl ?? null,
    createdAt: toDate(r.createdAt, new Date()),
    updatedAt: toDate(r.updatedAt, new Date()),
  }));

  await insertInBatches("College", colleges, 500, (data) =>
    prisma.college.createMany({ data, skipDuplicates: true })
  );

  const courses = sqlite.prepare("SELECT * FROM Course").all().map((r) => ({
    id: r.id,
    collegeId: r.collegeId,
    name: r.name,
    level: r.level,
    stream: r.stream,
    duration: r.duration ?? null,
    feesAnnual: r.feesAnnual ?? null,
    seatsTotal: r.seatsTotal ?? null,
    eligibility: r.eligibility ?? null,
    sourceUrl: r.sourceUrl ?? null,
    confidence: r.confidence ?? 100,
    createdAt: toDate(r.createdAt, new Date()),
  }));

  await insertInBatches("Course", courses, 500, (data) =>
    prisma.course.createMany({ data, skipDuplicates: true })
  );

  const cutoffs = sqlite.prepare("SELECT * FROM Cutoff").all().map((r) => ({
    id: r.id,
    collegeId: r.collegeId,
    courseName: r.courseName,
    exam: r.exam,
    year: r.year,
    round: r.round ?? null,
    category: r.category ?? null,
    openingRank: r.openingRank ?? null,
    closingRank: r.closingRank ?? null,
    sourceUrl: r.sourceUrl ?? null,
    confidence: r.confidence ?? 100,
  }));

  await insertInBatches("Cutoff", cutoffs, 500, (data) =>
    prisma.cutoff.createMany({ data, skipDuplicates: true })
  );

  const facilities = sqlite.prepare("SELECT * FROM Facility").all().map((r) => ({
    id: r.id,
    collegeId: r.collegeId,
    name: r.name,
  }));

  await insertInBatches("Facility", facilities, 500, (data) =>
    prisma.facility.createMany({ data, skipDuplicates: true })
  );

  const enquiries = sqlite.prepare("SELECT * FROM Enquiry").all().map((r) => ({
    id: r.id,
    collegeId: r.collegeId,
    name: r.name,
    email: r.email ?? null,
    phone: r.phone,
    course: r.course ?? null,
    message: r.message ?? null,
    status: r.status ?? "new",
    createdAt: toDate(r.createdAt, new Date()),
  }));

  await insertInBatches("Enquiry", enquiries, 500, (data) =>
    prisma.enquiry.createMany({ data, skipDuplicates: true })
  );

  console.log("Migration complete!");
}

main()
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    sqlite.close();
  });
