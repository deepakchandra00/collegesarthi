import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/colleges/[slug] - college detail with courses, cutoffs, facilities, similar colleges
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const college = await prisma.college.findUnique({
    where: { slug },
    include: {
      courses: { orderBy: [{ level: "asc" }, { name: "asc" }] },
      cutoffs: { orderBy: [{ year: "desc" }, { closingRank: "asc" }] },
      facilities: true,
    },
  });

  if (!college) {
    return NextResponse.json({ error: "College not found" }, { status: 404 });
  }

  // similar colleges: same category or state, exclude self
  const similar = await prisma.college.findMany({
    where: {
      id: { not: college.id },
      OR: [
        { category: college.category || undefined },
        { state: college.state },
        { type: college.type },
      ],
    },
    take: 4,
    orderBy: [{ rating: "desc" }],
    select: {
      id: true, slug: true, name: true, city: true, state: true,
      type: true, category: true, rating: true, feesMin: true, feesMax: true,
      nirfRank: true, imageUrl: true, streams: true, hostelAvailable: true,
    },
  });

  return NextResponse.json({ college, similar });
}
