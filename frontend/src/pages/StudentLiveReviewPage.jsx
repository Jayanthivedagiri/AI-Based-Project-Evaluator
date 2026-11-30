import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { liveReviewAPI } from '../api/services';
import {
  Video, VideoOff, Mic, MicOff, Monitor, PhoneOff,
  User, CheckCircle2, ShieldAlert, Clock, Sparkles
} from 'lucide-react';

const StudentLiveReviewPage = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Session metadata
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);

  // WebRTC & Media States
  const [localStream, setLocalStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [mentorConnected, setMentorConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connecting');

  // Video and connection refs
  const studentVideoRef = useRef(null);
  const mentorVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const wsRef = useRef(null);

  // Speech Recognition (Client-side real-time STT streaming)
  const speechRecognitionRef = useRef(null);
  const [isListening, setIsListening] = useState(false);

  // 1. Fetch Session Details (strictly ensuring role isolation)
  useEffect(() => {
    const fetchSession = async () => {
      try {
        setLoading(true);
        const res = await liveReviewAPI.getSessionDetails(sessionId);
        setSession(res.data);
        if (res.data.status === 'completed') {
          setSessionEnded(true);
        }
      } catch (err) {
        console.error('Failed to load session details:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, [sessionId]);

  // 2. Continuous Speech-to-Text streaming chunking
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('Web Speech API is not supported in this browser.');
      return;
    }

    const recognizer = new SpeechRecognition();
    recognizer.continuous = true;
    recognizer.interimResults = false;
    recognizer.lang = 'en-US';

    recognizer.onstart = () => {
      setIsListening(true);
    };

    recognizer.onend = () => {
      // Auto-restart if call is still active
      if (!sessionEnded && isMicOn) {
        try {
          recognizer.start();
        } catch (e) {
          // Ignore if already starting
        }
      } else {
        setIsListening(false);
      }
    };

    recognizer.onresult = async (event) => {
      const lastIndex = event.results.length - 1;
      const text = event.results[lastIndex][0].transcript.trim();
      const confidence = event.results[lastIndex][0].confidence;

      if (text && text.length > 2) {
        try {
          // Send speech chunk to backend which securely relays to mentor only
          await liveReviewAPI.transcribeChunk(sessionId, {
            text: text,
            language: 'en',
            confidence: confidence || 0.95
          });
        } catch (err) {
          console.error('Failed to dispatch speech chunk:', err);
        }
      }
    };

    speechRecognitionRef.current = recognizer;
    try {
      recognizer.start();
    } catch (e) {
      console.warn('Speech start caught:', e);
    }

    return () => {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, [sessionId, sessionEnded, isMicOn]);

  // 3. WebRTC Configuration & WebSocket Connection
  useEffect(() => {
    let localMediaStream = null;

    const initWebRTC = async () => {
      try {
        localMediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(localMediaStream);
        if (studentVideoRef.current) {
          studentVideoRef.current.srcObject = localMediaStream;
        }

        const pc = new RTCPeerConnection({
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
          ]
        });
        peerConnectionRef.current = pc;

        // Add local tracks
        localMediaStream.getTracks().forEach(track => {
          pc.addTrack(track, localMediaStream);
        });

        // Remote track received from Mentor
        pc.ontrack = (event) => {
          console.log('Received mentor stream track:', event.streams);
          if (mentorVideoRef.current && event.streams[0]) {
            mentorVideoRef.current.srcObject = event.streams[0];
          }
        };

        // ICE Candidates
        pc.onicecandidate = (event) => {
          if (event.candidate && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              type: 'candidate',
              target: 'mentor',
              candidate: event.candidate
            }));
          }
        };

        // Connect WebSocket Signaling
        const token = localStorage.getItem('token');
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProtocol}//${window.location.hostname}:8000/api/live-review/ws/${sessionId}?token=${token}`;

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('Student Signaling connected');
          setConnectionStatus('connected');
        };

        ws.onmessage = async (message) => {
          try {
            const data = JSON.parse(message.data);
            console.log('Student Signaling received:', data.type);

            if (data.type === 'participant-joined' && data.role === 'mentor') {
              setMentorConnected(true);
            } else if (data.type === 'offer') {
              setMentorConnected(true);
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              ws.send(JSON.stringify({
                type: 'answer',
                target: 'mentor',
                sdp: answer
              }));
            } else if (data.type === 'answer') {
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            } else if (data.type === 'candidate') {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            } else if (data.type === 'participant-left' && data.role === 'mentor') {
              setMentorConnected(false);
            } else if (data.type === 'session-ended') {
              setSessionEnded(true);
              alert('The mentor has completed and concluded this live review session.');
            }
          } catch (err) {
            console.error('Signaling error:', err);
          }
        };

        ws.onerror = (err) => console.error('WS error:', err);
        ws.onclose = () => setConnectionStatus('disconnected');

      } catch (err) {
        console.error('Failed to init student media:', err);
      }
    };

    initWebRTC();

    return () => {
      if (wsRef.current) wsRef.current.close();
      if (peerConnectionRef.current) peerConnectionRef.current.close();
      if (localMediaStream) {
        localMediaStream.getTracks().forEach(track => track.stop());
      }
      if (screenStream) {
        screenStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [sessionId]);

  // Media Controls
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

  const toggleScreenShare = async () => {
    try {
      if (!isSharingScreen) {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        setScreenStream(stream);
        setIsSharingScreen(true);

        const videoTrack = stream.getVideoTracks()[0];
        const sender = peerConnectionRef.current
          ?.getSenders()
          .find((s) => s.track?.kind === 'video');

        if (sender) {
          sender.replaceTrack(videoTrack);
        }

        videoTrack.onended = () => {
          stopScreenShare();
        };
      } else {
        stopScreenShare();
      }
    } catch (err) {
      console.error('Screen sharing error:', err);
    }
  };

  const stopScreenShare = () => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    }
    setIsSharingScreen(false);

    if (localStream && peerConnectionRef.current) {
      const originalVideoTrack = localStream.getVideoTracks()[0];
      const sender = peerConnectionRef.current
        .getSenders()
        .find((s) => s.track?.kind === 'video');
      if (sender && originalVideoTrack) {
        sender.replaceTrack(originalVideoTrack);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="h-16 bg-slate-900 border-b border-slate-800 px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center font-bold text-lg border border-emerald-500/30">
            LR
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-semibold text-white tracking-wide">Live Oral & Project Review</h1>
              <span className="px-2 py-0.5 rounded text-xs bg-emerald-500/20 text-emerald-300 font-mono">
                Student Presentation Room
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Mentor: <span className="text-slate-200 font-medium">{session?.mentor_name || 'Assigned Mentor'}</span> • Project: <span className="text-slate-200 font-medium">{session?.project_title || 'Your Project'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700">
            <span className={`h-2.5 w-2.5 rounded-full ${mentorConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>{mentorConnected ? 'Mentor Online' : 'Connecting to Mentor...'}</span>
          </div>

          <button
            onClick={() => navigate('/student')}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition-colors"
          >
            Leave Room
          </button>
        </div>
      </header>

      {/* Main Student Presentation View (Strictly Clean: No AI Questions or Scores) */}
      <div className="flex-1 p-6 flex flex-col items-center justify-center max-w-6xl mx-auto w-full">
        
        {/* Main Video Stage */}
        <div className="w-full flex-1 bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden relative shadow-2xl flex flex-col min-h-[500px]">
          
          {/* Mentor Feed (Primary Large View) */}
          <div className="flex-1 relative bg-slate-950 flex items-center justify-center">
            <video
              ref={mentorVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-contain"
            />
            {!mentorConnected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-950/80 backdrop-blur-sm">
                <div className="h-16 w-16 rounded-full bg-slate-900 flex items-center justify-center text-slate-400 mb-3 border border-slate-800 animate-pulse">
                  <User className="w-8 h-8" />
                </div>
                <h3 className="text-base font-medium text-white">Connecting with Mentor</h3>
                <p className="text-xs text-slate-400 max-w-sm mt-1">
                  Your mentor will initiate discussions verbally. Please speak clearly into your microphone and share your slides or code when requested.
                </p>
              </div>
            )}
            <div className="absolute top-4 left-4 bg-slate-950/70 backdrop-blur-md px-3 py-1 rounded-md text-xs font-medium border border-slate-700/50 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Mentor: {session?.mentor_name || 'Evaluator'}
            </div>
          </div>

          {/* Student PiP Feed (Small Top-Right) */}
          <div className="absolute top-4 right-4 w-48 h-36 bg-slate-950 rounded-xl border border-slate-700/80 shadow-2xl overflow-hidden">
            <video
              ref={studentVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-1.5 left-2 bg-slate-950/80 px-2 py-0.5 rounded text-[10px] text-slate-300">
              You (Student)
            </div>
          </div>

          {/* Controls Bar */}
          <div className="h-16 bg-slate-950/90 border-t border-slate-800 px-6 flex items-center justify-center gap-4">
            <button
              onClick={toggleMic}
              className={`p-3 rounded-full transition-colors ${
                isMicOn ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
              }`}
              title={isMicOn ? 'Mute Microphone' : 'Unmute Microphone'}
            >
              {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            <button
              onClick={toggleCamera}
              className={`p-3 rounded-full transition-colors ${
                isCameraOn ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
              }`}
              title={isCameraOn ? 'Turn Off Camera' : 'Turn On Camera'}
            >
              {isCameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>

            <button
              onClick={toggleScreenShare}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-full transition-colors ${
                isSharingScreen ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title="Share Screen (Slides / Demo Code)"
            >
              <Monitor className="w-4 h-4" />
              <span className="text-xs font-medium">
                {isSharingScreen ? 'Stop Sharing' : 'Share Screen / Demo'}
              </span>
            </button>
          </div>
        </div>

        {/* Student Advice / Privacy Indicator */}
        <div className="mt-4 w-full bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Real-time presentation active. Listen to your mentor's verbal questions and explain your project implementation, architecture, and code.
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">Audio Stream Active</span>
        </div>

      </div>
    </div>
  );
};

export default StudentLiveReviewPage;
