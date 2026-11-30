import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GraduationCap, Lock, Mail, ArrowRight, AlertCircle, ShieldCheck, Eye, EyeOff } from 'lucide-react';

const MentorLoginPage = () => {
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
      if (user.role === 'student') {
        setError('This portal is reserved for Staff / Mentors / Evaluators. Students should use the Student Login portal.');
        return;
      }
      navigate('/mentor/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid staff / mentor email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFill = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-3.5 sm:px-4 py-8 sm:py-12 bg-slate-50">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-xl max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center mx-auto shadow-md">
            <GraduationCap className="w-7 h-7" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 tracking-wide">
            Project Mentor Portal
          </span>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Project Mentor Login</h2>
          <p className="text-xs text-slate-500">
            Sign in to inspect assigned student projects, conduct live/async reviews, evaluate transcripts, and review AI questions.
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
              Project Mentor Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="mentor@university.edu"
                className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 outline-none transition"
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
                className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 outline-none transition"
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
                className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline font-medium transition"
              >
                Forgot Password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50 min-h-[42px]"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In as Project Mentor'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Demo Buttons */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center">
            One-Click Project Mentor Credentials
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleDemoFill('mentor@university.edu', 'mentor123')}
              className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold transition text-left"
            >
              <div className="font-bold">Project Mentor</div>
              <div className="text-[10px] text-indigo-600 font-normal truncate">mentor@university.edu</div>
            </button>
            <button
              type="button"
              onClick={() => handleDemoFill('evaluator@university.edu', 'evaluator123')}
              className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-semibold transition text-left"
            >
              <div className="font-bold">Project Mentor (Alt)</div>
              <div className="text-[10px] text-blue-600 font-normal truncate">evaluator@university.edu</div>
            </button>
          </div>
        </div>

        <div className="flex flex-col space-y-2 text-center text-xs text-slate-500 pt-1">
          <div>
            Need a Project Mentor Account?{' '}
            <Link to="/mentor/register" className="text-indigo-600 hover:underline font-bold">
              Register as Project Mentor
            </Link>
          </div>
          <div>
            Are you a student?{' '}
            <Link to="/student/login" className="text-blue-600 hover:underline font-bold">
              Go to Student Login Portal →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MentorLoginPage;
