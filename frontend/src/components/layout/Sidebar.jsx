import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { demoAPI } from '../../api/services';
import {
  LayoutDashboard,
  FolderGit2,
  PlusCircle,
  CalendarCheck,
  ShieldAlert,
  Sparkles,
  Server,
  RefreshCw,
  FileCheck,
  Mic,
  GitCompare,
  Presentation,
  BookOpen,
  X
} from 'lucide-react';

const Sidebar = ({ mobileOpen = false, onCloseMobile = () => {} }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState('');

  const handleResetDemo = async () => {
    if (!window.confirm("Reload initial 5 realistic demo projects (Plant Disease, Energy Monitor, Exam Platform, Hospital Queue, Blockchain)?")) return;
    setResetting(true);
    setResetMsg('');
    try {
      const res = await demoAPI.reset();
      setResetMsg('Demo data reloaded!');
      setTimeout(() => {
        setResetMsg('');
        window.location.reload();
      }, 1200);
    } catch (err) {
      setResetMsg('Failed to reload demo');
    } finally {
      setResetting(false);
    }
  };

  const navItemClass = ({ isActive }) =>
    `flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
      isActive
        ? 'bg-blue-50 text-blue-700 font-semibold border-l-4 border-blue-600 shadow-sm'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-4">
      <div className="space-y-6">
        {/* Mobile close button header */}
        <div className="flex items-center justify-between lg:hidden pb-2 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Evaluator Workspace
          </span>
          <button
            onClick={onCloseMobile}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div>
          <p className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            Mentor Workspace
          </p>
          <nav className="space-y-1">
            <NavLink to="/evaluator/dashboard" className={navItemClass}>
              <LayoutDashboard className="w-4 h-4 text-blue-600" />
              <span>Dashboard</span>
            </NavLink>

            <NavLink to="/evaluator/projects" className={navItemClass}>
              <FolderGit2 className="w-4 h-4 text-indigo-600" />
              <span>Assigned Students & Projects</span>
            </NavLink>

            <NavLink to="/upload" className={navItemClass}>
              <FileCheck className="w-4 h-4 text-cyan-600" />
              <span>Live Recording & Materials</span>
            </NavLink>

            <NavLink to="/cross-source-comparison" className={navItemClass}>
              <GitCompare className="w-4 h-4 text-purple-600" />
              <span>Cross-Source Comparison</span>
            </NavLink>

            <NavLink to="/presentation-notes" className={navItemClass}>
              <Presentation className="w-4 h-4 text-indigo-600" />
              <span>Notes & Diagrams</span>
            </NavLink>

            <NavLink to="/journal-recommendations" className={navItemClass}>
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Journal Recommendations</span>
            </NavLink>

            <NavLink to="/evaluator/sessions" className={navItemClass}>
              <CalendarCheck className="w-4 h-4 text-amber-600" />
              <span>Review Sessions</span>
            </NavLink>
          </nav>
        </div>

        {user?.role === 'admin' && (
          <div>
            <p className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Administration
            </p>
            <nav className="space-y-1">
              <NavLink to="/admin/dashboard" className={navItemClass}>
                <ShieldAlert className="w-4 h-4 text-purple-600" />
                <span>Admin Analytics</span>
              </NavLink>
            </nav>
          </div>
        )}

        <div className="pt-2">
          <p className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            Demo & Utilities
          </p>
          <div className="px-1">
            <button
              onClick={handleResetDemo}
              disabled={resetting}
              className="w-full flex items-center justify-center space-x-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 border border-slate-200 rounded-lg transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
              <span>{resetting ? 'Resetting...' : 'Reload Demo Data'}</span>
            </button>
            {resetMsg && (
              <p className="text-[11px] text-emerald-600 text-center font-medium mt-1">
                {resetMsg}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100">
        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between font-medium text-slate-700">
            <span className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>FastAPI Backend</span>
            </span>
            <span className="text-[10px] text-slate-500 font-mono">v1.0.0</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Database:</span>
            <span className="font-mono text-slate-700">MongoDB :27017</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky/Fixed Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] flex-col justify-between shadow-sm flex-shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop & Off-Canvas */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            aria-hidden="true"
          />

          {/* Drawer content panel */}
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl z-10 flex flex-col overflow-y-auto">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
