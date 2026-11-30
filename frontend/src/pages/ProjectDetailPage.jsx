import React, { useState, useEffect } from 'react';
import { useOutletContext, Link, useParams } from 'react-router-dom';
import { analysisAPI } from '../api/services';
import { ExplainButton } from '../components/common/ExplainButton';
import {
  FileText,
  Cpu,
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  ArrowRight,
  Database,
  Layers,
  Sparkles,
  ClipboardCheck,
  Loader2,
  Mic,
  Languages
} from 'lucide-react';

const ProjectDetailPage = () => {
  const { id } = useParams();
  const { project, loadProject } = useOutletContext();
  const [analysis, setAnalysis] = useState(null);
  const [missingAreas, setMissingAreas] = useState([]);
  const [transcripts, setTranscripts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [anRes, missRes, transRes] = await Promise.all([
          analysisAPI.getAnalysis(id).catch(() => null),
          analysisAPI.getMissingAreas(id).catch(() => ({ data: [] })),
          analysisAPI.getTranscripts(id).catch(() => ({ data: [] }))
        ]);

        if (anRes?.data) setAnalysis(anRes.data);
        setMissingAreas(missRes?.data || []);
        setTranscripts(transRes?.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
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
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">AI Analysis Not Yet Generated</h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          Click the "Start AI Analysis" button above to synthesize the student's PDF, PPT, and Audio materials into structured evaluator assistance.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner: Areas to Verify Alert if any */}
      {missingAreas.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                {missingAreas.length} Areas Identified for Evaluator Verification
              </h4>
              <p className="text-xs text-amber-800">
                Crucial project parameters (such as dataset size, train/test split, or benchmarking) are missing or require clarification.
              </p>
            </div>
          </div>
          <Link
            to={`/evaluator/projects/${id}/missing-areas`}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-sm transition whitespace-nowrap"
          >
            Review Areas
          </Link>
        </div>
      )}

      {/* Grid: Evaluator-Friendly Project Summary + Core Components */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Left 2 Cols: Structured Summary */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-5 sm:space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold flex-shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Evaluator-Friendly Project Summary
              </h2>
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 whitespace-nowrap">
              Grounded Analysis
            </span>
          </div>

          <div className="space-y-4 text-xs sm:text-sm">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Problem Statement
              </span>
              <p className="text-slate-800 leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                {analysis.problem_statement}
              </p>
            </div>

            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Project Objective
              </span>
              <p className="text-slate-800 leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                {analysis.objective}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Existing System
                </span>
                <p className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs">
                  {analysis.existing_system}
                </p>
              </div>

              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Proposed System
                </span>
                <p className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs">
                  {analysis.proposed_system}
                </p>
              </div>
            </div>

            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Methodology & Flow
              </span>
              <p className="text-slate-800 leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-100 font-mono text-xs">
                {analysis.methodology}
              </p>
            </div>

            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Reported Results & Validation
              </span>
              <p className="text-slate-800 leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-100 font-medium">
                {analysis.results}
              </p>
            </div>

            {/* Multilingual Voice Transcript Innovation Card */}
            {transcripts.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 text-purple-700 font-bold text-xs uppercase tracking-wider">
                    <Mic className="w-3.5 h-3.5" />
                    <span>Multilingual Presentation Transcript</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                    {transcripts[0].language || 'Multilingual'}
                  </span>
                </div>
                <div className="bg-purple-50/50 p-3.5 rounded-lg border border-purple-200 text-xs text-slate-800 leading-relaxed">
                  <p className="italic">"{transcripts[0].transcript_text}"</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2 pt-2 border-t border-purple-200/60">
                    <span>Confidence: {(transcripts[0].confidence ? transcripts[0].confidence * 100 : 95).toFixed(0)}%</span>
                    <Link to={`/evaluator/projects/${id}/materials`} className="text-purple-700 font-semibold hover:underline">
                      View Timestamps & Audio →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Quick Tech Snapshot with "Explain" buttons */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Cpu className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Technical Components</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 font-bold block mb-1">Algorithms</span>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.algorithms.map((a, idx) => (
                    <div key={idx} className="flex items-center bg-blue-50 text-blue-800 px-2 py-1 rounded border border-blue-200">
                      <span>{a}</span>
                      <ExplainButton term={a} />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-bold block mb-1">Technologies</span>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.technologies.map((t, idx) => (
                    <div key={idx} className="flex items-center bg-slate-100 text-slate-800 px-2 py-1 rounded">
                      <span>{t}</span>
                      <ExplainButton term={t} />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-bold block mb-1">Dataset</span>
                <div className="bg-slate-50 p-2.5 rounded border border-slate-100">
                  <div className="font-semibold text-slate-800">{analysis.dataset}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Size: <span className={analysis.dataset_size === 'Not Mentioned' ? 'text-rose-600 font-bold' : 'text-slate-700'}>{analysis.dataset_size}</span>
                  </div>
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-bold block mb-1">Evaluation Metrics</span>
                <div className="flex flex-wrap gap-1">
                  {analysis.evaluation_metrics.map((m, idx) => (
                    <span key={idx} className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px]">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to={`/evaluator/projects/${id}/technical`}
                className="w-full flex items-center justify-center space-x-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
              >
                <span>View Full 20 Technical Fields</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Quick Review Workspace CTA */}
          <div className="bg-gradient-to-br from-blue-900 to-slate-900 rounded-xl p-5 text-white shadow-md space-y-3">
            <h4 className="font-bold text-sm">Conduct Evaluator Review</h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              Open the 3-column workstation with live suggested questions, asked checkboxes, and evaluator observation logger.
            </p>
            <Link
              to={`/evaluator/projects/${id}/review`}
              className="w-full flex items-center justify-center space-x-2 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Open Review Workspace</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectDetailPage;
