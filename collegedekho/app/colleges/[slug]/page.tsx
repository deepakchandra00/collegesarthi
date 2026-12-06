import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { feeRange, formatINR, initials, avatarGradient } from "@/lib/format";
import EnquiryForm from "@/components/EnquiryForm";
import CourseTabs from "@/components/CourseTabs";

export const dynamic = "force-dynamic";

export default async function CollegeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const college = await prisma.college.findUnique({
    where: { slug },
    include: {
      courses: { orderBy: [{ level: "asc" }, { name: "asc" }] },
      cutoffs: { orderBy: [{ year: "desc" }, { closingRank: "asc" }] },
      facilities: true,
    },
  });

  if (!college) notFound();

  const similar = await prisma.college.findMany({
    where: {
      id: { not: college.id },
      OR: [{ category: college.category || undefined }, { state: college.state }],
    },
    orderBy: { rating: "desc" },
    take: 4,
    select: {
      id: true, slug: true, name: true, city: true, state: true,
      rating: true, feesMin: true, type: true, category: true, streams: true,
      nirfRank: true, hostelAvailable: true, established: true, examsAccepted: true,
      reviewsCount: true, feesMax: true,
    },
  });

  const ugCourses = college.courses.filter((c) => c.level === "UG");
  const pgCourses = college.courses.filter((c) => c.level === "PG");
  const otherCourses = college.courses.filter((c) => c.level === "Diploma" || c.level === "Doctoral");
  const exams = college.examsAccepted ? college.examsAccepted.split(",") : [];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Breadcrumb */}
      <nav className="text-xs text-slate-500 mb-4 flex flex-wrap items-center gap-1">
        <Link href="/" className="hover:text-brand">Home</Link> <span>/</span>
        <Link href="/colleges" className="hover:text-brand">Colleges</Link> <span>/</span>
        <Link href={`/colleges?state=${encodeURIComponent(college.state)}`} className="hover:text-brand">
          {college.state}
        </Link>{" "}
        <span>/</span>
        <span className="text-slate-700 font-medium">{college.name}</span>
      </nav>

      {/* Header card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 md:p-6">
        <div className="flex flex-col md:flex-row gap-5">
          <div
            className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${avatarGradient(
              college.name
            )} text-white font-bold text-2xl flex items-center justify-center shrink-0`}
          >
            {initials(college.name)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-xl md:text-2xl font-bold text-slate-900">{college.name}</h1>
              {college.verified && (
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.3 3.3 6.8-6.8a1 1 0 0 1 1.9.5z" />
                  </svg>
                  Verified
                </span>
              )}
            </div>
            <div className="text-sm text-slate-500">
              {college.city}, {college.state}
              {college.established ? ` • Estd. ${college.established}` : ""}
              {college.university ? ` • Affiliated to ${college.university}` : ""}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-full">
                {college.category || college.type}
              </span>
              {college.nirfRank && (
                <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-full">
                  NIRF Rank #{college.nirfRank}
                </span>
              )}
              {college.accreditation && (
                <span className="text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full">
                  {college.accreditation}
                </span>
              )}
              {college.approvalBody && (
                <span className="text-xs bg-slate-50 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-full">
                  Approved by {college.approvalBody}
                </span>
              )}
            </div>
          </div>
          <div className="md:text-right shrink-0 space-y-1.5">
            {college.rating != null && (
              <div className="text-2xl font-bold text-emerald-600">
                ★ {college.rating.toFixed(1)}
                <span className="text-xs text-slate-400 font-normal block">
                  {college.reviewsCount} reviews
                </span>
              </div>
            )}
            <div className="text-sm">
              <span className="text-slate-400 text-xs block">Annual Fees</span>
              <span className="font-semibold text-slate-800">
                {feeRange(college.feesMin, college.feesMax)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
          <Stat label="Courses" value={`${college.courses.length}+`} />
          <Stat label="Campus" value={college.campusSize ? `${college.campusSize} acres` : "—"} />
          <Stat label="Hostel" value={college.hostelAvailable ? "Available" : "Not available"} />
          <Stat
            label="Last verified"
            value={
              college.lastVerifiedAt
                ? new Date(college.lastVerifiedAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })
                : "—"
            }
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mt-6">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Overview */}
          <section className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-bold text-slate-900 text-lg mb-3">Overview</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {college.profileSummary ||
                `${college.name} is a ${college.category || college.type.toLowerCase()} located in ${college.city}, ${college.state}.`}
            </p>
            {exams.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
                  Exams Accepted
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {exams.map((e) => (
                    <Link
                      key={e}
                      href={`/colleges?exam=${encodeURIComponent(e)}`}
                      className="text-xs font-medium bg-brand-light text-brand px-2.5 py-1 rounded-full hover:bg-brand hover:text-white transition-colors"
                    >
                      {e}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Courses & Fees */}
          <section className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-bold text-slate-900 text-lg mb-1">Courses &amp; Fees</h2>
            <p className="text-xs text-slate-400 mb-4">
              {college.courses.length} courses offered
            </p>
            <CourseTabs
              ugCourses={ugCourses}
              pgCourses={pgCourses}
              otherCourses={otherCourses}
            />
          </section>

          {/* Cutoffs */}
          {college.cutoffs.length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 text-lg mb-4">Admission Cutoffs</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                      <th className="py-2 pr-4">Course</th>
                      <th className="py-2 pr-4">Exam</th>
                      <th className="py-2 pr-4">Year</th>
                      <th className="py-2 pr-4">Category</th>
                      <th className="py-2 pr-4">Opening Rank</th>
                      <th className="py-2">Closing Rank</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.cutoffs.map((c) => (
                      <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-2.5 pr-4 text-slate-700 max-w-[220px]">{c.courseName}</td>
                        <td className="py-2.5 pr-4">
                          <span className="text-xs font-semibold text-brand bg-brand-light px-2 py-0.5 rounded-full">
                            {c.exam}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-500">{c.year}</td>
                        <td className="py-2.5 pr-4 text-slate-500">{c.category || "—"}</td>
                        <td className="py-2.5 pr-4 font-medium text-slate-700">{c.openingRank ?? "—"}</td>
                        <td className="py-2.5 font-semibold text-slate-900">{c.closingRank ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-400 mt-3">
                Cutoffs are indicative, based on the latest available counselling data.
              </p>
            </section>
          )}

          {/* Facilities */}
          {college.facilities.length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 text-lg mb-4">
                Campus &amp; Facilities
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {college.facilities.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center gap-2 text-sm text-slate-600 bg-slate-50 rounded-lg px-3 py-2"
                  >
                    <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    {f.name}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar: enquiry + similar */}
        <div className="space-y-6">
          <EnquiryForm
            collegeId={college.id}
            collegeName={college.name}
            courses={college.courses.map((c) => c.name)}
          />

          {similar.length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="font-bold text-slate-900 mb-3">Similar Colleges</h3>
              <div className="space-y-3">
                {similar.map((s) => (
                  <Link
                    key={s.id}
                    href={`/colleges/${s.slug}`}
                    className="block border border-slate-100 rounded-lg p-3 hover:border-brand/40 hover:shadow-sm transition-all"
                  >
                    <div className="font-semibold text-sm text-slate-800 line-clamp-1">{s.name}</div>
                    <div className="flex items-center justify-between mt-1 text-xs text-slate-500">
                      <span>{s.city}</span>
                      {s.rating != null && <span className="text-emerald-600 font-semibold">★ {s.rating.toFixed(1)}</span>}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{formatINR(s.feesMin)} / yr</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 rounded-lg px-3 py-2.5">
      <div className="text-[11px] text-slate-400 uppercase tracking-wide">{label}</div>
      <div className="text-sm font-semibold text-slate-800 mt-0.5">{value}</div>
    </div>
  );
}
