import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  ImageIcon,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { AnimatedBeamWorkflow } from './ui/AnimatedBeam';
import { BlurFade } from './ui/BlurFade';
import { Marquee } from './ui/Marquee';
import { OrbitingCirclesShowcase } from './ui/OrbitingCircles';

interface LandingPageProps {
  onGetStarted: () => void;
  onJumpToMode: (mode: 'text' | 'url' | 'image') => void;
}

const TRUSTED_SOURCE_AUTHORITIES = [
  { name: 'Reuters', category: 'Wire Agency' },
  { name: 'Associated Press', category: 'News Service' },
  { name: 'World Health Organization', category: 'Public Health' },
  { name: 'NASA', category: 'Scientific Agency' },
  { name: 'European Commission', category: 'Official Records' },
  { name: 'Poynter IFCN', category: 'Fact-Check Network' },
  { name: 'Nature Portfolio', category: 'Peer-Reviewed Research' },
  { name: 'U.S. Census Bureau', category: 'Statistical Data' },
];

const PIPELINE_STAGES = [
  {
    number: '01.',
    title: 'Content Extraction',
    description:
      'Parses submitted headlines, article bodies, or uploaded images to isolate checkable factual claims, named people, organizations, locations, and dates.',
  },
  {
    number: '02.',
    title: 'Context Analysis',
    description:
      'Identifies the underlying event, geographic scope, and timeline to catch recycled photos, clipped quotes, or misleading framing.',
  },
  {
    number: '03.',
    title: 'Evidence Retrieval',
    description:
      'Queries live search indexes prioritizing government portals, election authorities, academic institutions, and established news organizations.',
  },
  {
    number: '04.',
    title: 'Cross-Verification',
    description:
      'Compares extracted claims side by side against retrieved records, separating corroborating facts from direct contradictions and missing proof.',
  },
  {
    number: '05.',
    title: 'Verdict Generation',
    description:
      'Issues a transparent classification — TRUE, FALSE, MISLEADING, or UNVERIFIED — backed by clickable source links and confidence context.',
  },
];

export function LandingPage({ onGetStarted, onJumpToMode }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [trustImgFailed, setTrustImgFailed] = useState(false);

  return (
    <main id="top" className="bg-white text-slate-900">
      {/* Hero Section */}
      <section className="border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <BlurFade delayMs={40} className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-cyan-700 mb-4">
              Evidence-First Misinformation Investigation
            </p>
            <h1
              className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0B192C] leading-[1.1] mb-6 max-w-xl"
              style={{ textWrap: 'balance' }}
            >
              Before You Believe It, Verify It.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-8 max-w-xl">
              AI-powered fact verification that investigates news, claims and images using evidence from reliable sources.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-medium hover:bg-[#132744] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex items-center px-5 py-3 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:border-slate-300 hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
              >
                Explore Methodology
              </a>
            </div>

            <div className="mt-10 pt-8 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
              <span className="whitespace-nowrap">Text Claim Analysis</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Article URL Extraction</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Multimodal Image Inspection</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Live Source Grounding</span>
            </div>
          </BlurFade>

          <BlurFade delayMs={120} className="lg:col-span-6 flex">
            <div className="w-full rounded-xl border border-slate-200 overflow-hidden bg-slate-100 min-h-[280px] lg:min-h-[380px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_verification_desk_1797432527805.jpg"
                  alt="Investigative analysts reviewing networked verification data at a minimalist studio desk"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-[#0B192C] to-[#132744] text-white">
                  <ShieldCheck className="w-12 h-12 text-cyan-400 mb-3" />
                  <p className="text-sm font-medium text-slate-200">TruthLens AI Verification Studio</p>
                </div>
              )}
            </div>
          </BlurFade>
        </div>
      </section>

      {/* Trusted Source Benchmarks Marquee */}
      <section aria-label="Reference source authorities prioritized during evidence retrieval" className="border-b border-slate-200 bg-slate-50/70 py-7">
        <div className="max-w-7xl mx-auto px-6 space-y-3">
          <p className="text-xs font-medium text-slate-500 text-center">
            Authoritative Source Standards Prioritized During Evidence Retrieval
          </p>
          <Marquee items={TRUSTED_SOURCE_AUTHORITIES} durationSec={36} />
        </div>
      </section>

      {/* How It Works + Animated Beam Workflow */}
      <section id="how-it-works" className="py-20 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-cyan-700 mb-2">How It Works</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C] mb-3">
              Five-stage evidence investigation, not black-box guessing.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Every submission — whether a viral headline, web link, or screenshot — moves through the same structured analytical pipeline.
            </p>
          </div>

          <div className="mb-10">
            <AnimatedBeamWorkflow />
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-xl overflow-hidden border-x">
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage.number}
                className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start"
              >
                <div className="md:col-span-4 flex items-baseline gap-3">
                  <span className="font-mono text-sm font-semibold text-cyan-700 tabular-nums">
                    {stage.number}
                  </span>
                  <h3 className="text-base font-semibold text-[#0B192C]">{stage.title}</h3>
                </div>
                <p className="md:col-span-8 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {stage.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Technology Architecture Section (Orbiting Circles) */}
      <section className="py-20 border-b border-slate-200 bg-slate-50/60">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <OrbitingCirclesShowcase />
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-cyan-700 mb-2">AI Verification Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C] mb-4">
              Coordinated multimodal reasoning anchored in live search.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed mb-8">
              Rather than relying on static model memory, TruthLens AI orchestrates specialized verification modules around Gemini multimodal analysis and live external citation checks.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="border-t border-slate-200 pt-4">
                <h3 className="font-semibold text-[#0B192C] mb-1.5">Claim &amp; Entity Parsing</h3>
                <p className="text-slate-600 leading-relaxed">
                  Isolates checkable assertions, named officials, organizations, and dates from raw prose or extracted HTML.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-4">
                <h3 className="font-semibold text-[#0B192C] mb-1.5">Search Grounding</h3>
                <p className="text-slate-600 leading-relaxed">
                  Retrieves public citations and reconciles every clickable link directly against live search outputs.
                </p>
              </div>
              <div className="border-t border-slate-200 pt-4">
                <h3 className="font-semibold text-[#0B192C] mb-1.5">OCR &amp; Visual Checks</h3>
                <p className="text-slate-600 leading-relaxed">
                  Reads embedded screenshot text and inspects visual consistency without overstating forensic certainty.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features (Asymmetric Bento Grid) */}
      <section id="features" className="py-20 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-cyan-700 mb-2">Key Features</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C] mb-3">
              Built for text claims, published articles, and visual media.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Investigate suspicious information in whichever format you encounter it, with unified reporting across all input channels.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Wide Card 1 */}
            <div className="md:col-span-2 rounded-xl border border-slate-200 p-8 bg-white flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4 text-[#0B192C]">
                  <FileText className="w-5 h-5 text-cyan-700" aria-hidden="true" />
                  <h3 className="text-lg font-semibold">Unified Text &amp; Article URL Verification</h3>
                </div>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mb-6">
                  Paste a raw social media claim or submit a live news URL. TruthLens AI safely retrieves the article body, isolates individual factual assertions, and checks whether the headline matches the underlying evidence.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onJumpToMode('text')}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#0B192C] hover:border-cyan-600 hover:text-cyan-800 transition-colors cursor-pointer"
                >
                  Verify Text Claim
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToMode('url')}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#0B192C] hover:border-cyan-600 hover:text-cyan-800 transition-colors cursor-pointer"
                >
                  Verify Article URL
                </button>
              </div>
            </div>

            {/* Card 2 */}
            <div className="rounded-xl border border-slate-200 p-8 bg-[#0B192C] text-white flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <ImageIcon className="w-5 h-5 text-cyan-400" aria-hidden="true" />
                  <h3 className="text-lg font-semibold">Multimodal Image Inspection</h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed mb-6">
                  Upload JPG, PNG, or WEBP screenshots and photos. Extracts embedded OCR text, evaluates scene context, and flags visual anomalies without overstating forensic certainty.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJumpToMode('image')}
                className="self-start px-3.5 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-white hover:border-cyan-400 transition-colors cursor-pointer"
              >
                Inspect an Image
              </button>
            </div>

            {/* Card 3 */}
            <div className="rounded-xl border border-slate-200 p-8 bg-white">
              <div className="flex items-center gap-3 mb-4 text-[#0B192C]">
                <Globe className="w-5 h-5 text-cyan-700" aria-hidden="true" />
                <h3 className="text-lg font-semibold">Grounded Source Citations</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                External evidence is retrieved through live search grounding and filtered to real, clickable source URLs with publication dates wherever available.
              </p>
            </div>

            {/* Wide Card 4 */}
            <div className="md:col-span-2 rounded-xl border border-slate-200 p-8 bg-slate-50">
              <div className="flex items-center gap-3 mb-4 text-[#0B192C]">
                <Scale className="w-5 h-5 text-cyan-700" aria-hidden="true" />
                <h3 className="text-lg font-semibold">Four-State Evidence Classification</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Claims are never forced into a binary true/false box when real-world evidence is nuanced or incomplete.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-white border border-slate-200">
                  <p className="font-mono font-semibold text-emerald-700 mb-1">TRUE</p>
                  <p className="text-slate-600">Supported by credible evidence</p>
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200">
                  <p className="font-mono font-semibold text-rose-700 mb-1">FALSE</p>
                  <p className="text-slate-600">Contradicted by reliable records</p>
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200">
                  <p className="font-mono font-semibold text-amber-700 mb-1">MISLEADING</p>
                  <p className="text-slate-600">Inaccurate or out-of-context</p>
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200">
                  <p className="font-mono font-semibold text-slate-700 mb-1">UNVERIFIED</p>
                  <p className="text-slate-600">Insufficient evidence to decide</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why TruthLens AI */}
      <section className="py-20 border-b border-slate-200 bg-slate-50/60">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-cyan-700 mb-2">Why TruthLens AI</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C] mb-3">
              Designed to show the evidence, not just a label.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="rounded-xl border border-slate-200 bg-white p-8">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                Why simple fake-news classifiers fall short
              </h3>
              <ul className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <li>They guess from writing style alone without checking current public records.</li>
                <li>They force uncertain claims into &ldquo;Real&rdquo; or &ldquo;Fake&rdquo; labels even when proof is absent.</li>
                <li>They miss genuine photos or old news articles shared under false current dates.</li>
                <li>They rarely show which sources support or contradict specific assertions.</li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-8">
              <h3 className="text-base font-semibold text-[#0B192C] mb-4">
                How TruthLens AI investigates responsibly
              </h3>
              <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Decomposes submissions into checkable claims, entities, and timelines first.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Retrieves external citations via live search before forming any conclusion.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Separates supporting evidence, contradictions, and unresolved evidence gaps.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Defaults to UNVERIFIED whenever credible verification records are insufficient.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Transparency */}
      <section id="transparency" className="py-20 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 aspect-[4/3]">
              {!trustImgFailed ? (
                <img
                  src="/src/assets/images/trust_optical_lens_1797432527300.jpg"
                  alt="Precision optical prism refracting a calibrated measurement beam on a technical grid"
                  referrerPolicy="no-referrer"
                  onError={() => setTrustImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-slate-400">
                  <Eye className="w-10 h-10" />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-cyan-700 mb-2">Trust &amp; Transparency</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C] mb-4">
              Honest boundaries around AI and visual forensics.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed mb-6">
              TruthLens AI is built to assist critical judgment with verifiable evidence, never to replace primary reporting or fabricate certainty.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8 text-sm">
              <div>
                <h3 className="font-semibold text-[#0B192C] mb-1">Zero Fabricated URLs</h3>
                <p className="text-slate-600 leading-relaxed">
                  Every clickable source in a report is reconciled against live search grounding citations returned during the investigation.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#0B192C] mb-1">Visual vs. Forensic Distinction</h3>
                <p className="text-slate-600 leading-relaxed">
                  Image inspections clearly separate visual anomalies from technically verified manipulation such as cryptographic provenance.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-medium hover:bg-[#132744] transition-colors cursor-pointer"
            >
              <span>Open Verification Workspace</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="py-10 bg-white">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#0B192C]">TruthLens AI</span>
            <span aria-hidden="true">·</span>
            <span>Evidence-based claim, article, and image verification</span>
          </div>
          <p>
            AI verification reports summarize retrieved public sources and should be reviewed alongside primary documentation.
          </p>
        </div>
      </footer>
    </main>
  );
}
