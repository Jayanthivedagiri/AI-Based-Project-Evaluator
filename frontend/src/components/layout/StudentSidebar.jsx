import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  FolderGit2,
  PlusCircle,
  Upload,
  Mic,
  HelpCircle,
  BookOpen,
  X
} from 'lucide-react';

const StudentSidebar = ({ mobileOpen = false, onCloseMobile = () => {} }) => {
  const { user } = useAuth();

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
            Student Portal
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
            Student Portal
          </p>
          <nav className="space-y-1">
            <NavLink to="/student/dashboard" className={navItemClass}>
              <LayoutDashboard className="w-4 h-4 text-blue-600" />
              <span>Dashboard</span>
            </NavLink>

            <NavLink to="/student/project" className={navItemClass}>
              <FolderGit2 className="w-4 h-4 text-indigo-600" />
              <span>My Project</span>
            </NavLink>

            <NavLink to="/student/questions" className={navItemClass}>
              <HelpCircle className="w-4 h-4 text-emerald-600" />
              <span>Questions & Answers</span>
            </NavLink>

            <NavLink to="/student/journals" className={navItemClass}>
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Journal Recommendations</span>
            </NavLink>

            <NavLink to="/student/profile" className={navItemClass}>
              <PlusCircle className="w-4 h-4 text-slate-600" />
              <span>Profile</span>
            </NavLink>
          </nav>
        </div>

        {/* Guidelines / Tips card */}
        <div className="p-3.5 bg-blue-50/70 border border-blue-200/60 rounded-xl space-y-2">
          <div className="flex items-center space-x-2 text-blue-900 font-semibold text-xs">
            <HelpCircle className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <span>Workflow Overview</span>
          </div>
          <p className="text-[11px] text-blue-800 leading-relaxed">
            1. Submit your project details.<br/>
            2. Meet mentor for live oral review.<br/>
            3. Review generated questions.<br/>
            4. Type and submit your answers.
          </p>
        </div>
      </div>

      {/* Student user banner */}
      <div className="pt-4 border-t border-slate-200 text-xs text-slate-500">
        <div className="font-semibold text-slate-700 truncate">{user?.name}</div>
        <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex-shrink-0 hidden lg:block sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop & Modal */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-white shadow-2xl z-10 flex flex-col overflow-y-auto animate-slide-in">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default StudentSidebar;
