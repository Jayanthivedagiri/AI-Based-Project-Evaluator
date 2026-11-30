import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { projectAPI, crossSourceAPI } from '../api/services';
import { useAuth } from '../context/AuthContext';
import {
  GitCompare,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  XCircle,
  ShieldCheck,
  RefreshCw,
  Loader2,
  FileText,
  Presentation,
  Mic,
  Info,
  ChevronDown,
  User,
  BookOpen,
  Calendar,
  Sparkles
} from 'lucide-react';

const CrossSourceComparisonPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Project selection & lists
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(id || '');
  const [project, setProject] = useState(null);
  const [sourceAvailability, setSourceAvailability] = useState(null);

  // Cross-source comparison data
  const [categories, setCategories] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingComparison, setLoadingComparison] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('ALL');
  const [verifyingIdx, setVerifyingIdx] = useState(null);

  // 1. Initial Load: Fetch Mentor Assigned Projects
  useEffect(() => {
    const fetchMentorProjects = async () => {
      try {
        setLoadingProjects(true);
        const res = await projectAPI.list();
        const projectList = res.data || [];
        setAssignedProjects(projectList);

        // Determine active project ID:
        // Priority 1: URL parameter :id
        // Priority 2: Currently selected in state
        // Priority 3: First available project assigned to mentor
        let targetId = id;
        if (!targetId && projectList.length > 0) {
          targetId = projectList[0].id;
        }

        if (targetId) {
          setSelectedProjectId(targetId);
        }
      } catch (err) {
        console.error('Failed to retrieve mentor assigned projects:', err);
      } finally {
        setLoadingProjects(false);
      }
    };

    fetchMentorProjects();
  }, [id]);

  // 2. Load Project Details, Source Availability, and Comparison Matrix
  const loadProjectComparison = async (pid) => {
    if (!pid) return;
    try {
      setLoadingComparison(true);
      const [projRes, sourceRes, compRes] = await Promise.all([
        projectAPI.get(pid),
        crossSourceAPI.getSourceAvailability(pid).catch(() => ({ data: { sources: {} } })),
        crossSourceAPI.get(pid).catch((err) => {
          console.warn('Initial comparison retrieval notice:', err);
          return { data: { categories: [] } };
        })
      ]);

      setProject(projRes.data);
      setSourceAvailability(sourceRes.data?.sources || null);
      setCategories(compRes.data?.categories || []);
    } catch (err) {
      console.error('Failed to load project comparison details:', err);
    } finally {
      setLoadingComparison(false);
    }
  };

  useEffect(() => {
    if (selectedProjectId) {
      loadProjectComparison(selectedProjectId);
    }
  }, [selectedProjectId]);

  // Handle Project Selection Switcher
  const handleSelectProject = (e) => {
    const newId = e.target.value;
    setSelectedProjectId(newId);
    if (newId) {
      navigate(`/cross-source-comparison/${newId}`);
    }
  };

  // Re-run Cross-Source Comparison Engine
  const handleRegenerate = async () => {
    if (!selectedProjectId) return;
    setRegenerating(true);
    try {
      const res = await crossSourceAPI.generate(selectedProjectId);
      setCategories(res.data.categories || []);
      // Refresh source availability as well
      const sRes = await crossSourceAPI.getSourceAvailability(selectedProjectId).catch(() => null);
      if (sRes?.data?.sources) setSourceAvailability(sRes.data.sources);
    } catch (err) {
      console.error(err);
      alert('Failed to regenerate comparison matrix: ' + (err.response?.data?.detail || err.message));
    } finally {
      setRegenerating(false);
    }
  };

  // Mentor Verify Finding Action
  const handleVerifyCategory = async (idx) => {
    if (!selectedProjectId || user?.role === 'student') return;
    setVerifyingIdx(idx);
    try {
      const res = await crossSourceAPI.verify(selectedProjectId, idx);
      setCategories(prev => {
        const updated = [...prev];
        updated[idx] = res.data.category;
        return updated;
      });
    } catch (err) {
      console.error(err);
    } finally {
      setVerifyingIdx(null);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'MATCHED':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>MATCHED</span>
          </span>
        );
      case 'MISSING':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>MISSING</span>
          </span>
        );
      case 'INCONSISTENT':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>INCONSISTENT</span>
          </span>
        );
      case 'NEEDS CLARIFICATION':
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
            <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
            <span>NEEDS CLARIFICATION</span>
          </span>
        );
    }
  };

  // Student Protection
  if (user?.role === 'student') {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl border border-rose-200 text-center space-y-3 mt-12 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto font-bold text-lg">
          ✕
        </div>
        <h2 className="text-lg font-bold text-slate-800">Access Restricted</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          The Cross-Source Comparison audit is accessible exclusively to the assigned Faculty Mentor.
        </p>
        <div className="pt-2">
          <Link
            to="/student/dashboard"
            className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition"
          >
            Return to Student Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // Initial loading state
  if (loadingProjects) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        <p className="text-xs text-slate-500 font-medium">Retrieving assigned mentor projects...</p>
      </div>
    );
  }

  // Genuine Empty State (When mentor has 0 projects assigned)
  if (assignedProjects.length === 0) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-3 mt-12 shadow-xs">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <GitCompare className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-800">No Assigned Projects Found</h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          You currently have no student projects assigned to your mentor account. Once projects are assigned by the academic coordinator, they will appear here for cross-source comparison.
        </p>
        <div className="pt-2">
          <Link
            to="/evaluator/sessions"
            className="inline-block px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-semibold hover:bg-purple-700 transition"
          >
            Go to Review Sessions
          </Link>
        </div>
      </div>
    );
  }

  const counts = {
    MATCHED: categories.filter(c => c.status === 'MATCHED').length,
    MISSING: categories.filter(c => c.status === 'MISSING').length,
    INCONSISTENT: categories.filter(c => c.status === 'INCONSISTENT').length,
    NEEDS_CLARIFICATION: categories.filter(c => c.status === 'NEEDS CLARIFICATION').length
  };

  const filteredCategories = categories.filter(c => {
    if (selectedFilter === 'ALL') return true;
    return c.status === selectedFilter;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* 1. Header Banner & Project Selection Dropdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-purple-600 font-bold text-xs uppercase tracking-wider">
            <GitCompare className="w-4 h-4" />
            <span>Mentor Dashboard • Cross-Source Audit</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Cross-Source Project Comparison
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Rigorous 4-source automated comparison engine correlating the registered student profile, uploaded PDF report, PowerPoint presentation, and live defense transcript.
          </p>
        </div>

        {/* Project Selector Control */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 min-w-[280px]">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Select Assigned Project
            </label>
            <div className="relative">
              <select
                value={selectedProjectId}
                onChange={handleSelectProject}
                className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500 transition pr-8 cursor-pointer"
              >
                {assignedProjects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.student?.name || 'Student'})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div className="self-end sm:self-auto pt-4 sm:pt-0">
            <button
              onClick={handleRegenerate}
              disabled={regenerating || !selectedProjectId}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50 min-h-[38px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
              <span>{regenerating ? 'Auditing Sources...' : 'Start Comparison'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Selected Project Details & 4-Source Real-Time Status Cards */}
      {project && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* SOURCE 1: Student Project Details */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Source 1</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                Active
              </span>
            </div>
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-xs">
              <User className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
              <span className="truncate">{project.student?.name || 'Registered Student'}</span>
            </div>
            <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
              {project.title} • {project.domain || 'Engineering'}
            </p>
          </div>

          {/* SOURCE 2: Uploaded PDF Report */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Source 2</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                sourceAvailability?.pdf?.available
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}>
                {sourceAvailability?.pdf?.available ? 'Available' : 'Missing'}
              </span>
            </div>
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-xs">
              <FileText className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
              <span className="truncate">PDF Project Report</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {sourceAvailability?.pdf?.detail || 'Uploaded documentation & chapters'}
            </p>
          </div>

          {/* SOURCE 3: Uploaded PPT Presentation */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Source 3</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                sourceAvailability?.ppt?.available
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-amber-100 text-amber-800 border-amber-200'
              }`}>
                {sourceAvailability?.ppt?.available ? 'Available' : 'Not Uploaded'}
              </span>
            </div>
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-xs">
              <Presentation className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
              <span className="truncate">PPT Presentation</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {sourceAvailability?.ppt?.detail || 'Presentation slide deck'}
            </p>
          </div>

          {/* SOURCE 4: Live Review Transcript */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Source 4</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                sourceAvailability?.transcript?.available
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}>
                {sourceAvailability?.transcript?.available ? 'Available' : 'Pending Defense'}
              </span>
            </div>
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-xs">
              <Mic className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" />
              <span className="truncate">Live Review Transcript</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {sourceAvailability?.transcript?.detail || 'Spoken explanations & defense'}
            </p>
          </div>
        </div>
      )}

      {/* 3. Comparison Metrics Filter Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => setSelectedFilter('MATCHED')}
          className={`p-4 rounded-xl border text-left transition ${
            selectedFilter === 'MATCHED' ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Matched Information</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{counts.MATCHED}</div>
        </button>

        <button
          onClick={() => setSelectedFilter('MISSING')}
          className={`p-4 rounded-xl border text-left transition ${
            selectedFilter === 'MISSING' ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Missing Information</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700 mt-1">{counts.MISSING}</div>
        </button>

        <button
          onClick={() => setSelectedFilter('INCONSISTENT')}
          className={`p-4 rounded-xl border text-left transition ${
            selectedFilter === 'INCONSISTENT' ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Inconsistent Information</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-700 mt-1">{counts.INCONSISTENT}</div>
        </button>

        <button
          onClick={() => setSelectedFilter('NEEDS CLARIFICATION')}
          className={`p-4 rounded-xl border text-left transition ${
            selectedFilter === 'NEEDS CLARIFICATION' ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-400' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Unclear Details</span>
            <HelpCircle className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-blue-700 mt-1">{counts.NEEDS_CLARIFICATION}</div>
        </button>
      </div>

      {/* Filter Reset if active */}
      {selectedFilter !== 'ALL' && (
        <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-100 p-2.5 rounded-lg">
          <span>Filtering by category finding: <strong>{selectedFilter}</strong></span>
          <button onClick={() => setSelectedFilter('ALL')} className="text-purple-600 font-semibold hover:underline">
            Show All Findings ({categories.length})
          </button>
        </div>
      )}

      {/* 4. Comparison Results Section */}
      {loadingComparison ? (
        <div className="flex flex-col items-center justify-center py-16 space-y-2 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
          <p className="text-xs text-slate-500">Loading cross-source comparison findings...</p>
        </div>
      ) : categories.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-purple-500 mx-auto" />
          <h3 className="font-bold text-sm text-slate-800">Comparison Matrix Not Yet Generated</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Click <strong>"Start Comparison"</strong> to cross-examine this project's profile, PDF documentation, presentation slides, and spoken defense claims.
          </p>
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-semibold hover:bg-purple-700 transition"
          >
            Run Comparison Now
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCategories.map((item, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2.5">
                  <span className="w-6 h-6 rounded-lg bg-purple-50 text-purple-700 font-bold text-xs flex items-center justify-center border border-purple-200">
                    {idx + 1}
                  </span>
                  <h3 className="font-bold text-slate-900 text-sm">{item.category}</h3>
                </div>
                <div className="flex items-center space-x-2">
                  {getStatusBadge(item.status)}
                  {item.mentor_verified ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Mentor Verified</span>
                    </span>
                  ) : user?.role !== 'student' && (
                    <button
                      onClick={() => handleVerifyCategory(idx)}
                      disabled={verifyingIdx === idx}
                      className="px-2.5 py-1 text-[11px] font-semibold text-purple-700 hover:bg-purple-50 border border-purple-200 rounded-lg transition"
                    >
                      {verifyingIdx === idx ? 'Verifying...' : 'Verify Finding'}
                    </button>
                  )}
                </div>
              </div>

              {/* 4-Source Evidence Grid */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                {/* SOURCE 1: Profile */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center space-x-1 text-slate-600 font-semibold text-[11px]">
                    <Info className="w-3.5 h-3.5 text-slate-400" />
                    <span>SOURCE 1: Student Details</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{item.profile_claim || 'Not Specified'}</p>
                </div>

                {/* SOURCE 2: PDF Report with Page References */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center space-x-1 text-blue-600 font-semibold text-[11px]">
                    <FileText className="w-3.5 h-3.5" />
                    <span>SOURCE 2: PDF Report</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{item.pdf_claim || 'Not Uploaded'}</p>
                </div>

                {/* SOURCE 3: PPT with Slide References */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center space-x-1 text-amber-600 font-semibold text-[11px]">
                    <Presentation className="w-3.5 h-3.5" />
                    <span>SOURCE 3: PPT Presentation</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{item.ppt_claim || 'PPT not uploaded'}</p>
                </div>

                {/* SOURCE 4: Live Review Transcript with Timestamps */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center space-x-1 text-purple-600 font-semibold text-[11px]">
                    <Mic className="w-3.5 h-3.5" />
                    <span>SOURCE 4: Live Transcript</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{item.transcript_claim || 'Live transcript not available'}</p>
                </div>
              </div>

              {/* Supporting Evidence, Finding & Action Footer */}
              <div className="bg-purple-50/40 p-3.5 rounded-xl border border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <span className="font-semibold text-purple-900">Analysis Finding: </span>
                  <span className="text-slate-700">{item.analysis_finding}</span>
                </div>
                {item.evaluator_action && (
                  <div className="flex items-center space-x-1.5 text-slate-600 flex-shrink-0">
                    <span className="font-semibold text-slate-800">Evaluator Action:</span>
                    <span>{item.evaluator_action}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CrossSourceComparisonPage;
