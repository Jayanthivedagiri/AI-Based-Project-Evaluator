import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { projectAPI, notesAPI } from '../api/services';
import MermaidViewer from '../components/common/MermaidViewer';
import {
  Presentation,
  FileText,
  Sparkles,
  Download,
  Edit2,
  Save,
  RefreshCw,
  Loader2,
  CheckCircle2,
  HelpCircle,
  Layers,
  ArrowRight
} from 'lucide-react';

const PresentationNotesPage = () => {
  const { id } = useParams();
  const [projectId, setProjectId] = useState(id);
  const [project, setProject] = useState(null);
  const [notesData, setNotesData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('notes'); // 'notes' or 'diagrams' or 'summary'
  const [editingSlide, setEditingSlide] = useState(null);
  const [editedNotes, setEditedNotes] = useState([]);
  const [savingNotes, setSavingNotes] = useState(false);

  const loadData = async () => {
    try {
      let activeId = id;
      if (!activeId) {
        const listRes = await projectAPI.list();
        if (listRes.data && listRes.data.length > 0) {
          activeId = listRes.data[0].id;
          setProjectId(activeId);
        }
      }
      if (!activeId) {
        setLoading(false);
        return;
      }

      const [pRes, nRes] = await Promise.all([
        projectAPI.get(activeId),
        notesAPI.get(activeId)
      ]);
      setProject(pRes.data);
      if (nRes.data?.has_notes) {
        setNotesData(nRes.data);
        setEditedNotes(nRes.data.slide_notes || []);
      }
    } catch (err) {
      console.error('Failed to load notes data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleGenerate = async () => {
    if (!projectId) return;
    setGenerating(true);
    try {
      const res = await notesAPI.generate(projectId);
      setNotesData(res.data);
      setEditedNotes(res.data.slide_notes || []);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.detail || 'Failed to generate presentation notes.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!projectId) return;
    setSavingNotes(true);
    try {
      await notesAPI.update(projectId, {
        notes: editedNotes,
        executive_summary: notesData?.executive_summary
      });
      alert('Presentation notes saved successfully.');
    } catch (err) {
      console.error(err);
      alert('Failed to save notes changes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!notesData) return;
    let md = `# Presentation Notes: ${project?.title || 'Project'}\n\n`;
    md += `## Executive Summary\n${notesData.executive_summary}\n\n`;
    md += `## Slide-by-Slide Defense Notes\n\n`;
    (notesData.slide_notes || []).forEach(s => {
      md += `### Slide ${s.slide_number}: ${s.slide_title}\n`;
      md += `**Summary:** ${s.summary}\n\n`;
      md += `**Key Points:**\n`;
      (s.key_points || []).forEach(p => md += `- ${p}\n`);
      md += `\n**Technical Terms:** ${(s.technical_terms || []).join(', ')}\n\n`;
      if (s.evaluator_questions) {
        md += `**Evaluator Question:** ${s.evaluator_questions}\n\n`;
      }
      md += `---\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${(project?.title || 'project').replace(/\s+/g, '_')}_notes.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider mb-1">
            <Presentation className="w-4 h-4" />
            <span>Module 4: Automated Notes & Diagram Synthesizer</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Presentation Notes & Architecture Diagrams
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Parses uploaded PowerPoint (.ppt/.pptx) slides to extract key concepts, generate structured lecture notes, and render verifiable Mermaid system diagrams.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          {notesData && (
            <button
              onClick={handleDownloadMarkdown}
              className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold border border-slate-300 transition"
            >
              <Download className="w-4 h-4" />
              <span>Download Notes</span>
            </button>
          )}

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex items-center justify-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Parsing Slides...' : (notesData ? 'Re-Generate from PPT' : 'Generate Notes & Diagrams')}</span>
          </button>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex border-b border-slate-200 space-x-4">
        <button
          onClick={() => setActiveTab('notes')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'notes' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Slide-by-Slide Notes ({editedNotes.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('diagrams')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'diagrams' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Mermaid Architecture Diagrams ({notesData?.diagrams?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('summary')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'summary' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Executive Summary</span>
        </button>
      </div>

      {/* Tab 1: Slide Notes */}
      {activeTab === 'notes' && (
        <div className="space-y-4">
          {!notesData ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 space-y-3">
              <Presentation className="w-10 h-10 text-slate-400 mx-auto" />
              <h3 className="text-base font-bold text-slate-700">No PPT Notes Generated Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Upload your presentation slides (.pptx) and click "Generate Notes & Diagrams" to extract structured defense notes.
              </p>
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold"
              >
                {generating ? 'Processing...' : 'Generate Now'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {editedNotes.map((slide, idx) => (
                <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center space-x-2.5">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-bold text-xs border border-indigo-200">
                        Slide {slide.slide_number}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm">{slide.slide_title}</h3>
                    </div>
                    {slide.technical_terms?.length > 0 && (
                      <div className="hidden sm:flex flex-wrap gap-1">
                        {slide.technical_terms.map((t, ti) => (
                          <span key={ti} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {slide.summary}
                  </p>

                  {/* Bullet points */}
                  {slide.key_points?.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Key Concepts Discussed:</span>
                      <ul className="list-disc list-inside text-xs text-slate-700 space-y-1 pl-1">
                        {slide.key_points.map((p, pi) => (
                          <li key={pi}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Pertinent Evaluator Question */}
                  {slide.evaluator_questions && (
                    <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs flex items-start space-x-2 text-indigo-900">
                      <HelpCircle className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Recommended Evaluator Probe: </span>
                        <span>{slide.evaluator_questions}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Mermaid Diagrams */}
      {activeTab === 'diagrams' && (
        <div className="space-y-6">
          {!notesData || !notesData.diagrams?.length ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-slate-300">
              <p className="text-xs text-slate-500">No diagrams synthesized yet. Click "Generate Notes & Diagrams" above.</p>
            </div>
          ) : (
            notesData.diagrams.map((d, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{d.title}</h3>
                    <p className="text-xs text-slate-500">{d.description}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-100 text-purple-800 font-bold uppercase">
                    {d.type}
                  </span>
                </div>

                <MermaidViewer chartCode={d.mermaid_code} id={`diag_${idx}`} />
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Executive Summary */}
      {activeTab === 'summary' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-base border-b border-slate-100 pb-3">
            Presentation-Wide Executive Summary
          </h3>
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 p-4 rounded-xl border border-slate-100">
            {notesData?.executive_summary || 'No executive summary generated yet.'}
          </div>
        </div>
      )}
    </div>
  );
};

export default PresentationNotesPage;
