import React, { useEffect, useState } from 'react';
import { useParams, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { projectAPI, analysisAPI } from '../../api/services';
import {
  FileText,
  Cpu,
  AlertTriangle,
  HelpCircle,
  GitCompare,
  ClipboardCheck,
  FolderOpen,
  Play,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Loader2,
  Presentation,
  BookOpen,
  Printer
} from 'lucide-react';

const ProjectLayout = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState('');

  const loadProject = async () => {
    try {
      const res = await projectAPI.get(id);
      setProject(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [id]);

  const handleRunAnalysis = async () => {
    setAnalyzing(true);
    setAnalysisStep('Preprocessing submitted materials...');
    try {
      await new Promise(r => setTimeout(r, 600));
      setAnalysisStep('Extracting PDF text & PPT slides...');
      await new Promise(r => setTimeout(r, 600));
      setAnalysisStep('Synthesizing speech transcript...');
      await new Promise(r => setTimeout(r, 600));
      setAnalysisStep('Extracting 20 structured technical components...');
      const res = await analysisAPI.runAnalysis(id);
      setAnalysisStep('Generating grounded review questions...');
      await new Promise(r => setTimeout(r, 500));
      await loadProject();
    } catch (err) {
      console.error(err);
      alert('Analysis failed. Please check backend connection.');
    } finally {
      setAnalyzing(false);
      setAnalysisStep('');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex items-center space-x-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <span className="text-sm font-medium">Loading project details...</span>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-600 font-medium">Project not found.</p>
        <button
          onClick={() => navigate('/evaluator/projects')}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  const tabClass = ({ isActive }) =>
    `flex items-center space-x-2 px-4 py-3 text-xs sm:text-sm font-medium border-b-2 transition whitespace-nowrap ${
      isActive
        ? 'border-blue-600 text-blue-700 font-semibold bg-blue-50/50'
        : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
    }`;

  const statusBadge = (status) => {
    if (status === 'Reviewed') {
      return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">Reviewed</span>;
    }
    if (status === 'In Progress') {
      return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 border border-amber-200">In Progress</span>;
    }
    return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">Not Reviewed</span>;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Back button & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate('/evaluator/projects')}
          className="flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-800 font-medium py-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Projects List</span>
        </button>
        <div className="text-[11px] sm:text-xs text-slate-400 font-mono truncate max-w-full">ID: {project.id}</div>
      </div>

      {/* Project Banner Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                {project.domain}
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
                {project.project_type}
              </span>
              {statusBadge(project.review_status)}
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight break-words-safe leading-snug">
              {project.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-1.5 text-xs sm:text-sm text-slate-600">
              <div>
                <span className="font-semibold text-slate-800">Student:</span> {project.student?.name}
              </div>
              <div>
                <span className="font-semibold text-slate-800">Reg No:</span> <span className="font-mono">{project.student?.register_number}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-800">Dept:</span> {project.student?.department} (Yr {project.student?.year})
              </div>
              <div>
                <span className="font-semibold text-slate-800">Mentor:</span> {project.mentor_name || 'N/A'}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full lg:w-auto">
            <button
              onClick={handleRunAnalysis}
              disabled={analyzing}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs sm:text-sm font-semibold shadow-sm transition disabled:opacity-50 min-h-[42px]"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                  <span className="truncate">{analysisStep || 'Analyzing...'}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white flex-shrink-0" />
                  <span className="whitespace-nowrap">{project.has_analysis ? 'Re-Analyze AI' : 'Start AI Analysis'}</span>
                </>
              )}
            </button>

            <NavLink
              to={`/evaluator/projects/${id}/review`}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs sm:text-sm font-semibold shadow-sm transition min-h-[42px] whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4 flex-shrink-0" />
              <span>Review Workspace</span>
            </NavLink>
          </div>
        </div>

        {/* Real-time Analysis progress banner if running */}
        {analyzing && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200 text-xs text-blue-900 flex items-center space-x-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600 flex-shrink-0" />
            <span className="font-semibold flex-shrink-0">AI Pipeline Active:</span>
            <span className="truncate">{analysisStep}</span>
          </div>
        )}
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <nav className="flex space-x-1 px-3 border-b border-slate-200 min-w-max">
          <NavLink to={`/evaluator/projects/${id}`} end className={tabClass}>
            <FileText className="w-4 h-4 flex-shrink-0" />
            <span>Overview & Summary</span>
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/technical`} className={tabClass}>
            <Cpu className="w-4 h-4 flex-shrink-0" />
            <span>Technical Details</span>
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/missing-areas`} className={tabClass}>
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <span>Areas to Verify</span>
            {project.missing_count > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                {project.missing_count}
              </span>
            )}
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/questions`} className={tabClass}>
            <HelpCircle className="w-4 h-4 text-blue-500 flex-shrink-0" />
            <span>Suggested Questions</span>
            {project.questions_count > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                {project.questions_count}
              </span>
            )}
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/consistency`} className={tabClass}>
            <GitCompare className="w-4 h-4 text-purple-500 flex-shrink-0" />
            <span>Cross-Source Audit</span>
            {project.inconsistencies_count > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800">
                {project.inconsistencies_count}
              </span>
            )}
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/notes`} className={tabClass}>
            <Presentation className="w-4 h-4 text-indigo-500 flex-shrink-0" />
            <span>Notes & Diagrams</span>
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/journals`} className={tabClass}>
            <BookOpen className="w-4 h-4 text-emerald-500 flex-shrink-0" />
            <span>Journal Recs</span>
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/review`} className={tabClass}>
            <ClipboardCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Evaluator Review</span>
          </NavLink>

          <NavLink to={`/evaluator/projects/${id}/materials`} className={tabClass}>
            <FolderOpen className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <span>Files & Transcripts</span>
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
              {project.files?.length || 0}
            </span>
          </NavLink>
        </nav>
      </div>

      {/* Tab Content Routed Outlet */}
      <div className="pt-2">
        <Outlet context={{ project, loadProject }} />
      </div>
    </div>
  );
};

export default ProjectLayout;
