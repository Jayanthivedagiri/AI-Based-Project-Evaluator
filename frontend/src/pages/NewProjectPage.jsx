import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectAPI, fileAPI, sessionAPI, analysisAPI } from '../api/services';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Mic,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  PlusCircle,
  X
} from 'lucide-react';

const DOMAINS = [
  "AI / Machine Learning",
  "Computer Vision",
  "Natural Language Processing (NLP)",
  "Data Science & Analytics",
  "IoT & Embedded Systems",
  "Cybersecurity",
  "Web Development & Cloud",
  "Mobile Applications",
  "Blockchain & Web3",
  "Software Engineering",
  "Other"
];

const NewProjectPage = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form states
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState(DOMAINS[0]);
  const [projectType, setProjectType] = useState('Team');
  const [mentorName, setMentorName] = useState('');
  const [sessionId, setSessionId] = useState('');

  // Student states
  const [studentName, setStudentName] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [department, setDepartment] = useState('Computer Science and Engineering');
  const [year, setYear] = useState('IV');
  const [section, setSection] = useState('A');
  const [studentEmail, setStudentEmail] = useState('');

  // File states
  const [pdfFile, setPdfFile] = useState(null);
  const [pptFile, setPptFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');

  useEffect(() => {
    const loadSessions = async () => {
      try {
        const res = await sessionAPI.list();
        setSessions(res.data);
        if (res.data.length > 0) setSessionId(res.data[0].id);
      } catch (err) {
        console.error(err);
      }
    };
    loadSessions();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !studentName.trim() || !registerNumber.trim()) {
      setError('Please fill all required project and student identification fields.');
      return;
    }

    setLoading(true);
    setUploadStatus('Creating project record...');
    try {
      // 1. Create Project
      const res = await projectAPI.create({
        title,
        domain,
        project_type: projectType,
        mentor_name: mentorName || 'Not Assigned',
        session_id: sessionId || null,
        student: {
          name: studentName,
          register_number: registerNumber,
          department,
          year,
          section,
          email: studentEmail || `${registerNumber.toLowerCase()}@student.edu`
        }
      });
      const projectId = res.data.id;

      // 2. Upload Files if present
      if (pdfFile) {
        setUploadStatus('Uploading & extracting PDF Report...');
        const formData = new FormData();
        formData.append('file', pdfFile);
        await fileAPI.uploadPdf(projectId, formData);
      }

      if (pptFile) {
        setUploadStatus('Uploading & extracting PPT Presentation...');
        const formData = new FormData();
        formData.append('file', pptFile);
        await fileAPI.uploadPpt(projectId, formData);
      }

      if (audioFile) {
        setUploadStatus('Uploading & transcribing presentation audio...');
        const formData = new FormData();
        formData.append('file', audioFile);
        await fileAPI.uploadAudio(projectId, formData);
      }

      // 3. Automatically run initial AI Analysis if files uploaded
      if (pdfFile || pptFile || audioFile) {
        setUploadStatus('Running AI analysis and extracting 20 structured fields...');
        await analysisAPI.runAnalysis(projectId);
      }

      navigate(`/evaluator/projects/${projectId}`);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to create project and upload files.');
      setLoading(false);
      setUploadStatus('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Create Student Project Review
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Register student details and upload project materials (Report PDF, Slides PPT, and Presentation Audio) for AI analysis.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Student Information */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
            1. Student Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Student Name(s) *
              </label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Arun Kumar & Priya M."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Register Number / Student ID *
              </label>
              <input
                type="text"
                required
                value={registerNumber}
                onChange={(e) => setRegisterNumber(e.target.value)}
                placeholder="e.g. 711221104012"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Computer Science and Engineering"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Year
                </label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="IV">IV (Final Year)</option>
                  <option value="III">III</option>
                  <option value="II">II</option>
                  <option value="I">I (PG/Masters)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="A"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Project Metadata */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
            2. Project Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. AI-Based Plant Disease Detection Using Deep Learning"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Technical Domain *
              </label>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500"
              >
                {DOMAINS.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Type
              </label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Individual">Individual Project</option>
                <option value="Team">Team Project (2–4 Students)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Guide / Mentor Name
              </label>
              <input
                type="text"
                value={mentorName}
                onChange={(e) => setMentorName(e.target.value)}
                placeholder="e.g. Dr. K. Senthil Kumar"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Review Session
              </label>
              <select
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">-- Select Session --</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.department})</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Multi-Input File Uploads */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Student Submission Materials
              </h2>
              <p className="text-xs text-slate-500">
                Upload student report, slide deck, or explanation recording for automatic extraction.
              </p>
            </div>
            <span className="text-[11px] font-medium text-slate-400">PDF • PPTX • MP3/WAV</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* PDF Uploader */}
            <div className={`p-4 rounded-xl border-2 border-dashed transition ${
              pdfFile ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-300 hover:border-blue-400 bg-slate-50/50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                  <FileText className="w-4 h-4 text-rose-500" />
                  <span>Project Report (PDF)</span>
                </span>
                {pdfFile && (
                  <button type="button" onClick={() => setPdfFile(null)} className="text-slate-400 hover:text-red-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {pdfFile ? (
                <div className="text-xs text-emerald-800 font-medium truncate">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 inline mr-1" />
                  {pdfFile.name}
                  <div className="text-[10px] text-slate-400 mt-1">{(pdfFile.size / 1024 / 1024).toFixed(2)} MB</div>
                </div>
              ) : (
                <label className="block text-center py-4 cursor-pointer">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs font-semibold text-blue-600 hover:underline">Choose PDF file</span>
                  <p className="text-[10px] text-slate-400 mt-1">Project report document</p>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setPdfFile(e.target.files[0])}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* PPT Uploader */}
            <div className={`p-4 rounded-xl border-2 border-dashed transition ${
              pptFile ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-300 hover:border-blue-400 bg-slate-50/50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-amber-500" />
                  <span>Presentation (PPT/PPTX)</span>
                </span>
                {pptFile && (
                  <button type="button" onClick={() => setPptFile(null)} className="text-slate-400 hover:text-red-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {pptFile ? (
                <div className="text-xs text-emerald-800 font-medium truncate">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 inline mr-1" />
                  {pptFile.name}
                  <div className="text-[10px] text-slate-400 mt-1">{(pptFile.size / 1024 / 1024).toFixed(2)} MB</div>
                </div>
              ) : (
                <label className="block text-center py-4 cursor-pointer">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs font-semibold text-blue-600 hover:underline">Choose PPT/PPTX</span>
                  <p className="text-[10px] text-slate-400 mt-1">Slide presentation deck</p>
                  <input
                    type="file"
                    accept=".ppt,.pptx"
                    onChange={(e) => setPptFile(e.target.files[0])}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Audio Uploader */}
            <div className={`p-4 rounded-xl border-2 border-dashed transition ${
              audioFile ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-300 hover:border-blue-400 bg-slate-50/50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                  <Mic className="w-4 h-4 text-blue-500" />
                  <span>Explanation Audio</span>
                </span>
                {audioFile && (
                  <button type="button" onClick={() => setAudioFile(null)} className="text-slate-400 hover:text-red-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {audioFile ? (
                <div className="text-xs text-emerald-800 font-medium truncate">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 inline mr-1" />
                  {audioFile.name}
                  <div className="text-[10px] text-slate-400 mt-1">{(audioFile.size / 1024 / 1024).toFixed(2)} MB</div>
                </div>
              ) : (
                <label className="block text-center py-4 cursor-pointer">
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs font-semibold text-blue-600 hover:underline">Choose Audio file</span>
                  <p className="text-[10px] text-slate-400 mt-1">MP3, WAV, or M4A recording</p>
                  <input
                    type="file"
                    accept=".mp3,.wav,.m4a,.webm,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/webm"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f && f.size > 50 * 1024 * 1024) {
                        alert("Audio file must be 50 MB or smaller.");
                        e.target.value = '';
                        return;
                      }
                      setAudioFile(f || null);
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="p-3 bg-blue-50 rounded-lg text-xs text-blue-800 border border-blue-200">
            <span className="font-semibold">Note for Evaluator:</span> You can create the project now even without files, or attach all materials at once. The AI pipeline will automatically extract text, synthesize transcripts, and generate review questions upon creation.
          </div>
        </div>

        {uploadStatus && (
          <div className="p-3 bg-slate-900 text-white rounded-xl text-xs flex items-center space-x-3">
            <Loader2 className="w-4 h-4 animate-spin text-blue-400 flex-shrink-0" />
            <span>{uploadStatus}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/evaluator/dashboard')}
            className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-semibold transition text-center min-h-[42px]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50 min-h-[42px]"
          >
            <span>{loading ? 'Processing Project...' : 'Create Project & Analyze'}</span>
            <ArrowRight className="w-4 h-4 flex-shrink-0" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default NewProjectPage;
