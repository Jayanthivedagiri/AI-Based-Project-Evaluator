import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { analysisAPI } from '../api/services';
import {
  GitCompare,
  AlertTriangle,
  HelpCircle,
  FileText,
  Mic,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  Loader2
} from 'lucide-react';

const ConsistencyPage = () => {
  const { id } = useParams();
  const [inconsistencies, setInconsistencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    const fetchConsistency = async () => {
      try {
        const res = await analysisAPI.getConsistency(id);
        setInconsistencies(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchConsistency();
  }, [id]);

  const handleCopyQuestion = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedId(idx);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-2">
        <div className="flex items-center space-x-2 text-purple-600 font-bold text-xs uppercase tracking-wider">
          <GitCompare className="w-4 h-4" />
          <span>Cross-Modal Consistency Checker</span>
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Audio Presentation Transcript ↔ PDF/PPT Document Comparison
        </h2>
        <p className="text-xs text-slate-500 max-w-3xl leading-relaxed">
          Cross-examines what the student spoke during their oral presentation against the claims written in their project report and slides.
          Highlights potential discrepancies with polite, non-accusatory evaluator verification prompts.
        </p>
      </div>

      {inconsistencies.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="font-bold text-slate-800 text-sm">Oral & Document Claims Are Consistent</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No contradictory performance metrics, diverging algorithm titles, or inconsistent dataset origins were detected between the audio transcript and written reports.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {inconsistencies.map((item, idx) => (
            <div
              key={item.id || idx}
              className="bg-white rounded-xl border border-purple-200 p-6 shadow-sm space-y-4 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-1.5 h-full bg-purple-600" />

              {/* Header Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                    {item.issue_type}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                    {item.status || 'Requires Verification'}
                  </span>
                </div>
                <span className="text-xs text-slate-400 font-medium">
                  Severity: <span className="font-bold text-slate-700">{item.severity}</span>
                </span>
              </div>

              {/* Core Description */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">
                  Potential Inconsistency — Requires Evaluator Verification
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {/* Source Comparison Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                  <div className="flex items-center space-x-1.5 font-bold text-slate-700 text-[11px]">
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    <span>Source A (Document / PPT Claim)</span>
                  </div>
                  <div className="text-slate-800 font-medium">{item.source_a}</div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                  <div className="flex items-center space-x-1.5 font-bold text-slate-700 text-[11px]">
                    <Mic className="w-3.5 h-3.5 text-purple-600" />
                    <span>Source B (Audio Transcript Claim)</span>
                  </div>
                  <div className="text-slate-800 font-medium">{item.source_b}</div>
                </div>
              </div>

              {/* Generated Evaluator Verification Question */}
              <div className="bg-purple-50/70 p-3.5 sm:p-4 rounded-xl border border-purple-200 space-y-2">
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-1.5 text-purple-900 font-bold text-xs">
                    <HelpCircle className="w-4 h-4 text-purple-700 flex-shrink-0" />
                    <span>Recommended Evaluator Verification Question:</span>
                  </div>
                  <button
                    onClick={() => handleCopyQuestion(item.verification_question, idx)}
                    className="flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-purple-700 hover:bg-purple-100 rounded-md transition border border-purple-200 bg-white"
                  >
                    {copiedId === idx ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === idx ? 'Copied' : 'Copy Question'}</span>
                  </button>
                </div>
                <p className="text-xs font-semibold text-purple-950 leading-relaxed italic break-words-safe">
                  "{item.verification_question}"
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ConsistencyPage;
