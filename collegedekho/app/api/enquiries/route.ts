import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

// POST /api/enquiries - create a lead (admission enquiry)
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const { collegeId, name, email, phone, course, message } = body || {};

  if (!collegeId || !name || !phone) {
    return NextResponse.json(
      { error: "collegeId, name and phone are required" },
      { status: 400 }
    );
  }
  if (!/^\+?[\d\s-]{10,15}$/.test(String(phone))) {
    return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
  }

  const college = await prisma.college.findUnique({ where: { id: collegeId } });
  if (!college) return NextResponse.json({ error: "College not found" }, { status: 404 });

  const enquiry = await prisma.enquiry.create({
    data: {
      collegeId,
      name: String(name).slice(0, 120),
      email: email ? String(email).slice(0, 160) : null,
      phone: String(phone).slice(0, 20),
      course: course ? String(course).slice(0, 160) : null,
      message: message ? String(message).slice(0, 1000) : null,
    },
  });

  return NextResponse.json({ ok: true, id: enquiry.id }, { status: 201 });
}

// GET /api/enquiries - admin: list enquiries
export async function GET(req: NextRequest) {
  const authError = requireAdmin(req);
  if (authError) return authError;

  const enquiries = await prisma.enquiry.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { college: { select: { name: true, slug: true } } },
  });
  return NextResponse.json({ enquiries });
}
