import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { GraduationCap, LogOut, User, BookOpen, Layers, Info, Menu, X, ShieldAlert, LayoutDashboard, FileCheck, Mic } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-sm w-full">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <Link
            to="/"
            onClick={closeMenu}
            className="flex items-center space-x-2 text-white font-bold text-base sm:text-lg tracking-tight truncate"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md flex-shrink-0">
              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="flex items-center truncate">
              <span className="text-white">Evaluator</span>
              <span className="text-blue-400">AI</span>
              <span className="text-[10px] ml-1.5 px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-normal border border-slate-700 hidden sm:inline-block">
                Evaluator Assistant
              </span>
            </div>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-2 lg:space-x-4">
          <Link
            to="/research"
            className="px-3 py-1.5 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition flex items-center space-x-1.5"
          >
            <BookOpen className="w-4 h-4" />
            <span>Research Paper</span>
          </Link>
          <Link
            to="/about"
            className="px-3 py-1.5 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition flex items-center space-x-1.5"
          >
            <Info className="w-4 h-4" />
            <span>About</span>
          </Link>

          {user ? (
            <div className="flex items-center space-x-3 pl-3 border-l border-slate-800">
              <Link
                to={
                  user.role === 'admin'
                    ? '/admin/dashboard'
                    : user.role === 'student'
                    ? '/student/dashboard'
                    : '/evaluator/dashboard'
                }
                className="text-xs lg:text-sm text-slate-200 hover:text-white flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700"
              >
                <User className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                <span className="font-medium max-w-[110px] truncate">{user.name}</span>
                <span className="text-[10px] uppercase tracking-wider bg-blue-900/60 text-blue-300 px-1.5 py-0.5 rounded border border-blue-700">
                  {user.role}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                title="Logout"
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-md transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-2 pl-2">
              <Link
                to="/student/login"
                className="px-2.5 py-1.5 text-xs font-semibold text-blue-300 hover:text-white hover:bg-blue-900/40 rounded-md border border-blue-500/40 transition"
              >
                Student Portal
              </Link>
              <Link
                to="/mentor/login"
                className="px-2.5 py-1.5 text-xs font-semibold text-indigo-300 hover:text-white hover:bg-indigo-900/40 rounded-md border border-indigo-500/40 transition"
              >
                Project Mentor Portal
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-md shadow-sm transition"
              >
                Register
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile Navigation Toggle Button */}
        <div className="flex items-center md:hidden space-x-1">
          {user && (
            <Link
              to={user.role === 'admin' ? '/admin/dashboard' : '/evaluator/dashboard'}
              onClick={closeMenu}
              className="p-1.5 text-slate-300 hover:text-white rounded-md mr-1"
              title="Dashboard"
            >
              <User className="w-4 h-4 text-blue-400" />
            </Link>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer / Collapsible Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-slate-900 border-b border-slate-800 px-4 pt-3 pb-5 space-y-3 animate-fade-in shadow-xl max-h-[calc(100vh-4rem)] overflow-y-auto">
          {user && (
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700 flex items-center justify-between">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center font-bold text-xs flex-shrink-0 border border-blue-500/40">
                  {user.name?.charAt(0) || 'U'}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-white truncate">{user.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                </div>
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider bg-blue-900/80 text-blue-300 px-2 py-0.5 rounded border border-blue-700 flex-shrink-0">
                {user.role}
              </span>
            </div>
          )}

          <div className="space-y-1">
            <Link
              to="/research"
              onClick={closeMenu}
              className="flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800"
            >
              <BookOpen className="w-4 h-4 text-blue-400" />
              <span>Research Paper</span>
            </Link>

            <Link
              to="/about"
              onClick={closeMenu}
              className="flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800"
            >
              <Info className="w-4 h-4 text-blue-400" />
              <span>About EvaluatorAI</span>
            </Link>

            {user && (
              <>
                <div className="pt-2 pb-1 border-t border-slate-800">
                  <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Workspace Navigation
                  </span>
                </div>

                <Link
                  to={
                    user.role === 'admin'
                      ? '/admin/dashboard'
                      : user.role === 'student'
                      ? '/student/dashboard'
                      : '/evaluator/dashboard'
                  }
                  onClick={closeMenu}
                  className="flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <LayoutDashboard className="w-4 h-4 text-blue-400" />
                  <span>Dashboard</span>
                </Link>

                <Link
                  to="/upload"
                  onClick={closeMenu}
                  className="flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <FileCheck className="w-4 h-4 text-cyan-400" />
                  <span>Upload Materials</span>
                </Link>

                <Link
                  to="/voice-analysis"
                  onClick={closeMenu}
                  className="flex items-center space-x-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <Mic className="w-4 h-4 text-purple-400" />
                  <span>Voice Analysis</span>
                </Link>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
            {user ? (
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 bg-red-600/20 text-red-300 border border-red-500/30 rounded-lg text-xs font-semibold hover:bg-red-600/30 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <div className="flex flex-col space-y-2 w-full">
                <div className="grid grid-cols-2 gap-2 w-full">
                  <Link
                    to="/student/login"
                    onClick={closeMenu}
                    className="w-full text-center py-2 bg-blue-900/60 text-blue-200 border border-blue-700/60 rounded-lg text-xs font-semibold hover:bg-blue-800"
                  >
                    Student Portal
                  </Link>
                  <Link
                    to="/mentor/login"
                    onClick={closeMenu}
                    className="w-full text-center py-2 bg-indigo-900/60 text-indigo-200 border border-indigo-700/60 rounded-lg text-xs font-semibold hover:bg-indigo-800"
                  >
                    Project Mentor Portal
                  </Link>
                </div>
                <Link
                  to="/register"
                  onClick={closeMenu}
                  className="w-full text-center py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
