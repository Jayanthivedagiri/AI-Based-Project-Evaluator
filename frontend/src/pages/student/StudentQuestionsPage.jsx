import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { questionAPI, projectAPI } from '../../api/services';
import {
  HelpCircle,
  CheckCircle2,
  Send,
  Loader2,
  AlertCircle,
  Tag,
  ArrowLeft,
  Check,
  Filter,
  Lock,
  Clock
} from 'lucide-react';

const StudentQuestionsPage = () => {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');
  const [answers, setAnswers] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [successIds, setSuccessIds] = useState({});
  const [submittingAll, setSubmittingAll] = useState(false);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    try {
      let currentProj = null;
      let targetId = id;
      if (targetId) {
        const pRes = await projectAPI.get(targetId);
        currentProj = pRes.data;
      } else {
        const listRes = await projectAPI.list();
        if (listRes.data && listRes.data.length > 0) {
          currentProj = listRes.data[0];
          targetId = currentProj.id;
        }
      }

      setProject(currentProj);

      if (targetId) {
        const qRes = await questionAPI.list(targetId);
        setQuestions(qRes.data);

        // Pre-fill answers map from database values
        const initialAnswers = {};
        qRes.data.forEach(q => {
          if (q.student_answer) {
            initialAnswers[q.id] = q.student_answer;
          }
        });
        setAnswers(initialAnswers);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to load questions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const isProjectSubmitted = project?.answer_submission_status === 'submitted';

  // Helper to determine if an individual question is submitted & locked
  const isQuestionSubmitted = (q) => {
    if (!q) return false;
    if (isProjectSubmitted) return true;
    if (q.submission_status === 'submitted') return true;
    return false;
  };

  const handleAnswerChange = (qId, val, q) => {
    if (isQuestionSubmitted(q)) return; // Disallow changes when already submitted
    setAnswers(prev => ({ ...prev, [qId]: val }));
  };

  // Submit single question answer
  const handleSubmitSingleAnswer = async (qId, q) => {
    if (isQuestionSubmitted(q)) return;

    const text = (answers[qId] || q.student_answer || '').trim();
    if (!text) {
      setErrorMsg('Please enter your response before submitting.');
      return;
    }

    if (!window.confirm("Are you sure you want to submit this answer? Once submitted, it will be PERMANENTLY LOCKED and cannot be edited, modified, or deleted.")) {
      return;
    }

    setSubmittingId(qId);
    setErrorMsg('');
    try {
      const res = await questionAPI.submitAnswer(project.id, qId, text);
      // Automatically trigger reference-grounded AI evaluation
      try {
        await questionAPI.evaluateAnswer(project.id, qId, {
          question_id: qId,
          answer_text: text,
          submission_mode: 'text'
        });
      } catch (evalErr) {
        console.warn('AI evaluation async note:', evalErr);
      }

      setQuestions(prev => prev.map(item => {
        if (item.id === qId) {
          return {
            ...item,
            student_answer: text,
            submission_status: 'submitted',
            answered_at: res.data?.answered_at || new Date().toISOString()
          };
        }
        return item;
      }));
      setSuccessIds(prev => ({ ...prev, [qId]: true }));
      // Reload project and questions data to guarantee backend DB synchronization
      await loadData();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to submit answer.');
    } finally {
      setSubmittingId(null);
    }
  };

  // Submit all unsubmitted answers atomically
  const handleSubmitAllAnswers = async () => {
    if (!project || isProjectSubmitted) return;

    if (!window.confirm("Are you sure you want to submit all answers? Once submitted, all answers become PERMANENTLY LOCKED and cannot be edited, modified, or deleted.")) {
      return;
    }

    setSubmittingAll(true);
    setErrorMsg('');
    try {
      await questionAPI.submitAllAnswers(project.id, answers);
      setSubmitSuccessMsg("Your answers have been submitted successfully. Editing is no longer allowed.");
      await loadData();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to submit all answers.');
    } finally {
      setSubmittingAll(false);
    }
  };

  const categories = ['All', ...new Set(questions.map(q => q.category))];

  const filteredQuestions = activeTab === 'All'
    ? questions
    : questions.filter(q => q.category === activeTab);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 max-w-2xl mx-auto">
        <h3 className="text-lg font-bold text-slate-800">No Project Added</h3>
        <p className="text-sm text-slate-500">You have not submitted a project yet. Submit your project details to receive mentor evaluation questions.</p>
        <Link
          to="/student/projects/new"
          className="inline-block px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition"
        >
          Submit Project Details
        </Link>
      </div>
    );
  }

  const submittedQuestionsCount = questions.filter(q => isQuestionSubmitted(q)).length;
  const answeredDraftCount = questions.filter(q => (answers[q.id] || q.student_answer || '').trim().length > 0).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <Link
            to={project?.id ? `/student/projects/${project.id}` : '/student/dashboard'}
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center space-x-1 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Project Overview</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Review Questions & Student Answers
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isProjectSubmitted
              ? "All your project defense answers have been submitted and permanently locked for mentor review."
              : "Review and answer questions generated from your report, architecture, and live voice explanation."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className={`px-4 py-2.5 rounded-xl border text-center ${
            isProjectSubmitted || (questions.length > 0 && submittedQuestionsCount === questions.length)
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}>
            <span className="text-[10px] uppercase font-bold block tracking-wider">
              {isProjectSubmitted ? 'Submission Status' : 'Answer Progress'}
            </span>
            <div className="text-xs sm:text-sm font-bold flex items-center justify-center space-x-1.5 mt-0.5">
              {isProjectSubmitted ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Submitted — Locked</span>
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>{submittedQuestionsCount} / {questions.length} Submitted & Locked</span>
                </>
              )}
            </div>
          </div>

          {!isProjectSubmitted && questions.length > 0 && submittedQuestionsCount < questions.length && (
            <button
              onClick={handleSubmitAllAnswers}
              disabled={submittingAll}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50 min-h-[42px]"
            >
              {submittingAll ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{submittingAll ? 'Submitting...' : 'Submit All Answers'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Success Notification Banner */}
      {submitSuccessMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs sm:text-sm text-emerald-900 flex items-center space-x-3 shadow-xs">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold">{submitSuccessMsg}</div>
            <div className="text-[11px] text-emerald-700 mt-0.5">
              Your mentor can now review your answers in the Project Mentor Evaluation Workspace.
            </div>
          </div>
        </div>
      )}

      {/* Locked Status Notice (if overall project already submitted) */}
      {isProjectSubmitted && !submitSuccessMsg && (
        <div className="p-4 bg-slate-100 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-800 flex items-center space-x-3 shadow-xs">
          <div className="w-8 h-8 rounded-xl bg-slate-700 text-white flex items-center justify-center flex-shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold">Your answers have been submitted successfully. Editing is no longer allowed.</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Submitted on {project?.answers_submitted_at ? new Date(project.answers_submitted_at).toLocaleString() : 'N/A'}. This submission is permanently read-only.
            </div>
          </div>
        </div>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs sm:text-sm text-red-700 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Category Filter Tabs */}
      {categories.length > 1 && (
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveTab(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                activeTab === cat
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Questions List */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <HelpCircle className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-bold text-slate-800 text-sm">No questions available</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Your Project Mentor generates review questions from your project report and defense presentation.
          </p>
          <Link
            to={project?.id ? `/student/projects/${project.id}` : '/student/dashboard'}
            className="inline-block px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold"
          >
            Go to Project Page
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q, idx) => {
            const currentAnswer = answers[q.id] !== undefined ? answers[q.id] : (q.student_answer || '');
            const qSubmitted = isQuestionSubmitted(q);
            const hasDraftText = (currentAnswer || '').trim().length > 0;

            return (
              <div
                key={q.id}
                className={`rounded-2xl border p-5 sm:p-6 shadow-xs space-y-4 transition ${
                  qSubmitted ? 'bg-slate-50/70 border-slate-200' : 'bg-white border-slate-200'
                }`}
              >
                {/* Question Header & Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-400">Q{idx + 1}</span>
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {q.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${
                      q.difficulty === 'Advanced'
                        ? 'bg-purple-50 text-purple-700'
                        : q.difficulty === 'Intermediate'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {q.difficulty}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${
                      q.priority === 'High'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      {q.priority} Priority
                    </span>
                  </div>

                  {qSubmitted ? (
                    <span className="flex items-center space-x-1 text-emerald-600 font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Answer Submitted</span>
                    </span>
                  ) : hasDraftText ? (
                    <span className="flex items-center space-x-1 text-blue-600 font-semibold text-[11px]">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                      <span>Draft Entered</span>
                    </span>
                  ) : (
                    <span className="text-amber-600 font-semibold text-[11px]">
                      Pending Answer
                    </span>
                  )}
                </div>

                {/* Question Text */}
                <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug">
                  {q.question}
                </h3>

                {q.reason && (
                  <p className="text-xs text-slate-500 bg-white p-2.5 rounded-lg border border-slate-200/80">
                    <span className="font-semibold text-slate-700">Rationale: </span>
                    {q.reason}
                  </p>
                )}

                {/* Answer Area: PERMANENT READ-ONLY IF SUBMITTED, ELSE EDITABLE TEXTAREA */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Your Response / Explanation:
                  </label>

                  {qSubmitted ? (
                    /* READ-ONLY DISPLAY: No textarea, no edit/modify controls */
                    <div className="space-y-2">
                      <div className="p-3.5 bg-white rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 font-medium leading-relaxed whitespace-pre-wrap select-text shadow-xs">
                        {currentAnswer ? (
                          currentAnswer
                        ) : (
                          <span className="text-slate-400 italic">No answer provided.</span>
                        )}
                      </div>
                      <div className="p-2.5 bg-emerald-50/80 border border-emerald-200 rounded-lg text-emerald-800 text-[11px] flex items-center space-x-2 font-medium">
                        <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                        <span>Your answer has been submitted successfully. Editing is no longer allowed.</span>
                      </div>

                      {/* AI Answer Evaluation & Concept Feedback Card */}
                      {(q.final_classification || q.ai_classification) && (
                        <div className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                          (q.final_classification || q.ai_classification) === 'Correct'
                            ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                            : (q.final_classification || q.ai_classification) === 'Partially Correct'
                            ? 'bg-amber-50/50 border-amber-200 text-amber-950'
                            : 'bg-rose-50/50 border-rose-200 text-rose-950'
                        }`}>
                          <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-[11px] uppercase tracking-wider">Evaluation Result:</span>
                              <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                                (q.final_classification || q.ai_classification) === 'Correct'
                                  ? 'bg-emerald-200 text-emerald-900'
                                  : (q.final_classification || q.ai_classification) === 'Partially Correct'
                                  ? 'bg-amber-200 text-amber-900'
                                  : 'bg-rose-200 text-rose-900'
                              }`}>
                                {q.final_classification || q.ai_classification}
                              </span>
                            </div>
                            {q.mentor_approved && (
                              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                                Mentor Verified
                              </span>
                            )}
                          </div>

                          {/* Present Concepts & Missing Concepts tags */}
                          {q.ai_evaluation && (
                            <div className="space-y-1.5 pt-1">
                              {q.ai_evaluation.present_concepts?.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-semibold text-emerald-800">Present Concepts:</span>
                                  {q.ai_evaluation.present_concepts.map((c, ci) => (
                                    <span key={ci} className="px-2 py-0.5 rounded bg-emerald-100/80 text-emerald-800 text-[10px] font-medium">
                                      ✓ {c}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {q.ai_evaluation.missing_concepts?.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-semibold text-amber-800">Missing Concepts:</span>
                                  {q.ai_evaluation.missing_concepts.map((c, ci) => (
                                    <span key={ci} className="px-2 py-0.5 rounded bg-amber-100/80 text-amber-900 text-[10px] font-medium">
                                      ⚠ {c}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <p className="text-[11px] leading-relaxed pt-1 text-slate-700">
                                <strong className="text-slate-800">Explanation: </strong>
                                {q.ai_evaluation.explanation}
                              </p>
                            </div>
                          )}

                          {/* Mentor Note if present */}
                          {q.evaluator_note && (
                            <div className="p-2 bg-white/80 rounded-lg border border-slate-200 text-[11px] text-slate-800">
                              <span className="font-bold text-slate-900">Mentor Note: </span>
                              <span>{q.evaluator_note}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* EDITABLE DRAFT: Textarea + Submit Answer Button */
                    <div className="space-y-3">
                      <textarea
                        rows={3}
                        value={currentAnswer}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value, q)}
                        placeholder="Type your technical defense or clarification here..."
                        className="w-full p-3 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none transition"
                      />

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400">
                          {hasDraftText ? 'Draft saved in browser' : 'Type your answer and click Submit Answer'}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleSubmitSingleAnswer(q.id, q)}
                          disabled={submittingId === q.id || !hasDraftText}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-xs disabled:opacity-40 min-h-[36px]"
                        >
                          {submittingId === q.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{submittingId === q.id ? 'Submitting...' : 'Submit Answer'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                {qSubmitted && (
                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400 border-t border-slate-200/60">
                    <span className="flex items-center space-x-1">
                      <Lock className="w-3 h-3 text-slate-400" />
                      <span>Permanently locked</span>
                    </span>
                    <span>
                      {q.answered_at ? `Submitted on ${new Date(q.answered_at).toLocaleDateString()}` : 'Submitted'}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {/* Bottom Submit All Action if there are still unsubmitted questions */}
          {!isProjectSubmitted && questions.length > 0 && submittedQuestionsCount < questions.length && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                <span className="font-bold text-slate-900 block sm:inline mr-2">Ready to finalize all?</span>
                Submit all remaining answers at once. Once submitted, all answers become permanent and cannot be modified.
              </div>

              <button
                onClick={handleSubmitAllAnswers}
                disabled={submittingAll}
                className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {submittingAll ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{submittingAll ? 'Submitting Answers...' : 'Submit All Answers'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StudentQuestionsPage;
