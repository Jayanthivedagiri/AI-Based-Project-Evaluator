import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { questionAPI, fileAPI, analysisAPI, projectAPI } from '../api/services';
import {
  HelpCircle,
  CheckCircle,
  Filter,
  Copy,
  Check,
  RefreshCw,
  PlusCircle,
  MessageSquare,
  ThumbsUp,
  AlertCircle,
  Tag,
  Loader2,
  FileText,
  Mic,
  Layers,
  Sparkles,
  Info,
  CheckCircle2,
  XCircle,
  AlertTriangle
} from 'lucide-react';

const CATEGORIES = [
  "All",
  "Common",
  "Technical",
  "Critical Thinking",
  "Project-Specific",
  "Implementation",
  "Methodology",
  "Technology",
  "Database",
  "Problem-Solving",
  "Weakness/Clarification"
];
const PRIORITIES = ["All", "High", "Medium", "Low"];
const DIFFICULTIES = ["All", "Basic", "Intermediate", "Advanced"];

const QuestionsPage = () => {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [selectedCat, setSelectedCat] = useState("All");
  const [selectedPriority, setSelectedPriority] = useState("All");
  const [selectedDifficulty, setSelectedDifficulty] = useState("All");
  const [copiedId, setCopiedId] = useState(null);

  // Source selection state
  const [selectedSource, setSelectedSource] = useState("combined"); // 'pdf', 'voice', 'combined'
  const [pdfAvailable, setPdfAvailable] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [checkingSources, setCheckingSources] = useState(true);
  const [sourceNotice, setSourceNotice] = useState(null); // { type: 'warning' | 'error' | 'success', message: '' }

  // New question modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newQText, setNewQText] = useState('');
  const [newQCat, setNewQCat] = useState('Technical');
  const [newQDiff, setNewQDiff] = useState('Intermediate');
  const [newQPriority, setNewQPriority] = useState('Medium');

  // Note editing state
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteText, setNoteText] = useState('');

  // Check source materials availability and project status
  const checkSourceAvailability = async () => {
    try {
      const [filesRes, recordingsRes, projRes] = await Promise.all([
        fileAPI.getFiles(id).catch(() => ({ data: [] })),
        fileAPI.getRecordings(id).catch(() => ({ data: [] })),
        projectAPI.get(id).catch(() => ({ data: null }))
      ]);

      if (projRes.data) {
        setProject(projRes.data);
      }

      const files = filesRes.data || [];
      const recordings = recordingsRes.data || [];

      const hasPdf = files.some(f => f.file_type === 'pdf' || f.original_filename?.toLowerCase().endsWith('.pdf'));
      const hasVoice = recordings.length > 0 || files.some(f => f.file_type === 'audio');

      setPdfAvailable(hasPdf);
      setVoiceAvailable(hasVoice);

      // Auto-set reasonable default if only one exists
      if (hasPdf && !hasVoice) {
        setSelectedSource("pdf");
      } else if (!hasPdf && hasVoice) {
        setSelectedSource("voice");
      } else {
        setSelectedSource("combined");
      }
    } catch (err) {
      console.error("Failed to check sources:", err);
    } finally {
      setCheckingSources(false);
    }
  };

  const loadQuestions = async () => {
    try {
      const res = await questionAPI.list(id, {
        category: selectedCat,
        priority: selectedPriority,
        difficulty: selectedDifficulty
      });
      setQuestions(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkSourceAvailability();
  }, [id]);

  useEffect(() => {
    loadQuestions();
  }, [id, selectedCat, selectedPriority, selectedDifficulty]);

  const handleToggleAsked = async (qId) => {
    try {
      const res = await questionAPI.toggleAsked(id, qId);
      setQuestions(prev => prev.map(q => q.id === qId ? { ...q, asked: res.data.asked } : q));
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegenerate = async (overrideSource = null) => {
    const sourceToUse = overrideSource || selectedSource;
    setRegenerating(true);
    setSourceNotice(null);

    try {
      const res = await questionAPI.regenerate(id, { source: sourceToUse });

      if (res.data.error) {
        setSourceNotice({
          type: 'error',
          message: res.data.message
        });
      } else {
        if (res.data.warning) {
          setSourceNotice({
            type: 'warning',
            message: res.data.warning
          });
        } else {
          setSourceNotice({
            type: 'success',
            message: res.data.message || `Generated ${res.data.count || 20} ${sourceToUse.toUpperCase()} review questions.`
          });
        }
        await loadQuestions();
      }
    } catch (err) {
      console.error(err);
      setSourceNotice({
        type: 'error',
        message: err.response?.data?.detail || "Question generation failed. Please ensure at least one source material is uploaded."
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopy = (text, qId) => {
    navigator.clipboard.writeText(text);
    setCopiedId(qId);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSatisfaction = async (qId, satisfaction) => {
    try {
      await questionAPI.update(id, qId, { satisfaction });
      setQuestions(prev => prev.map(q => q.id === qId ? { ...q, satisfaction } : q));
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveNote = async (qId) => {
    try {
      await questionAPI.update(id, qId, { evaluator_note: noteText });
      setQuestions(prev => prev.map(q => q.id === qId ? { ...q, evaluator_note: noteText } : q));
      setEditingNoteId(null);
      setNoteText('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!newQText.trim()) return;
    try {
      await questionAPI.addCustom(id, {
        question: newQText,
        category: newQCat,
        difficulty: newQDiff,
        priority: newQPriority
      });
      setShowAddModal(false);
      setNewQText('');
      await loadQuestions();
    } catch (err) {
      console.error(err);
    }
  };

  const priorityBadge = (p) => {
    if (p === 'High') return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">HIGH PRIORITY</span>;
    if (p === 'Medium') return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">MEDIUM PRIORITY</span>;
    return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">LOW PRIORITY</span>;
  };

  const difficultyBadge = (d) => {
    if (d === 'Advanced') return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-100 text-purple-800">Advanced</span>;
    if (d === 'Intermediate') return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800">Intermediate</span>;
    return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">Basic</span>;
  };

  const sourceBadge = (source) => {
    const s = (source || '').toLowerCase();
    if (s.includes('pdf') || s === 'pdf') {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
          <FileText className="w-3 h-3 text-blue-600" />
          <span>Source: PDF Report</span>
        </span>
      );
    }
    if (s.includes('voice') || s.includes('transcript') || s === 'voice') {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <Mic className="w-3 h-3 text-emerald-600" />
          <span>Source: Voice Recording</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
        <Layers className="w-3 h-3 text-purple-600" />
        <span>Source: Combined</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 font-bold text-xs uppercase tracking-wider mb-1">
            <HelpCircle className="w-4 h-4" />
            <span>Question Generation Engine</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">Project-Specific Review Questions</h2>
          <p className="text-xs text-slate-500">
            Generate ~20 targeted questions tailored specifically to the project's PDF report, voice explanation, or combined evaluation.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {project?.answer_submission_status === 'submitted' ? (
            <div className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-1.5 shadow-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <div>
                <span>STUDENT ANSWERS: SUBMITTED & LOCKED</span>
                {project.answers_submitted_at && (
                  <span className="block text-[10px] font-normal text-emerald-600">
                    {new Date(project.answers_submitted_at).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>Student Answers: Pending Submission</span>
            </div>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Custom Question</span>
          </button>
        </div>
      </div>

      {/* QUESTION SOURCE SELECTION CARD */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">Question Generation Source</h3>
              <p className="text-[11px] text-slate-500">Select which submission source to generate ~20 project-specific questions from</p>
            </div>
          </div>

          {/* Available Sources Indicators */}
          <div className="flex items-center space-x-3 text-xs">
            <div className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md border font-medium ${
              pdfAvailable ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}>
              {pdfAvailable ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <XCircle className="w-3.5 h-3.5 text-slate-400" />}
              <span>PDF Report: {pdfAvailable ? 'Available' : 'Not Uploaded'}</span>
            </div>

            <div className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md border font-medium ${
              voiceAvailable ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}>
              {voiceAvailable ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <XCircle className="w-3.5 h-3.5 text-slate-400" />}
              <span>Voice Recording: {voiceAvailable ? 'Available' : 'Not Recorded'}</span>
            </div>
          </div>
        </div>

        {/* Warning if no sources are available */}
        {!pdfAvailable && !voiceAvailable && (
          <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-start space-x-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>Source Materials Required:</strong> Neither a PDF report nor a voice recording is currently available for this project. Question generation is disabled until at least one source file is uploaded or recorded.
            </div>
          </div>
        )}

        {/* Source Radio/Card Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Option 1: PDF */}
          <label className={`relative flex flex-col p-3.5 rounded-xl border transition ${
            !pdfAvailable
              ? 'opacity-60 bg-slate-50 border-slate-200 cursor-not-allowed'
              : selectedSource === 'pdf'
              ? 'border-blue-600 bg-blue-50/50 shadow-xs ring-1 ring-blue-600 cursor-pointer'
              : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
          }`}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="questionSource"
                  value="pdf"
                  disabled={!pdfAvailable}
                  checked={selectedSource === 'pdf'}
                  onChange={() => setSelectedSource('pdf')}
                  className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-slate-300 disabled:opacity-50"
                />
                <span className="text-xs font-bold text-slate-900 flex items-center space-x-1">
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>PDF-Based Questions</span>
                </span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                pdfAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}>
                {pdfAvailable ? 'Ready' : 'Requires PDF'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed pl-6">
              Generates ~20 questions strictly from the written documentation, methodology, system architecture diagrams, and baseline metrics.
            </p>
          </label>

          {/* Option 2: Voice */}
          <label className={`relative flex flex-col p-3.5 rounded-xl border transition ${
            !voiceAvailable
              ? 'opacity-60 bg-slate-50 border-slate-200 cursor-not-allowed'
              : selectedSource === 'voice'
              ? 'border-emerald-600 bg-emerald-50/50 shadow-xs ring-1 ring-emerald-600 cursor-pointer'
              : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
          }`}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="questionSource"
                  value="voice"
                  disabled={!voiceAvailable}
                  checked={selectedSource === 'voice'}
                  onChange={() => setSelectedSource('voice')}
                  className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-slate-300 disabled:opacity-50"
                />
                <span className="text-xs font-bold text-slate-900 flex items-center space-x-1">
                  <Mic className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Voice-Based Questions</span>
                </span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                voiceAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}>
                {voiceAvailable ? 'Ready' : 'Requires Voice'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed pl-6">
              Generates ~20 questions strictly from the student's oral presentation transcript, verbal claims, authorship defense, and spoken nuances.
            </p>
          </label>

          {/* Option 3: Combined */}
          <label className={`relative flex flex-col p-3.5 rounded-xl border transition ${
            !pdfAvailable && !voiceAvailable
              ? 'opacity-60 bg-slate-50 border-slate-200 cursor-not-allowed'
              : selectedSource === 'combined'
              ? 'border-purple-600 bg-purple-50/50 shadow-xs ring-1 ring-purple-600 cursor-pointer'
              : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
          }`}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="questionSource"
                  value="combined"
                  disabled={!pdfAvailable && !voiceAvailable}
                  checked={selectedSource === 'combined'}
                  onChange={() => setSelectedSource('combined')}
                  className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-slate-300 disabled:opacity-50"
                />
                <span className="text-xs font-bold text-slate-900 flex items-center space-x-1">
                  <Layers className="w-3.5 h-3.5 text-purple-600" />
                  <span>Combined Questions</span>
                </span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                pdfAvailable && voiceAvailable
                  ? 'bg-purple-100 text-purple-800'
                  : pdfAvailable || voiceAvailable
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-200 text-slate-600'
              }`}>
                {pdfAvailable && voiceAvailable ? 'Full Synthesis' : (pdfAvailable || voiceAvailable ? 'Partial Source' : 'Requires Source')}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed pl-6">
              Synthesizes both report documentation and oral explanation for comprehensive cross-cutting evaluation and missing area probing.
            </p>
          </label>
        </div>

        {/* Action Trigger Row */}
        {(() => {
          const isSourceValid = (selectedSource === 'pdf' && pdfAvailable) ||
                                (selectedSource === 'voice' && voiceAvailable) ||
                                (selectedSource === 'combined' && (pdfAvailable || voiceAvailable));
          return (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <div className="text-[11px] text-slate-500 flex items-center space-x-1.5">
                <Info className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>
                  {isSourceValid ? (
                    <>Selected mode: <strong className="text-slate-700 capitalize">{selectedSource}</strong> (~20 grounded viva questions will be produced)</>
                  ) : (
                    <span className="text-rose-600 font-semibold">Source unavailable: Upload required material before generating questions.</span>
                  )}
                </span>
              </div>

              <button
                onClick={() => handleRegenerate()}
                disabled={regenerating || !isSourceValid}
                className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                <span>{regenerating ? 'Generating Questions...' : `Generate ${selectedSource.toUpperCase()} Questions`}</span>
              </button>
            </div>
          );
        })()}

        {/* Source Notice Banner (Warning / Error / Unrelated Topics Handler) */}
        {sourceNotice && (
          <div className={`p-4 rounded-xl border text-xs space-y-2 ${
            sourceNotice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : sourceNotice.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}>
            <div className="flex items-start space-x-2.5">
              {sourceNotice.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              ) : sourceNotice.type === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-semibold leading-relaxed">{sourceNotice.message}</p>
                {/* If unrelated topics warning, show quick source action buttons */}
                {sourceNotice.type === 'warning' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-amber-800 font-medium">Generate targeted questions instead:</span>
                    <button
                      onClick={() => { setSelectedSource('pdf'); handleRegenerate('pdf'); }}
                      className="px-3 py-1 bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-md font-semibold text-xs flex items-center space-x-1"
                    >
                      <FileText className="w-3 h-3 text-blue-600" />
                      <span>Generate from PDF</span>
                    </button>
                    <button
                      onClick={() => { setSelectedSource('voice'); handleRegenerate('voice'); }}
                      className="px-3 py-1 bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-md font-semibold text-xs flex items-center space-x-1"
                    >
                      <Mic className="w-3 h-3 text-emerald-600" />
                      <span>Generate from Voice</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] w-full sm:w-auto">Category:</span>
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map(c => (
              <button
                key={c}
                onClick={() => setSelectedCat(c)}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  selectedCat === c
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <div className="flex items-center space-x-1.5">
            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:inline">Priority:</span>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full sm:w-auto px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
            >
              {PRIORITIES.map(p => (
                <option key={p} value={p}>{p === 'All' ? 'All Priorities' : p}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-1.5">
            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] hidden sm:inline">Difficulty:</span>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="w-full sm:w-auto px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
            >
              {DIFFICULTIES.map(d => (
                <option key={d} value={d}>{d === 'All' ? 'All Difficulties' : d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Question Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : questions.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-slate-800 text-sm font-bold">No Questions Found</h3>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            {(!pdfAvailable && !voiceAvailable)
              ? "Neither a PDF report nor a voice recording is currently available. Upload a report PDF or record audio to generate review questions."
              : "Choose a question source above (PDF-Based, Voice-Based, or Combined) and click \"Generate Questions\" to create ~20 review questions."}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            {(pdfAvailable || voiceAvailable) && (
              <button
                onClick={() => handleRegenerate()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
              >
                Generate Questions
              </button>
            )}
            <button
              onClick={() => { setSelectedCat('All'); setSelectedPriority('All'); setSelectedDifficulty('All'); }}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium"
            >
              Reset filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {questions.map((q) => (
            <div
              key={q.id}
              className={`p-5 rounded-xl border transition shadow-sm ${
                q.asked ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200 hover:border-blue-300'
              }`}
            >
              {/* Card Meta Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {q.category}
                  </span>
                  {difficultyBadge(q.difficulty)}
                  {priorityBadge(q.priority)}
                  {sourceBadge(q.source)}
                  <span className="text-[11px] text-slate-400">
                    Component: <span className="font-semibold text-slate-600">{q.related_component}</span>
                  </span>
                </div>

                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={() => handleCopy(q.question, q.id)}
                    title="Copy Question"
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition"
                  >
                    {copiedId === q.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => handleToggleAsked(q.id)}
                    className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      q.asked
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{q.asked ? 'Asked' : 'Mark Asked'}</span>
                  </button>
                </div>
              </div>

              {/* Question Text */}
              <h3 className={`text-sm sm:text-base font-bold leading-relaxed mb-2 ${
                q.asked ? 'text-slate-600' : 'text-slate-900'
              }`}>
                {q.question}
              </h3>

              {/* Reason & Grounding */}
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-xs text-slate-600 space-y-1">
                <div>
                  <span className="font-semibold text-slate-700">Evaluator Grounding:</span> {q.reason}
                </div>
                {q.source && (
                  <div className="text-[11px] text-slate-400">
                    Detected From: {q.source}
                  </div>
                )}
              </div>

              {/* Student Submitted Answer Display & Answer Evaluation */}
              {q.student_answer && (
                <div className="mt-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                    <span className="uppercase tracking-wider">Student Defense Response</span>
                    <span className="text-slate-500 font-normal">
                      {q.answered_at ? new Date(q.answered_at).toLocaleDateString() : 'Submitted'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-900 whitespace-pre-wrap font-medium leading-relaxed bg-white p-3 rounded-lg border border-slate-200">
                    {q.student_answer}
                  </p>

                  {/* AI & Mentor Evaluation Card */}
                  <div className="pt-2 border-t border-slate-200/80 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-[11px] font-semibold text-slate-500">Evaluation:</span>
                        <span className={`px-2.5 py-0.5 rounded-full font-bold text-xs ${
                          (q.final_classification || q.ai_classification) === 'Correct'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : (q.final_classification || q.ai_classification) === 'Partially Correct'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}>
                          {q.final_classification || q.ai_classification || 'Pending Review'}
                        </span>
                        {q.mentor_approved && (
                          <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded border border-emerald-200">
                            Approved by Mentor
                          </span>
                        )}
                      </div>

                      {/* Mentor Override Buttons */}
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[11px] text-slate-400 font-medium mr-1">Mentor Override:</span>
                        {['Correct', 'Partially Correct', 'Incorrect'].map((cls) => (
                          <button
                            key={cls}
                            type="button"
                            onClick={async () => {
                              try {
                                await questionAPI.overrideEvaluation(id, q.id, {
                                  classification: cls,
                                  mentor_feedback: q.evaluator_note || '',
                                  override_reason: 'Evaluator assessment update'
                                });
                                setQuestions(prev => prev.map(item => item.id === q.id ? { ...item, final_classification: cls, mentor_approved: true } : item));
                              } catch (e) {
                                alert('Failed to update evaluation.');
                              }
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                              q.final_classification === cls
                                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {cls === 'Partially Correct' ? 'Partial' : cls}
                          </button>
                        ))}
                      </div>
                    </div>

                    {q.ai_evaluation?.explanation && (
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-[11px] text-slate-700 leading-relaxed">
                        <span className="font-semibold text-slate-800">AI Analysis: </span>
                        <span>{q.ai_evaluation.explanation}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Satisfaction Toggle & Evaluator Note */}
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center space-x-2">
                  <span className="text-slate-500 font-medium text-[11px]">Student Response:</span>
                  <button
                    onClick={() => handleSatisfaction(q.id, 'Satisfactory')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
                      q.satisfaction === 'Satisfactory'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Satisfactory
                  </button>
                  <button
                    onClick={() => handleSatisfaction(q.id, 'Requires Clarification')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
                      q.satisfaction === 'Requires Clarification'
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Clarify
                  </button>
                  <button
                    onClick={() => handleSatisfaction(q.id, 'Unsatisfactory')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
                      q.satisfaction === 'Unsatisfactory'
                        ? 'bg-rose-100 text-rose-800 border-rose-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Unsatisfactory
                  </button>
                </div>

                <div className="flex items-center space-x-2">
                  {editingNoteId === q.id ? (
                    <div className="flex items-center space-x-1.5">
                      <input
                        type="text"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add quick observation..."
                        className="px-2 py-1 rounded border border-slate-300 text-xs w-48 sm:w-64"
                      />
                      <button
                        onClick={() => handleSaveNote(q.id)}
                        className="px-2.5 py-1 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingNoteId(null)}
                        className="px-2 py-1 text-slate-500 hover:text-slate-800 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setEditingNoteId(q.id); setNoteText(q.evaluator_note || ''); }}
                      className="text-blue-600 hover:text-blue-800 font-medium text-[11px] flex items-center space-x-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{q.evaluator_note ? `Note: "${q.evaluator_note.slice(0, 24)}..."` : 'Add Evaluator Note'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Custom Question Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Add Evaluator Custom Question</h3>
            <form onSubmit={handleAddQuestion} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Question Text *</label>
                <textarea
                  required
                  rows={3}
                  value={newQText}
                  onChange={(e) => setNewQText(e.target.value)}
                  placeholder="e.g. How does your backend handle concurrent database transactions?"
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={newQCat}
                    onChange={(e) => setNewQCat(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    {CATEGORIES.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={newQDiff}
                    onChange={(e) => setNewQDiff(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    {DIFFICULTIES.filter(d => d !== 'All').map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newQPriority}
                    onChange={(e) => setNewQPriority(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    {PRIORITIES.filter(p => p !== 'All').map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm text-center"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuestionsPage;
