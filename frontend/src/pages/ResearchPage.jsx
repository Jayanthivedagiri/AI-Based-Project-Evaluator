import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Layers,
  ArrowRight,
  Sparkles,
  ExternalLink,
  Award,
  GitCompare,
  FileCheck
} from 'lucide-react';

const ResearchPage = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-6 sm:space-y-10 pb-16 sm:pb-20">
      {/* Header Banner */}
      <div className="bg-slate-900 rounded-2xl p-5 sm:p-12 text-white shadow-xl space-y-3 sm:space-y-4">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-semibold">
          <BookOpen className="w-3.5 h-3.5 flex-shrink-0" />
          <span>Academic & Theoretical Foundation</span>
        </div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight break-words-safe">
          Research Positioning & Base Paper Context
        </h1>
        <p className="text-slate-300 text-xs sm:text-sm lg:text-base max-w-3xl leading-relaxed">
          Grounding this project against existing literature in automated student project evaluation, identifying empirical research gaps, and articulating our evaluator-assistance contributions.
        </p>
      </div>

      {/* Base Paper Citation Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <Award className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Primary Base Paper Reference</h2>
          </div>
          <span className="text-xs font-mono text-slate-400">CAEAI 2024</span>
        </div>

        <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 space-y-2 text-xs sm:text-sm">
          <h3 className="font-bold text-slate-900 text-base leading-snug">
            "Harnessing large language models to auto-evaluate the student project reports"
          </h3>
          <p className="text-slate-600">
            <span className="font-semibold text-slate-800">Authors:</span> Haoze Du, Qinjin Jia, Edward Gehringer, Xianfang Wang
          </p>
          <p className="text-slate-600">
            <span className="font-semibold text-slate-800">Journal:</span> <em>Computers and Education: Artificial Intelligence</em>, Volume 7, 2024, Article 100268
          </p>
          <p className="text-slate-600 font-mono text-xs">
            <span className="font-semibold text-slate-800">DOI:</span> 10.1016/j.caeai.2024.100268
          </p>
        </div>

        <div className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
          <p>
            <strong>Key Focus of the Base Paper:</strong> Du et al. investigated the capability of Large Language Models (including fine-tuned BART, CPTB, and CGP-BLCS models) to auto-evaluate student project reports and synthesize qualitative textual feedback. Evaluation was conducted through automated metrics (ROUGE, BERTScore) and human expert evaluation across readability, suggestions, problems identified, positive tone, and factual accuracy.
          </p>
          <p>
            <strong>Base Paper Empirical Dataset:</strong> 484 anonymous student group project reports collected over 13 semesters (Spring 2015 to Spring 2021) from an object-oriented software development graduate course at a major U.S. public university.
          </p>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            <strong>Acknowledged Limitation in Base Paper:</strong> The empirical data originated exclusively from a single graduate-level computer science software engineering course. Cross-domain generalization across unfamiliar technical paradigms (e.g. IoT embedded sensors, blockchain, computer vision) was not examined.
          </div>
        </div>
      </div>

      {/* Comparative Workflow: Base Paper vs Proposed System */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <h2 className="text-base font-bold text-slate-900">Architectural Paradigm Comparison</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm">
          {/* Base Paper Flow */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-slate-200 text-slate-700">
              Base Paper Approach
            </span>
            <h3 className="font-bold text-slate-900 text-sm">Automated Evaluation & Feedback</h3>

            <div className="space-y-2 font-mono text-xs text-slate-700">
              <div className="p-2 bg-white rounded border border-slate-200 text-center">Student Written Project Report</div>
              <div className="text-center text-slate-400">↓</div>
              <div className="p-2 bg-white rounded border border-slate-200 text-center">Large Language Model (LLM)</div>
              <div className="text-center text-slate-400">↓</div>
              <div className="p-2 bg-white rounded border border-slate-200 text-center">Automated Feedback & Score</div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed pt-2">
              Primary objective was generating automated feedback directly to students, treating the LLM as an autonomous grader.
            </p>
          </div>

          {/* Proposed System Flow */}
          <div className="p-5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-blue-600 text-white">
              Proposed System (This Work)
            </span>
            <h3 className="font-bold text-blue-950 text-sm">Multi-Input Evaluator Assistance</h3>

            <div className="space-y-1.5 font-mono text-xs text-blue-900">
              <div className="p-2 bg-white rounded border border-blue-200 text-center font-semibold">Audio + PDF Report + PPT Slides</div>
              <div className="text-center text-blue-400 text-xs">↓</div>
              <div className="p-2 bg-white rounded border border-blue-200 text-center">Multi-Modal Extraction & Normalization</div>
              <div className="text-center text-blue-400 text-xs">↓</div>
              <div className="p-2 bg-white rounded border border-blue-200 text-center">20-Field Component Extraction & Summary</div>
              <div className="text-center text-blue-400 text-xs">↓</div>
              <div className="p-2 bg-white rounded border border-blue-200 text-center">Missing Areas & Inconsistency Detection</div>
              <div className="text-center text-blue-400 text-xs">↓</div>
              <div className="p-2 bg-white rounded border border-blue-200 text-center font-bold text-blue-800">Personalized Grounded Review Questions</div>
              <div className="text-center text-blue-400 text-xs">↓</div>
              <div className="p-2 bg-emerald-100 rounded border border-emerald-300 text-center font-bold text-emerald-900">Evaluator Review Workstation (Human Decision)</div>
            </div>

            <p className="text-xs text-blue-800 leading-relaxed pt-1">
              Primary objective is empowering the human evaluator to rapidly understand unfamiliar domains, identify missing facts, and formulate grounded inquiries.
            </p>
          </div>
        </div>
      </div>

      {/* Identified Research Gap */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
          <AlertCircle className="w-5 h-5 text-amber-500" />
          <h2 className="text-base font-bold text-slate-900">The Empirical Research Gap</h2>
        </div>

        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          While existing literature emphasizes automated grading and feedback generation for students, a critical practical gap exists in academic institutions:
        </p>

        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 font-medium italic leading-relaxed">
          "Evaluators in final-year review panels face an intense cognitive load reviewing 49 to 99 students across highly heterogeneous domains (AI, IoT, Cloud, Security). Existing systems do not provide evaluators with domain-adaptive structured comprehension, explicit detection of omitted critical parameters (like dataset split or baseline benchmarks), or cross-verification between student oral defense speech and written documents."
        </div>
      </div>

      {/* Key Academic Contributions */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">Summary of Contributions</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
            <h4 className="font-bold text-slate-900">1. Multi-Input Ingestion</h4>
            <p className="text-slate-600">Simultaneous extraction from oral presentation audio (speech-to-text), PDF project reports, and PPT slide decks.</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
            <h4 className="font-bold text-slate-900">2. Anti-Hallucination Component Extraction</h4>
            <p className="text-slate-600">Strict mapping to 20 structural fields with explicit 'Not Mentioned' designations for absent parameters.</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
            <h4 className="font-bold text-slate-900">3. Missing & Unclear Information Detection</h4>
            <p className="text-slate-600">Rule and semantic identification of omitted dataset sizes, missing train/test splits, and unverified results.</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
            <h4 className="font-bold text-slate-900">4. Grounded Question Categorization</h4>
            <p className="text-slate-600">5 question categories (Basic, Technical, Application, Analytical, Critical) with explicit Priority and Difficulty ratings.</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
            <h4 className="font-bold text-slate-900">5. Spoken vs. Written Consistency Checking</h4>
            <p className="text-slate-600">Cross-examination of oral defense transcript vs written documentation to highlight potential quantitative discrepancies.</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
            <h4 className="font-bold text-slate-900">6. Human-in-the-Loop Architecture</h4>
            <p className="text-slate-600">AI provides non-intrusive decision support; the evaluator retains 100% final authority over evaluation notes and feedback.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResearchPage;
