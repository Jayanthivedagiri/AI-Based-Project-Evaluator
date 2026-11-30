import React, { useState, useEffect } from 'react';
import { adminAPI } from '../api/services';
import {
  ShieldAlert,
  Users,
  FolderGit2,
  CheckCircle2,
  Clock,
  HelpCircle,
  BarChart2,
  BrainCircuit,
  PieChart,
  Loader2
} from 'lucide-react';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [evaluators, setEvaluators] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const [sRes, eRes] = await Promise.all([
          adminAPI.getStats(),
          adminAPI.getEvaluators()
        ]);
        setStats(sRes.data);
        setEvaluators(eRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAdminData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Admin Greeting */}
      <div className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md flex items-center justify-between">
        <div>
          <div className="flex items-center space-x-2 text-purple-400 font-bold text-xs uppercase tracking-wider mb-1">
            <ShieldAlert className="w-4 h-4" />
            <span>Academic Committee Administration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">System Analytics & Evaluator Workload</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Institutional oversight across departments, review sessions, and AI analysis pipelines.
          </p>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-slate-500 font-medium">Faculty Evaluators</span>
          <div className="text-xl sm:text-2xl font-black text-slate-900">{stats?.total_evaluators}</div>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block truncate">Registered mentors</span>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-slate-500 font-medium">Total Projects</span>
          <div className="text-xl sm:text-2xl font-black text-blue-700">{stats?.total_projects}</div>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block truncate">Active cohort</span>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-emerald-600 font-medium">Completed Reviews</span>
          <div className="text-xl sm:text-2xl font-black text-emerald-700">{stats?.reviewed_projects}</div>
          <span className="text-[10px] sm:text-[11px] text-emerald-600 font-medium block truncate">Decisions logged</span>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-purple-600 font-medium">AI Inquiries</span>
          <div className="text-xl sm:text-2xl font-black text-purple-700">{stats?.total_questions}</div>
          <span className="text-[10px] sm:text-[11px] text-purple-600 font-medium block truncate">Generated questions</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Evaluator Workload (7 of 12) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Users className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <h3 className="font-bold text-slate-900 text-sm">Faculty Evaluator Allocation & Progress</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 text-left">Evaluator</th>
                  <th className="py-2.5 px-3 text-left">Department</th>
                  <th className="py-2.5 px-3 text-center">Assigned</th>
                  <th className="py-2.5 px-3 text-center">Completed</th>
                  <th className="py-2.5 px-3 text-right">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {evaluators.map((ev) => {
                  const pct = ev.assigned_projects > 0 ? Math.round((ev.completed_reviews / ev.assigned_projects) * 100) : 0;
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{ev.name}</div>
                        <div className="text-[11px] text-slate-400">{ev.email}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{ev.department}</td>
                      <td className="py-3 px-3 text-center font-bold text-slate-800">{ev.assigned_projects}</td>
                      <td className="py-3 px-3 text-center font-bold text-emerald-700">{ev.completed_reviews}</td>
                      <td className="py-3 px-3 text-right font-bold text-blue-700">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Technical Domain Distribution (5 of 12) */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <PieChart className="w-4 h-4 text-purple-600" />
            <h3 className="font-bold text-slate-900 text-sm">Projects by Technical Domain</h3>
          </div>

          <div className="space-y-3">
            {stats?.domain_distribution?.map((d, i) => (
              <div key={i} className="space-y-1 text-xs">
                <div className="flex items-center justify-between font-medium">
                  <span className="text-slate-800">{d.domain}</span>
                  <span className="font-bold text-slate-900">{d.count} projects</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${(d.count / (stats?.total_projects || 1)) * 100}%` }}
                    className="h-full bg-blue-600 rounded-full"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
