import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { projectAPI, liveReviewAPI } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import {
  FolderGit2,
  PlusCircle,
  HelpCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Loader2,
  UserCheck,
  AlertCircle,
  Video,
  BookOpen,
  PhoneIncoming,
  X
} from 'lucide-react';

const StudentDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [respondingInvite, setRespondingInvite] = useState(null);

  // Poll for mentor live review invitations every 4 seconds
  useEffect(() => {
    const checkInvitations = async () => {
      try {
        const res = await liveReviewAPI.getStudentInvitations();
        setPendingInvitations(res.data || []);
      } catch (err) {
        // Silently handle if not connected or unauthorized
      }
    };

    checkInvitations();
    const interval = setInterval(checkInvitations, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleRespondInvitation = async (sessionId, status) => {
    try {
      setRespondingInvite(sessionId);
      await liveReviewAPI.respondInvitation(sessionId, { response: status, status });
      if (status === 'accepted') {
        navigate(`/student/live-review/${sessionId}`);
      } else {
        setPendingInvitations(prev => prev.filter(inv => (inv.session_id || inv.id) !== sessionId));
      }
    } catch (err) {
      console.error('Failed to respond to invitation:', err);
      const errorMsg =
        typeof err.response?.data?.detail === 'string'
          ? err.response.data.detail
          : Array.isArray(err.response?.data?.detail)
          ? err.response.data.detail.map(d => `${d.loc?.join('.')}: ${d.msg}`).join(', ')
          : typeof err.response?.data?.detail === 'object'
          ? JSON.stringify(err.response.data.detail)
          : err.message || 'Failed to respond to live review invitation.';
      alert(`Live Review Error: ${errorMsg}`);
    } finally {
      setRespondingInvite(null);
    }
  };

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectAPI.list();
        setProjects(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const primaryProject = projects[0] || null;
  const questionsCount = primaryProject?.questions_count || 0;
  const answersCount = primaryProject?.answers_count || 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Live Review Invitation Notification Banner */}
      {pendingInvitations.length > 0 && (
        <div className="space-y-3">
          {pendingInvitations.map((invite) => (
            <div
              key={invite.id}
              className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl p-5 shadow-xl border border-emerald-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-bounce-subtle"
            >
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                  <PhoneIncoming className="w-6 h-6 text-white animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/30 tracking-wider uppercase">
                      Incoming Live Review Request
                    </span>
                    <span className="text-xs text-emerald-100">Direct Mentor Call</span>
                  </div>
                  <h3 className="text-base font-bold text-white mt-0.5">
                    {invite.mentor_name} has initiated a Live Video Review session
                  </h3>
                  <p className="text-xs text-emerald-100">
                    Project: <span className="font-semibold">{invite.project_title}</span> • Join to present your project, share screens, and conduct oral defense.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button
                  onClick={() => handleRespondInvitation(invite.session_id || invite.id, 'rejected')}
                  disabled={respondingInvite === (invite.session_id || invite.id)}
                  className="px-4 py-2 rounded-xl bg-black/20 hover:bg-black/30 text-white font-medium text-xs transition-colors flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  Decline
                </button>
                <button
                  onClick={() => handleRespondInvitation(invite.session_id || invite.id, 'accepted')}
                  disabled={respondingInvite === (invite.session_id || invite.id)}
                  className="px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 font-bold text-xs shadow-lg transition-transform hover:scale-105 flex items-center gap-2"
                >
                  <Video className="w-4 h-4 text-emerald-700" />
                  {respondingInvite === (invite.session_id || invite.id) ? 'Connecting...' : 'Accept & Join Call'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-500/30 text-blue-200 text-xs font-semibold mb-2 border border-blue-400/30">
              Student Dashboard
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome, {user?.name || 'Student'}
            </h1>
            <p className="text-sm text-blue-100 max-w-xl mt-1">
              Submit your project details for review and answer the questions generated by your project mentor.
            </p>
          </div>
          {!primaryProject && (
            <Link
              to="/student/projects/new"
              className="flex items-center space-x-2 px-4 py-2.5 bg-white text-blue-700 hover:bg-blue-50 rounded-xl font-bold text-sm shadow-md transition whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Submit Project</span>
            </Link>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
            <FolderGit2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">My Project</div>
            <div className="text-sm font-bold text-slate-800 truncate max-w-[140px]">
              {primaryProject ? primaryProject.title : 'No Project Added'}
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Assigned Mentor</div>
            <div className="text-sm font-bold text-slate-800 truncate max-w-[140px]">
              {primaryProject?.mentor_name && primaryProject.mentor_name !== 'Not Assigned'
                ? primaryProject.mentor_name
                : 'Mentor Not Assigned'}
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Questions Available</div>
            <div className="text-xl font-bold text-slate-800">{questionsCount}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Questions Answered</div>
            <div className="text-xl font-bold text-slate-800">
              {answersCount} / {questionsCount}
            </div>
          </div>
        </div>
      </div>

      {/* Main Project Overview Card */}
      {!primaryProject ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <FolderGit2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No Project Added</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No project submitted yet. Fill in your project details, architecture, and technology stack to submit your project to your assigned mentor.
          </p>
          <Link
            to="/student/projects/new"
            className="inline-flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Fill Project Form</span>
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                {primaryProject.domain || 'Engineering'}
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-2">
                {primaryProject.title}
              </h2>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                primaryProject.review_status === 'Reviewed'
                  ? 'bg-emerald-100 text-emerald-800'
                  : primaryProject.review_status === 'In Progress'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                Review: {primaryProject.review_status || 'Pending'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
              <span className="text-slate-400 font-semibold uppercase text-[10px]">Assigned Mentor</span>
              <p className="text-slate-900 font-bold text-sm">
                {primaryProject.mentor_name && primaryProject.mentor_name !== 'Not Assigned'
                  ? primaryProject.mentor_name
                  : 'Mentor Not Assigned'}
              </p>
              <p className="text-slate-500">
                {primaryProject.mentor_name && primaryProject.mentor_name !== 'Not Assigned'
                  ? 'Faculty Evaluator'
                  : 'Pending Admin/Faculty Assignment'}
              </p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
              <span className="text-slate-400 font-semibold uppercase text-[10px]">Review Status</span>
              <p className="text-slate-900 font-bold text-sm">{primaryProject.review_status || 'Pending Review'}</p>
              <p className="text-slate-500">Live explanation conducted by Mentor</p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
              <span className="text-slate-400 font-semibold uppercase text-[10px]">Questions & Answers</span>
              <p className="text-slate-900 font-bold text-sm">
                {answersCount} of {questionsCount} Answered
              </p>
              <p className="text-slate-500">
                {questionsCount === 0 ? 'Questions will appear once generated by mentor' : 'Review and submit your answers below'}
              </p>
            </div>
          </div>

          {/* 8th Semester Extension Feature Launchers */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
              Suggested Research Journals & Publishing Guidance
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                to="/student/journals"
                className="p-3 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 rounded-xl text-left transition flex items-center justify-between group"
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-emerald-950">Suggested Research Journals</div>
                    <div className="text-[10px] text-emerald-700">Ranked by Scope Match • Verified Portals & APC</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-0.5 transition" />
              </Link>
            </div>
          </div>

          {/* Action Buttons: My Project & Questions */}
          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Link
              to="/student/project"
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold text-center transition"
            >
              My Project Details
            </Link>

            <Link
              to={`/student/projects/${primaryProject.id}/questions`}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Questions ({questionsCount})</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
