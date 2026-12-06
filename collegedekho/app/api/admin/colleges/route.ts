import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/admin/colleges - review queue: colleges sorted by completeness (needs data first)
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim() || "";

  const colleges = await prisma.college.findMany({
    where: q ? { name: { contains: q } } : undefined,
    orderBy: [{ completeness: "asc" }, { name: "asc" }],
    take: 100,
    include: { _count: { select: { courses: true, enquiries: true } } },
  });

  const [totalColleges, totalCourses, verifiedCount, enquiryCount] = await Promise.all([
    prisma.college.count(),
    prisma.course.count(),
    prisma.college.count({ where: { verified: true } }),
    prisma.enquiry.count(),
  ]);

  return NextResponse.json({
    colleges,
    stats: { totalColleges, totalCourses, verifiedCount, enquiryCount },
  });
}
