import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { demoAPI } from '../api/services';
import {
  GraduationCap,
  Sparkles,
  Layers,
  FileCheck2,
  AlertTriangle,
  HelpCircle,
  GitCompare,
  ArrowRight,
  CheckCircle,
  Database,
  Cpu,
  BrainCircuit,
  Award,
  Users,
  Search,
  BookOpen
} from 'lucide-react';

const LandingPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleLaunchFlagshipDemo = async () => {
    try {
      const res = await demoAPI.getFlagship();
      if (res.data?.id) {
        navigate(`/evaluator/projects/${res.data.id}`);
      } else {
        navigate('/evaluator/dashboard');
      }
    } catch (err) {
      navigate('/evaluator/dashboard');
    }
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-900 to-slate-800 text-white py-24 sm:py-32">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30"></div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>Academic AI Evaluator Assistance • Not a Generic Student Chatbot</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight sm:leading-none break-words-safe">
            Understand Every Student Project <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-sky-300 to-indigo-300">Faster & Intelligently</span>
          </h1>

          <p className="max-w-3xl mx-auto text-sm sm:text-lg lg:text-xl text-slate-300 font-normal leading-relaxed">
            A purpose-built academic assistant for project evaluators, mentors, and faculty review committees.
            Analyzes student project presentation audio, PDF reports, and PPT slides to extract core technical components,
            detect missing information, verify presentation consistency, and generate grounded review questions.
          </p>

          {/* Prominent Initial Screen Role Selection Card */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 sm:p-8 max-w-xl mx-auto shadow-2xl backdrop-blur-xs space-y-5 text-center">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                Portal Selection
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Who are you?
              </h2>
              <p className="text-xs text-slate-400">
                Choose your portal to sign in or register for project submission and review.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <Link
                to="/student/login"
                className="flex items-center justify-center space-x-2 px-5 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm rounded-xl shadow-lg transition group"
              >
                <GraduationCap className="w-5 h-5 text-blue-200 group-hover:scale-110 transition-transform flex-shrink-0" />
                <span>Student Portal</span>
              </Link>

              <Link
                to="/mentor/login"
                className="flex items-center justify-center space-x-2 px-5 py-3.5 bg-gradient-to-r from-indigo-700 to-purple-700 hover:from-indigo-600 hover:to-purple-600 text-white font-bold text-sm rounded-xl shadow-lg transition group"
              >
                <Users className="w-5 h-5 text-indigo-200 group-hover:scale-110 transition-transform flex-shrink-0" />
                <span>Project Mentor Portal</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3 sm:gap-4 pt-2 w-full">
            <button
              onClick={handleLaunchFlagshipDemo}
              className="flex items-center justify-center space-x-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs sm:text-sm font-semibold transition group min-h-[42px]"
            >
              <span>Explore Flagship Demo Project</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform flex-shrink-0" />
            </button>

            <Link
              to="/research"
              className="flex items-center justify-center px-6 py-3 bg-transparent hover:bg-slate-800/50 text-slate-300 border border-slate-700 rounded-xl text-xs sm:text-sm font-semibold transition space-x-2 min-h-[42px]"
            >
              <BookOpen className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <span>Base Paper & Research</span>
            </Link>
          </div>

          <div className="pt-8 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto text-left border-t border-slate-800/80">
            <div className="p-3 bg-slate-800/40 rounded-lg border border-slate-800">
              <div className="text-blue-400 font-bold text-xl">49 – 99</div>
              <div className="text-slate-400 text-xs mt-1">Students Per Review Session</div>
            </div>
            <div className="p-3 bg-slate-800/40 rounded-lg border border-slate-800">
              <div className="text-emerald-400 font-bold text-xl">20 Fields</div>
              <div className="text-slate-400 text-xs mt-1">Strict Zero-Hallucination Extraction</div>
            </div>
            <div className="p-3 bg-slate-800/40 rounded-lg border border-slate-800">
              <div className="text-purple-400 font-bold text-xl">Multi-Modal</div>
              <div className="text-slate-400 text-xs mt-1">Audio + PDF Report + PPT Slides</div>
            </div>
            <div className="p-3 bg-slate-800/40 rounded-lg border border-slate-800">
              <div className="text-amber-400 font-bold text-xl">Human Decision</div>
              <div className="text-slate-400 text-xs mt-1">Evaluator Retains Final Authority</div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Problem & Why This Exists */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 rounded-2xl p-8 sm:p-12 text-white border border-slate-800 shadow-xl">
          <div className="max-w-3xl space-y-4">
            <div className="text-xs font-bold text-blue-400 uppercase tracking-wider">
              The Real-World Academic Challenge
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Why Final-Year Project Evaluation Is Overwhelming
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              In a typical university semester, an evaluator reviews dozens of projects across highly diverse, rapidly evolving domains:
              AI/ML, IoT, Cybersecurity, Web Systems, Blockchain, and Embedded Hardware. Evaluators cannot reasonably be deep experts in every niche library, algorithm, or hardware protocol.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-slate-800">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center font-bold">
                01
              </div>
              <h3 className="font-semibold text-base text-white">Severe Time Constraints</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Evaluators have only 10 to 15 minutes per student to comprehend a 60-page report, watch a live slide deck, and formulate deep technical questions.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                02
              </div>
              <h3 className="font-semibold text-base text-white">Missing Information Camouflage</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Students often omit crucial details like dataset split ratios, model overfitting checks, or baseline comparisons without evaluators noticing immediately.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold">
                03
              </div>
              <h3 className="font-semibold text-base text-white">Spoken vs. Written Inconsistency</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Students may claim 85% accuracy in oral explanations while the written documentation claims 92%. Catching these discrepancies manually is difficult.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Step Evaluator Workflow */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-3">
          <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">
            Evaluation Lifecycle
          </div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
            How The System Assists Evaluators in 5 Steps
          </h2>
          <p className="text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">
            From raw multi-modal student submissions to a structured, interactive evaluator workstation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {[
            {
              step: '01',
              title: 'Multi-Input Ingestion',
              desc: 'Upload PDF report, PPT/PPTX presentation deck, and student oral explanation audio.',
              icon: Layers
            },
            {
              step: '02',
              title: 'Text & Speech Extraction',
              desc: 'Extract section headings, tables, slide bullets, and acoustic speech transcripts with timestamps.',
              icon: Cpu
            },
            {
              step: '03',
              title: 'Component Understanding',
              desc: 'AI parses 20 essential fields (Architecture, Algorithms, Datasets) marking absent info explicitly.',
              icon: BrainCircuit
            },
            {
              step: '04',
              title: 'Verification Detection',
              desc: 'Flags missing dataset sizes, missing train/test splits, and oral vs document contradictions.',
              icon: AlertTriangle
            },
            {
              step: '05',
              title: 'Interactive Review',
              desc: 'Provides grounded review questions sorted by Priority and Difficulty with live notes logger.',
              icon: FileCheck2
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative hover:border-blue-300 transition group">
                <div className="text-3xl font-black text-slate-200 group-hover:text-blue-200 transition">
                  {item.step}
                </div>
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center my-3">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-1">{item.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Flagship Feature Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-3">
          <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">
            Key Architectural Innovations
          </div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
            Designed Exclusively for Technical Evaluators
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <CheckCircle className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg">Anti-Hallucination Extraction</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Unlike generic LLM summaries that fabricate plausible algorithms, this system strictly marks unstated parameters as
              <code className="text-xs bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded mx-1 font-mono">Not Mentioned</code> or
              <code className="text-xs bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded mx-1 font-mono">Not Clearly Explained</code>.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg">Grounded Question Generation</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Generates project-specific questions mapped to Basic, Technical, Application, Analytical, and Critical categories with explicit
              Priority (High/Med/Low) and Difficulty ratings rooted in detected gaps.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              <GitCompare className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg">Spoken vs Written Consistency</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Cross-examines student speech audio against written PDF claims. Detects numerical discrepancies (e.g. 92% vs 85%) and formulates polite evaluator verification inquiries.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Footer Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-blue-700 to-indigo-800 rounded-2xl p-8 sm:p-12 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Ready to Evaluate Student Projects with Precision?
            </h3>
            <p className="text-blue-100 text-sm sm:text-base max-w-xl">
              Launch the live workstation with 5 preloaded demo projects or upload your own student PDF report and audio recording.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleLaunchFlagshipDemo}
              className="px-6 py-3 bg-white hover:bg-slate-100 text-blue-800 font-bold rounded-xl text-sm shadow-md transition"
            >
              Open Flagship Demo
            </button>
            <Link
              to="/login"
              className="px-6 py-3 bg-blue-900/60 hover:bg-blue-900 text-white font-semibold rounded-xl text-sm border border-blue-400/40 transition"
            >
              Sign In as Evaluator
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
