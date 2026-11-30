import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { analysisAPI } from '../api/services';
import { ExplainButton } from '../components/common/ExplainButton';
import {
  Cpu,
  Layers,
  Database,
  Code2,
  Workflow,
  BarChart3,
  AlertCircle,
  Lightbulb,
  Compass,
  ChevronDown,
  ChevronUp,
  Loader2
} from 'lucide-react';

const TechnicalDetailsPage = () => {
  const { id } = useParams();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalysis = async () => {
      try {
        const res = await analysisAPI.getAnalysis(id);
        setAnalysis(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalysis();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
        <p className="text-slate-600">Please run AI Analysis first to extract the 20 technical fields.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">20-Field Technical Component Extraction</h2>
          <p className="text-xs text-slate-500">
            Comprehensive breakdown of all system dimensions extracted strictly from student submissions with zero hallucination.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200 whitespace-nowrap">
          Domain: {analysis.domain}
        </span>
      </div>

      {/* 20 Fields Grouped in Clean Modular Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: Core Problem & Objectives */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <Compass className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-slate-900 text-sm">Problem & Objective Dimensions</h3>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">1. Project Title</span>
              <p className="text-slate-800 font-medium bg-slate-50 p-2.5 rounded border border-slate-100">{analysis.project_title}</p>
            </div>
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">2. Domain</span>
              <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100">{analysis.domain}</p>
            </div>
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">3. Problem Statement</span>
              <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 leading-relaxed">{analysis.problem_statement}</p>
            </div>
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">4. Project Objective</span>
              <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 leading-relaxed">{analysis.objective}</p>
            </div>
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">5. Existing System</span>
              <p className="text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-100 leading-relaxed">{analysis.existing_system}</p>
            </div>
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">6. Proposed System</span>
              <p className="text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-100 leading-relaxed">{analysis.proposed_system}</p>
            </div>
          </div>
        </div>

        {/* Card 2: Technologies, Languages & Frameworks */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <Code2 className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Technology & Framework Stack</h3>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1.5">7. Technologies Used</span>
              <div className="flex flex-wrap gap-1.5">
                {analysis.technologies.map((t, i) => (
                  <div key={i} className="flex items-center bg-slate-100 text-slate-800 px-2 py-1 rounded text-xs">
                    <span>{t}</span>
                    <ExplainButton term={t} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1.5">8. Programming Languages</span>
              <div className="flex flex-wrap gap-1.5">
                {analysis.programming_languages.map((l, i) => (
                  <span key={i} className="bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded font-mono text-xs">
                    {l}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1.5">9. Frameworks & Libraries</span>
              <div className="flex flex-wrap gap-1.5">
                {analysis.frameworks.map((f, i) => (
                  <div key={i} className="flex items-center bg-indigo-50 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded text-xs">
                    <span>{f}</span>
                    <ExplainButton term={f} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">10. System Architecture</span>
              <p className="text-slate-800 bg-slate-50 p-3 rounded border border-slate-100 leading-relaxed font-mono text-xs">
                {analysis.architecture}
              </p>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">11. Functional Modules</span>
              <ul className="list-disc list-inside space-y-1 text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-100">
                {analysis.modules.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Card 3: Algorithms, Dataset & Methodology */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <Cpu className="w-4 h-4 text-purple-600" />
            <h3 className="font-bold text-slate-900 text-sm">Algorithmic & Data Pipeline</h3>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1.5">12. Algorithms</span>
              <div className="flex flex-wrap gap-1.5">
                {analysis.algorithms.map((a, i) => (
                  <div key={i} className="flex items-center bg-purple-50 text-purple-800 border border-purple-200 px-2.5 py-1 rounded">
                    <span className="font-semibold">{a}</span>
                    <ExplainButton term={a} />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">13. Dataset</span>
                <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 font-medium">
                  {analysis.dataset}
                </p>
              </div>
              <div>
                <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">14. Dataset Size</span>
                <p className={`p-2.5 rounded border font-semibold ${
                  analysis.dataset_size === 'Not Mentioned'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-slate-50 text-slate-800 border-slate-100'
                }`}>
                  {analysis.dataset_size}
                </p>
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">15. Methodology</span>
              <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 leading-relaxed font-mono text-xs">
                {analysis.methodology}
              </p>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">16. Implementation Details</span>
              <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 leading-relaxed">
                {analysis.implementation}
              </p>
            </div>
          </div>
        </div>

        {/* Card 4: Results, Limitations & Future Scope */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <BarChart3 className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-slate-900 text-sm">Results, Limitations & Roadmaps</h3>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">17. Experimental Results</span>
              <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 font-medium leading-relaxed">
                {analysis.results}
              </p>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">18. Evaluation Metrics</span>
              <div className="flex flex-wrap gap-1.5">
                {analysis.evaluation_metrics.map((m, i) => (
                  <span key={i} className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-semibold text-xs">
                    {m}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">19. System Limitations</span>
              <ul className="list-disc list-inside space-y-1 text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-100">
                {analysis.limitations.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">20. Future Scope</span>
              <ul className="list-disc list-inside space-y-1 text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-100">
                {analysis.future_scope.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TechnicalDetailsPage;
