import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { projectAPI, journalAPI } from '../api/services';
import { useAuth } from '../context/AuthContext';
import {
  BookOpen,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Search,
  Filter,
  DollarSign,
  Loader2,
  HelpCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Columns,
  Table as TableIcon,
  LayoutGrid,
  Check,
  X,
  Calendar,
  Layers,
  FileText,
  Info
} from 'lucide-react';

const JournalRecommendationPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [projectId, setProjectId] = useState(id);
  const [project, setProject] = useState(null);

  // 1. Student Paper Form State
  const [paperTitle, setPaperTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [keywords, setKeywords] = useState('');
  const [researchDomain, setResearchDomain] = useState('Artificial Intelligence & Machine Learning');
  const [publicationType, setPublicationType] = useState('Refereed Journal');

  // Recommendations & Shortlist State
  const [recommendations, setRecommendations] = useState([]);
  const [shortlistedNames, setShortlistedNames] = useState([]);
  const [shortlistedJournals, setShortlistedJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recommending, setRecommending] = useState(false);
  const [savingShortlist, setSavingShortlist] = useState({});

  // View & Filter States
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'shortlist'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDomain, setFilterDomain] = useState('All');
  const [filterPublisher, setFilterPublisher] = useState('All');
  const [filterIndexing, setFilterIndexing] = useState('All');
  const [filterPubType, setFilterPubType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Compare Mode State
  const [compareList, setCompareList] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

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

      const [pRes, jRes] = await Promise.all([
        projectAPI.get(activeId),
        journalAPI.getSaved(activeId)
      ]);

      const proj = pRes.data;
      setProject(proj);

      if (jRes.data?.has_recommendations) {
        setRecommendations(jRes.data.recommendations || []);
        setShortlistedNames(jRes.data.shortlisted_journal_names || []);
        setShortlistedJournals(jRes.data.shortlisted_journals || []);
        const inp = jRes.data.input_paper || {};
        setPaperTitle(inp.title || proj.title || '');
        setAbstract(inp.abstract || proj.objective || '');
        setKeywords((inp.keywords || []).join(', ') || (proj.technologies || []).join(', '));
        setResearchDomain(inp.domain || proj.domain || 'Artificial Intelligence & Machine Learning');
        setPublicationType(inp.publication_type || 'Refereed Journal');
      } else {
        // Pre-fill from project profile
        setPaperTitle(proj.title || '');
        setAbstract(proj.objective || proj.problem_statement || '');
        setKeywords((proj.technologies || []).join(', '));
        setResearchDomain(proj.domain || 'Artificial Intelligence & Machine Learning');
      }
    } catch (err) {
      console.error('Failed to load project details for journal recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleGetRecommendations = async (e) => {
    e.preventDefault();
    if (!projectId || !paperTitle.trim() || !abstract.trim()) {
      alert('Please provide research paper title and abstract.');
      return;
    }

    setRecommending(true);
    try {
      const kwList = keywords.split(',').map(k => k.trim()).filter(Boolean);
      const res = await journalAPI.recommend(projectId, {
        paper_title: paperTitle.trim(),
        abstract: abstract.trim(),
        keywords: kwList,
        research_domain: researchDomain,
        publication_type: publicationType
      });
      setRecommendations(res.data.recommendations || []);
      setShortlistedNames(res.data.shortlisted_journal_names || []);
    } catch (err) {
      console.error('Failed to retrieve journal recommendations:', err);
      alert('Failed to fetch recommendations. Please check server connection.');
    } finally {
      setRecommending(false);
    }
  };

  const handleToggleShortlist = async (journal) => {
    if (!projectId) return;
    const jName = journal.journal_name;
    setSavingShortlist(prev => ({ ...prev, [jName]: true }));
    try {
      const res = await journalAPI.toggleShortlist(projectId, {
        journal_name: jName,
        publisher: journal.publisher,
        issn: journal.issn,
        official_website: journal.official_website,
        submission_link: journal.submission_guidelines_url || journal.manuscript_submission_link,
        submission_status: journal.submission_status,
        relevance_score: journal.relevance_score
      });
      setShortlistedNames(res.data.shortlisted_journal_names || []);
      setShortlistedJournals(res.data.shortlisted_journals || []);
    } catch (err) {
      console.error('Failed to toggle shortlist:', err);
      alert('Failed to update journal shortlist.');
    } finally {
      setSavingShortlist(prev => ({ ...prev, [jName]: false }));
    }
  };

  const handleToggleCompare = (journal) => {
    const isAlready = compareList.some(j => j.journal_name === journal.journal_name);
    if (isAlready) {
      setCompareList(compareList.filter(j => j.journal_name !== journal.journal_name));
    } else {
      if (compareList.length >= 3) {
        alert('You can compare a maximum of 3 journals simultaneously.');
        return;
      }
      setCompareList([...compareList, journal]);
    }
  };

  // Filter & Search Logic
  const filteredList = useMemo(() => {
    const baseList = activeTab === 'shortlist'
      ? recommendations.filter(j => shortlistedNames.includes(j.journal_name))
      : recommendations;

    return baseList.filter(j => {
      // Search query (journal name or publisher)
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q ||
        j.journal_name.toLowerCase().includes(q) ||
        (j.publisher && j.publisher.toLowerCase().includes(q)) ||
        (j.research_domain && j.research_domain.toLowerCase().includes(q)) ||
        (j.scope && j.scope.toLowerCase().includes(q));

      // Domain filter
      const matchDomain = filterDomain === 'All' ||
        (j.all_domains && j.all_domains.includes(filterDomain)) ||
        j.research_domain === filterDomain;

      // Publisher filter
      const matchPublisher = filterPublisher === 'All' || j.publisher?.toLowerCase().includes(filterPublisher.toLowerCase());

      // Indexing filter
      const matchIndexing = filterIndexing === 'All' || j.indexing?.toLowerCase().includes(filterIndexing.toLowerCase());

      // Publication Type filter
      const matchPubType = filterPubType === 'All' ||
        (filterPubType === 'Open Access' ? j.is_open_access : !j.is_open_access);

      // Submission status filter
      const matchStatus = filterStatus === 'All' || j.submission_status === filterStatus;

      return matchSearch && matchDomain && matchPublisher && matchIndexing && matchPubType && matchStatus;
    });
  }, [recommendations, shortlistedNames, activeTab, searchQuery, filterDomain, filterPublisher, filterIndexing, filterPubType, filterStatus]);

  // Unique lists for filter dropdowns
  const availablePublishers = useMemo(() => {
    const pubs = new Set(recommendations.map(r => r.publisher).filter(Boolean));
    return Array.from(pubs);
  }, [recommendations]);

  const availableDomains = useMemo(() => {
    const domains = new Set();
    recommendations.forEach(r => {
      if (r.all_domains) r.all_domains.forEach(d => domains.add(d));
      else if (r.research_domain) domains.add(r.research_domain);
    });
    return Array.from(domains);
  }, [recommendations]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Open for Submissions':
      case 'Verified Active (Submissions Open)':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Open for Submissions</span>
          </span>
        );
      case 'Call for Papers':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Call for Papers</span>
          </span>
        );
      case 'Currently Closed':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
            <X className="w-3.5 h-3.5 text-rose-600" />
            <span>Currently Closed</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            <span>Status Not Verified</span>
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-emerald-600 font-bold text-xs uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4" />
            <span>Suggested Research Journals</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Research Journal Recommendation Module
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-3xl leading-relaxed">
            Submit your research paper specifications to discover vetted, indexed scholarly journals ranked by topic relevance with verified official submission portals and real-time submission status.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start md:self-auto">
          {compareList.length > 0 && (
            <button
              onClick={() => setShowCompareModal(true)}
              className="flex items-center space-x-2 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              <Columns className="w-4 h-4" />
              <span>Compare Journals ({compareList.length})</span>
            </button>
          )}
          <span className="px-3 py-1 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
            Shortlist: {shortlistedNames.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Form: Student Research Paper Input */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>1. Research Paper Specifications</span>
            </h2>
            <span className="text-[10px] text-slate-400 font-medium">Student Input</span>
          </div>

          <form onSubmit={handleGetRecommendations} className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Research Paper Title *</label>
              <input
                type="text"
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                placeholder="e.g. Multimodal AI-Based Student Evaluation System"
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Research Domain *</label>
              <select
                value={researchDomain}
                onChange={(e) => setResearchDomain(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs"
              >
                <option value="Artificial Intelligence & Machine Learning">Artificial Intelligence & Machine Learning</option>
                <option value="Computer Science">Computer Science & Engineering</option>
                <option value="Software Engineering">Software Engineering & Web Systems</option>
                <option value="Education Technology">Education Technology & Learning Analytics</option>
                <option value="Multimodal Systems">Multimodal Systems & Speech Processing</option>
                <option value="Cybersecurity">Cybersecurity & Blockchain</option>
                <option value="IoT">Internet of Things (IoT) & Smart Sensors</option>
                <option value="Data Science">Data Science & Knowledge Systems</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Keywords (comma-separated)</label>
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="AI, WebRTC, Speech-to-Text, Real-Time Evaluation"
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Publication Type *</label>
              <select
                value={publicationType}
                onChange={(e) => setPublicationType(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs"
              >
                <option value="Refereed Journal">Refereed Scholarly Journal</option>
                <option value="Open Access Journal">Open Access Refereed Journal</option>
                <option value="International Conference">International Conference Proceedings</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Abstract Summary *</label>
              <textarea
                rows={5}
                value={abstract}
                onChange={(e) => setAbstract(e.target.value)}
                placeholder="Describe project problem statement, methodology, architecture, and empirical evaluation results..."
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs leading-relaxed"
                required
              />
            </div>

            <button
              type="submit"
              disabled={recommending}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md transition disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {recommending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{recommending ? 'Analyzing Scope & Matching...' : 'Generate Journal Recommendations'}</span>
            </button>
          </form>

          {/* Academic Safeguards Banner */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500 space-y-1.5 leading-relaxed">
            <span className="font-bold text-slate-700 flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Academic Integrity Safeguards</span>
            </span>
            <p>
              • Only verified scholarly journals from IEEE, Elsevier, Springer, and ACM.<br />
              • Zero predatory publications. Acceptance is never guaranteed.<br />
              • Current submission status and verified dates reflect official publisher metadata.
            </p>
          </div>
        </div>

        {/* Right Panel: Recommendations & Filter Tools */}
        <div className="lg:col-span-2 space-y-4">
          {/* Top Controls: Tab Switcher (All vs Shortlist) & View Switcher */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  activeTab === 'all'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Suggested Journals ({recommendations.length})
              </button>
              <button
                onClick={() => setActiveTab('shortlist')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                  activeTab === 'shortlist'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>My Shortlist ({shortlistedNames.length})</span>
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-xs text-slate-400 font-medium">Layout:</span>
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-lg border text-xs font-semibold ${
                  viewMode === 'cards'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
                title="Card View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg border text-xs font-semibold ${
                  viewMode === 'table'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
                title="Structured Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search recommended journals by name, publisher, scope, or keywords..."
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-emerald-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Publisher</label>
                <select
                  value={filterPublisher}
                  onChange={(e) => setFilterPublisher(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="All">All Publishers</option>
                  {availablePublishers.map((pub, idx) => (
                    <option key={idx} value={pub}>{pub}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Research Domain</label>
                <select
                  value={filterDomain}
                  onChange={(e) => setFilterDomain(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="All">All Domains</option>
                  {availableDomains.map((dom, idx) => (
                    <option key={idx} value={dom}>{dom}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Access Model</label>
                <select
                  value={filterPubType}
                  onChange={(e) => setFilterPubType(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="All">All Publication Types</option>
                  <option value="Open Access">Open Access (OA)</option>
                  <option value="Subscription">Subscription / Hybrid</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Submission Status</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="All">All Statuses</option>
                  <option value="Open for Submissions">Open for Submissions</option>
                  <option value="Call for Papers">Call for Papers</option>
                  <option value="Currently Closed">Currently Closed</option>
                </select>
              </div>
            </div>
          </div>

          {/* No Results Fallback */}
          {filteredList.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 space-y-3">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-700">
                {activeTab === 'shortlist' ? 'No Shortlisted Journals' : 'No Recommended Journals Found'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                {activeTab === 'shortlist'
                  ? 'You have not added any journals to your shortlist yet. Click the bookmark icon on any recommended journal to save it.'
                  : 'Adjust your search query or fill in the manuscript specifications on the left to generate recommendations.'}
              </p>
            </div>
          ) : viewMode === 'cards' ? (
            /* Cards View */
            <div className="space-y-4">
              {filteredList.map((j, idx) => {
                const isShortlisted = shortlistedNames.includes(j.journal_name);
                const isComparing = compareList.some(c => c.journal_name === j.journal_name);

                return (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5 hover:border-emerald-300 transition"
                  >
                    {/* Header Row: Rank, Title, Relevance, Shortlist */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            #{idx + 1} Best Fit
                          </span>
                          <span className="text-xs font-bold text-slate-600">{j.publisher}</span>
                          {j.issn && (
                            <span className="text-[10px] text-slate-400 font-mono">ISSN: {j.issn}</span>
                          )}
                          {getStatusBadge(j.submission_status)}
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-1">{j.journal_name}</h3>
                      </div>

                      <div className="flex items-center space-x-2 self-start sm:self-auto flex-shrink-0">
                        {/* Relevance Score Pill */}
                        <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200">
                          <TrendingUp className="w-4 h-4 text-emerald-600" />
                          <span className="text-sm font-bold">{j.relevance_score}% Relevance</span>
                        </div>

                        {/* Save to Shortlist Button */}
                        <button
                          onClick={() => handleToggleShortlist(j)}
                          disabled={savingShortlist[j.journal_name]}
                          className={`p-2 rounded-xl border text-xs font-semibold transition flex items-center space-x-1 ${
                            isShortlisted
                              ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                          title={isShortlisted ? 'Remove from My Shortlist' : 'Save to My Journal List'}
                        >
                          {savingShortlist[j.journal_name] ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isShortlisted ? (
                            <BookmarkCheck className="w-4 h-4" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>

                        {/* Compare Toggle Button */}
                        <button
                          onClick={() => handleToggleCompare(j)}
                          className={`p-2 rounded-xl border text-xs font-semibold transition ${
                            isComparing
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                          title={isComparing ? 'Remove from Compare' : 'Add to Compare'}
                        >
                          <Columns className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Scope */}
                    <div className="text-xs text-slate-600 leading-relaxed">
                      <strong className="text-slate-800">Journal Scope: </strong>
                      {j.scope}
                    </div>

                    {/* Metadata Grid (14 Required Attributes) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Research Domain</span>
                        <span className="font-semibold text-slate-800 truncate block">
                          {j.research_domain || 'Computer Science'}
                        </span>
                      </div>

                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Indexing Info</span>
                        <span className="font-semibold text-slate-800 truncate block" title={j.indexing}>
                          {j.indexing || 'Not Verified'}
                        </span>
                      </div>

                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Publication Type</span>
                        <span className="font-semibold text-slate-800">
                          {j.publication_type || (j.is_open_access ? 'Open Access' : 'Hybrid')}
                        </span>
                      </div>

                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Article Processing Fee</span>
                        <span className="font-semibold text-slate-800">{j.apc_amount || 'Not Verified'}</span>
                      </div>
                    </div>

                    {/* Submission Guidelines Summary */}
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-600 leading-relaxed">
                      <strong className="text-slate-700">Submission Guidelines: </strong>
                      <span>{j.submission_guidelines || 'Consult journal author guide for complete formatting.'}</span>
                    </div>

                    {/* Relevance Explanation */}
                    <div className="p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100 text-[11px] text-emerald-950">
                      <span className="font-semibold">Relevance Factors: </span>
                      <span>{j.score_explanation}</span>
                    </div>

                    {/* Bottom Actions Row: Official Links & Verification Date */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                      <div className="flex items-center space-x-1 text-[11px] text-slate-400">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Last Verified Date: <strong className="text-slate-600">{j.last_verified_date || 'Not Verified'}</strong></span>
                      </div>

                      <div className="flex items-center space-x-2">
                        {j.official_website && (
                          <a
                            href={j.official_website}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold flex items-center space-x-1 transition"
                          >
                            <span>Official Journal Website</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {(j.manuscript_submission_link || j.submission_guidelines_url) && (
                          <a
                            href={j.manuscript_submission_link || j.submission_guidelines_url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center space-x-1 shadow-xs transition"
                          >
                            <span>Manuscript Submission Portal</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Structured Table View */
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="p-3">Rank / Journal</th>
                      <th className="p-3">Publisher</th>
                      <th className="p-3">Domain</th>
                      <th className="p-3">Relevance</th>
                      <th className="p-3">Indexing</th>
                      <th className="p-3">APC</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredList.map((j, idx) => {
                      const isShortlisted = shortlistedNames.includes(j.journal_name);
                      return (
                        <tr key={idx} className="hover:bg-slate-50/80 transition">
                          <td className="p-3">
                            <div className="font-bold text-slate-900">{j.journal_name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">ISSN: {j.issn || 'N/A'}</div>
                          </td>
                          <td className="p-3 font-semibold text-slate-700">{j.publisher}</td>
                          <td className="p-3 text-slate-600">{j.research_domain}</td>
                          <td className="p-3">
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              {j.relevance_score}%
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 truncate max-w-[120px]" title={j.indexing}>
                            {j.indexing || 'Not Verified'}
                          </td>
                          <td className="p-3 text-slate-600">{j.apc_amount}</td>
                          <td className="p-3">{getStatusBadge(j.submission_status)}</td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                onClick={() => handleToggleShortlist(j)}
                                className={`p-1.5 rounded-lg border text-xs ${
                                  isShortlisted ? 'bg-amber-500 text-white' : 'bg-slate-50 text-slate-600'
                                }`}
                                title="Shortlist"
                              >
                                <Bookmark className="w-3.5 h-3.5" />
                              </button>
                              {j.official_website && (
                                <a
                                  href={j.official_website}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                  title="Official Website"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compare Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Columns className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  Side-by-Side Research Journal Comparison
                </h3>
              </div>
              <button
                onClick={() => setShowCompareModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg px-2"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {compareList.map((j, idx) => (
                <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div>
                    <span className="text-[10px] font-bold text-indigo-600 uppercase">Journal {idx + 1}</span>
                    <h4 className="font-bold text-slate-900 text-sm">{j.journal_name}</h4>
                    <p className="text-slate-500 text-[11px]">{j.publisher}</p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-200">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Relevance Match</span>
                      <span className="font-bold text-emerald-700 text-sm">{j.relevance_score}%</span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Submission Status</span>
                      <div className="mt-0.5">{getStatusBadge(j.submission_status)}</div>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Indexing</span>
                      <span className="font-semibold text-slate-700 block">{j.indexing}</span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">APC / Publication Fee</span>
                      <span className="font-semibold text-slate-700 block">{j.apc_amount}</span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Access Model</span>
                      <span className="font-semibold text-slate-700 block">
                        {j.is_open_access ? 'Open Access (OA)' : 'Subscription / Hybrid'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Last Verified Date</span>
                      <span className="font-semibold text-slate-700 block">{j.last_verified_date}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex flex-col space-y-1.5">
                    {j.official_website && (
                      <a
                        href={j.official_website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-center py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-semibold"
                      >
                        Official Website
                      </a>
                    )}
                    {(j.manuscript_submission_link || j.submission_guidelines_url) && (
                      <a
                        href={j.manuscript_submission_link || j.submission_guidelines_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-center py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold"
                      >
                        Submission Portal
                      </a>
                    )}
                    <button
                      onClick={() => handleToggleCompare(j)}
                      className="text-center py-1 text-rose-600 hover:underline text-[11px]"
                    >
                      Remove from Compare
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowCompareModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Close Comparison
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JournalRecommendationPage;
