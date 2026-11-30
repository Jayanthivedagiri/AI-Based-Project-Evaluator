import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { projectAPI, fileAPI, analysisAPI } from '../api/services';
import VoiceRecorder from '../components/common/VoiceRecorder';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Mic,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  FolderGit2,
  Sparkles,
  Info,
  Languages,
  Check,
  Music,
  X,
  Volume2,
  Play,
  Pause,
  Trash2
} from 'lucide-react';

const SUPPORTED_LANGUAGES = [
  "Auto Detect",
  "English",
  "Tamil (தமிழ்)",
  "Tanglish (Tamil-English Mixed)",
  "Hindi (हिंदी)",
  "Hinglish (Hindi-English Mixed)",
  "Telugu (తెలుగు)",
  "Malayalam (മലയാളം)",
  "Kannada (ಕನ್ನಡ)",
  "Mixed / Code-Mixed"
];

const UploadPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedProjectId = searchParams.get('projectId') || '';

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(preselectedProjectId);
  const [loadingProjects, setLoadingProjects] = useState(true);

  // Files
  const [pdfFile, setPdfFile] = useState(null);
  const [pptFile, setPptFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState("Auto Detect");

  // Status
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [audioDragOver, setAudioDragOver] = useState(false);

  // Uploaded Recordings list state
  const [recordings, setRecordings] = useState([]);
  const [loadingRecordings, setLoadingRecordings] = useState(false);
  const [uploadingAudioOnly, setUploadingAudioOnly] = useState(false);
  const [audioUploadSuccess, setAudioUploadSuccess] = useState('');
  const [playingAudioId, setPlayingAudioId] = useState(null);

  const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.webm'];
  const ALLOWED_AUDIO_MIMES = [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/wave',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/webm',
    'audio/ogg',
    'audio/aac'
  ];

  const validateAndSetAudioFile = (file) => {
    if (!file) return;
    setError('');

    // Check file size (50 MB limit)
    const MAX_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setError('Audio file must be 50 MB or smaller.');
      return;
    }

    // Check extension and MIME type
    const ext = file.name ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';
    const hasValidExt = ALLOWED_AUDIO_EXTENSIONS.includes(ext);
    const hasValidMime = file.type && ALLOWED_AUDIO_MIMES.includes(file.type.toLowerCase());

    if (!hasValidExt && !hasValidMime) {
      setError('Please select a valid audio recording (.mp3, .wav, .m4a, or .webm).');
      return;
    }

    setAudioFile(file);
  };

  const getAudioTypeLabel = (file) => {
    if (!file || !file.name) return 'Audio';
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (ext === '.mp3') return 'MP3';
    if (ext === '.wav') return 'WAV';
    if (ext === '.m4a') return 'M4A';
    if (ext === '.webm') return 'WebM';
    return ext.replace('.', '').toUpperCase() || 'Audio';
  };

  const loadRecordings = async (projectId) => {
    const pId = projectId || selectedProjectId;
    if (!pId) return;
    setLoadingRecordings(true);
    try {
      const res = await fileAPI.getRecordings(pId);
      setRecordings(res.data || []);
    } catch (err) {
      console.error('Failed to load project recordings', err);
    } finally {
      setLoadingRecordings(false);
    }
  };

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await projectAPI.list();
        setProjects(res.data);
        if (!selectedProjectId && res.data.length > 0) {
          const firstId = res.data[0].id;
          setSelectedProjectId(firstId);
          loadRecordings(firstId);
        } else if (selectedProjectId) {
          loadRecordings(selectedProjectId);
        }
      } catch (err) {
        console.error('Failed to load projects', err);
      } finally {
        setLoadingProjects(false);
      }
    };
    fetchProjects();
  }, [selectedProjectId]);

  const [audioRelevanceResult, setAudioRelevanceResult] = useState(null);

  const handleUploadAudioOnly = async (fileToUpload) => {
    const file = fileToUpload || audioFile;
    if (!file) {
      setError('Please choose or record an audio file first.');
      return;
    }
    if (!selectedProjectId) {
      setError('Please select a student project first.');
      return;
    }

    setUploadingAudioOnly(true);
    setError('');
    setAudioUploadSuccess('');
    setAudioRelevanceResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('language', selectedLanguage);
      formData.append('review_mode', 'ASYNCHRONOUS');

      const res = await fileAPI.uploadAudio(selectedProjectId, formData);
      const rel = res.data?.relevance;
      setAudioRelevanceResult(rel);

      if (rel) {
        if (rel.is_relevant === true) {
          setAudioUploadSuccess(res.data?.analysis_triggered 
            ? 'Audio matches this project. Project analysis completed and evaluation questions generated.'
            : 'Audio matches this project.');
        } else if (rel.is_relevant === false) {
          setError(rel.reason || 'Audio appears unrelated to this project. Questions were not generated. Please record the correct project explanation.');
        } else {
          setError(rel.reason || 'Project relevance could not be determined confidently. Please record a clearer explanation.');
        }
      } else {
        setAudioUploadSuccess('Audio uploaded successfully.');
      }

      setAudioFile(null);

      // Immediately refresh recordings list
      await loadRecordings(selectedProjectId);
    } catch (err) {
      console.error('Failed to upload audio', err);
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Audio upload failed. Server could not save the recording.');
    } finally {
      setUploadingAudioOnly(false);
    }
  };

  const handleLiveRecordingComplete = async (file) => {
    if (!file) {
      setAudioFile(null);
      return;
    }
    setAudioFile(file);
    // If project is selected, upload immediately
    if (selectedProjectId) {
      await handleUploadAudioOnly(file);
    }
  };

  const handleUploadAndAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!selectedProjectId) {
      setError('Please select a project to attach files to.');
      return;
    }

    if (!pdfFile && !pptFile && !audioFile) {
      setError('Please select at least one document (PDF, PPT/PPTX) or presentation audio recording.');
      return;
    }

    setUploading(true);
    try {
      if (pdfFile) {
        setStatusMessage('Uploading and extracting PDF text (Report/Synopsis)...');
        const pdfData = new FormData();
        pdfData.append('file', pdfFile);
        await fileAPI.uploadPdf(selectedProjectId, pdfData);
      }

      if (pptFile) {
        setStatusMessage('Uploading and parsing PPT/PPTX slides...');
        const pptData = new FormData();
        pptData.append('file', pptFile);
        await fileAPI.uploadPpt(selectedProjectId, pptData);
      }

      if (audioFile) {
        setStatusMessage(`Transcribing audio (${selectedLanguage}) using speech-to-text...`);
        const audioData = new FormData();
        audioData.append('file', audioFile);
        audioData.append('language', selectedLanguage);
        await fileAPI.uploadAudio(selectedProjectId, audioData);
      }

      setStatusMessage('Extracting 20 technical fields, missing areas & evaluation questions...');
      await analysisAPI.runAnalysis(selectedProjectId);

      setSuccess(true);
      setStatusMessage('Materials uploaded and AI analysis successfully synthesized!');
      setTimeout(() => {
        navigate(`/evaluator/projects/${selectedProjectId}`);
      }, 1200);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to process files or execute AI extraction.');
    } finally {
      setUploading(false);
    }
  };

  const selectedProjectObj = projects.find(p => p.id === selectedProjectId);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Upload Project Materials & Presentation Voice
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Upload student project reports, PPT slides, or record presentation voice for automated multilingual speech-to-text and AI extraction.
        </p>
      </div>

      {/* Multilingual Voice Innovation Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-5 text-white shadow-md space-y-3">
        <div className="flex items-center space-x-2 text-blue-400 font-bold text-xs uppercase tracking-wider">
          <Languages className="w-4 h-4 text-blue-300" />
          <span>Core Innovation: Multilingual Voice-Based Project Understanding</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
          Students can verbally explain their projects in <strong>English</strong>, <strong>Tamil</strong>, <strong>Tanglish</strong> (code-mixed Tamil-English), or <strong>Hindi</strong>. The system transcribes the speech into text and fuses oral defense claims with written PDF/PPT reports.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span>{statusMessage} Redirecting to project analysis...</span>
        </div>
      )}

      <form onSubmit={handleUploadAndAnalyze} className="space-y-6">
        {/* Project Selector Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
            <FolderGit2 className="w-4 h-4 text-blue-600" />
            <span>Target Student Project</span>
          </div>

          {loadingProjects ? (
            <div className="flex items-center space-x-2 text-xs text-slate-500 py-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>Loading projects...</span>
            </div>
          ) : projects.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">
              No projects found. Please create a project record first.
            </div>
          ) : (
            <div className="space-y-2">
              <select
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  loadRecordings(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title} — {p.student?.name} ({p.student?.register_number}) [{p.domain}]
                  </option>
                ))}
              </select>

              {selectedProjectObj && (
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-600 flex flex-wrap gap-x-6 gap-y-1">
                  <div><span className="font-semibold text-slate-700">Domain:</span> {selectedProjectObj.domain}</div>
                  <div><span className="font-semibold text-slate-700">Student:</span> {selectedProjectObj.student?.name}</div>
                  <div><span className="font-semibold text-slate-700">Register No:</span> {selectedProjectObj.student?.register_number}</div>
                  <div><span className="font-semibold text-slate-700">Department:</span> {selectedProjectObj.student?.department}</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Written Materials: PDF and PPT */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* PDF Report */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center space-x-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                <FileText className="w-4 h-4 text-rose-600" />
                <span>Project Report / PDF</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Final project report, synopsis, or documentation (.pdf).
              </p>
            </div>

            <label className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[140px] ${
              pdfFile ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-300 hover:border-blue-400 bg-slate-50 hover:bg-white'
            }`}>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => setPdfFile(e.target.files[0] || null)}
              />
              {pdfFile ? (
                <div className="space-y-1 text-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                  <p className="text-xs font-semibold text-emerald-900 truncate max-w-[200px]">{pdfFile.name}</p>
                  <p className="text-[10px] text-emerald-700">{(pdfFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              ) : (
                <div className="space-y-1 text-center">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-xs font-medium text-slate-700">Choose PDF Document</p>
                  <p className="text-[10px] text-slate-400">Up to 25 MB</p>
                </div>
              )}
            </label>
          </div>

          {/* PPT Slides */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center space-x-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
                <FileSpreadsheet className="w-4 h-4 text-amber-600" />
                <span>Presentation Slides</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Slide deck (.ppt, .pptx) for slide-level architecture and claims.
              </p>
            </div>

            <label className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[140px] ${
              pptFile ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-300 hover:border-blue-400 bg-slate-50 hover:bg-white'
            }`}>
              <input
                type="file"
                accept=".ppt,.pptx"
                className="hidden"
                onChange={(e) => setPptFile(e.target.files[0] || null)}
              />
              {pptFile ? (
                <div className="space-y-1 text-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                  <p className="text-xs font-semibold text-emerald-900 truncate max-w-[200px]">{pptFile.name}</p>
                  <p className="text-[10px] text-emerald-700">{(pptFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              ) : (
                <div className="space-y-1 text-center">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-xs font-medium text-slate-700">Choose Presentation</p>
                  <p className="text-[10px] text-slate-400">PPT or PPTX up to 30 MB</p>
                </div>
              )}
            </label>
          </div>
        </div>

        {/* Multilingual Voice Recording & Audio File Section */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2">
              <Mic className="w-5 h-5 text-purple-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Student Presentation Audio / Voice</h3>
                <p className="text-xs text-slate-500">Record live oral defense or upload recorded student audio</p>
              </div>
            </div>

            {/* Language Selector Dropdown */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center space-x-1.5">
                <Languages className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">Spoken Language:</label>
              </div>
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-800 focus:ring-2 focus:ring-purple-500 focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang, idx) => (
                  <option key={idx} value={lang}>{lang}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Live Browser Audio Recorder */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
              <div className="mb-3">
                <span className="text-xs font-bold text-slate-700 block">Option A: Live Voice Recording</span>
                <span className="text-[11px] text-slate-500">Record student presentation directly via microphone</span>
              </div>
              <VoiceRecorder
                onRecordingComplete={handleLiveRecordingComplete}
                selectedLanguage={selectedLanguage}
              />
            </div>

            {/* Upload Pre-recorded Audio File */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
              <div className="mb-3">
                <span className="text-xs font-bold text-slate-700 block">Option B: Upload Audio File</span>
                <span className="text-[11px] text-slate-500">MP3, WAV, M4A or WebM recording up to 50 MB</span>
              </div>

              {audioFile ? (
                <div className="border border-emerald-300 bg-emerald-50/60 rounded-xl p-4 flex flex-col justify-between min-h-[140px]">
                  <div className="flex items-start space-x-3">
                    <div className="p-2 bg-emerald-100 rounded-lg text-emerald-700 flex-shrink-0">
                      <Music className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">Selected Audio</span>
                      <p className="text-xs font-bold text-slate-900 truncate mt-0.5">{audioFile.name}</p>
                      <div className="flex items-center space-x-3 text-[11px] text-slate-600 mt-1">
                        <span>Type: <strong className="text-slate-800 font-semibold">{getAudioTypeLabel(audioFile)}</strong></span>
                        <span>•</span>
                        <span>Size: <strong className="text-slate-800 font-semibold">{(audioFile.size / 1024 / 1024).toFixed(2)} MB</strong></span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/60 mt-3">
                    <button
                      type="button"
                      disabled={uploadingAudioOnly}
                      onClick={() => handleUploadAudioOnly(audioFile)}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg shadow-xs transition flex items-center space-x-1.5 disabled:opacity-50"
                    >
                      {uploadingAudioOnly ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading Audio...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Audio Now</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudioFile(null)}
                      className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md transition flex items-center space-x-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setAudioDragOver(true);
                  }}
                  onDragLeave={() => setAudioDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setAudioDragOver(false);
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      validateAndSetAudioFile(e.dataTransfer.files[0]);
                    }
                  }}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[140px] bg-white ${
                    audioDragOver
                      ? 'border-purple-500 bg-purple-50/50 scale-[0.99]'
                      : 'border-slate-300 hover:border-purple-400'
                  }`}
                >
                  <input
                    type="file"
                    accept=".mp3,.wav,.m4a,.webm,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/webm"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        validateAndSetAudioFile(e.target.files[0]);
                      }
                      e.target.value = '';
                    }}
                  />
                  <div className="space-y-1 text-center">
                    <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                    <p className="text-xs font-semibold text-slate-800">Choose Audio File</p>
                    <p className="text-[11px] text-slate-500">MP3, WAV, M4A or WebM</p>
                    <p className="text-[10px] text-slate-400">Max size: 50 MB</p>
                  </div>
                </label>
              )}
            </div>
          </div>

          {/* Audio Upload Feedback Banner */}
          {audioUploadSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{audioUploadSuccess}</span>
            </div>
          )}

          {/* UPLOADED AUDIO RECORDINGS LIST */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Volume2 className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Uploaded Audio Recordings ({recordings.length})
                </h4>
              </div>
              {selectedProjectId && (
                <button
                  type="button"
                  onClick={() => loadRecordings(selectedProjectId)}
                  disabled={loadingRecordings}
                  className="text-[11px] font-semibold text-purple-600 hover:text-purple-800 hover:underline flex items-center space-x-1"
                >
                  {loadingRecordings && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                  <span>Refresh List</span>
                </button>
              )}
            </div>

            {loadingRecordings ? (
              <div className="flex items-center justify-center p-6 text-xs text-slate-500 space-x-2">
                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                <span>Loading audio recordings...</span>
              </div>
            ) : recordings.length === 0 ? (
              <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                <Volume2 className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                <p className="text-xs text-slate-500 font-medium">No audio recordings uploaded yet.</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Use Option A to record live or Option B to upload an audio file.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recordings.map((rec) => {
                  const sizeMB = rec.file_size ? (rec.file_size / 1024 / 1024).toFixed(2) + ' MB' : 'Audio file';
                  const dateStr = rec.created_at ? new Date(rec.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Recent';
                  const isPlaying = playingAudioId === rec.id;

                  return (
                    <div
                      key={rec.id}
                      className="p-3.5 bg-purple-50/40 hover:bg-purple-50/70 border border-purple-100 rounded-xl transition flex flex-col space-y-2.5 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span className="text-base flex-shrink-0">🎵</span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">
                              {rec.filename || rec.original_filename || 'audio_recording'}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                              <span>Size: <strong className="text-slate-700 font-medium">{sizeMB}</strong></span>
                                <span>•</span>
                                <span>Status: <strong className="text-emerald-700 font-semibold">{rec.status || 'Uploaded'}</strong></span>
                                <span>•</span>
                                <span>Date: <strong className="text-slate-700 font-medium">{dateStr}</strong></span>
                                {rec.language && (
                                  <>
                                    <span>•</span>
                                    <span className="text-purple-700 font-medium">{rec.language}</span>
                                  </>
                                )}
                              </div>

                              {/* Audio Relevance Validation Pill */}
                              {rec.relevance && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  {rec.relevance.is_relevant === true ? (
                                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Relevant ({(rec.relevance.confidence * 100).toFixed(0)}% Match)</span>
                                    </span>
                                  ) : rec.relevance.is_relevant === false ? (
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

                                  {rec.relevance.matched_topics?.length > 0 && (
                                    <span className="text-[10px] text-slate-500">
                                      Matched: {rec.relevance.matched_topics.slice(0, 3).join(', ')}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                        <div className="flex items-center space-x-2 flex-shrink-0 self-end sm:self-center">
                          {rec.file_url && (
                            <button
                              type="button"
                              onClick={() => setPlayingAudioId(isPlaying ? null : rec.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-purple-700 hover:text-purple-900 bg-white hover:bg-purple-100 border border-purple-200 rounded-lg transition flex items-center space-x-1"
                            >
                              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                              <span>{isPlaying ? 'Pause' : 'Play'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/evaluator/projects/${selectedProjectId}?tab=review`)}
                            className="px-2.5 py-1 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition flex items-center space-x-1"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                            <span>Analyze</span>
                          </button>
                        </div>
                      </div>

                      {/* Embedded Audio Player if Play clicked */}
                      {isPlaying && rec.file_url && (
                        <div className="pt-2 border-t border-purple-100/80">
                          <audio
                            src={`http://localhost:8000${rec.file_url}`}
                            controls
                            autoPlay
                            className="w-full h-8"
                          />
                        </div>
                      )}

                      {/* Relevance Reason if available */}
                      {rec.relevance?.reason && (
                        <div className={`p-2 rounded text-[11px] leading-relaxed border ${
                          rec.relevance.is_relevant === true
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : rec.relevance.is_relevant === false
                            ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                            : 'bg-amber-50/70 border-amber-200 text-amber-900'
                        }`}>
                          <span className="font-semibold">Relevance Assessment: </span>
                          <span>{rec.relevance.reason}</span>
                        </div>
                      )}

                      {/* Transcript snippet if available */}
                      {rec.transcript_text && (
                        <div className="p-2 bg-white rounded border border-purple-100/60 text-[11px] text-slate-600 italic line-clamp-2">
                          "{rec.transcript_text}"
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={() => navigate('/evaluator/projects')}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition text-center min-h-[42px]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={uploading}
            className="w-full sm:w-auto flex items-center justify-center space-x-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md transition disabled:opacity-50 min-h-[42px]"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                <span className="truncate">{statusMessage || 'Processing Files...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 flex-shrink-0" />
                <span>Upload & Extract AI Analysis</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default UploadPage;
