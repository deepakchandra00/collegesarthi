import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/colleges/suggest?q=... - search autocomplete suggestions
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (q.length < 2) return NextResponse.json({ suggestions: [] });

  const colleges = await prisma.college.findMany({
    where: {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { state: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
      ],
    },
    take: 8,
    orderBy: [{ rating: "desc" }],
    select: {
      slug: true, name: true, city: true, state: true,
      category: true, type: true, rating: true,
    },
  });

  return NextResponse.json({ suggestions: colleges });
}
