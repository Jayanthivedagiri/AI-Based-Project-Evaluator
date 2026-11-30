import React from 'react';
import { Link } from 'react-router-dom';
import {
  Info,
  ShieldCheck,
  CheckCircle,
  GraduationCap,
  Users,
  BrainCircuit,
  Compass,
  Sparkles,
  ArrowRight
} from 'lucide-react';

const AboutPage = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-10 pb-16 sm:pb-20">
      <div className="text-center space-y-3 pt-4 sm:pt-6">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200">
          <Info className="w-3.5 h-3.5 flex-shrink-0" />
          <span>About the System & Philosophy</span>
        </div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight break-words-safe">
          AI-Based Student Project Understanding & Evaluator Assistance
        </h1>
        <p className="text-xs sm:text-sm lg:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Designed to assist academic evaluators in comprehending unfamiliar technical projects, detecting missing facts, and preparing rigorous review questions.
        </p>
      </div>

      {/* Philosophy Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
          Core Operating Philosophy
        </h2>

        <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl text-xs sm:text-sm text-blue-950 font-semibold leading-relaxed">
          "Understand the project first. Then review it intelligently."
          <p className="text-xs font-normal text-blue-900 mt-1">
            The AI acts solely as an analytical intelligence layer. The faculty evaluator remains the sole decision-maker and review authority.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs sm:text-sm">
          <div className="space-y-2">
            <h3 className="font-bold text-slate-900">Why was this built?</h3>
            <p className="text-slate-600 leading-relaxed">
              Final-year project review panels review up to 99 students within narrow time frames across wildly differing technical disciplines (AI, IoT, Cloud, Blockchain). Evaluators cannot reasonably retain deep expertise in every modern framework or specialized protocol.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-bold text-slate-900">Who is it designed for?</h3>
            <p className="text-slate-600 leading-relaxed">
              Project evaluators, mentors, academic review committee chairs, and faculty panel members. It is strictly <em>not</em> designed as a generic student chatbot.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-bold text-slate-900">What does the AI do?</h3>
            <p className="text-slate-600 leading-relaxed">
              Extracts text from PDF reports, PPT slides, and audio recordings; synthesizes the 20 fundamental project dimensions; detects omissions without hallucinating; and generates grounded questions with explicit priority tags.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-bold text-slate-900">Who decides pass or grade?</h3>
            <p className="text-slate-600 leading-relaxed">
              The evaluator exclusively. The system never issues automated pass/fail scores or student ratings. The evaluator records their own notes, marks question responses, and enters final committee observations.
            </p>
          </div>
        </div>
      </div>

      {/* Multilingual & Future Scope */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
          Speech Recognition & Multilingual Support
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          The speech transcription pipeline is architected to accept English, regional Indian English accents, and mixed speech patterns (e.g. Tanglish or code-mixed student explanations). Spoken words are normalized into structured text, while the final dashboard provides concise English summaries for consistent evaluation records.
        </p>

        <div className="pt-2 space-y-2">
          <h3 className="font-bold text-slate-900 text-sm">Future Research Horizons:</h3>
          <ul className="list-disc list-inside space-y-1 text-xs text-slate-600">
            <li>Integration with campus-wide student learning management systems (Canvas/Moodle/Google Classroom).</li>
            <li>Real-time automated code repository AST (Abstract Syntax Tree) inspection to verify genuine GitHub contributions.</li>
            <li>Longitudinal review tracking across Phase 1, Phase 2, and Final Viva Voce defenses.</li>
          </ul>
        </div>
      </div>

      {/* CTA */}
      <div className="text-center pt-4">
        <Link
          to="/evaluator/dashboard"
          className="inline-flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm shadow-md transition"
        >
          <span>Open Evaluator Workstation</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};

export default AboutPage;
