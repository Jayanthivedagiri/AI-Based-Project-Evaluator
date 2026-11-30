import React, { useState, useRef, useEffect } from 'react';
import { liveSessionAPI } from '../../api/services';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  Play,
  Square,
  Pause,
  AlertCircle,
  Sparkles,
  HelpCircle,
  Clock,
  Loader2,
  X,
  CheckCircle2
} from 'lucide-react';

const LiveVideoReviewModal = ({ projectId, projectTitle, isOpen, onClose, onSessionCompleted }) => {
  const [streamActive, setStreamActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(true);
  const [micActive, setMicActive] = useState(true);
  const [screenShareActive, setScreenShareActive] = useState(false);
  
  const [sessionId, setSessionId] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  
  const [liveTranscript, setLiveTranscript] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('Tamil-English (Tanglish)');
  const [capturedFramesCount, setCapturedFramesCount] = useState(0);
  const [processingFrame, setProcessingFrame] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const videoRef = useRef(null);
  const screenVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const timerRef = useRef(null);
  const frameIntervalRef = useRef(null);
  const speechRecognitionRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      cleanupStreams();
      setSecondsElapsed(0);
      setIsRecording(false);
      setSessionId(null);
      setLiveTranscript('');
      setCapturedFramesCount(0);
    }
  }, [isOpen]);

  const cleanupStreams = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
    if (speechRecognitionRef.current) {
      try { speechRecognitionRef.current.stop(); } catch (e) {}
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
    }
    setStreamActive(false);
    setScreenShareActive(false);
  };

  const startMediaStreams = async () => {
    setErrorMessage('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setStreamActive(true);
    } catch (err) {
      console.error('Failed to get media devices:', err);
      setErrorMessage('Permission denied or camera/microphone not found. Please enable permissions.');
    }
  };

  const toggleScreenShare = async () => {
    if (screenShareActive) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop());
        screenStreamRef.current = null;
      }
      setScreenShareActive(false);
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: 'always' },
          audio: false
        });
        screenStreamRef.current = screenStream;
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = screenStream;
        }
        screenStream.getVideoTracks()[0].onended = () => {
          setScreenShareActive(false);
        };
        setScreenShareActive(true);
      } catch (err) {
        console.warn('Screen share cancelled:', err);
      }
    }
  };

  const startSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognizer = new SpeechRecognition();
      recognizer.continuous = true;
      recognizer.interimResults = true;
      recognizer.lang = selectedLanguage.includes('Tamil') ? 'ta-IN' : 'en-US';

      recognizer.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript + ' ';
        }
        setLiveTranscript(transcript);
      };

      recognizer.onerror = (e) => {
        console.warn('Speech recognition warning:', e);
      };

      try {
        recognizer.start();
        speechRecognitionRef.current = recognizer;
      } catch (e) {}
    }
  };

  const captureFrame = async (activeSessionId) => {
    const targetVideo = screenShareActive && screenVideoRef.current ? screenVideoRef.current : videoRef.current;
    if (!targetVideo || targetVideo.videoWidth === 0) return;

    try {
      setProcessingFrame(true);
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 320;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(targetVideo, 0, 0, canvas.width, canvas.height);
      const base64Jpeg = canvas.toDataURL('image/jpeg', 0.65);

      await liveSessionAPI.sendFrame(projectId, activeSessionId, {
        timestamp_seconds: secondsElapsed,
        frame_base64: base64Jpeg,
        context_note: liveTranscript.slice(-120)
      });
      setCapturedFramesCount(c => c + 1);
    } catch (err) {
      console.warn('Frame capture skipped:', err);
    } finally {
      setProcessingFrame(false);
    }
  };

  const handleStartReview = async () => {
    if (!streamActive) {
      await startMediaStreams();
    }
    setErrorMessage('');
    try {
      const res = await liveSessionAPI.start(projectId, {
        review_mode: screenShareActive ? 'SCREEN_SHARE' : 'LIVE_VIDEO',
        speaking_language: selectedLanguage
      });
      const newSessionId = res.data.session_id;
      setSessionId(newSessionId);
      setIsRecording(true);
      setIsPaused(false);
      setSecondsElapsed(0);

      // Start timer
      timerRef.current = setInterval(() => {
        setSecondsElapsed(s => s + 1);
      }, 1000);

      // Start speech recognition
      startSpeechRecognition();

      // Capture keyframe every 12 seconds
      frameIntervalRef.current = setInterval(() => {
        captureFrame(newSessionId);
      }, 12000);

      // Trigger first keyframe immediately after 2 seconds
      setTimeout(() => captureFrame(newSessionId), 2500);
    } catch (err) {
      console.error('Failed to start live session:', err);
      setErrorMessage(err.response?.data?.detail || 'Could not initiate live review session.');
    }
  };

  const handlePauseResume = () => {
    if (isPaused) {
      // Resume
      setIsPaused(false);
      timerRef.current = setInterval(() => setSecondsElapsed(s => s + 1), 1000);
      frameIntervalRef.current = setInterval(() => captureFrame(sessionId), 12000);
    } else {
      // Pause
      setIsPaused(true);
      if (timerRef.current) clearInterval(timerRef.current);
      if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
    }
  };

  const handleStopReview = async () => {
    if (!sessionId) return;
    setFinishing(true);
    try {
      if (timerRef.current) clearInterval(timerRef.current);
      if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);

      await liveSessionAPI.complete(projectId, sessionId, {
        duration_seconds: secondsElapsed,
        screen_share_used: screenShareActive,
        audio_transcript: liveTranscript
      });

      cleanupStreams();
      if (onSessionCompleted) {
        await onSessionCompleted();
      }
      onClose();
    } catch (err) {
      console.error('Failed to complete session:', err);
      setErrorMessage(err.response?.data?.detail || 'Error finalizing review session.');
    } finally {
      setFinishing(false);
    }
  };

  if (!isOpen) return null;

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className={`w-3 h-3 rounded-full ${isRecording ? (isPaused ? 'bg-amber-400' : 'bg-red-500 animate-pulse') : 'bg-slate-500'}`}></span>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Live Video Review Studio</h3>
              <p className="text-[11px] text-slate-400 truncate max-w-md">{projectTitle}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            {isRecording && (
              <span className="font-mono text-xs px-2.5 py-1 rounded bg-slate-800 text-red-400 font-bold border border-slate-700">
                {formatTimer(secondsElapsed)}
              </span>
            )}
            <button onClick={onClose} disabled={isRecording} className="text-slate-400 hover:text-white disabled:opacity-30">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Studio Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Video Screens Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Webcam Stream */}
            <div className="relative bg-slate-950 rounded-xl overflow-hidden aspect-video border border-slate-800 flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {!streamActive && (
                <div className="text-center p-4">
                  <VideoOff className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400">Camera preview inactive</p>
                  <button
                    onClick={startMediaStreams}
                    className="mt-2 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                  >
                    Enable Camera
                  </button>
                </div>
              )}
              <div className="absolute top-2 left-2 bg-slate-900/80 px-2 py-0.5 rounded text-[10px] text-slate-300 font-medium">
                Student Camera
              </div>
            </div>

            {/* Screen Share Preview */}
            <div className="relative bg-slate-950 rounded-xl overflow-hidden aspect-video border border-slate-800 flex items-center justify-center">
              <video
                ref={screenVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {!screenShareActive ? (
                <div className="text-center p-4">
                  <Monitor className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400">Screen sharing optional</p>
                  <button
                    onClick={toggleScreenShare}
                    className="mt-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold"
                  >
                    Share Screen / Slides
                  </button>
                </div>
              ) : (
                <div className="absolute top-2 left-2 bg-emerald-950/80 border border-emerald-700 px-2 py-0.5 rounded text-[10px] text-emerald-300 font-medium">
                  Screen Sharing Active
                </div>
              )}
            </div>
          </div>

          {/* Session Metrics & Transcripts */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-700 font-semibold border-b border-slate-200 pb-2">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Live Speech Recognition & Multimodal Frame Extractor</span>
              </div>
              <div className="flex items-center space-x-3 text-[11px] font-normal text-slate-500">
                <span>Keyframes captured: <strong className="text-slate-800">{capturedFramesCount}</strong></span>
                {processingFrame && <span className="text-purple-600 animate-pulse font-medium">Analyzing visual...</span>}
              </div>
            </div>

            <div className="bg-white p-3 rounded-lg border border-slate-200 min-h-[60px] max-h-[120px] overflow-y-auto text-slate-700 text-xs italic leading-relaxed">
              {liveTranscript ? `"${liveTranscript}"` : 'Spoken explanation will transcribe here live during review...'}
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="bg-slate-100 border-t border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-slate-600">Language:</label>
            <select
              value={selectedLanguage}
              disabled={isRecording}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-blue-500"
            >
              <option value="Tamil-English (Tanglish)">Tamil-English (Tanglish)</option>
              <option value="English">English</option>
              <option value="Tamil">Tamil (தமிழ்)</option>
              <option value="Auto Detect">Auto Detect</option>
            </select>
          </div>

          <div className="flex items-center space-x-2.5">
            {!isRecording ? (
              <button
                onClick={handleStartReview}
                className="flex items-center space-x-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Start Review Session</span>
              </button>
            ) : (
              <>
                <button
                  onClick={handlePauseResume}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm transition"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  onClick={handleStopReview}
                  disabled={finishing}
                  className="flex items-center space-x-1.5 px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-md transition disabled:opacity-50"
                >
                  {finishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Square className="w-3.5 h-3.5 fill-white" />}
                  <span>{finishing ? 'Synthesizing...' : 'Complete & Generate Questions'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveVideoReviewModal;
