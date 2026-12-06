"use client";

import { useState } from "react";

export default function EnquiryForm({
  collegeId,
  collegeName,
  courses,
}: {
  collegeId: string;
  collegeName: string;
  courses: string[];
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [course, setCourse] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collegeId, name, email, phone, course, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send");
      setStatus("sent");
    } catch (err: any) {
      setStatus("error");
      setError(err?.message || "Something went wrong");
    }
  };

  if (status === "sent") {
    return (
      <div className="bg-white rounded-xl border border-emerald-200 p-6 text-center" id="enquiry">
        <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <div className="font-bold text-slate-900">Enquiry sent!</div>
        <p className="text-sm text-slate-500 mt-1">
          Our counsellor will contact you about admissions at {collegeName}.
        </p>
        <button
          onClick={() => { setStatus("idle"); setName(""); setEmail(""); setPhone(""); setCourse(""); setMessage(""); }}
          className="mt-4 text-xs font-semibold text-brand hover:underline"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <div id="enquiry" className="bg-white rounded-xl border-2 border-brand/20 p-5">
      <div className="flex items-center gap-2 mb-1">
        <span className="bg-accent/10 text-accent text-xs font-bold px-2 py-0.5 rounded">
          FREE COUNSELLING
        </span>
      </div>
      <h3 className="font-bold text-slate-900">Get Admission Details</h3>
      <p className="text-xs text-slate-500 mt-1 mb-4">
        Apply / enquire about {collegeName} - fees, eligibility and seats
      </p>

      <form onSubmit={submit} className="space-y-3">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name *"
          className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        />
        <input
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Mobile number *"
          type="tel"
          className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          type="email"
          className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        />
        {courses.length > 0 && (
          <select
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="">Interested course (optional)</option>
            {courses.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Message (optional)"
          rows={2}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        />
        {status === "error" && (
          <div className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={status === "sending"}
          className="w-full bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-lg transition-colors"
        >
          {status === "sending" ? "Sending..." : "Submit Enquiry"}
        </button>
        <p className="text-[11px] text-slate-400 text-center">
          By submitting, you agree to be contacted for admission guidance.
        </p>
      </form>
    </div>
  );
}
