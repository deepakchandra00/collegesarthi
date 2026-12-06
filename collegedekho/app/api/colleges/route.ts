import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// GET /api/colleges - list with search, filters, sort, pagination
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;

  const q = sp.get("q")?.trim() || "";
  const type = sp.get("type") || "";
  const category = sp.get("category") || "";
  const state = sp.get("state") || "";
  const stream = sp.get("stream") || "";
  const exam = sp.get("exam") || "";
  const minFees = parseInt(sp.get("minFees") || "0", 10) || undefined;
  const maxFees = parseInt(sp.get("maxFees") || "0", 10) || undefined;
  const minRating = parseFloat(sp.get("minRating") || "0") || undefined;
  const nirfOnly = sp.get("nirfOnly") === "1";
  const hostelOnly = sp.get("hostelOnly") === "1";
  const sort = sp.get("sort") || "relevance";
  const page = Math.max(1, parseInt(sp.get("page") || "1", 10));
  const perPage = Math.min(50, Math.max(1, parseInt(sp.get("perPage") || "12", 10)));

  const where: Prisma.CollegeWhereInput = {};

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { state: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
      { university: { contains: q, mode: "insensitive" } },
    ];
  }
  if (type) where.type = type;
  if (category) where.category = category;
  if (state) where.state = state;
  if (stream) where.streams = { contains: stream, mode: "insensitive" };
  if (exam) where.examsAccepted = { contains: exam, mode: "insensitive" };
  if (nirfOnly) where.nirfRank = { not: null };
  if (hostelOnly) where.hostelAvailable = true;
  if (minRating) where.rating = { gte: minRating };
  if (minFees || maxFees) {
    where.feesMin = {};
    if (maxFees) {
      // college is affordable if its minimum fee is below the budget ceiling
      where.feesMin.lte = maxFees;
    }
    if (minFees) where.feesMin.gte = minFees;
  }

  const orderBy: Prisma.CollegeOrderByWithRelationInput[] =
    sort === "feesLow"
      ? [{ feesMin: "asc" }]
      : sort === "feesHigh"
      ? [{ feesMin: "desc" }]
      : sort === "rating"
      ? [{ rating: "desc" }, { reviewsCount: "desc" }]
      : sort === "nirf"
      ? [{ nirfRank: "asc" }]
      : sort === "name"
      ? [{ name: "asc" }]
      : [{ rating: "desc" }, { nirfRank: "asc" }, { reviewsCount: "desc" }];

  const [total, colleges] = await Promise.all([
    prisma.college.count({ where }),
    prisma.college.findMany({
      where,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
      include: { courses: { select: { name: true, feesAnnual: true } } },
    }),
  ]);

  // facets for filter counts
  const [states, categories, streamsRaw, examsRaw, types] = await Promise.all([
    prisma.college.groupBy({ by: ["state"], where, _count: { state: true }, orderBy: { _count: { state: "desc" } } }),
    prisma.college.groupBy({ by: ["category"], where, _count: { category: true }, orderBy: { _count: { category: "desc" } } }),
    prisma.college.findMany({ where, select: { streams: true } }),
    prisma.college.findMany({ where, select: { examsAccepted: true } }),
    prisma.college.groupBy({ by: ["type"], where, _count: { type: true }, orderBy: { _count: { type: "desc" } } }),
  ]);

  const streamSet = new Map<string, number>();
  for (const row of streamsRaw) {
    for (const s of row.streams.split(",").map((x) => x.trim()).filter(Boolean)) {
      streamSet.set(s, (streamSet.get(s) || 0) + 1);
    }
  }
  const examSet = new Map<string, number>();
  for (const row of examsRaw) {
    if (!row.examsAccepted) continue;
    for (const e of row.examsAccepted.split(",").map((x) => x.trim()).filter(Boolean)) {
      examSet.set(e, (examSet.get(e) || 0) + 1);
    }
  }

  return NextResponse.json({
    total,
    page,
    perPage,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
    colleges,
    facets: {
      states: states.map((s) => ({ value: s.state, count: s._count.state })).filter((s) => s.value),
      categories: categories.map((c) => ({ value: c.category || "", count: c._count.category })).filter((c) => c.value),
      types: types.map((t) => ({ value: t.type, count: t._count.type })).filter((t) => t.value),
      streams: [...streamSet.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count),
      exams: [...examSet.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count),
    },
  });
}
