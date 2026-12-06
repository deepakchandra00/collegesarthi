import { NextRequest, NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import { requireAdmin } from "@/lib/admin-auth";

/**
 * POST /api/admin/extract
 * Body: { url: string, collegeName?: string }
 *
 * AI data pipeline: fetches a college website, extracts structured data
 * (courses, fees, seats, facilities, summary) with an LLM, and returns a
 * draft with confidence scores - WITHOUT writing to the database.
 * The admin reviews the draft and applies it via PATCH /api/admin/colleges/[id].
 */
export const maxDuration = 120;

const EXTRACT_PROMPT = `You are a data extraction engine for an Indian college directory.
From the website content below, extract structured data about the college/university.

Rules:
- Extract ONLY facts explicitly stated in the content. NEVER invent or guess values.
- If a field is not found, use null. If unsure, use null.
- Fees are ANNUAL fees in INR (numbers only, no commas or currency symbols).
- Course level: UG, PG, Diploma, or Doctoral.
- Stream: one of Engineering, Medical, Management, Science, Arts, Commerce, Law, Pharmacy, Nursing, Education, Agriculture, or Other.
- Estimate confidence per course (0-100): 95 if fee/seats explicitly listed, 70 if course listed but details missing, 40 if inferred from generic text.
- summary: 2-3 factual sentences based strictly on the content.

Respond with VALID JSON ONLY (no markdown, no explanation) in this exact shape:
{
  "summary": string | null,
  "established": number | null,
  "city": string | null,
  "state": string | null,
  "website": string | null,
  "feesMin": number | null,
  "feesMax": number | null,
  "examsAccepted": string[] | null,
  "facilities": string[],
  "courses": [
    { "name": string, "level": "UG"|"PG"|"Diploma"|"Doctoral", "stream": string, "duration": string | null, "feesAnnual": number | null, "seatsTotal": number | null, "eligibility": string | null, "confidence": number }
  ]
}`;

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function safeParseJson(text: string): any | null {
  // LLMs sometimes wrap JSON in ```json fences
  const cleaned = text.replace(/```json?/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: NextRequest) {
  const authError = requireAdmin(req);
  if (authError) return authError;

  const body = await req.json().catch(() => null);
  const url = body?.url as string | undefined;

  if (!url || !/^https?:\/\/.+\..+/.test(url)) {
    return NextResponse.json({ error: "A valid http(s) URL is required" }, { status: 400 });
  }

  // 1. Fetch the page
  let pageText = "";
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Website returned HTTP ${res.status}. Try a different URL (e.g. the fees or courses page).` },
        { status: 422 }
      );
    }
    const html = await res.text();
    pageText = stripHtml(html).slice(0, 30000); // keep within LLM context
  } catch (e: any) {
    return NextResponse.json(
      { error: `Could not fetch the website (${e?.name === "TimeoutError" ? "timed out" : "network error"}).` },
      { status: 422 }
    );
  }

  if (pageText.length < 200) {
    return NextResponse.json(
      { error: "The page has almost no readable text (may be JS-rendered). Paste the fees/courses page URL instead." },
      { status: 422 }
    );
  }

  // 2. LLM extraction
  try {
    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "assistant", content: EXTRACT_PROMPT },
        {
          role: "user",
          content: `Source URL: ${url}\nCollege name hint: ${body?.collegeName || "(unknown)"}\n\nWebsite content:\n${pageText}`,
        },
      ],
      thinking: { type: "disabled" },
    });

    const raw = completion.choices[0]?.message?.content || "";
    const data = safeParseJson(raw);

    if (!data || typeof data !== "object") {
      return NextResponse.json({ error: "AI returned an unparseable response. Try again." }, { status: 502 });
    }

    // 3. Normalise + compute overall confidence
    const courses = Array.isArray(data.courses)
      ? data.courses
          .filter((c: any) => c && typeof c.name === "string" && c.name.trim())
          .slice(0, 60)
          .map((c: any) => ({
            name: String(c.name).slice(0, 200),
            level: ["UG", "PG", "Diploma", "Doctoral"].includes(c.level) ? c.level : "UG",
            stream: c.stream ? String(c.stream).slice(0, 40) : "Other",
            duration: c.duration ? String(c.duration).slice(0, 40) : null,
            feesAnnual: Number.isFinite(+c.feesAnnual) && +c.feesAnnual > 0 ? Math.round(+c.feesAnnual) : null,
            seatsTotal: Number.isFinite(+c.seatsTotal) && +c.seatsTotal > 0 ? Math.round(+c.seatsTotal) : null,
            eligibility: c.eligibility ? String(c.eligibility).slice(0, 120) : null,
            confidence: Math.min(100, Math.max(0, Math.round(+c.confidence || 0))),
          }))
      : [];

    const feesList = courses.map((c: any) => c.feesAnnual).filter((f: any) => f > 0);
    const overallConfidence = courses.length
      ? Math.round(courses.reduce((s: number, c: any) => s + c.confidence, 0) / courses.length)
      : 0;

    return NextResponse.json({
      sourceUrl: url,
      fetchedChars: pageText.length,
      draft: {
        summary: data.summary ? String(data.summary).slice(0, 1500) : null,
        established: Number.isFinite(+data.established) && +data.established > 1800 ? Math.round(+data.established) : null,
        city: data.city ? String(data.city).slice(0, 80) : null,
        state: data.state ? String(data.state).slice(0, 80) : null,
        website: url,
        feesMin: feesList.length ? Math.min(...feesList) : null,
        feesMax: feesList.length ? Math.max(...feesList) : null,
        examsAccepted: Array.isArray(data.examsAccepted)
          ? data.examsAccepted.filter((e: any) => typeof e === "string").slice(0, 12)
          : null,
        facilities: Array.isArray(data.facilities)
          ? data.facilities.filter((f: any) => typeof f === "string").slice(0, 20)
          : [],
        courses,
      },
      overallConfidence,
      recommendation:
        overallConfidence >= 90
          ? "High confidence - safe to auto-apply."
          : overallConfidence >= 60
          ? "Medium confidence - review fees/seats before applying."
          : "Low confidence - verify manually before applying.",
    });
  } catch (e: any) {
    console.error("Extract error:", e?.message);
    return NextResponse.json({ error: "AI extraction failed: " + (e?.message || "unknown error") }, { status: 500 });
  }
}
