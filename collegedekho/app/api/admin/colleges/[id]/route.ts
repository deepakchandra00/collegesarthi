import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

function computeCompleteness(c: {
  profileSummary?: string | null;
  feesMin?: number | null;
  examsAccepted?: string | null;
  approvalBody?: string | null;
  accreditation?: string | null;
  campusSize?: number | null;
  established?: number | null;
  website?: string | null;
}, coursesCount: number, facilitiesCount: number, rating?: number | null): number {
  let score = 30; // identity + location always present
  if (c.profileSummary) score += 15;
  if (coursesCount > 0) score += 15;
  if (c.feesMin) score += 10;
  if (c.examsAccepted) score += 5;
  if (c.approvalBody) score += 5;
  if (c.accreditation) score += 5;
  if (facilitiesCount >= 4) score += 5;
  if (c.campusSize) score += 3;
  if (c.established) score += 2;
  if (rating) score += 5;
  return Math.min(score, 100);
}

// PATCH /api/admin/colleges/[id] - apply an AI draft (or manual edit) after review
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = requireAdmin(req);
  if (authError) return authError;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const college = await prisma.college.findUnique({ where: { id } });
  if (!college) return NextResponse.json({ error: "College not found" }, { status: 404 });

  const draft = body.draft || {};
  const sourceUrl: string | null = body.sourceUrl || null;
  const markVerified = body.verified === true;

  // Update scalar college fields (only non-null draft values overwrite)
  const update: Record<string, unknown> = {};
  if (draft.summary) update.profileSummary = draft.summary;
  if (draft.established) update.established = draft.established;
  if (draft.city) update.city = draft.city;
  if (draft.state) update.state = draft.state;
  if (draft.website) update.website = draft.website;
  if (draft.feesMin) update.feesMin = draft.feesMin;
  if (draft.feesMax) update.feesMax = draft.feesMax;
  if (draft.examsAccepted?.length) update.examsAccepted = draft.examsAccepted.join(",");
  if (markVerified) {
    update.verified = true;
    update.lastVerifiedAt = new Date();
  }

  // Replace courses with the reviewed draft (keeps history simple for v1)
  if (Array.isArray(draft.courses) && draft.courses.length > 0) {
    await prisma.course.deleteMany({ where: { collegeId: id } });
    await prisma.course.createMany({
      data: draft.courses.map((c: any) => ({
        collegeId: id,
        name: String(c.name).slice(0, 200),
        level: ["UG", "PG", "Diploma", "Doctoral"].includes(c.level) ? c.level : "UG",
        stream: c.stream || "Other",
        duration: c.duration || null,
        feesAnnual: c.feesAnnual || null,
        seatsTotal: c.seatsTotal || null,
        eligibility: c.eligibility || null,
        sourceUrl,
        confidence: Math.min(100, Math.max(0, Math.round(+c.confidence || 0))),
      })),
    });
  }

  if (Array.isArray(draft.facilities) && draft.facilities.length > 0) {
    await prisma.facility.deleteMany({ where: { collegeId: id } });
    await prisma.facility.createMany({
      data: draft.facilities.map((f: any) => ({ collegeId: id, name: String(f).slice(0, 80) })),
    });
  }

  const coursesCount = Array.isArray(draft.courses) ? draft.courses.length : await prisma.course.count({ where: { collegeId: id } });
  const facilitiesCount = Array.isArray(draft.facilities)
    ? draft.facilities.length
    : await prisma.facility.count({ where: { collegeId: id } });

  update.completeness = computeCompleteness(
    { ...college, ...(update as any) },
    coursesCount,
    facilitiesCount,
    (college as any).rating
  );

  const updated = await prisma.college.update({ where: { id }, data: update });
  return NextResponse.json({ ok: true, college: updated });
}
