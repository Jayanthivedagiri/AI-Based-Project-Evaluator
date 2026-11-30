import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { fileAPI, analysisAPI } from '../api/services';
import {
  FileText,
  FileSpreadsheet,
  Mic,
  Trash2,
  Clock,
  Globe,
  CheckCircle2,
  FileCode,
  Loader2
} from 'lucide-react';

const MaterialsPage = () => {
  const { id } = useParams();
  const [files, setFiles] = useState([]);
  const [transcripts, setTranscripts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFileText, setActiveFileText] = useState(null);

  const loadMaterials = async () => {
    try {
      const [fRes, tRes] = await Promise.all([
        fileAPI.getFiles(id),
        analysisAPI.getTranscripts(id)
      ]);
      setFiles(fRes.data);
      setTranscripts(tRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, [id]);

  const handleDelete = async (fileId) => {
    if (!window.confirm("Remove this attached material?")) return;
    try {
      await fileAPI.deleteFile(id, fileId);
      await loadMaterials();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Uploaded Materials List */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">Submitted Files & Extraction Status</h2>

        {files.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No documents or audio recordings attached yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {files.map((file) => {
              const Icon = file.file_type === 'pdf' ? FileText : file.file_type === 'ppt' ? FileSpreadsheet : Mic;
              return (
                <div key={file.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                        <Icon className="w-4 h-4 text-blue-600" />
                      </div>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-700">
                        {file.file_type}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDelete(file.id)}
                      className="text-slate-400 hover:text-red-500 transition"
                      title="Remove file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-xs font-semibold text-slate-900 truncate" title={file.original_filename}>
                    {file.original_filename}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                    <span>{(file.file_size / 1024 / 1024).toFixed(2)} MB</span>
                    <span className="text-emerald-700 font-semibold">{file.processing_status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Audio Presentation Transcript & Timestamps */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <Mic className="w-4 h-4 text-purple-600 flex-shrink-0" />
            <h2 className="text-base font-bold text-slate-900">Student Presentation Audio Transcript</h2>
          </div>
          {transcripts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-500">
              <span className="flex items-center space-x-1 bg-slate-100 px-2 py-0.5 rounded">
                <Globe className="w-3.5 h-3.5 text-blue-500" />
                <span>{transcripts[0]?.language || 'English'}</span>
              </span>
              <span className="flex items-center space-x-1 bg-slate-100 px-2 py-0.5 rounded">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Confidence: {Math.round((transcripts[0]?.confidence || 0.95) * 100)}%</span>
              </span>
            </div>
          )}
        </div>

        {transcripts.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No audio recording uploaded or processed yet.</p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="font-bold text-xs text-slate-700 uppercase tracking-wider">Acoustic Timeline</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {transcripts[0]?.timestamps?.map((seg, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex flex-col sm:flex-row items-start gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-mono font-bold text-[11px] whitespace-nowrap flex-shrink-0">
                      {seg.start} - {seg.end}
                    </span>
                    <p className="text-slate-700 leading-relaxed break-words-safe">{seg.text}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-blue-50 rounded-lg border border-blue-100 text-xs text-blue-900">
              <span className="font-bold">Evaluator Note:</span> This transcript is continuously cross-referenced with the student's written project report in the Consistency Checker tab to flag potential numerical disparities.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MaterialsPage;
