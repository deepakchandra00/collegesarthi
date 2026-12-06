/**
 * Bulk AI extract pipeline (CLI twin of /api/admin/extract + PATCH apply).
 * Targets: NIRF-ranked institutions. For each:
 *   1. resolve website (DB value, or verified candidate domain for famous institutes)
 *   2. fetch page text, 3. ZAI LLM extraction, 4. apply high-confidence data.
 * Confidence policy: >=90 apply + verified=true, 60-89 apply unverified, <60 skip.
 * Resumable: JSONL log of processed ids; skips rows that already have courses.
 *
 * Run:  node bulk-extract.mjs --limit 200 --concurrency 5 --rank-max 400
 */
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import ZAI from 'z-ai-web-dev-sdk';

const db = new PrismaClient({ datasources: { db: { url: 'file:/home/z/my-project/db/custom.db' } } });
const LOG = new URL('./bulk-extract.log.jsonl', import.meta.url).pathname;

// ---------- candidate domains for famous institutes (verified by fetch before use) ----------
const DOMAIN_RULES = [
  { test: /roorkee/, urls: ['https://www.iitr.ac.in'] },
  { test: /hindu college/, urls: ['https://www.hinducollege.ac.in'] },
  { test: /miranda house/, urls: ['https://www.mirandahouse.ac.in'] },
  { test: /birla institute of technology & science|bits.*pilani/, urls: ['https://www.bits-pilani.ac.in'] },
  { test: /pgimer|post graduate institute of medical/, urls: ['https://pgimer.edu.in'] },
  { test: /national dairy research/, urls: ['https://ndri.res.in'] },
  { test: /christian medical college/, urls: ['https://www.cmcvellore.ac.in'] },
  { test: /hans raj college/, urls: ['https://www.hansrajcollege.ac.in'] },
  { test: /indian institute of technology kharagpur/, urls: ['https://www.iitkgp.ac.in'] },
  { test: /manipal academy/, urls: ['https://manipal.edu'] },
  { test: /punjab agricultural/, urls: ['https://www.pau.edu'] },
  { test: /indian institute of management kozhikode/, urls: ['https://www.iimk.ac.in'] },
  { test: /maulana azad.*dental/, urls: ['https://maids.ac.in'] },
  { test: /nalsar/, urls: ['https://www.nalsar.ac.in'] },
  { test: /andhra university/, urls: ['https://www.andhrauniversity.edu.in'] },
  { test: /jawaharlal institute of post|jipmer/, urls: ['https://jipmer.edu.in'] },
  { test: /engineering science and technology|iiest/, urls: ['https://www.iiest.ac.in'] },
  { test: /national university of juridical/, urls: ['https://www.nujs.edu'] },
  { test: /st\.?\s?stephen/, urls: ['https://www.ststephens.edu'] },
  { test: /indian institute of management lucknow/, urls: ['https://www.iiml.ac.in'] },
  { test: /sanjay gandhi postgraduate/, urls: ['https://www.sgpgi.ac.in'] },
  { test: /veterinary research institute/, urls: ['https://www.ivri.nic.in'] },
  { test: /cochin university/, urls: ['https://www.cusat.ac.in'] },
  { test: /tamil nadu agricultural/, urls: ['https://www.tnau.ac.in'] },
  { test: /indian institute of management, mumbai|indian institute of management mumbai/, urls: ['https://www.iimmumbai.ac.in'] },
  { test: /environmental planning|cept/, urls: ['https://cept.ac.in'] },
  { test: /indian institute of technology hyderabad/, urls: ['https://www.iith.ac.in'] },
  { test: /homi bhabha/, urls: ['https://www.hbni.ac.in'] },
  { test: /nit rourkela|national institute of technology rourkela/, urls: ['https://www.nitrkl.ac.in'] },
  { test: /mental health|nimhans/, urls: ['https://nimhans.ac.in'] },
  { test: /king george/, urls: ['https://kgmu.org'] },
  { test: /indian institute of management calcutta/, urls: ['https://www.iimcal.ac.in'] },
  { test: /indian institute of technology guwahati/, urls: ['https://www.iitg.ac.in'] },
  { test: /university of kashmir/, urls: ['https://www.kashmiruniversity.ac.in'] },
  { test: /indian institute of management indore/, urls: ['https://www.iimidr.ac.in'] },
  { test: /planning and architecture/, urls: ['https://spa.ac.in'] },
  { test: /g\.b\.\s?pant|gb pant|g\.b\. pant/, urls: ['https://www.gbpuat.ac.in'] },
  { test: /banaras hindu university\)|iit \(banaras/, urls: ['https://www.iitbhu.ac.in'] },
  { test: /visvesvaraya national institute of technology/, urls: ['https://vnit.ac.in'] },
  { test: /haryana agricultural/, urls: ['https://www.hau.ernet.in'] },
  { test: /all india institute of medical sciences/, urls: ['https://www.aiims.edu'] },
  { test: /jawaharlal nehru university/, urls: ['https://www.jnu.ac.in'] },
  { test: /banaras hindu university/, urls: ['https://www.bhu.ac.in'] },
  { test: /anna university/, urls: ['https://www.annauniv.edu'] },
  { test: /aligarh muslim university/, urls: ['https://www.amu.ac.in'] },
  { test: /jamia millia islamia/, urls: ['https://www.jmi.ac.in'] },
  { test: /delhi technological university/, urls: ['https://www.dtu.ac.in'] },
  { test: /punjab engineering college/, urls: ['https://www.pec.ac.in'] },
  { test: /savitribai phule pune university/, urls: ['https://www.unipune.ac.in'] },
  { test: /osmania university/, urls: ['https://www.osmania.ac.in'] },
  { test: /university of hyderabad/, urls: ['https://www.uohyd.ac.in'] },
  { test: /jadavpur university/, urls: ['https://www.jadavpur.edu'] },
  { test: /national law school of india/, urls: ['https://www.nls.ac.in'] },
  { test: /xavier school of management|xlri/, urls: ['https://www.xlri.ac.in'] },
  { test: /management development institute/, urls: ['https://mdi.ac.in'] },
  { test: /academy of scientific and innovative/, urls: ['https://aair.ac.in'] },
  { test: /loyola college/, urls: ['https://www.loyolacollege.edu'] },
  { test: /shri ram college of commerce|sri ram college of commerce/, urls: ['https://www.srcc.edu'] },
  { test: /lady shri ram/, urls: ['https://lsr.edu.in'] },
  { test: /st\.? xaviers? college.*mumbai|xavier.*mumbai/, urls: ['https://xaviers.edu'] },
  { test: /indian institute of science,?\s*bangalore|indian institute of science$/, urls: ['https://iisc.ac.in'] },
  { test: /indian institute of management ahmedabad/, urls: ['https://www.iima.ac.in'] },
  { test: /indian institute of management bangalore/, urls: ['https://www.iimb.ac.in'] },
  { test: /indian institute of technology madras/, urls: ['https://www.iitm.ac.in'] },
  { test: /indian institute of technology bombay/, urls: ['https://www.iitb.ac.in'] },
  { test: /indian institute of technology delhi/, urls: ['https://home.iitd.ac.in'] },
  { test: /indian institute of technology kanpur/, urls: ['https://www.iitk.ac.in'] },
  { test: /indian institute of management udaipur/, urls: ['https://www.iimu.ac.in'] },
  { test: /indian institute of technology dhanbad|ism dhanbad/, urls: ['https://www.iitism.ac.in'] },
  { test: /national institute of technology tiruchirappalli|nit trichy/, urls: ['https://www.nitt.edu'] },
  { test: /vellore institute of technology/, urls: ['https://vit.ac.in'] },
  { test: /srm institute of science and technology/, urls: ['https://www.srmist.edu.in'] },
  { test: /amity university/, urls: ['https://www.amity.edu'] },
  { test: / Manipal Institute of Technology/, urls: ['https://www.manipal.edu/mit'] },
  { test: /nit calicut|national institute of technology calicut/, urls: ['https://www.nitc.ac.in'] },
  { test: /nit hamirpur/, urls: ['https://www.nith.ac.in'] },
  { test: /aiims patna/, urls: ['https://aiimspatna.edu.in'] },
  { test: /national law institute university/, urls: ['https://www.nliu.ac.in'] },
  { test: /ramjas college/, urls: ['https://www.ramjascollege.edu', 'https://ramjas.du.ac.in'] },
  { test: /sri guru tegh bahadur|khalsa college/, urls: ['https://www.sgtbkhalsa.du.ac.in'] },
  { test: /delhi college of arts/, urls: ['https://www.dcac.du.ac.in'] },
  { test: /st\.? john s? medical|st johns medical/, urls: ['https://www.stjohns.in'] },
  { test: /institute of liver and biliary/, urls: ['https://www.ilbs.in'] },
  { test: /indira gandhi krishi|igkv/, urls: ['https://igkv.org.in', 'https://igkv.ac.in'] },
  { test: /himachal pardesh krishi|himachal pradesh krishi/, urls: ['https://www.hillagric.ac.in'] },
  { test: /institute of management technology/, urls: ['https://www.imt.edu'] },
  { test: /indian institute of technology jodhpur/, urls: ['https://www.iitj.ac.in'] },
  { test: /atma ram sanatan|atma ram sanatan dharm/, urls: ['https://www.arsdcollege.ac.in'] },
  { test: /psgr krishnammal/, urls: ['https://psgrkcw.ac.in'] },
  { test: /psg college of arts/, urls: ['https://www.psgcas.ac.in'] },
  { test: /ssn college|sri sivasubramaniya nadar/, urls: ['https://www.ssn.edu.in'] },
  { test: /rajalakshmi engineering/, urls: ['https://www.rajalakshmi.org'] },
  { test: /sri Krishna college|sri krishna college/, urls: ['https://skcet.ac.in'] },
  { test: /nit warangal|national institute of technology warangal/, urls: ['https://www.nitw.ac.in'] },
  { test: /nit surathkal|nit karnataka/, urls: ['https://www.nitk.ac.in'] },
  { test: /nit kurukshetra/, urls: ['https://nitkkr.ac.in'] },
  { test: /nit durgapur/, urls: ['https://nitdgp.ac.in'] },
  { test: /nit silchar/, urls: ['https://www.nits.ac.in'] },
  { test: /nit jaipur|malaviya national/, urls: ['https://www.mnit.ac.in'] },
  { test: /nit allahabad|motilal nehru/, urls: ['https://www.mnnit.ac.in'] },
  { test: /nit bhopal|maulana azad technology/, urls: ['https://www.manit.ac.in'] },
  { test: /nit nagpur|vnit/, urls: ['https://vnit.ac.in'] },
  { test: /nit jalandhar|dr b r ambedkar national institute/, urls: ['https://www.nitj.ac.in'] },
  { test: /iiit allahabad|indian institute of information technology allahabad/, urls: ['https://www.iiita.ac.in'] },
  { test: /iiit hyderabad/, urls: ['https://www.iiit.ac.in'] },
  { test: /iim shillong/, urls: ['https://www.iimshillong.ac.in'] },
  { test: /iim rohtak/, urls: ['https://www.iimrohtak.ac.in'] },
  { test: /iim ranchi/, urls: ['https://www.iimranchi.ac.in'] },
  { test: /iim visakhapatnam/, urls: ['https://www.iimv.ac.in'] },
  { test: /iim bodh/, urls: ['https://iimbg.ac.in'] },
  { test: /iim sambalpur/, urls: ['https://www.iimsambalpur.ac.in'] },
  { test: /iim sirmaur/, urls: ['https://iimsirmaur.ac.in'] },
  { test: /iim jammu/, urls: ['https://www.iimj.ac.in'] },
  { test: /iim nagpur/, urls: ['https://www.iimnagpur.ac.in'] },
  { test: /iim amritsar/, urls: ['https://www.iimamritsar.ac.in'] },
  { test: /iim raipur/, urls: ['https://www.iimraipur.ac.in'] },
  { test: /iim kashipur/, urls: ['https://www.iimkashipur.ac.in'] },
  { test: /iim tiruchirappalli|iim trichy/, urls: ['https://www.iimtrichy.ac.in'] },
  { test: /panjab university/, urls: ['https://www.puchd.ac.in'] },
  { test: /saveetha/, urls: ['https://www.saveetha.com'] },
  { test: /kasturba gandhi|kgmu|kgmc/, urls: ['https://kgmu.org'] },
  { test: /gujarat vidyapith/, urls: ['https://www.gujaratvidyapith.org'] },
  { test: /graphic era/, urls: ['https://www.geu.ac.in'] },
  { test: /kalasalingam/, urls: ['https://kalasalingam.ac.in'] },
  { test: /sathyabama/, urls: ['https://www.sathyabama.ac.in'] },
  { test: /chettinad/, urls: ['https://chettinaduniversity.org'] },
  { test: /bharathiar/, urls: ['https://www.buc.edu.in'] },
  { test: /alagappa/, urls: ['https://www.alagappauniversity.ac.in'] },
  { test: /periyar university/, urls: ['https://www.periyaruniversity.ac.in'] },
  { test: /madras christian college/, urls: ['https://www.mcc.edu.in'] },
  { test: /presidency college/, urls: ['https://www.presidencycollege.ac.in'] },
  { test: /ramakrishna mission|rama krishna mission/, urls: ['https://www.rkmvccollege.ac.in'] },
  { test: /fergusson/, urls: ['https://www.fergusson.edu'] },
  { test: /gargi college/, urls: ['https://www.gargi.ac.in'] },
  { test: /sri venkateswara college/, urls: ['https://www.svc.ac.in'] },
  { test: /deen dayal upadhyaya college|deen dayal upadhyay college/, urls: ['https://www.dducollegedu.ac.in'] },
  { test: /acharya narendra dev/, urls: ['https://www.andcollege.du.ac.in'] },
  { test: /indian statistical institute/, urls: ['https://www.isical.ac.in'] },
  { test: /gokhale institute/, urls: ['https://www.gipe.ac.in'] },
  { test: /madras school of economics/, urls: ['https://www.mse.ac.in'] },
  { test: /indira gandhi institute of development research/, urls: ['http://www.igidr.ac.in'] },
  { test: /national institute of industrial engineering|nitie/, urls: ['https://www.nitie.ac.in'] },
  { test: /great lakes institute/, urls: ['https://www.greatlakes.edu.in'] },
  { test: /tata institute of social sciences/, urls: ['https://www.tiss.ac.in'] },
  { test: /paul h nit school|hazarimal somani|narsee monjee institute/, urls: ['https://www.nmims.edu'] },
  { test: /kitps|kalasalingam pharmacy|jss college of pharmacy ooty/, urls: ['https://www.jss.ac.in'] },
];

// ---------- helpers (mirroring the admin extract route) ----------
function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeParseJson(text) {
  const cleaned = String(text).replace(/```json?/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
    }
    return null;
  }
}

// distinctive tokens to verify a fetched page actually belongs to the institute
const GENERIC = new Set(['indian', 'institute', 'of', 'technology', 'national', 'university', 'college',
  'science', 'sciences', 'medical', 'management', 'engineering', 'research', 'education', 'and', 'the',
  'institute)', 'advanced', 'studies', 'law', 'agricultural', 'pharmacy', 'pharmaceutical', 'dental',
  'veterinary', 'health', 'higher', 'architecture', 'planning', 'arts', 'commerce', 'women', 'for']);
function nameTokens(name) {
  return name.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/)
    .filter(t => t.length >= 5 && !GENERIC.has(t))
    .slice(0, 4);
}

async function fetchPage(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  return stripHtml(html).slice(0, 30000);
}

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

function computeCompleteness(c, coursesCount, facilitiesCount, rating) {
  let score = 30;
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

function logJson(obj) {
  fs.appendFileSync(LOG, JSON.stringify(obj) + '\n');
}

// ---------- main ----------
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => {
  if (v.startsWith('--')) acc.push([v.slice(2), a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true]);
  return acc;
}, []));
const LIMIT = parseInt(args.limit) || 250;
const CONC = Math.min(parseInt(args.concurrency) || 2, 4);
const RANK_MAX = parseInt(args['rank-max']) || 400;

// global LLM throttle + 429 backoff
let lastLLM = 0;
async function llmExtract(zai, url, collegeName, pageText) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const gap = 1200 - (Date.now() - lastLLM);
    if (gap > 0) await new Promise(r => setTimeout(r, gap));
    lastLLM = Date.now();
    try {
      const completion = await zai.chat.completions.create({
        messages: [
          { role: 'assistant', content: EXTRACT_PROMPT },
          { role: 'user', content: `Source URL: ${url}\nCollege name hint: ${collegeName}\n\nWebsite content:\n${pageText}` },
        ],
        thinking: { type: 'disabled' },
      });
      return completion.choices[0]?.message?.content || '';
    } catch (e) {
      const msg = String(e.message || e);
      const retryable = msg.includes('429') || msg.includes('Too many requests') || msg.includes('timeout');
      if (!retryable || attempt === 3) throw e;
      await new Promise(r => setTimeout(r, 15000 * (attempt + 1)));
    }
  }
  throw new Error('unreachable');
}

const processed = new Set(
  fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf-8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l).id; } catch { return null; } }).filter(Boolean) : []
);

async function extractOne(zai, college) {
  const entry = { id: college.id, name: college.name, rank: college.nirfRank };
  try {
    // 1. resolve URL
    let url = college.website || null;
    if (!url) {
      const n = college.name.toLowerCase();
      const rule = DOMAIN_RULES.find(r => r.test.test(n));
      if (!rule) { logJson({ ...entry, status: 'no-website' }); return; }
      const tokens = nameTokens(college.name);
      for (const cand of rule.urls) {
        let text = '';
        try { text = await fetchPage(cand); } catch { continue; }
        const ok = tokens.length === 0 || tokens.some(t => text.toLowerCase().includes(t));
        if (ok && text.length > 200) { url = cand; college.website = cand; break; }
      }
      if (!url) { logJson({ ...entry, status: 'candidate-failed' }); return; }
      logJson({ ...entry, status: 'website-found', url });
    }

    // 2. fetch content
    let pageText = await fetchPage(url);
    if (pageText.length < 200) { logJson({ ...entry, status: 'thin-page', url }); return; }

    // 3. LLM extract (rate-limited, 429-backoff)
    let raw = '';
    try {
      raw = await llmExtract(zai, url, college.name, pageText);
    } catch (e) {
      throw new Error('LLM: ' + String(e.message || e).slice(0, 120));
    }
    const data = safeParseJson(raw);
    if (!data || typeof data !== 'object') { logJson({ ...entry, status: 'unparseable', url }); return; }

    // 4. normalize
    const courses = Array.isArray(data.courses)
      ? data.courses
          .filter(c => c && typeof c.name === 'string' && c.name.trim())
          .slice(0, 60)
          .map(c => ({
            name: String(c.name).slice(0, 200),
            level: ['UG', 'PG', 'Diploma', 'Doctoral'].includes(c.level) ? c.level : 'UG',
            stream: c.stream ? String(c.stream).slice(0, 40) : 'Other',
            duration: c.duration ? String(c.duration).slice(0, 40) : null,
            feesAnnual: Number.isFinite(+c.feesAnnual) && +c.feesAnnual > 0 ? Math.round(+c.feesAnnual) : null,
            seatsTotal: Number.isFinite(+c.seatsTotal) && +c.seatsTotal > 0 ? Math.round(+c.seatsTotal) : null,
            eligibility: c.eligibility ? String(c.eligibility).slice(0, 120) : null,
            // prompt rule: "70 if course listed but details missing" - default when the
            // model lists a course but omits a confidence number
            confidence: Number.isFinite(+c.confidence) && +c.confidence > 0
              ? Math.min(100, Math.max(0, Math.round(+c.confidence)))
              : 70,
          }))
      : [];
    const feesList = courses.map(c => c.feesAnnual).filter(f => f > 0);
    const overall = courses.length ? Math.round(courses.reduce((s, c) => s + c.confidence, 0) / courses.length) : 0;

    if (overall < 60 || courses.length === 0) {
      logJson({ ...entry, status: 'low-confidence', url, confidence: overall, courses: courses.length });
      return;
    }

    // 5. apply (College has no sourceUrl/confidence columns - those live on Course)
    const update = {};
    if (data.summary) update.profileSummary = String(data.summary).slice(0, 1500);
    if (Number.isFinite(+data.established) && +data.established > 1800) update.established = Math.round(+data.established);
    if (feesList.length) { update.feesMin = Math.min(...feesList); update.feesMax = Math.max(...feesList); }
    if (Array.isArray(data.examsAccepted) && data.examsAccepted.length) {
      update.examsAccepted = data.examsAccepted.filter(e => typeof e === 'string').slice(0, 12).join(',');
    }
    if (url && !college.website) update.website = url;
    const verified = overall >= 90;
    if (verified) { update.verified = true; update.lastVerifiedAt = new Date(); }

    await db.course.deleteMany({ where: { collegeId: college.id } });
    await db.course.createMany({
      data: courses.map(c => ({ collegeId: college.id, ...c, sourceUrl: url })),
    });
    if (Array.isArray(data.facilities) && data.facilities.length) {
      await db.facility.deleteMany({ where: { collegeId: college.id } });
      await db.facility.createMany({
        data: data.facilities.filter(f => typeof f === 'string').slice(0, 20).map(f => ({ collegeId: college.id, name: String(f).slice(0, 80) })),
      });
    }
    update.completeness = computeCompleteness(
      { ...college, ...update, profileSummary: update.profileSummary ?? college.profileSummary },
      courses.length,
      Array.isArray(data.facilities) ? Math.min(data.facilities.length, 20) : 0,
      college.rating
    );
    await db.college.update({ where: { id: college.id }, data: update });
    logJson({ ...entry, status: verified ? 'applied-verified' : 'applied', url, confidence: overall, courses: courses.length, withFees: feesList.length });
  } catch (e) {
    logJson({ ...entry, status: 'error', error: String(e.message || e).slice(0, 160) });
  }
}

async function main() {
  console.log(`targets: rank<=${RANK_MAX}, limit=${LIMIT}, concurrency=${CONC}, already-processed=${processed.size}`);
  const colleges = await db.college.findMany({
    where: { nirfRank: { not: null }, fakeUniversity: false },
    select: { id: true, name: true, city: true, state: true, nirfRank: true, website: true, rating: true, established: true, profileSummary: true, examsAccepted: true, approvalBody: true, accreditation: true, campusSize: true, feesMin: true },
    orderBy: { nirfRank: 'asc' },
    take: RANK_MAX,
  });
  const withCourses = new Set((await db.course.findMany({ select: { collegeId: true } })).map(c => c.collegeId));
  const queue = colleges.filter(c => !withCourses.has(c.id) && !processed.has(c.id)).slice(0, LIMIT);
  console.log(`queue: ${queue.length} institutes`);

  const zai = await ZAI.create();
  let idx = 0, done = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= queue.length) break;
      await extractOne(zai, queue[i]);
      done++;
      if (done % 5 === 0) console.log(`  progress ${done}/${queue.length}`);
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));
  console.log('DONE batch');
  await db.$disconnect();
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
