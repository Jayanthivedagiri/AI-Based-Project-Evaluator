import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { reviewAPI, analysisAPI, questionAPI, projectAPI, fileAPI, liveReviewAPI } from '../api/services';
import VoiceRecorder from '../components/common/VoiceRecorder';
import {
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  FileText,
  User,
  Save,
  Printer,
  Sparkles,
  MessageSquare,
  ThumbsUp,
  RotateCcw,
  Loader2,
  Check,
  Mic,
  Volume2,
  Radio,
  Play,
  Languages,
  Edit2,
  X,
  Info,
  Video,
  Presentation,
  Download,
  Eye,
  RefreshCw,
  AlertCircle
} from 'lucide-react';


const ReviewWorkspacePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [project, setProject] = useState(null);
  const [startingLiveReview, setStartingLiveReview] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [missingAreas, setMissingAreas] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [transcripts, setTranscripts] = useState([]);
  const [liveReviewOpen, setLiveReviewOpen] = useState(false);
  const [liveLang, setLiveLang] = useState('Auto Detect');
  const [recordingLive, setRecordingLive] = useState(false);
  const [liveMsg, setLiveMsg] = useState('');
  const [review, setReview] = useState({
    status: 'In Progress',
    general_notes: '',
    technical_observations: '',
    questions_asked: [],
    follow_up: '',
    final_feedback: '',
    overall_sentiment: 'Promising'
  });

  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [hasMaterials, setHasMaterials] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [editingTranscript, setEditingTranscript] = useState(null);
  const [editTranscriptText, setEditTranscriptText] = useState('');
  const [savingTranscript, setSavingTranscript] = useState(false);

  // Feature 5: Automatic PPT Notes State
  const [pptSessionId, setPptSessionId] = useState(null);
  const [pptStatus, setPptStatus] = useState('Waiting for Live Review');
  const [pptSlideCount, setPptSlideCount] = useState(0);
  const [pptPreviewData, setPptPreviewData] = useState(null);
  const [showPptPreviewModal, setShowPptPreviewModal] = useState(false);
  const [generatingPpt, setGeneratingPpt] = useState(false);
  const [downloadingPpt, setDownloadingPpt] = useState(false);
  const [liveReviewError, setLiveReviewError] = useState('');

  const handleStartLiveReview = async () => {
    setLiveReviewError('');
    try {
      setStartingLiveReview(true);
      const studentId = project?.user_id || project?.student_id;
      
      const currentToken = sessionStorage.getItem('token') || localStorage.getItem('token');
      console.log(
        `[LIVE REVIEW INITIATE] Calling POST /api/live-review/create | Evaluator: ${user?.email} (${user?.role}) | ` +
        `Project: ${id} | Student: ${studentId} | Token Present: ${Boolean(currentToken)}`
      );

      const res = await liveReviewAPI.createSession({
        project_id: id,
        student_id: studentId,
        custom_note: `Live review for ${project?.title || 'Project'}`
      });
      const sessionId = res.data.session_id || res.data.id;
      if (!sessionId) {
        throw new Error('No session ID returned by server.');
      }
      navigate(`/evaluator/live-review/${sessionId}`);
    } catch (err) {
      console.error('Failed to initiate live review:', err);
      const errorMsg =
        typeof err.response?.data?.detail === 'string'
          ? err.response.data.detail
          : Array.isArray(err.response?.data?.detail)
          ? err.response.data.detail.map(d => `${d.loc?.join('.')}: ${d.msg}`).join(', ')
          : typeof err.response?.data?.detail === 'object'
          ? JSON.stringify(err.response.data.detail)
          : err.message || 'Failed to initiate Live Video Review session.';
      setLiveReviewError(errorMsg);
    } finally {
      setStartingLiveReview(false);
    }
  };

  const loadAll = async () => {
    try {
      const [pRes, aRes, mRes, qRes, rRes, tRes, fRes, recRes] = await Promise.all([
        projectAPI.get(id),
        analysisAPI.getAnalysis(id).catch(() => null),
        analysisAPI.getMissingAreas(id).catch(() => ({ data: [] })),
        questionAPI.list(id).catch(() => ({ data: [] })),
        reviewAPI.get(id).catch(() => null),
        analysisAPI.getTranscripts(id).catch(() => ({ data: [] })),
        fileAPI.getFiles(id).catch(() => ({ data: [] })),
        fileAPI.getRecordings(id).catch(() => ({ data: [] }))
      ]);

      setProject(pRes.data);
      const files = fRes?.data || [];
      const recordings = recRes?.data || [];
      const hasPdf = files.some(f => f.file_type === 'pdf' || f.original_filename?.toLowerCase().endsWith('.pdf'));
      const hasVoice = recordings.length > 0 || files.some(f => f.file_type === 'audio');
      const hasAnySources = hasPdf || hasVoice;
      setHasMaterials(hasAnySources);

      if (aRes?.data && hasAnySources) {
        setAnalysis(aRes.data);
      } else {
        setAnalysis(null);
      }
      setMissingAreas(hasAnySources ? (mRes?.data || []) : []);
      setQuestions(qRes?.data || []);
      setTranscripts(tRes?.data || []);

      if (rRes?.data) {
        setReview(prev => ({
          ...prev,
          ...rRes.data,
          status: rRes.data.status || 'In Progress'
        }));
      }

      // Check for live review session for this project to load PPT notes
      if (pRes.data?.session_id) {
        const sId = pRes.data.session_id;
        setPptSessionId(sId);
        try {
          const notesRes = await liveReviewAPI.getNotesStatus(sId);
          if (notesRes.data) {
            setPptStatus(notesRes.data.status);
            setPptSlideCount(notesRes.data.slide_count || 0);
          }
        } catch (e) {
          // No live review notes yet
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const handleSaveLiveAudio = async (recordedFile, duration = 0) => {
    if (!recordedFile) return;
    setRecordingLive(true);
    setLiveMsg('Uploading audio and initiating speech transcription...');
    try {
      const formData = new FormData();
      formData.append('file', recordedFile);
      formData.append('language', liveLang);
      formData.append('duration', duration || 0);
      formData.append('review_mode', 'LIVE');
      const res = await fileAPI.uploadAudio(id, formData);
      const rel = res.data?.relevance;

      if (rel && rel.is_relevant === false) {
        setLiveMsg(rel.reason ? `✕ ${rel.reason}` : '✕ Audio appears unrelated to this project. Questions were not generated. Please record the correct project explanation.');
        await loadAll();
        setTimeout(() => {
          setRecordingLive(false);
        }, 4000);
        return;
      }

      if (rel && rel.is_relevant === null) {
        // Flagged for Evaluator Review: allow question generation and evaluator assessment
        setLiveMsg('⚠ Relevance uncertain (Sent for Evaluator Review). Running analysis...');
        await analysisAPI.runAnalysis(id);
        await loadAll();
        setTimeout(() => {
          setLiveReviewOpen(false);
          setLiveMsg('');
        }, 2000);
        return;
      }

      // Relevant: Trigger AI Analysis to incorporate new live voice transcript
      setLiveMsg('✓ Audio matches this project. Running AI analysis & generating evaluation questions...');
      await analysisAPI.runAnalysis(id);
      setLiveMsg('✓ Live speech synthesized and evaluation questions generated!');
      await loadAll();
      setTimeout(() => {
        setLiveReviewOpen(false);
        setLiveMsg('');
      }, 1500);
    } catch (err) {
      console.error('Failed to process live defense audio', err);
      const detail = err.response?.data?.detail;
      setLiveMsg(typeof detail === 'string' ? `✕ ${detail}` : 'Failed to process live audio explanation. Please try again.');
    } finally {
      setRecordingLive(false);
    }
  };

  const handleSaveTranscript = async (tId) => {
    if (!editTranscriptText.trim()) return;
    setSavingTranscript(true);
    try {
      await analysisAPI.updateTranscript(id, tId, {
        transcript_text: editTranscriptText.trim()
      });
      setEditingTranscript(null);
      await loadAll();
    } catch (err) {
      console.error('Failed to update transcript:', err);
      alert(err.response?.data?.detail || 'Failed to update transcript text');
    } finally {
      setSavingTranscript(false);
    }
  };


  const handleReAnalyze = async () => {
    setAnalyzing(true);
    setAnalysisError('');
    try {
      const res = await analysisAPI.runAnalysis(id);
      if (res.data?.success === false) {
        setAnalysisError(res.data?.message || 'Analysis could not be completed.');
      }
      await loadAll();
    } catch (err) {
      console.error('Re-Analyze error:', err);
      setAnalysisError(err.response?.data?.detail || err.response?.data?.message || 'Failed to re-analyze project materials. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleToggleQuestionAsked = async (qId, qText) => {
    try {
      const res = await questionAPI.toggleAsked(id, qId);
      const isNowAsked = res.data.asked;
      setQuestions(prev => prev.map(q => q.id === qId ? { ...q, asked: isNowAsked } : q));

      // Synchronize into review.questions_asked list
      setReview(prev => {
        const currentList = prev.questions_asked || [];
        if (isNowAsked && !currentList.includes(qText)) {
          return { ...prev, questions_asked: [...currentList, qText] };
        } else if (!isNowAsked && currentList.includes(qText)) {
          return { ...prev, questions_asked: currentList.filter(t => t !== qText) };
        }
        return prev;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveReview = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await reviewAPI.save(id, review);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error(err);
      alert('Failed to save evaluation notes.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError('');

    try {
      const res = await reviewAPI.exportPdf(id);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;

      const regNo = project?.student?.register_number || project?.register_number || id;
      link.download = `project-review-${regNo}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error('Export PDF error:', err);
      const status = err.response?.status;
      if (status === 401) {
        setExportError('Your session has expired. Please log in again.');
      } else if (status === 403) {
        setExportError('You do not have permission to export this project.');
      } else if (status === 404) {
        setExportError('Project not found.');
      } else {
        setExportError('Unable to generate the PDF. Please try again.');
      }
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Workspace Action Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center space-x-2 text-emerald-700 font-bold text-xs uppercase tracking-wider mb-0.5">
            <ClipboardCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Interactive Evaluator Workstation</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
            Student Oral Defense & Review Workspace
          </h2>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full sm:w-auto justify-end">
          <button
            onClick={handleStartLiveReview}
            disabled={startingLiveReview}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition min-h-[38px] whitespace-nowrap"
            title="Start live WebRTC video, speech-to-text, and real-time AI analysis with the student"
          >
            {startingLiveReview ? (
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
            ) : (
              <Video className="w-4 h-4 text-emerald-200 flex-shrink-0" />
            )}
            <span>{startingLiveReview ? 'Initiating Invitation...' : 'Start Live Review'}</span>
          </button>

          <button
            onClick={() => setLiveReviewOpen(true)}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-xs transition min-h-[38px] whitespace-nowrap"
            title="Open asynchronous audio recording to transcribe oral defense speech"
          >
            <Mic className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <span>Record Oral Defense Audio</span>
          </button>

          <button
            onClick={handleReAnalyze}
            disabled={analyzing || !hasMaterials}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition min-h-[38px] whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            title={hasMaterials ? "Re-analyze saved oral transcript and project details to refresh questions" : "Upload a PDF report or record voice to enable AI analysis"}
          >
            {analyzing ? (
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600 flex-shrink-0" />
            ) : (
              <RotateCcw className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            )}
            <span>{analyzing ? 'Analyzing AI...' : 'Re-Analyze AI'}</span>
          </button>

          <button
            onClick={handleExportPdf}
            disabled={exporting}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition min-h-[38px] whitespace-nowrap disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-600 flex-shrink-0" />
            ) : (
              <Printer className="w-4 h-4 text-slate-600 flex-shrink-0" />
            )}
            <span>{exporting ? 'Generating PDF...' : 'Export PDF'}</span>
          </button>

          <button
            onClick={handleSaveReview}
            disabled={saving}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-md transition disabled:opacity-50 min-h-[38px] whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
            ) : saveSuccess ? (
              <Check className="w-4 h-4 text-emerald-300 flex-shrink-0" />
            ) : (
              <Save className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{saveSuccess ? 'Saved!' : 'Save Review'}</span>
          </button>
        </div>
      </div>

      {liveReviewError && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-fade-in">
          <div className="flex items-start sm:items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-bold">Live Review Authorization Error: </span>
              <span>{liveReviewError}</span>
              {user && (
                <div className="mt-1 text-[11px] text-rose-700">
                  Currently active user session: <span className="font-semibold">{user.email}</span> (role: <span className="font-semibold uppercase">{user.role}</span>).
                  {user.role === 'student' && (
                    <span className="text-rose-900 font-bold ml-1">
                      (You are logged into a Student account. Please log in with your Evaluator/Mentor account).
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-2 self-end sm:self-center">
            {user?.role === 'student' ? (
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="text-xs font-semibold px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded shadow-xs transition whitespace-nowrap"
              >
                Log In as Evaluator
              </button>
            ) : (
              <button
                onClick={handleStartLiveReview}
                className="text-xs font-semibold px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded shadow-xs transition"
              >
                Retry
              </button>
            )}
            <button
              onClick={() => setLiveReviewError('')}
              className="text-rose-400 hover:text-rose-600 text-xs font-semibold px-2 py-0.5"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {analysisError && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between shadow-xs animate-fade-in">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{analysisError}</span>
          </div>
          <button
            onClick={() => setAnalysisError('')}
            className="text-slate-400 hover:text-slate-600 text-xs font-semibold px-2 py-0.5"
          >
            Dismiss
          </button>
        </div>
      )}

      {exportError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center justify-between shadow-xs animate-fade-in">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <span>{exportError}</span>
          </div>
          <button
            onClick={() => setExportError('')}
            className="text-slate-400 hover:text-slate-600 text-xs font-semibold px-2 py-0.5"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Column Professional Workstation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left Column: Student & Project Snapshot (3 of 12) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <User className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Student Profile
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 font-bold block">Student Name</span>
                <span className="text-slate-900 font-bold text-sm">{project.student?.name}</span>
              </div>

              <div>
                <span className="text-slate-400 font-bold block">Register Number</span>
                <span className="text-slate-800 font-mono font-semibold">{project.student?.register_number}</span>
              </div>

              <div>
                <span className="text-slate-400 font-bold block">Department & Section</span>
                <span className="text-slate-800">{project.student?.department} • Year {project.student?.year} ({project.student?.section})</span>
              </div>

              <div>
                <span className="text-slate-400 font-bold block">Project Guide / Mentor</span>
                <span className="text-slate-800 font-medium">{project.mentor_name || 'N/A'}</span>
              </div>

              <div>
                <span className="text-slate-400 font-bold block">Review Mode</span>
                <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[11px] font-bold ${
                  project.review_mode === 'LIVE'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                }`}>
                  {project.review_mode === 'LIVE' ? '🔴 Mode 1: LIVE REVIEW' : '🔵 Mode 2: ASYNCHRONOUS'}
                </span>
              </div>

              <div>
                <span className="text-slate-400 font-bold block">Domain</span>
                <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                  {project.domain}
                </span>
              </div>
            </div>
          </div>

          {/* Audio Recordings Player Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-2">
                <Volume2 className="w-4 h-4 text-purple-600" />
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Audio Recordings ({transcripts.length})
                </h4>
              </div>
            </div>

            {transcripts.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No audio recorded yet for this project.</p>
            ) : (
              <div className="space-y-3">
                {transcripts.map((t, idx) => (
                  <div key={t.id || idx} className="p-3 bg-purple-50/50 rounded-xl border border-purple-100 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-purple-900">
                        {t.review_mode === 'LIVE' ? '🔴 Live Review' : '🎙️ Explanation'}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {t.language} • {t.duration ? `${t.duration}s` : 'Audio'}
                      </span>
                    </div>

                    {/* Relevance & Topics Badge */}
                    {t.relevance && (
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {t.relevance.is_relevant === true ? (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Relevant ({(t.relevance.confidence * 100).toFixed(0)}% Match)</span>
                            </span>
                          ) : t.relevance.is_relevant === false ? (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                              <X className="w-3 h-3 text-rose-600" />
                              <span>Unrelated Audio</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                              <Info className="w-3 h-3 text-amber-600" />
                              <span>Evaluator Review (Uncertain Relevance)</span>
                            </span>
                          )}
                          {t.relevance.matched_topics?.length > 0 && (
                            <span className="text-[10px] text-slate-500">
                              Matched: {t.relevance.matched_topics.slice(0, 3).join(', ')}
                            </span>
                          )}
                        </div>

                        {t.relevance.reason && (
                          <div className={`p-1.5 rounded text-[10px] leading-tight border ${
                            t.relevance.is_relevant === true
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                              : t.relevance.is_relevant === false
                              ? 'bg-rose-50 text-rose-900 border-rose-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}>
                            <span className="font-semibold">Relevance: </span>{t.relevance.reason}
                          </div>
                        )}
                      </div>
                    )}

                    {t.file_url && (
                      <audio
                        src={`http://localhost:8000${t.file_url}`}
                        controls
                        className="w-full h-8"
                      />
                    )}

                    {/* Transcript Body / Edit Mode */}
                    {editingTranscript === (t.id || idx) ? (
                      <div className="space-y-2 bg-white p-2.5 rounded-lg border border-purple-200">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                          <span>Edit Speech-to-Text Transcript:</span>
                          <button
                            type="button"
                            onClick={() => setEditingTranscript(null)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={editTranscriptText}
                          onChange={(e) => setEditTranscriptText(e.target.value)}
                          className="w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-purple-500 focus:outline-none"
                          placeholder="Correct spoken words, technical terms, or Tanglish phrases..."
                        />
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            type="button"
                            onClick={() => setEditingTranscript(null)}
                            className="px-2 py-1 text-[11px] border border-slate-300 rounded hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingTranscript}
                            onClick={() => handleSaveTranscript(t.id)}
                            className="px-2.5 py-1 text-[11px] bg-purple-600 hover:bg-purple-700 text-white rounded font-medium flex items-center space-x-1"
                          >
                            {savingTranscript && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Save & Re-evaluate</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white p-2.5 rounded border border-purple-100 text-[11px] text-slate-700 italic max-h-32 overflow-y-auto relative group">
                        <div className="flex justify-between items-start gap-1">
                          <div className="flex-1 whitespace-pre-wrap leading-relaxed">
                            "{t.transcript_text}"
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTranscript(t.id || idx);
                              setEditTranscriptText(t.transcript_text || '');
                            }}
                            className="p-1 text-slate-400 hover:text-purple-700 rounded transition opacity-80 hover:opacity-100 flex-shrink-0"
                            title="Edit / correct transcript"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>


          {/* Automatic Two-Slide PPT Review Notes Card (Mentor Exclusive) */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3.5 box-border w-full max-w-full overflow-hidden">
            {/* 1. Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 min-w-0">
              <div className="flex items-center space-x-2 min-w-0 flex-1">
                <Presentation className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider min-w-0 break-words">
                  AUTOMATIC TWO-SLIDE PPT REVIEW NOTES
                </h4>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap flex-shrink-0 ${
                pptStatus === 'Final PPT Generated'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : pptStatus === 'Draft Ready'
                  ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}>
                {pptStatus}
              </span>
            </div>

            {/* 2. Description */}
            <p className="text-xs text-slate-500 leading-relaxed break-words px-0">
              Exactly two-slide PowerPoint (.pptx) notes automatically generated for the mentor from student profile, PDF report, PPT presentation, live speech transcript, and Q&A analysis.
            </p>

            {/* 3. Generated Slides Information */}
            <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/70 space-y-2.5 box-border w-full min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-amber-200/40">
                <span className="text-[11px] font-bold text-amber-950 uppercase tracking-wide">
                  GENERATED SLIDES: {pptSlideCount > 0 ? pptSlideCount : 2}
                </span>
                <span className="text-[10px] text-amber-800 font-semibold bg-amber-100/70 px-2 py-0.5 rounded-full border border-amber-200">
                  Standard Academic Slides
                </span>
              </div>
              <div className="space-y-1.5 text-xs text-slate-700 min-w-0">
                <div className="flex items-start space-x-2 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 flex-shrink-0 mt-1.5" />
                  <span className="font-medium min-w-0 break-words leading-relaxed">
                    <strong className="text-slate-900">Slide 1:</strong> Project Overview (Student & Project Details, Core Architecture)
                  </span>
                </div>
                <div className="flex items-start space-x-2 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 flex-shrink-0 mt-1.5" />
                  <span className="font-medium min-w-0 break-words leading-relaxed">
                    <strong className="text-slate-900">Slide 2:</strong> Live Review Summary (Transcript Synthesis & Evaluator Q&A Results)
                  </span>
                </div>
              </div>
            </div>

            {/* 4. Action Buttons Section */}
            {pptSessionId ? (
              <div className="pt-1.5 w-full box-border min-w-0">
                {/* Responsive Layout: 2-column grid on small/medium screens for Regenerate & Preview, with full-width Download button below; converts to 3-column on wide screens */}
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-2 w-full min-w-0">
                  {/* Regenerate Button */}
                  <button
                    type="button"
                    disabled={generatingPpt}
                    onClick={async () => {
                      try {
                        setGeneratingPpt(true);
                        const res = await liveReviewAPI.finalizeNotes(pptSessionId);
                        setPptStatus(res.data.status || 'Final PPT Generated');
                        setPptSlideCount(res.data.slide_count || 2);
                        alert('Automatic Two-Slide PPT Review Notes generated successfully!');
                      } catch (e) {
                        alert('Failed to generate notes: ' + (e.response?.data?.detail || e.message));
                      } finally {
                        setGeneratingPpt(false);
                      }
                    }}
                    className="w-full min-w-0 h-9 px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-slate-700 text-xs font-semibold flex items-center justify-center space-x-1.5 transition shadow-2xs disabled:opacity-50 box-border"
                    title="Generate or regenerate two-slide presentation notes"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-slate-500 flex-shrink-0 ${generatingPpt ? 'animate-spin' : ''}`} />
                    <span className="truncate">{generatingPpt ? 'Generating...' : 'Regenerate'}</span>
                  </button>

                  {/* Preview Button */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setGeneratingPpt(true);
                        const res = await liveReviewAPI.getNotesPreview(pptSessionId);
                        setPptPreviewData(res.data);
                        setShowPptPreviewModal(true);
                      } catch (e) {
                        alert('Failed to load slide preview.');
                      } finally {
                        setGeneratingPpt(false);
                      }
                    }}
                    className="w-full min-w-0 h-9 px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-slate-700 text-xs font-semibold flex items-center justify-center space-x-1.5 transition shadow-2xs box-border"
                    title="Preview generated slides"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span className="truncate">Preview</span>
                  </button>

                  {/* Download PPT Button: Spans 2 columns (full width row) on narrow screens, 1 column on wide screens */}
                  <button
                    type="button"
                    disabled={downloadingPpt}
                    onClick={async () => {
                      try {
                        setDownloadingPpt(true);
                        const res = await liveReviewAPI.downloadNotes(pptSessionId);
                        const blob = new Blob([res.data], {
                          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                        });
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Live_Defense_Notes_${pptSessionId}.pptx`;
                        document.body.appendChild(a);
                        a.click();
                        window.URL.revokeObjectURL(url);
                        document.body.removeChild(a);
                      } catch (e) {
                        alert('No PPTX file available to download for this session yet.');
                      } finally {
                        setDownloadingPpt(false);
                      }
                    }}
                    className="col-span-2 xl:col-span-1 w-full min-w-0 h-9 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center space-x-1.5 transition shadow-xs disabled:opacity-50 box-border"
                    title="Download two-slide PowerPoint presentation"
                  >
                    <Download className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="whitespace-nowrap">{downloadingPpt ? 'Downloading...' : 'Download PPT'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 italic pt-1">
                Live review session not initiated yet. Click "Start Live Review" above to automatically generate two-slide review notes.
              </p>
            )}
          </div>

          {/* Review Status Selector */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
              Review Status
            </h4>
            <div className="space-y-1.5 text-xs">
              {['Not Reviewed', 'In Progress', 'Reviewed'].map(st => (
                <label key={st} className="flex items-center space-x-2 cursor-pointer p-2 rounded-lg hover:bg-slate-50 transition border border-transparent has-[:checked]:border-blue-300 has-[:checked]:bg-blue-50/50">
                  <input
                    type="radio"
                    name="review_status"
                    checked={review.status === st}
                    onChange={() => setReview(prev => ({ ...prev, status: st }))}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <span className="font-medium text-slate-800">{st}</span>
                </label>
              ))}
            </div>

            <div className="pt-2">
              <label className="block text-slate-400 font-bold text-[11px] mb-1">
                Overall Evaluator Sentiment
              </label>
              <select
                value={review.overall_sentiment}
                onChange={(e) => setReview(prev => ({ ...prev, overall_sentiment: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="Positive">Positive / High Quality</option>
                <option value="Promising">Promising / Minor Edits</option>
                <option value="Needs Work">Needs Work / Major Revision</option>
                <option value="Incomplete">Incomplete Deliverables</option>
              </select>
            </div>
          </div>
        </div>

        {/* Center Column: Project Summary & Areas to Verify (5 of 12) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Project Technical Summary
              </h3>
            </div>

            {analyzing ? (
              <div className="py-8 flex flex-col items-center justify-center space-y-2 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <p className="text-xs font-semibold text-slate-700">Synthesizing audio presentation & project details...</p>
                <p className="text-[11px] text-slate-400">Extracting methodology, algorithms, and evaluation metrics</p>
              </div>
            ) : analysis ? (
              <div className="space-y-3 text-xs leading-relaxed">
                <div>
                  <span className="font-bold text-slate-500 block mb-0.5">Problem Solved</span>
                  <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100">
                    {analysis.problem_statement}
                  </p>
                </div>

                <div>
                  <span className="font-bold text-slate-500 block mb-0.5">Core Algorithm & Flow</span>
                  <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100 font-mono text-[11px]">
                    {analysis.methodology}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="font-bold text-slate-500 block mb-0.5">Algorithms</span>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 font-semibold text-blue-900 truncate">
                      {analysis.algorithms?.join(', ') || 'N/A'}
                    </div>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block mb-0.5">Dataset Size</span>
                    <div className={`p-2 rounded border font-semibold truncate ${
                      analysis.dataset_size === 'Not Mentioned' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-slate-50 text-slate-800'
                    }`}>
                      {analysis.dataset_size}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="font-bold text-slate-500 block mb-0.5">Results Documented</span>
                  <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-100">
                    {analysis.results}
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-slate-500">
                  {!hasMaterials
                    ? "Analysis unavailable — no PDF report or voice recording is available. Please upload a PDF or record audio before re-analyzing."
                    : "Analysis pending oral defense or report review."}
                </p>
                {hasMaterials && (
                  <button
                    onClick={handleReAnalyze}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition inline-flex items-center space-x-1"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Generate Analysis & Questions</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Areas to Verify Checkpoints */}
          <div className="bg-white rounded-xl border border-amber-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center space-x-2 border-b border-amber-100 pb-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Critical Areas to Verify During Defense ({missingAreas.length})
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              {missingAreas.map((area) => (
                <div key={area.id} className="p-2.5 bg-amber-50/60 rounded-lg border border-amber-200/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-950">{area.item}</span>
                    <span className="text-[10px] font-semibold text-rose-700">{area.severity}</span>
                  </div>
                  <p className="text-[11px] text-amber-900">{area.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Evaluator Notes Fields */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <MessageSquare className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Evaluator Live Notes & Observations
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  General Technical Observations
                </label>
                <textarea
                  rows={3}
                  value={review.technical_observations}
                  onChange={(e) => setReview(prev => ({ ...prev, technical_observations: e.target.value }))}
                  placeholder="Record observations regarding code execution, architectural clarity, or prototype demonstration..."
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Follow-up Action Required by Student
                </label>
                <input
                  type="text"
                  value={review.follow_up}
                  onChange={(e) => setReview(prev => ({ ...prev, follow_up: e.target.value }))}
                  placeholder="e.g. Provide benchmark comparison with Random Forest; upload dataset split schema."
                  className="w-full p-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Committee Final Feedback
                </label>
                <textarea
                  rows={2}
                  value={review.final_feedback}
                  onChange={(e) => setReview(prev => ({ ...prev, final_feedback: e.target.value }))}
                  placeholder="Formal remarks for student project report submission..."
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Suggested Questions to Ask (4 of 12) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-2">
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Suggested Questions ({questions.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Click to ask</span>
            </div>

            <div className="space-y-3 max-h-[720px] overflow-y-auto pr-1">
              {analyzing ? (
                <div className="p-8 text-center space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">Formulating evaluation questions with AI...</p>
                  <p className="text-[11px] text-slate-400">Grounding questions in student's spoken defense</p>
                </div>
              ) : questions.length === 0 ? (
                <div className="p-6 text-center space-y-2.5 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">No questions available.</p>
                  <p className="text-[11px] text-slate-400">
                    {!hasMaterials
                      ? "Source material required. Upload a project PDF report or record voice to generate questions."
                      : "Record an oral explanation or click Re-Analyze to generate viva questions."}
                  </p>
                  {hasMaterials && (
                    <button
                      onClick={handleReAnalyze}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition inline-flex items-center space-x-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Questions</span>
                    </button>
                  )}
                </div>
              ) : (
                questions.map((q) => (
                  <div
                    key={q.id}
                    className={`p-3.5 rounded-xl border transition text-xs space-y-2 ${
                      q.asked ? 'bg-slate-50 border-slate-200 opacity-85' : 'bg-white border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">
                          {q.category}
                        </span>
                        {q.source && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            q.source.toLowerCase().includes('pdf')
                              ? 'bg-blue-100 text-blue-800'
                              : q.source.toLowerCase().includes('voice')
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-purple-100 text-purple-800'
                          }`}>
                            {q.source.toLowerCase().includes('pdf') ? 'PDF' : q.source.toLowerCase().includes('voice') ? 'Voice' : 'Combined'}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleToggleQuestionAsked(q.id, q.question)}
                        className={`flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold transition ${
                          q.asked
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-emerald-100'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{q.asked ? 'Asked' : 'Mark Asked'}</span>
                      </button>
                    </div>

                    <p className="font-semibold text-slate-900 leading-snug">
                      {q.question}
                    </p>

                    {/* Student Submitted Answer Display */}
                    {q.student_answer ? (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                          <span>Student's Submitted Defense:</span>
                          <span className="text-emerald-600 font-normal">
                            {q.answered_at ? new Date(q.answered_at).toLocaleDateString() : 'Recorded'}
                          </span>
                        </div>
                        <p className="text-emerald-950 font-medium leading-relaxed whitespace-pre-wrap">
                          {q.student_answer}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-slate-50 border border-slate-200/60 rounded-lg p-2 text-[11px] text-slate-400 italic">
                        No student written answer submitted yet.
                      </div>
                    )}

                    <div className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="font-medium text-slate-700">Why Ask:</span> {q.reason}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mode 1: Live Oral Defense & Real-Time Review Modal */}
      {liveReviewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-rose-600 animate-ping" />
                <h3 className="font-bold text-slate-900 text-base">
                  Mode 1: Live Oral Review
                </h3>
              </div>
              <button
                onClick={() => setLiveReviewOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg px-2"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Activate your microphone while the student explains their project live. Antigravity Speech-to-Text will transcribe the presentation in real time and trigger AI reasoning to formulate defense questions.
            </p>

            <div className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="font-semibold text-slate-700 flex items-center space-x-1">
                <Languages className="w-3.5 h-3.5 text-blue-600" />
                <span>Student Speaking Language:</span>
              </span>
              <select
                value={liveLang}
                onChange={(e) => setLiveLang(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium"
              >
                <option value="Auto Detect">Auto Detect</option>
                <option value="English">English</option>
                <option value="Tamil">Tamil (தமிழ்)</option>
                <option value="Tanglish">Tanglish (Tamil+Eng)</option>
                <option value="Hindi">Hindi / Hinglish</option>
              </select>
            </div>

            <div className="p-2 border border-slate-200 rounded-xl bg-slate-50">
              <VoiceRecorder
                selectedLanguage={liveLang}
                onRecordingComplete={handleSaveLiveAudio}
              />
            </div>

            {liveMsg && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-center space-x-2 font-medium">
                {recordingLive && <Loader2 className="w-4 h-4 animate-spin text-blue-600 flex-shrink-0" />}
                <span>{liveMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setLiveReviewOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReviewWorkspacePage;
