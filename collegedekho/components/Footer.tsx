import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-2 md:grid-cols-5 gap-8">
        <div className="col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg bg-brand flex items-center justify-center text-white font-bold">
              ग
            </div>
            <span className="font-bold text-white text-lg">
              College<span className="text-blue-400">Saarthi</span>
            </span>
          </div>
          <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
            India&apos;s growing college discovery platform. Search universities and colleges,
            compare fees, courses, cutoffs and admissions - built on verified data.
          </p>
          <div className="mt-4 text-xs text-slate-500">
            Demo build - data shown is illustrative. Production data is sourced from AISHE, UGC,
            AICTE and official college publications.
          </div>
        </div>

        <div>
          <div className="text-white font-semibold text-sm mb-3">Explore</div>
          <ul className="space-y-2 text-sm">
            <li><Link href="/colleges?type=University" className="hover:text-white">Universities</Link></li>
            <li><Link href="/colleges?type=College" className="hover:text-white">Colleges</Link></li>
            <li><Link href="/colleges?stream=Engineering" className="hover:text-white">Engineering</Link></li>
            <li><Link href="/colleges?stream=Medical" className="hover:text-white">Medical</Link></li>
            <li><Link href="/colleges?stream=Management" className="hover:text-white">Management</Link></li>
          </ul>
        </div>

        <div>
          <div className="text-white font-semibold text-sm mb-3">Top States</div>
          <ul className="space-y-2 text-sm">
            <li><Link href="/colleges?state=Delhi" className="hover:text-white">Delhi</Link></li>
            <li><Link href="/colleges?state=Maharashtra" className="hover:text-white">Maharashtra</Link></li>
            <li><Link href="/colleges?state=Tamil%20Nadu" className="hover:text-white">Tamil Nadu</Link></li>
            <li><Link href="/colleges?state=Karnataka" className="hover:text-white">Karnataka</Link></li>
            <li><Link href="/colleges?state=Uttar%20Pradesh" className="hover:text-white">Uttar Pradesh</Link></li>
          </ul>
        </div>

        <div>
          <div className="text-white font-semibold text-sm mb-3">Platform</div>
          <ul className="space-y-2 text-sm">
            <li><Link href="/admin" className="hover:text-white">Admin &amp; Data Pipeline</Link></li>
            <li><Link href="/shortlist" className="hover:text-white">My Shortlist</Link></li>
            <li><span className="text-slate-500">Data sources: AISHE, UGC, AICTE, NIRF</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        © 2026 CollegeSaarthi. For demonstration purposes.
      </div>
    </footer>
  );
}
