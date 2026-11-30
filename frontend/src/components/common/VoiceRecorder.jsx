import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, Pause, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

const VoiceRecorder = ({ onRecordingComplete, selectedLanguage = 'Auto Detect' }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioElementRef = useRef(null);
  const recordingTimeRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setError('');
    audioChunksRef.current = [];
    recordingTimeRef.current = 0;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg'
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const mime = mediaRecorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);

        // Convert Blob to File object for FormData upload
        const extension = mime.includes('webm') ? 'webm' : 'ogg';
        const recordedFile = new File([blob], `live_presentation_${Date.now()}.${extension}`, {
          type: mime
        });
        if (onRecordingComplete) {
          onRecordingComplete(recordedFile, recordingTimeRef.current);
        }

        // Stop all audio tracks to release microphone
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start(200);
      setIsRecording(true);
      setIsPaused(false);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          recordingTimeRef.current = prev + 1;
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      console.error('Microphone access denied or unavailable', err);
      setError('Microphone access denied. Please allow microphone permissions in your browser.');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          recordingTimeRef.current = prev + 1;
          return prev + 1;
        });
      }, 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const togglePlayback = () => {
    if (!audioElementRef.current) return;
    if (isPlaying) {
      audioElementRef.current.pause();
      setIsPlaying(false);
    } else {
      audioElementRef.current.play();
      setIsPlaying(true);
    }
  };

  const deleteRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setIsPlaying(false);
    setIsPaused(false);
    setRecordingTime(0);
    recordingTimeRef.current = 0;
    if (onRecordingComplete) {
      onRecordingComplete(null, 0);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-sm">
      {error && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Recording Status & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className={`w-3.5 h-3.5 rounded-full flex-shrink-0 ${isRecording ? 'bg-red-600 animate-ping' : 'bg-slate-300'}`} />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-800 truncate">
              {isRecording ? 'Recording Live Presentation...' : audioBlob ? 'Recording Ready' : 'Ready to Record'}
            </div>
            <div className="text-[11px] text-slate-500 font-mono truncate">
              Duration: {formatTime(recordingTime)} • <span className="font-semibold text-purple-700">{selectedLanguage}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition min-h-[38px]"
            >
              <Mic className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{audioBlob ? 'Re-record' : 'Start Recording'}</span>
            </button>
          ) : (
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={isPaused ? resumeRecording : pauseRecording}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold shadow-sm transition min-h-[38px]"
              >
                {isPaused ? <Play className="w-3.5 h-3.5 flex-shrink-0" /> : <Pause className="w-3.5 h-3.5 flex-shrink-0" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={stopRecording}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shadow-sm transition animate-pulse min-h-[38px]"
              >
                <Square className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Stop</span>
              </button>
            </div>
          )}

          {audioUrl && !isRecording && (
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={togglePlayback}
                className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition min-h-[38px]"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 flex-shrink-0" /> : <Play className="w-3.5 h-3.5 flex-shrink-0" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={deleteRecording}
                title="Delete recording"
                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition min-h-[38px] flex items-center justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {audioUrl && (
        <div className="pt-2 border-t border-slate-100">
          <audio
            ref={audioElementRef}
            src={audioUrl}
            onEnded={() => setIsPlaying(false)}
            className="w-full h-8"
            controls
          />
        </div>
      )}
    </div>
  );
};

export default VoiceRecorder;
