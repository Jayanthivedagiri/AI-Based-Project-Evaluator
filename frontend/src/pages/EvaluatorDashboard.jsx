import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { projectAPI, adminAPI, demoAPI } from '../api/services';
import { useAuth } from '../context/AuthContext';
import {
  FolderGit2,
  CheckCircle2,
  Clock,
  HelpCircle,
  AlertTriangle,
  PlusCircle,
  ArrowUpRight,
  Search,
  Filter,
  Layers,
  Sparkles,
  CalendarCheck,
  TrendingUp,
  Loader2,
  Mic,
  Languages,
  FileUp
} from 'lucide-react';

const EvaluatorDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const loadDashboard = async () => {
    try {
      const [projRes, statsRes] = await Promise.all([
        projectAPI.list(),
        adminAPI.getStats()
      ]);
      setProjects(projRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error("Dashboard data load failed", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const filteredProjects = projects.filter(p =>
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.student?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.student?.register_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.domain?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalProjects = stats?.total_projects || projects.length;
  const reviewedCount = stats?.reviewed_projects || projects.filter(p => p.review_status === 'Reviewed').length;
  const inProgressCount = stats?.in_progress || projects.filter(p => p.review_status === 'In Progress').length;
  const pendingCount = totalProjects - reviewedCount - inProgressCount;
  const completionRate = totalProjects > 0 ? Math.round((reviewedCount / totalProjects) * 100) : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex items-center space-x-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <span className="text-sm font-medium">Loading Evaluator Dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Greeting Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 rounded-2xl p-5 sm:p-8 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="min-w-0">
          <div className="flex items-center space-x-2 text-xs font-semibold text-blue-400 uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 flex-shrink-0" />
            <span>Evaluator Workstation</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight break-words-safe">
            Welcome, {user?.name || 'Evaluator'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Department: {user?.department || 'Computer Science & Engineering'} • Active Session: Phase 1 Review
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full md:w-auto">
          <Link
            to="/upload"
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3.5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-md transition whitespace-nowrap min-h-[42px]"
          >
            <Mic className="w-4 h-4 flex-shrink-0" />
            <span>Voice & Document Upload</span>
          </Link>
          <Link
            to="/evaluator/projects/new"
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3.5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-md transition whitespace-nowrap min-h-[42px]"
          >
            <PlusCircle className="w-4 h-4 flex-shrink-0" />
            <span>Add Project</span>
          </Link>
          <Link
            to="/evaluator/sessions"
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs sm:text-sm font-semibold transition whitespace-nowrap min-h-[42px]"
          >
            <CalendarCheck className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>Sessions</span>
          </Link>
        </div>
      </div>

      {/* Top 6 Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Projects</span>
            <FolderGit2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{totalProjects}</div>
          <div className="text-[11px] text-slate-400">Assigned cohort</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-emerald-600 text-xs font-medium">
            <span>Reviewed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700">{reviewedCount}</div>
          <div className="text-[11px] text-emerald-600 font-medium">Completed evaluations</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-amber-600 text-xs font-medium">
            <span>In Progress</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700">{inProgressCount}</div>
          <div className="text-[11px] text-amber-600 font-medium">Draft evaluations</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Pending</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-700">{pendingCount}</div>
          <div className="text-[11px] text-slate-400">Yet to review</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-blue-600 text-xs font-medium">
            <span>Questions</span>
            <HelpCircle className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-extrabold text-blue-700">{stats?.total_questions || 38}</div>
          <div className="text-[11px] text-blue-600 font-medium">AI generated prompts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-rose-600 text-xs font-medium">
            <span>Missing Areas</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-extrabold text-rose-700">{stats?.total_missing || 16}</div>
          <div className="text-[11px] text-rose-600 font-medium">Items to verify</div>
        </div>
      </div>

      {/* Multilingual Voice Understanding Innovation Feature Card */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-purple-800/40">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold border border-purple-400/30">
            <Languages className="w-3.5 h-3.5 text-purple-400" />
            <span>Core Innovation Feature</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Multilingual Voice-Based Project Understanding
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Students can explain their final-year projects verbally in their preferred language — including <strong>English</strong>, <strong>Tamil</strong>, <strong>Tanglish</strong> (code-mixed Tamil-English), or <strong>Hindi</strong>. The system transcribes spoken audio into structured text and cross-examines presentation claims against written PDF reports and PPT slides.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <Link
            to="/upload"
            className="flex items-center justify-center space-x-2 px-5 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-lg transition"
          >
            <Mic className="w-4 h-4" />
            <span>Analyze Voice & Upload</span>
          </Link>
        </div>
      </div>

      {/* Review Progress Tracker Bar */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Overall Review Session Progress
            </h3>
            <p className="text-xs text-slate-500">
              Tracking completion across assigned final-year student batches
            </p>
          </div>
          <div className="text-right">
            <span className="text-xl font-extrabold text-blue-700">{completionRate}%</span>
            <div className="text-[11px] text-slate-400">{reviewedCount} of {totalProjects} Projects Evaluated</div>
          </div>
        </div>

        {/* Multi-segment Progress Bar */}
        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
          <div
            style={{ width: `${totalProjects > 0 ? (reviewedCount / totalProjects) * 100 : 0}%` }}
            className="bg-emerald-500 transition-all duration-500"
            title={`Reviewed: ${reviewedCount}`}
          />
          <div
            style={{ width: `${totalProjects > 0 ? (inProgressCount / totalProjects) * 100 : 0}%` }}
            className="bg-amber-400 transition-all duration-500"
            title={`In Progress: ${inProgressCount}`}
          />
        </div>

        <div className="flex items-center space-x-4 text-xs text-slate-500 pt-1">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span>Reviewed ({reviewedCount})</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            <span>In Progress ({inProgressCount})</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-200"></span>
            <span>Pending ({pendingCount})</span>
          </div>
        </div>
      </div>

      {/* Student Projects Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden space-y-4 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Assigned Students and Projects</h2>
            <p className="text-xs text-slate-500">Student capstone project submissions under your faculty supervision</p>
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search student, title, reg no..."
                className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              />
            </div>
            <Link
              to="/evaluator/projects"
              className="text-xs text-blue-600 hover:underline font-semibold whitespace-nowrap"
            >
              View All
            </Link>
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl space-y-2">
            <p className="text-slate-600 text-sm font-medium">No projects match your search.</p>
            <button
              onClick={() => setSearchTerm('')}
              className="text-xs text-blue-600 hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Registration No</th>
                  <th className="py-3 px-4">Department & Year</th>
                  <th className="py-3 px-4">Project Title</th>
                  <th className="py-3 px-4">Project Domain</th>
                  <th className="py-3 px-4 text-center">Submitted PDF</th>
                  <th className="py-3 px-4 text-center">Submitted PPT</th>
                  <th className="py-3 px-4 text-center">Review Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredProjects.slice(0, 10).map((proj) => {
                  const hasPdf = (proj.files || []).some(f => f.file_type === 'pdf' || f.original_filename?.toLowerCase().endsWith('.pdf'));
                  const hasPpt = (proj.files || []).some(f => f.file_type === 'presentation' || f.original_filename?.toLowerCase().match(/\.(ppt|pptx)$/));

                  return (
                    <tr key={proj.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {proj.student?.name || 'Student Candidate'}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-600 font-semibold">
                        {proj.student?.register_number || 'N/A'}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        <div>{proj.student?.department || 'CSE'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">Year {proj.student?.year || 'IV'} ({proj.student?.section || 'A'})</div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <Link
                          to={`/evaluator/projects/${proj.id}`}
                          className="font-semibold text-blue-600 hover:text-blue-800 hover:underline line-clamp-1"
                          title={proj.title}
                        >
                          {proj.title}
                        </Link>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                          {proj.domain}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {hasPdf ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>PDF Attached</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">None</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {hasPpt ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                            <CheckCircle2 className="w-3 h-3 text-indigo-600" />
                            <span>PPT Attached</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">None</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {proj.review_status === 'Reviewed' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Reviewed
                          </span>
                        ) : proj.review_status === 'In Progress' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            In Progress
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                            Not Reviewed
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <Link
                          to={`/evaluator/projects/${proj.id}`}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold transition inline-block"
                        >
                          Overview
                        </Link>
                        <Link
                          to={`/evaluator/projects/${proj.id}/review`}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold shadow-sm transition inline-block"
                        >
                          Review Workspace
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default EvaluatorDashboard;
