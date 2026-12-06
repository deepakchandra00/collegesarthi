import Link from "next/link";
import { prisma } from "@/lib/prisma";
import CollegeCard from "@/components/CollegeCard";
import HeroSearch from "@/components/HeroSearch";

export const dynamic = "force-dynamic";

const STREAMS = [
  { name: "Engineering", icon: "⚙️", courses: "B.Tech, M.Tech, Diploma" },
  { name: "Medical", icon: "🩺", courses: "MBBS, BDS, B.Sc Nursing" },
  { name: "Management", icon: "📊", courses: "BBA, MBA, PGDM" },
  { name: "Law", icon: "⚖️", courses: "BA LLB, LLM" },
  { name: "Science", icon: "🔬", courses: "B.Sc, M.Sc" },
  { name: "Arts", icon: "🎭", courses: "BA, MA" },
  { name: "Commerce", icon: "💼", courses: "B.Com, M.Com, CA" },
  { name: "Pharmacy", icon: "💊", courses: "B.Pharm, D.Pharm" },
];

export default async function HomePage() {
  const [totalColleges, totalUniversities, totalCourses, featured, topNirf, states] =
    await Promise.all([
      prisma.college.count(),
      prisma.college.count({ where: { type: "University" } }),
      prisma.course.count(),
      prisma.college.findMany({
        where: { rating: { gte: 4 } },
        orderBy: [{ rating: "desc" }, { reviewsCount: "desc" }],
        take: 6,
      }),
      prisma.college.findMany({
        where: { nirfRank: { not: null } },
        orderBy: { nirfRank: "asc" },
        take: 8,
        select: { id: true, slug: true, name: true, nirfRank: true, city: true, state: true, category: true },
      }),
      prisma.college.groupBy({
        by: ["state"],
        _count: { state: true },
        orderBy: { _count: { state: "desc" } },
        take: 12,
      }),
    ]);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-dark via-brand to-blue-700 text-white">
        <div className="max-w-5xl mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
            Find Your Perfect College
          </h1>
          <p className="mt-3 text-blue-100 text-sm md:text-lg">
            Search colleges &amp; universities across India - compare fees, courses, cutoffs,
            placements and admissions
          </p>
          <HeroSearch />
          <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs">
            <span className="text-blue-200">Trending:</span>
            {["IIT Delhi", "Medical in Delhi", "MBA", "Engineering in Tamil Nadu"].map((t) => (
              <Link
                key={t}
                href={`/colleges?q=${encodeURIComponent(t)}`}
                className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-full px-3 py-1 transition-colors"
              >
                {t}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="max-w-6xl mx-auto px-4 -mt-7">
        <div className="bg-white rounded-xl shadow-lg border border-slate-100 grid grid-cols-2 md:grid-cols-4 divide-x divide-slate-100">
          {[
            { label: "Colleges", value: `${totalColleges}+` },
            { label: "Universities", value: `${totalUniversities}+` },
            { label: "Courses listed", value: `${totalCourses}+` },
            { label: "Data sources", value: "AISHE / UGC / AICTE" },
          ].map((s) => (
            <div key={s.label} className="py-5 text-center">
              <div className="text-2xl font-bold text-brand">{s.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Streams */}
      <section className="max-w-6xl mx-auto px-4 mt-14">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-slate-900">Explore by Stream</h2>
            <p className="text-sm text-slate-500 mt-1">Choose a field to browse colleges</p>
          </div>
          <Link href="/colleges" className="text-sm font-semibold text-brand hover:underline">
            Browse all →
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {STREAMS.map((s) => (
            <Link
              key={s.name}
              href={`/colleges?stream=${encodeURIComponent(s.name)}`}
              className="bg-white border border-slate-200 rounded-xl p-4 hover:border-brand/50 hover:shadow-md transition-all group"
            >
              <div className="text-2xl">{s.icon}</div>
              <div className="font-semibold text-slate-800 mt-2 group-hover:text-brand transition-colors">
                {s.name}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{s.courses}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured colleges */}
      <section className="max-w-6xl mx-auto px-4 mt-14">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-slate-900">Featured Colleges</h2>
            <p className="text-sm text-slate-500 mt-1">Highest rated institutions on the platform</p>
          </div>
          <Link href="/colleges?sort=rating" className="text-sm font-semibold text-brand hover:underline">
            View all →
          </Link>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {featured.map((c) => (
            <CollegeCard key={c.id} college={c} />
          ))}
        </div>
      </section>

      {/* NIRF ranking strip */}
      <section className="max-w-6xl mx-auto px-4 mt-14">
        <h2 className="text-xl md:text-2xl font-bold text-slate-900 mb-5">
          Top NIRF Ranked Institutions
        </h2>
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {topNirf.map((c) => (
            <Link
              key={c.id}
              href={`/colleges/${c.slug}`}
              className="flex items-center gap-4 px-5 py-3.5 hover:bg-brand-light/50 transition-colors"
            >
              <span className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 font-bold text-sm flex items-center justify-center shrink-0">
                #{c.nirfRank}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800 text-sm truncate">{c.name}</div>
                <div className="text-xs text-slate-500">
                  {c.city}, {c.state}
                </div>
              </div>
              <span className="text-xs text-slate-400 hidden sm:block">{c.category}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* States */}
      <section className="max-w-6xl mx-auto px-4 mt-14 mb-4">
        <h2 className="text-xl md:text-2xl font-bold text-slate-900 mb-5">Popular States</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {states.map((s) => (
            <Link
              key={s.state}
              href={`/colleges?state=${encodeURIComponent(s.state)}`}
              className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-center hover:border-brand/50 hover:shadow-sm transition-all"
            >
              <div className="text-sm font-semibold text-slate-700">{s.state}</div>
              <div className="text-xs text-slate-400">{s._count.state} institutions</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
