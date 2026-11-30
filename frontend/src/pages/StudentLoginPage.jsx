import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BookOpen, Lock, Mail, ArrowRight, AlertCircle, Eye, EyeOff, UserCheck } from 'lucide-react';

const StudentLoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role !== 'student' && user.role !== 'admin') {
        setError('This portal is strictly for Students. Please use the Staff / Mentor Login portal.');
        return;
      }
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid student email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFill = () => {
    setEmail('student@university.edu');
    setPassword('student123');
    setError('');
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-3.5 sm:px-4 py-8 sm:py-12 bg-slate-50">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-xl max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md">
            <BookOpen className="w-6 h-6" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 tracking-wide">
            Student Portal
          </span>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Student Login</h2>
          <p className="text-xs text-slate-500">
            Sign in to create/manage your project profile, submit voice recordings, and answer review questions.
          </p>
        </div>

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Student Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 focus:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <div className="flex justify-end mt-1.5">
              <Link
                to="/forgot-password"
                className="text-xs text-blue-600 hover:text-blue-800 hover:underline font-medium transition"
              >
                Forgot Password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50 min-h-[42px]"
          >
            <span>{loading ? 'Signing in...' : 'Sign In as Student'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Demo Button */}
        <div className="pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleDemoFill}
            className="w-full px-3 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-semibold transition text-left flex items-center justify-between"
          >
            <div>
              <div className="font-bold">One-Click Student Demo</div>
              <div className="text-[11px] text-blue-600 font-normal">student@university.edu / student123</div>
            </div>
            <UserCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
          </button>
        </div>

        <div className="flex flex-col space-y-2 text-center text-xs text-slate-500 pt-1">
          <div>
            Don't have an account?{' '}
            <Link to="/student/register" className="text-blue-600 hover:underline font-bold">
              Register as Student
            </Link>
          </div>
          <div>
            Project Mentor?{' '}
            <Link to="/mentor/login" className="text-indigo-600 hover:underline font-bold">
              Go to Project Mentor Login →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentLoginPage;
