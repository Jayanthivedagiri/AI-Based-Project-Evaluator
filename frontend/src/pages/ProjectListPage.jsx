import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { projectAPI } from '../api/services';
import {
  FolderGit2,
  Search,
  Filter,
  PlusCircle,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowUpRight,
  Loader2,
  ChevronRight,
  Trash2
} from 'lucide-react';

const DOMAINS = [
  "All",
  "AI / Machine Learning",
  "AI / Computer Vision",
  "Data Science",
  "IoT",
  "Cybersecurity",
  "Web Development",
  "Blockchain",
  "Web / AI",
  "Other"
];

const ProjectListPage = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  const loadProjects = async () => {
    try {
      const res = await projectAPI.list();
      setProjects(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete project: "${title}" and all associated files/analyses?`)) return;
    try {
      await projectAPI.delete(id);
      setProjects(prev => prev.filter(p => p.id !== id));
    } catch (err) {
      console.error('Delete failed', err);
      alert('Failed to delete project.');
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const filtered = projects.filter(p => {
    const matchSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.student?.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.student?.register_number?.toLowerCase().includes(search.toLowerCase());

    const matchDomain = selectedDomain === 'All' || p.domain.includes(selectedDomain) || selectedDomain.includes(p.domain);
    const matchStatus = selectedStatus === 'All' || p.review_status === selectedStatus;

    return matchSearch && matchDomain && matchStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Project Directory</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Browse, filter, and review all enrolled student final-year project submissions.
          </p>
        </div>

        <Link
          to="/evaluator/projects/new"
          className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add New Project</span>
        </Link>
      </div>

      {/* Filter bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 w-full min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student, register number, or title..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full md:w-auto">
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {DOMAINS.map(d => (
              <option key={d} value={d}>{d === 'All' ? 'All Domains' : d}</option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="All">All Statuses</option>
            <option value="Not Reviewed">Not Reviewed</option>
            <option value="In Progress">In Progress</option>
            <option value="Reviewed">Reviewed</option>
          </select>
        </div>
      </div>

      {/* Projects Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <p className="text-slate-600 font-medium">No projects found matching the criteria.</p>
          <button
            onClick={() => { setSearch(''); setSelectedDomain('All'); setSelectedStatus('All'); }}
            className="text-xs text-blue-600 hover:underline font-semibold"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Project Title</th>
                  <th className="py-3.5 px-4">Domain</th>
                  <th className="py-3.5 px-4">Materials</th>
                  <th className="py-3.5 px-4">AI Extraction</th>
                  <th className="py-3.5 px-4">Review Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filtered.map((proj) => (
                  <tr key={proj.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{proj.student?.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{proj.student?.register_number}</div>
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      <Link
                        to={`/evaluator/projects/${proj.id}`}
                        className="font-semibold text-blue-600 hover:text-blue-800 hover:underline block truncate"
                      >
                        {proj.title}
                      </Link>
                      <div className="text-[11px] text-slate-400">
                        {proj.student?.department} ({proj.project_type})
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {proj.domain}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-1 text-slate-600">
                        <span className="font-semibold">{proj.files?.length || 0}</span>
                        <span className="text-[11px] text-slate-400">files</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {proj.has_analysis ? (
                        <span className="inline-flex items-center text-emerald-700 text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mr-1" />
                          Ready ({proj.questions_count} Qs)
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">Pending Run</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {proj.review_status === 'Reviewed' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Reviewed
                        </span>
                      ) : proj.review_status === 'In Progress' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          In Progress
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                          Not Reviewed
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <Link
                        to={`/evaluator/projects/${proj.id}`}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold transition inline-block"
                      >
                        Overview
                      </Link>
                      <Link
                        to={`/evaluator/projects/${proj.id}/review`}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold shadow-sm transition inline-block"
                      >
                        Review
                      </Link>
                      <button
                        onClick={() => handleDeleteProject(proj.id, proj.title)}
                        title="Delete project"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition inline-block align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectListPage;
