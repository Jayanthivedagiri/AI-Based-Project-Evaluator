import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { analysisAPI } from '../api/services';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  ShieldAlert,
  Search,
  Check,
  RotateCcw,
  Loader2
} from 'lucide-react';

const MissingAreasPage = () => {
  const { id } = useParams();
  const [missingAreas, setMissingAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAreas = async () => {
    try {
      const res = await analysisAPI.getMissingAreas(id);
      setMissingAreas(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAreas();
  }, [id]);

  const handleToggleVerify = async (areaId) => {
    try {
      const res = await analysisAPI.verifyMissingArea(id, areaId);
      setMissingAreas(prev => prev.map(item => item.id === areaId ? { ...item, status: res.data.status } : item));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    );
  }

  const severityBadge = (severity) => {
    if (severity === 'High') {
      return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">High Priority</span>;
    }
    if (severity === 'Medium') {
      return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Medium</span>;
    }
    return <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700">Low</span>;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-amber-600 font-bold text-xs uppercase tracking-wider mb-1">
            <AlertTriangle className="w-4 h-4" />
            <span>Detection Layer</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">Areas to Verify & Missing Information</h2>
          <p className="text-xs text-slate-500 max-w-2xl">
            The AI analysis identified these parameters as absent, ungrounded, or ambiguously explained in the student's submission.
            Evaluators should prioritize these items during oral questioning.
          </p>
        </div>

        <Link
          to={`/evaluator/projects/${id}/questions`}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition whitespace-nowrap"
        >
          View Connected Questions
        </Link>
      </div>

      {missingAreas.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
          <h3 className="font-bold text-slate-800 text-sm">No Critical Omissions Detected</h3>
          <p className="text-xs text-slate-500">The submitted materials contain adequate documentation across major dimensions.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {missingAreas.map((area) => (
            <div
              key={area.id}
              className={`p-4 sm:p-5 rounded-xl border transition shadow-sm ${
                area.status === 'Verified'
                  ? 'bg-slate-50 border-slate-200 opacity-80'
                  : area.severity === 'High'
                  ? 'bg-white border-rose-200'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 mb-3">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    {area.category}
                  </span>
                  {severityBadge(area.severity)}
                  <span className="text-[11px] text-slate-400">Source: {area.source}</span>
                </div>

                <div className="flex items-center space-x-2 w-full sm:w-auto">
                  <button
                    onClick={() => handleToggleVerify(area.id)}
                    className={`w-full sm:w-auto flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition min-h-[36px] ${
                      area.status === 'Verified'
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{area.status === 'Verified' ? 'Verified in Oral Review' : 'Mark Verified'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className={`font-bold text-sm ${area.status === 'Verified' ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                  {area.item}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {area.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MissingAreasPage;
