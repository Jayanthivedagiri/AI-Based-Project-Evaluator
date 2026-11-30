import React, { useState } from 'react';
import { analysisAPI } from '../../api/services';
import { Sparkles, HelpCircle, X, Lightbulb, CheckCircle2 } from 'lucide-react';

export const ExplainButton = ({ term, context = "" }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);

  const handleClick = async (e) => {
    e.stopPropagation();
    setOpen(true);
    if (!data) {
      setLoading(true);
      try {
        const res = await analysisAPI.explainTerm(term, context);
        setData(res.data);
      } catch (err) {
        setData({
          term,
          explanation: `Technical component identified in student documentation.`,
          category: 'Technical Concept',
          evaluator_tip: 'Ask the student to justify their architectural choices regarding this component.'
        });
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        title={`Explain ${term} for evaluator`}
        className="inline-flex items-center space-x-1 px-1.5 py-0.5 ml-1.5 rounded text-[11px] font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition"
      >
        <Sparkles className="w-2.5 h-2.5 text-blue-600" />
        <span>Explain</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">Evaluator Quick Guide</h3>
                  <p className="text-[11px] text-slate-500 truncate">{data?.category || 'Technical Explainer'}</p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loading ? (
              <div className="py-6 text-center text-sm text-slate-500">
                Fetching evaluator explanation...
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <h4 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1 break-words-safe">
                    Concept: {data?.term}
                  </h4>
                  <p className="text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs sm:text-sm break-words-safe">
                    {data?.explanation}
                  </p>
                </div>

                {data?.evaluator_tip && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                    <div className="flex items-center space-x-1.5 text-amber-900 font-semibold text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span>Recommended Evaluator Verification Tip:</span>
                    </div>
                    <p className="text-amber-800 text-xs leading-relaxed break-words-safe">
                      {data.evaluator_tip}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setOpen(false)}
                className="w-full sm:w-auto px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold text-center min-h-[38px]"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
