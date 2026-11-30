import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { liveReviewAPI } from '../api/services';
import {
  Video, VideoOff, Mic, MicOff, Monitor, PhoneOff, 
  BrainCircuit, Sparkles, CheckCircle2, AlertTriangle, XCircle,
  MessageSquare, User, Clock, FileText, Check, ChevronRight, Edit3,
  Presentation, Download, RefreshCw, Eye, Trash2, HelpCircle,
  ChevronDown, ChevronUp, Layers, Compass, Code, Database, Cpu, Activity
} from 'lucide-react';

const MentorLiveReviewPage = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Session metadata
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);

  // WebRTC & Media States
  const [localStream, setLocalStream] = useState(null);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isMicOn, setIsMicOn] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // connecting, connected, disconnected
  const [studentJoined, setStudentJoined] = useState(false);

  // Streams
  const mentorVideoRef = useRef(null);
  const studentVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const wsRef = useRef(null);

  // Live Transcripts
  const [transcripts, setTranscripts] = useState([]);
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);
  const speechRecognitionRef = useRef(null);

  // AI Generated Questions (Mentor-Only)
  const [questions, setQuestions] = useState([]);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('ALL');
  const [expandedQuestionId, setExpandedQuestionId] = useState(null);
  const [editingQuestion, setEditingQuestion] = useState(null); // { id, question_text, category }
  const [generatingFollowUpId, setGeneratingFollowUpId] = useState(null);

  // Answer Evaluation
  const [answers, setAnswers] = useState([]);
  const [evaluatingAnswer, setEvaluatingAnswer] = useState(false);
  const [currentStudentAnswer, setCurrentStudentAnswer] = useState('');

  // Session Summary Modal
  const [summaryData, setSummaryData] = useState(null);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [editingSummary, setEditingSummary] = useState(false);
  const [savingSummary, setSavingSummary] = useState(false);

  // Feature 5: Automatic PPT Notes State
  const [pptStatus, setPptStatus] = useState('Waiting for Transcript');
  const [pptSlideCount, setPptSlideCount] = useState(0);
  const [pptPreviewData, setPptPreviewData] = useState(null);
  const [showPptPreviewModal, setShowPptPreviewModal] = useState(false);
  const [generatingPpt, setGeneratingPpt] = useState(false);
  const [downloadingPpt, setDownloadingPpt] = useState(false);

  // Timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // 1. Fetch Session Details
  useEffect(() => {
    const fetchSession = async () => {
      try {
        setLoading(true);
        const res = await liveReviewAPI.getSessionDetails(sessionId);
        setSession(res.data);
        if (res.data.status === 'completed') {
          setSessionEnded(true);
          fetchSummary();
        }
      } catch (err) {
        console.error('Failed to load session:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, [sessionId]);

  // 2. Fetch existing questions and answers
  useEffect(() => {
    if (!sessionId) return;
    const fetchQuestionsAndAnswers = async () => {
      try {
        const [qRes, aRes] = await Promise.all([
          liveReviewAPI.getQuestions(sessionId),
          liveReviewAPI.getAnswers(sessionId)
        ]);
        setQuestions(qRes.data || []);
        setAnswers(aRes.data || []);
      } catch (err) {
        console.error('Error loading questions/answers:', err);
      }
    };
    fetchQuestionsAndAnswers();
  }, [sessionId]);

  // Periodic poll & fetch for PPT Notes status
  useEffect(() => {
    if (!sessionId) return;
    const fetchPptStatus = async () => {
      try {
        const res = await liveReviewAPI.getNotesStatus(sessionId);
        if (res.data) {
          setPptStatus(res.data.status || 'Waiting for Transcript');
          setPptSlideCount(res.data.slide_count || 0);
        }
      } catch (err) {
        // Silently handle if not ready
      }
    };

    fetchPptStatus();
    const interval = setInterval(fetchPptStatus, 8000);
    return () => clearInterval(interval);
  }, [sessionId]);

  // 3. WebRTC Configuration & WebSocket Connection
  useEffect(() => {
    let localMediaStream = null;

    const initWebRTC = async () => {
      try {
        // Grab mentor local camera and mic
        localMediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(localMediaStream);
        if (mentorVideoRef.current) {
          mentorVideoRef.current.srcObject = localMediaStream;
        }

        // Initialize RTCPeerConnection with public STUN servers
        const pc = new RTCPeerConnection({
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
          ]
        });
        peerConnectionRef.current = pc;

        // Add local tracks to peer connection
        localMediaStream.getTracks().forEach(track => {
          pc.addTrack(track, localMediaStream);
        });

        // Remote stream received (from student)
        pc.ontrack = (event) => {
          console.log('Received remote track from student:', event.streams);
          if (studentVideoRef.current && event.streams[0]) {
            studentVideoRef.current.srcObject = event.streams[0];
          }
        };

        // ICE Candidates
        pc.onicecandidate = (event) => {
          if (event.candidate && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              type: 'candidate',
              target: 'student',
              candidate: event.candidate
            }));
          }
        };

        // Connect WebSocket Signaling
        const token = localStorage.getItem('token');
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsHost = window.location.host;
        // In dev with Vite proxy or port 8000
        const wsUrl = `${wsProtocol}//${window.location.hostname}:8000/api/live-review/ws/${sessionId}?token=${token}`;
        
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('Signaling WebSocket connected');
          setConnectionStatus('connected');
        };

        ws.onmessage = async (message) => {
          try {
            const data = JSON.parse(message.data);
            console.log('Signaling received:', data.type);

            if (data.type === 'invitation-response') {
              if (data.status === 'accepted') {
                setStudentJoined(true);
                // Promptly create and send WebRTC offer
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                ws.send(JSON.stringify({
                  type: 'offer',
                  target: 'student',
                  sdp: offer
                }));
              } else if (data.status === 'rejected') {
                alert(`The student declined the live review invitation.`);
                navigate('/evaluator/projects');
              }
            } else if (data.type === 'participant-joined' && data.role === 'student') {
              setStudentJoined(true);
              // Mentor creates and sends offer when student joins
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              ws.send(JSON.stringify({
                type: 'offer',
                target: 'student',
                sdp: offer
              }));
            } else if (data.type === 'offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              ws.send(JSON.stringify({
                type: 'answer',
                target: 'student',
                sdp: answer
              }));
            } else if (data.type === 'answer') {
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            } else if (data.type === 'candidate') {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            } else if (data.type === 'participant-left' && data.role === 'student') {
              setStudentJoined(false);
            } else if (data.type === 'transcript-relay') {
              // Real-time transcript incoming from student's mic
              setTranscripts(prev => [...prev, data.transcript]);
            } else if (data.type === 'ppt-status-update') {
              setPptStatus(data.status);
              if (data.slide_count) setPptSlideCount(data.slide_count);
            }
          } catch (err) {
            console.error('Signaling error:', err);
          }
        };

        ws.onerror = (err) => {
          console.error('Signaling WebSocket error:', err);
        };

        ws.onclose = () => {
          console.log('Signaling WebSocket closed');
          setConnectionStatus('disconnected');
        };

      } catch (err) {
        console.error('Failed to initialize local media or WebRTC:', err);
      }
    };

    initWebRTC();

    return () => {
      if (wsRef.current) wsRef.current.close();
      if (peerConnectionRef.current) peerConnectionRef.current.close();
      if (localMediaStream) {
        localMediaStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [sessionId]);

  // 4. Session Timer
  useEffect(() => {
    if (sessionEnded) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionEnded]);

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  // 5. Media Toggles
  const toggleCamera = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOn(videoTrack.enabled);
      }
    }
  };

  const toggleMic = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMicOn(audioTrack.enabled);
      }
    }
  };

  // 6. Mentor Speech Recognition (Mentor speaking or monitoring)
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognizer = new SpeechRecognition();
      recognizer.continuous = true;
      recognizer.interimResults = false;
      recognizer.lang = 'en-US';

      recognizer.onresult = async (event) => {
        const lastIndex = event.results.length - 1;
        const text = event.results[lastIndex][0].transcript.trim();
        if (text) {
          // If a question is selected and answer is being formulated, record it
          setCurrentStudentAnswer(prev => prev ? `${prev} ${text}` : text);
        }
      };

      recognizer.onerror = (e) => {
        console.warn('Speech recognition notice:', e.error);
      };

      speechRecognitionRef.current = recognizer;
    }
  }, []);

  // 7. Dynamic Multimodal Question Generation (AI)
  const handleGenerateQuestions = async () => {
    try {
      setGeneratingQuestions(true);
      const res = await liveReviewAPI.generateQuestions(sessionId, {
        language: 'en'
      });
      if (res.data && res.data.questions) {
        setQuestions(prev => {
          // Prepend newly generated items avoiding duplicates by question_id or id
          const existingIds = new Set(prev.map(item => item.id || item.question_id));
          const newUnique = res.data.questions.filter(item => !existingIds.has(item.id || item.question_id));
          return [...newUnique, ...prev];
        });
      }
    } catch (err) {
      console.error('Failed to generate AI questions:', err);
    } finally {
      setGeneratingQuestions(false);
    }
  };

  // 8. Select Question to Ask Verbally
  const handleSelectQuestion = async (q) => {
    try {
      setActiveQuestion(q);
      setCurrentStudentAnswer('');
      const qText = q.question_text || q.question;
      await liveReviewAPI.selectQuestion(sessionId, {
        question_id: q.id || q.question_id,
        question_text: qText,
        category: q.category
      });
      // Mark local question as asked
      setQuestions(prev => prev.map(item => (item.id === q.id || item.question_id === q.question_id) ? { ...item, status: 'asked' } : item));
    } catch (err) {
      console.error('Failed to set active question:', err);
    }
  };

  // 8b. Reject Question
  const handleRejectQuestion = async (q) => {
    const qid = q.id || q.question_id;
    try {
      await liveReviewAPI.rejectQuestion(sessionId, qid);
      setQuestions(prev => prev.map(item => (item.id === qid || item.question_id === qid) ? { ...item, status: 'rejected' } : item));
      if (activeQuestion?.id === qid || activeQuestion?.question_id === qid) {
        setActiveQuestion(null);
      }
    } catch (err) {
      console.error('Failed to reject question:', err);
    }
  };

  // 8c. Save Edited Question
  const handleSaveEditedQuestion = async () => {
    if (!editingQuestion) return;
    try {
      await liveReviewAPI.updateQuestion(sessionId, editingQuestion.id, {
        question_text: editingQuestion.question_text,
        category: editingQuestion.category
      });
      setQuestions(prev => prev.map(item => (item.id === editingQuestion.id || item.question_id === editingQuestion.id) ? { ...item, question_text: editingQuestion.question_text, question: editingQuestion.question_text, category: editingQuestion.category } : item));
      if (activeQuestion?.id === editingQuestion.id || activeQuestion?.question_id === editingQuestion.id) {
        setActiveQuestion(prev => ({ ...prev, question_text: editingQuestion.question_text, question: editingQuestion.question_text, category: editingQuestion.category }));
      }
      setEditingQuestion(null);
    } catch (err) {
      console.error('Failed to update question:', err);
    }
  };

  // 8d. Generate Follow-Up Question
  const handleGenerateFollowUp = async (q, lastAnswer = '') => {
    const qid = q.id || q.question_id;
    try {
      setGeneratingFollowUpId(qid);
      const res = await liveReviewAPI.generateFollowUp(sessionId, qid, {
        student_answer_text: lastAnswer || currentStudentAnswer || 'Incomplete answer',
        classification: 'Partially Correct'
      });
      if (res.data && res.data.question) {
        const newQ = res.data.question;
        setQuestions(prev => [newQ, ...prev]);
        setActiveQuestion(newQ);
        setSelectedCategoryTab('Follow-Up');
      }
    } catch (err) {
      console.error('Failed to generate follow-up question:', err);
    } finally {
      setGeneratingFollowUpId(null);
    }
  };

  // 9. Evaluate Student Answer
  const handleEvaluateAnswer = async () => {
    if (!activeQuestion || !currentStudentAnswer.trim()) return;
    try {
      setEvaluatingAnswer(true);
      const qId = activeQuestion.id || activeQuestion.question_id;
      const qText = activeQuestion.question_text || activeQuestion.question;
      const res = await liveReviewAPI.evaluateAnswer(sessionId, {
        question_id: qId,
        question_text: qText,
        category: activeQuestion.category,
        spoken_answer_text: currentStudentAnswer.trim()
      });
      const evalData = res.data?.evaluation || res.data;
      setAnswers(prev => [evalData, ...prev]);
      setCurrentStudentAnswer('');
    } catch (err) {
      console.error('Failed to evaluate student answer:', err);
    } finally {
      setEvaluatingAnswer(false);
    }
  };

  // 10. Override Answer Classification
  const handleOverrideAnswer = async (answerId, newClassification) => {
    try {
      const res = await liveReviewAPI.overrideAnswer(sessionId, answerId, {
        classification: newClassification,
        override_notes: `Manual classification update by mentor.`
      });
      setAnswers(prev => prev.map(a => a.id === answerId ? res.data : a));
    } catch (err) {
      console.error('Failed to override classification:', err);
    }
  };

  // 11. End Session & Generate Summary
  const handleEndSession = async () => {
    if (!window.confirm('Are you sure you want to conclude this live review session? This will finalize evaluations and synthesize the review summary.')) {
      return;
    }
    try {
      setLoading(true);
      const res = await liveReviewAPI.endSession(sessionId, {
        duration_seconds: elapsedSeconds
      });
      setSessionEnded(true);
      if (res.data && res.data.summary) {
        setSummaryData(res.data.summary);
        setShowSummaryModal(true);
      } else {
        fetchSummary();
      }
    } catch (err) {
      console.error('Failed to end session:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    try {
      const res = await liveReviewAPI.getSummary(sessionId);
      setSummaryData(res.data);
      setShowSummaryModal(true);
    } catch (err) {
      console.error('Failed to fetch summary:', err);
    }
  };

  const handleSaveSummary = async () => {
    try {
      setSavingSummary(true);
      await liveReviewAPI.updateSummary(sessionId, {
        overall_score: summaryData.overall_score,
        mentor_decision: summaryData.mentor_decision,
        summary_markdown: summaryData.summary_markdown,
        feedback_comments: summaryData.feedback_comments
      });
      alert('Review summary saved successfully!');
      setShowSummaryModal(false);
      navigate(`/evaluator`);
    } catch (err) {
      console.error('Failed to save summary:', err);
    } finally {
      setSavingSummary(false);
    }
  };

  // Feature 5 Actions: PPT Notes Preview, Finalize & Download
  const handlePreviewPpt = async () => {
    try {
      setGeneratingPpt(true);
      const res = await liveReviewAPI.getNotesPreview(sessionId);
      setPptPreviewData(res.data);
      setShowPptPreviewModal(true);
    } catch (err) {
      console.error('Failed to preview PPT notes:', err);
      alert('Unable to load PPT notes preview.');
    } finally {
      setGeneratingPpt(false);
    }
  };

  const handleDownloadPpt = async () => {
    try {
      setDownloadingPpt(true);
      const res = await liveReviewAPI.downloadNotes(sessionId);
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Live_Defense_Notes_${sessionId}.pptx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to download PPTX:', err);
      alert('Failed to download presentation. Ensure the review has transcripts or finalize it first.');
    } finally {
      setDownloadingPpt(false);
    }
  };

  const handleRegeneratePpt = async () => {
    try {
      setGeneratingPpt(true);
      await liveReviewAPI.regenerateNotes(sessionId);
      const statusRes = await liveReviewAPI.getNotesStatus(sessionId);
      setPptStatus(statusRes.data.status);
      setPptSlideCount(statusRes.data.slide_count);
      alert('Presentation notes successfully regenerated!');
    } catch (err) {
      console.error('Failed to regenerate PPTX:', err);
      alert('Failed to regenerate presentation notes.');
    } finally {
      setGeneratingPpt(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="h-16 bg-slate-900 border-b border-slate-800 px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center font-bold text-lg border border-indigo-500/30">
            LR
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-semibold text-white tracking-wide">Live Video Review & AI Analysis</h1>
              <span className="px-2 py-0.5 rounded text-xs bg-indigo-500/20 text-indigo-300 font-mono">
                Mentor Mode
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Project: <span className="text-slate-200 font-medium">{session?.project_title || 'Loading...'}</span> • Student: <span className="text-slate-200 font-medium">{session?.student_name || 'Loading...'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5">
          {/* Status Indicator */}
          <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700">
            <span className={`h-2.5 w-2.5 rounded-full ${studentJoined ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>{studentJoined ? 'Student Connected (Live)' : 'Invitation Sent – Waiting for Student'}</span>
          </div>

          {/* Session Timer */}
          <div className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>

          {/* PPT Notes Status Pill (Mentor Exclusive) */}
          <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
            <Presentation className="w-3.5 h-3.5 text-amber-400" />
            <span>Two-Slide PPT: <strong className="text-amber-300 font-semibold">{pptStatus}</strong> ({pptSlideCount} slides)</span>
            <button
              onClick={handlePreviewPpt}
              disabled={generatingPpt}
              className="ml-1 p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white"
              title="Preview Two-Slide PPT"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleDownloadPpt}
              disabled={downloadingPpt}
              className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-emerald-400"
              title="Download PPTX File"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* End Call Button */}
          {!sessionEnded ? (
            <button
              onClick={handleEndSession}
              className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-medium text-xs shadow-lg shadow-rose-900/30 transition-all"
            >
              <PhoneOff className="w-4 h-4" />
              End Review & Generate Summary
            </button>
          ) : (
            <button
              onClick={() => setShowSummaryModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium text-xs transition-all"
            >
              <FileText className="w-4 h-4" />
              View Summary
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace: Left 55% WebRTC Videos, Right 45% AI Mentor Intelligence */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-hidden">
        
        {/* Left Side: Video Streams & Controls (7 Cols) */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          
          {/* Video Grid */}
          <div className="flex-1 bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden relative flex flex-col min-h-[480px]">
            {/* Student Main Feed (Large) */}
            <div className="flex-1 relative bg-slate-950 flex items-center justify-center">
              <video
                ref={studentVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
              {!studentJoined && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-950/80 backdrop-blur-sm">
                  <div className="h-16 w-16 rounded-full bg-slate-900 flex items-center justify-center text-slate-400 mb-3 border border-slate-800 animate-pulse">
                    <User className="w-8 h-8" />
                  </div>
                  <h3 className="text-base font-medium text-white">Waiting for Student to Join</h3>
                  <p className="text-xs text-slate-400 max-w-sm mt-1">
                    An invitation was dispatched to {session?.student_name}. The video stream and real-time speech will appear once accepted.
                  </p>
                </div>
              )}
              {/* Badge for Student Feed */}
              <div className="absolute top-4 left-4 bg-slate-950/70 backdrop-blur-md px-3 py-1 rounded-md text-xs font-medium border border-slate-700/50 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Student: {session?.student_name || 'Connecting...'}
              </div>
            </div>

            {/* Mentor PiP Feed (Small Top-Right) */}
            <div className="absolute top-4 right-4 w-44 h-32 bg-slate-950 rounded-xl border border-slate-700/80 shadow-2xl overflow-hidden">
              <video
                ref={mentorVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-1.5 left-2 bg-slate-950/80 px-2 py-0.5 rounded text-[10px] text-slate-300">
                You (Mentor)
              </div>
            </div>

            {/* In-Call Media Action Bar */}
            <div className="h-16 bg-slate-950/90 border-t border-slate-800 px-6 flex items-center justify-center gap-4">
              <button
                onClick={toggleMic}
                className={`p-3 rounded-full transition-colors ${
                  isMicOn ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                }`}
                title={isMicOn ? 'Mute Mic' : 'Unmute Mic'}
              >
                {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>

              <button
                onClick={toggleCamera}
                className={`p-3 rounded-full transition-colors ${
                  isCameraOn ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                }`}
                title={isCameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
              >
                {isCameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Real-time Student Speech Transcript Bar */}
          <div className="h-44 bg-slate-900 rounded-2xl border border-slate-800 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                  Live Speech-to-Text Stream (Student)
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Technical vocabulary preserved</span>
            </div>

            <div className="flex-1 overflow-y-auto mt-2 space-y-2 pr-1 font-sans text-xs">
              {transcripts.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs italic">
                  Live student audio transcript will populate here as student speaks...
                </div>
              ) : (
                transcripts.map((t, idx) => (
                  <div key={idx} className="bg-slate-950/50 p-2 rounded border border-slate-800/80">
                    <span className="text-indigo-400 font-mono text-[10px] mr-2">[{t.timestamp || 'Live'}]</span>
                    <span className="text-slate-300">{t.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>

        </section>

        {/* Right Side: Mentor Intelligence & Real-Time AI Analysis (5 Cols) */}
        <section className="lg:col-span-5 flex flex-col gap-4 overflow-hidden">
          
          {/* Section 1: AI Generated Dynamic Questions */}
          <div className="flex-1 bg-slate-900 rounded-2xl border border-slate-800 p-4 flex flex-col overflow-hidden min-h-[460px]">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-emerald-400" />
                <div>
                  <h2 className="text-xs font-semibold text-white uppercase tracking-wider">
                    Multimodal AI Question Formulation
                  </h2>
                  <p className="text-[10px] text-slate-400">PDF + PPT + Voice + Video Synthesis • Mentor Exclusive</p>
                </div>
              </div>

              <button
                onClick={handleGenerateQuestions}
                disabled={generatingQuestions}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50 shadow-md shadow-indigo-950/40"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {generatingQuestions ? 'Formulating...' : 'Formulate Questions'}
              </button>
            </div>

            {/* Categorical Filtering Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto py-2 border-b border-slate-800/80 no-scrollbar text-[11px]">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'Technical', label: 'Technical' },
                { id: 'Implementation', label: 'Implementation' },
                { id: 'Critical-Thinking', label: 'Critical-Thinking' },
                { id: 'Video-Based', label: 'Video-Based' },
                { id: 'Cross-Source', label: 'Cross-Source' },
                { id: 'Follow-Up', label: 'Follow-Up' },
                { id: 'Asked', label: 'Asked' }
              ].map(tab => {
                const count = questions.filter(q => {
                  if (tab.id === 'ALL') return q.status !== 'rejected';
                  if (tab.id === 'Asked') return q.status === 'asked';
                  const cat = (q.category || '').toLowerCase();
                  if (tab.id === 'Technical') return cat.includes('tech') || cat.includes('algorithm') || cat.includes('basic');
                  if (tab.id === 'Implementation') return cat.includes('implement') || cat.includes('database') || cat.includes('architect') || cat.includes('test');
                  if (tab.id === 'Critical-Thinking') return cat.includes('critical');
                  if (tab.id === 'Video-Based') return cat.includes('video');
                  if (tab.id === 'Cross-Source') return cat.includes('cross');
                  if (tab.id === 'Follow-Up') return cat.includes('follow');
                  return false;
                }).length;

                const isActive = selectedCategoryTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedCategoryTab(tab.id)}
                    className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`text-[10px] px-1 py-0.2 rounded-full ${isActive ? 'bg-indigo-800/80 text-white' : 'bg-slate-800 text-slate-400'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Questions Feed */}
            <div className="flex-1 overflow-y-auto mt-2 space-y-2.5 pr-1">
              {questions.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 text-xs">
                  <BrainCircuit className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="font-medium text-slate-400">No questions generated yet.</p>
                  <p className="text-[11px] text-slate-500 mt-1 max-w-sm">
                    Click "Formulate Questions" to combine the student's PDF report, PPT slides, live voice transcript, and screen demonstration.
                  </p>
                </div>
              ) : (
                questions
                  .filter(q => {
                    if (selectedCategoryTab === 'ALL') return q.status !== 'rejected';
                    if (selectedCategoryTab === 'Asked') return q.status === 'asked';
                    if (q.status === 'rejected') return false;
                    const cat = (q.category || '').toLowerCase();
                    if (selectedCategoryTab === 'Technical') return cat.includes('tech') || cat.includes('algorithm') || cat.includes('basic');
                    if (selectedCategoryTab === 'Implementation') return cat.includes('implement') || cat.includes('database') || cat.includes('architect') || cat.includes('test');
                    if (selectedCategoryTab === 'Critical-Thinking') return cat.includes('critical');
                    if (selectedCategoryTab === 'Video-Based') return cat.includes('video');
                    if (selectedCategoryTab === 'Cross-Source') return cat.includes('cross');
                    if (selectedCategoryTab === 'Follow-Up') return cat.includes('follow');
                    return true;
                  })
                  .map((q) => {
                    const qid = q.id || q.question_id;
                    const isSelected = (activeQuestion?.id === qid || activeQuestion?.question_id === qid);
                    const isExpanded = expandedQuestionId === qid;
                    const qText = q.question_text || q.question;
                    const diff = (q.difficulty || 'Medium').toLowerCase();
                    const diffBadge = diff === 'hard'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : diff === 'easy'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40';

                    return (
                      <div
                        key={qid}
                        className={`p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-indigo-950/40 border-indigo-500/70 shadow-lg shadow-indigo-950/50 ring-1 ring-indigo-500/30'
                            : q.status === 'asked'
                            ? 'bg-slate-950/40 border-slate-800/80 opacity-80'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {/* Header Badges & Actions */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-indigo-300 border border-slate-700">
                              {q.category || 'Technical Evaluation'}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${diffBadge}`}>
                              {q.difficulty || 'Medium'}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 text-sky-300 border border-slate-800">
                              {q.source || 'Combined'} {q.source_reference ? `• ${q.source_reference}` : ''}
                            </span>
                            {q.status === 'asked' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-emerald-950 text-emerald-300 border border-emerald-800">
                                Asked
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Ask Verbally Button */}
                            <button
                              onClick={() => handleSelectQuestion(q)}
                              className={`flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg font-medium transition-colors ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              {isSelected ? <Check className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              {isSelected ? 'Active' : 'Ask Verbally'}
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => setEditingQuestion({ id: qid, question_text: qText, category: q.category })}
                              className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                              title="Edit Question"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Reject / Archive */}
                            <button
                              onClick={() => handleRejectQuestion(q)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                              title="Reject Question"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Question Text */}
                        <p className="text-xs text-slate-200 mt-2 font-medium leading-relaxed">
                          {qText}
                        </p>

                        {/* Supporting Evidence & Reason (Collapsible) */}
                        <div className="mt-2 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px]">
                          <button
                            onClick={() => setExpandedQuestionId(isExpanded ? null : qid)}
                            className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium text-[10px]"
                          >
                            <span>{isExpanded ? 'Hide Details & Expected Answers' : 'View Evidence & Expected Answers'}</span>
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>

                          <button
                            onClick={() => handleGenerateFollowUp(q)}
                            disabled={generatingFollowUpId === qid}
                            className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1 disabled:opacity-50"
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            {generatingFollowUpId === qid ? 'Generating...' : 'Follow-up Probe'}
                          </button>
                        </div>

                        {/* Expanded Drawer: Evidence, Rationale & Expected Answers */}
                        {isExpanded && (
                          <div className="mt-2.5 space-y-2 bg-slate-900/90 p-2.5 rounded-lg border border-slate-800 text-[11px] text-slate-300">
                            {q.supporting_evidence && (
                              <div>
                                <span className="text-slate-400 font-semibold block text-[10px] uppercase tracking-wider mb-0.5">Supporting Evidence:</span>
                                <p className="text-slate-300 italic">{q.supporting_evidence}</p>
                              </div>
                            )}

                            {q.reason && (
                              <div>
                                <span className="text-slate-400 font-semibold block text-[10px] uppercase tracking-wider mb-0.5">Evaluation Rationale:</span>
                                <p className="text-slate-300">{q.reason}</p>
                              </div>
                            )}

                            {q.expected_answer_points && (
                              <div>
                                <span className="text-emerald-400 font-semibold block text-[10px] uppercase tracking-wider mb-1">Expected Answer Points:</span>
                                <ul className="list-disc list-inside space-y-0.5 text-slate-300">
                                  {Array.isArray(q.expected_answer_points) ? (
                                    q.expected_answer_points.map((pt, idx) => (
                                      <li key={idx} className="leading-tight">{pt}</li>
                                    ))
                                  ) : (
                                    <li>{q.expected_answer_points}</li>
                                  )}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>

            {/* Modal: Edit Question Inline */}
            {editingQuestion && (
              <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 max-w-lg w-full space-y-3">
                  <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                    Edit Mentor Question
                  </h3>
                  <textarea
                    value={editingQuestion.question_text}
                    onChange={(e) => setEditingQuestion(prev => ({ ...prev, question_text: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 h-24 resize-none"
                  />
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      onClick={() => setEditingQuestion(null)}
                      className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 text-slate-300 hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveEditedQuestion}
                      className="px-3 py-1.5 rounded-lg text-xs bg-indigo-600 text-white hover:bg-indigo-500 font-medium"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Active Question & Answer Evaluation Tracker */}
          <div className="h-64 bg-slate-900 rounded-2xl border border-slate-800 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-2">
                <span>Spoken Answer Evaluation</span>
                {activeQuestion && (
                  <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-normal">
                    Evaluating active question
                  </span>
                )}
              </h3>
              {answers.length > 0 && (
                <span className="text-xs text-slate-400 font-mono">
                  {answers.filter(a => a.classification === 'Correct').length}/{answers.length} Correct
                </span>
              )}
            </div>

            {activeQuestion ? (
              <div className="flex-1 flex flex-col mt-2 overflow-hidden">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-xs text-slate-300 line-clamp-1 italic font-medium">
                    Q: "{activeQuestion.question_text || activeQuestion.question}"
                  </p>
                  <span className="text-[10px] text-indigo-400 font-mono whitespace-nowrap">
                    {activeQuestion.source_reference || ''}
                  </span>
                </div>

                {/* Input / Captured student response */}
                <div className="flex-1 flex flex-col gap-2">
                  <textarea
                    value={currentStudentAnswer}
                    onChange={(e) => setCurrentStudentAnswer(e.target.value)}
                    placeholder="Enter student verbal response or transcribe from mic to evaluate..."
                    className="flex-1 w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 resize-none font-sans"
                  />

                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={handleEvaluateAnswer}
                      disabled={evaluatingAnswer || !currentStudentAnswer.trim()}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {evaluatingAnswer ? 'Analyzing Response...' : 'Evaluate Answer'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-xs italic">
                Select a question from above using "Ask Verbally" to track and evaluate student response.
              </div>
            )}
          </div>

          {/* Section 3: Evaluated Answers List & Overrides */}
          <div className="h-56 bg-slate-900 rounded-2xl border border-slate-800 p-4 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                Evaluated Answers & Manual Override
              </h3>
              <span className="text-[11px] text-slate-400">Mentor has final authority</span>
            </div>

            <div className="flex-1 overflow-y-auto mt-2 space-y-2 pr-1">
              {answers.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs italic">
                  No evaluated answers yet.
                </div>
              ) : (
                answers.map((ans) => {
                  const badgeColor =
                    ans.classification === 'Correct'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : ans.classification === 'Partially Correct'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40';

                  return (
                    <div key={ans.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-slate-300 font-medium truncate flex-1">
                          {ans.question_text}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${badgeColor}`}>
                            {ans.classification}
                          </span>
                          {/* Mentor Override Buttons */}
                          <button
                            onClick={() => handleOverrideAnswer(ans.id, 'Correct')}
                            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-emerald-400"
                            title="Override as Correct"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOverrideAnswer(ans.id, 'Partially Correct')}
                            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-amber-400"
                            title="Override as Partially Correct"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOverrideAnswer(ans.id, 'Incorrect')}
                            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-rose-400"
                            title="Override as Incorrect"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-slate-400 text-[11px] line-clamp-2">
                        Response: "{ans.spoken_answer_text}"
                      </p>

                      {ans.concepts_found && ans.concepts_found.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {ans.concepts_found.map((c, i) => (
                            <span key={i} className="text-[9px] bg-slate-900 text-slate-400 px-1.5 py-0.5 rounded border border-slate-800">
                              ✓ {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </section>

      </div>

      {/* Review Summary Modal */}
      {showSummaryModal && summaryData && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Live Review Comprehensive Summary</h2>
                <p className="text-xs text-slate-400">Synthesized automatically from real-time audio and evaluated responses</p>
              </div>
              <button
                onClick={() => setShowSummaryModal(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Overall Score (0-100)</span>
                  <input
                    type="number"
                    value={summaryData.overall_score || 0}
                    onChange={(e) => setSummaryData({ ...summaryData, overall_score: parseFloat(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-base font-bold text-indigo-400"
                  />
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Mentor Decision</span>
                  <select
                    value={summaryData.mentor_decision || 'Pending'}
                    onChange={(e) => setSummaryData({ ...summaryData, mentor_decision: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs text-slate-200"
                  >
                    <option value="Approved">Approved</option>
                    <option value="Approved with Minor Revisions">Approved with Minor Revisions</option>
                    <option value="Revision Required">Revision Required</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Questions Analyzed</span>
                  <span className="text-base font-bold text-slate-200">
                    {summaryData.total_questions_asked || answers.length}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Synthesized Review Markdown Report
                </label>
                <textarea
                  value={summaryData.summary_markdown || ''}
                  onChange={(e) => setSummaryData({ ...summaryData, summary_markdown: e.target.value })}
                  rows={10}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 font-mono resize-none focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Mentor Verbal Feedback / Comments
                </label>
                <textarea
                  value={summaryData.feedback_comments || ''}
                  onChange={(e) => setSummaryData({ ...summaryData, feedback_comments: e.target.value })}
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 resize-none focus:outline-none focus:border-indigo-500"
                  placeholder="Additional verbal feedback, guidance or suggestions..."
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 flex items-center justify-between gap-3 bg-slate-950">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadPpt}
                  disabled={downloadingPpt}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-2 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>{downloadingPpt ? 'Downloading...' : 'Download PPT Notes (.pptx)'}</span>
                </button>
                <button
                  onClick={handlePreviewPpt}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5"
                >
                  <Eye className="w-4 h-4" />
                  <span>Preview Slides</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowSummaryModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300"
                >
                  Close
                </button>
                <button
                  onClick={handleSaveSummary}
                  disabled={savingSummary}
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white shadow-lg shadow-indigo-900/30"
                >
                  {savingSummary ? 'Saving...' : 'Approve & Save Summary'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feature 5: Slide Deck Preview Modal */}
      {showPptPreviewModal && pptPreviewData && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/20 text-amber-300 rounded-lg">
                  <Presentation className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    {pptPreviewData.title ? `Automatic Two-Slide PPT: ${pptPreviewData.title}` : 'Automatic Two-Slide PPT Review Notes'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {pptPreviewData.slide_count || pptPreviewData.slides?.length || 0} Slides • Status: <span className="text-amber-400 font-semibold">{pptStatus}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadPpt}
                  disabled={downloadingPpt}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingPpt ? 'Downloading...' : 'Download .pptx'}</span>
                </button>
                <button
                  onClick={() => setShowPptPreviewModal(false)}
                  className="text-slate-400 hover:text-white text-sm px-2 py-1"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              {pptPreviewData.slides && pptPreviewData.slides.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pptPreviewData.slides.map((s, sIdx) => (
                    <div
                      key={sIdx}
                      className="bg-slate-950 rounded-xl border border-slate-800 p-4 flex flex-col justify-between shadow"
                    >
                      <div>
                        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2.5">
                          <span className="text-[10px] font-bold tracking-wider uppercase text-indigo-400">
                            {s.category || `Slide ${sIdx + 1}`}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            #{sIdx + 1}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white leading-snug">
                          {s.title}
                        </h4>
                        {s.subtitle && (
                          <p className="text-[11px] text-slate-400 italic mt-0.5">
                            {s.subtitle}
                          </p>
                        )}
                        <ul className="mt-2.5 space-y-1.5">
                          {s.bullet_points && s.bullet_points.map((bp, bpIdx) => (
                            <li key={bpIdx} className="text-xs text-slate-300 flex items-start gap-1.5">
                              <span className="text-indigo-400 font-bold">•</span>
                              <span>{bp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {s.diagram && (
                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-[10px] text-amber-300 bg-amber-500/10 p-2 rounded">
                          📐 Embedded Diagram: {s.diagram.type === 'architecture' ? 'Component Architecture' : 'Process Workflow'}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-slate-500 text-xs italic">
                  No slides analyzed yet. Transcribe student audio to generate presentation.
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950">
              <span className="text-xs text-slate-400">
                Widescreen 16:9 • High-resolution academic PowerPoint template
              </span>
              <button
                onClick={() => setShowPptPreviewModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MentorLiveReviewPage;
