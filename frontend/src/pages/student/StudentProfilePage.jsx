import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { User, Mail, GraduationCap, Building, Phone, Calendar, Save, CheckCircle2, AlertCircle, Loader2, School, Trash2 } from 'lucide-react';

const StudentProfilePage = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [fetchingUser, setFetchingUser] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    register_number: user?.register_number || '',
    department: user?.department || 'Computer Science and Engineering',
    year: user?.year || 'IV',
    mobile_number: user?.mobile_number || user?.phone || '',
    college_name: user?.college_name || user?.institution || ''
  });

  // Fetch the latest profile data from GET /auth/me on mount
  useEffect(() => {
    const fetchFreshProfile = async () => {
      try {
        setFetchingUser(true);
        const res = await authAPI.getMe();
        const profile = res.data;
        if (updateUser) {
          updateUser(profile);
        }
        setFormData({
          name: profile.name || '',
          email: profile.email || '',
          register_number: profile.register_number || '',
          department: profile.department || 'Computer Science and Engineering',
          year: profile.year || 'IV',
          mobile_number: profile.mobile_number || profile.phone || '',
          college_name: profile.college_name || profile.institution || ''
        });
      } catch (err) {
        console.error('Failed to fetch fresh user profile', err);
      } finally {
        setFetchingUser(false);
      }
    };
    fetchFreshProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setLoading(true);
    try {
      const res = await authAPI.updateProfile({
        name: formData.name,
        register_number: formData.register_number,
        department: formData.department,
        year: formData.year,
        mobile_number: formData.mobile_number,
        phone: formData.mobile_number,
        college_name: formData.college_name,
        institution: formData.college_name
      });
      if (updateUser) {
        updateUser(res.data);
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete your student account? This will erase your registered project, uploaded documents, voice recordings, and review questions. This action CANNOT be undone."
    );
    if (!confirmed) return;

    setError('');
    setDeletingAccount(true);
    try {
      await authAPI.deleteAccount();
      if (logout) {
        logout();
      }
      navigate('/register');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete account. Please try again.');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Student Academic Profile</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage your student identity, registration number, academic department, and contact information.
        </p>
      </div>

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs sm:text-sm text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span>Profile updated successfully!</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm text-red-700 flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STUDENT PROFILE SUMMARY CARD */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
          <GraduationCap className="w-5 h-5 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900 tracking-tight">STUDENT PROFILE</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Student Name</span>
            <p className="font-bold text-slate-900 mt-1">{formData.name || 'Not provided'}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Mobile Number</span>
            <p className="font-bold text-slate-900 mt-1">{formData.mobile_number || 'Not provided'}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Registration Number</span>
            <p className="font-bold text-slate-900 mt-1 font-mono">{formData.register_number || 'Not provided'}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">College Name</span>
            <p className="font-bold text-slate-900 mt-1">{formData.college_name || 'Not provided'}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 sm:col-span-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Email ID</span>
            <p className="font-bold text-slate-900 mt-1">{formData.email || 'Not provided'}</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">Edit Profile Information</h3>
          <p className="text-xs text-slate-500 mt-0.5">Update your academic details and contact info</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Number</label>
            <div className="relative">
              <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                name="register_number"
                required
                value={formData.register_number}
                onChange={handleChange}
                placeholder="e.g. 717821F101"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none uppercase font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="tel"
                name="mobile_number"
                required
                value={formData.mobile_number}
                onChange={handleChange}
                placeholder="9876543210"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email ID (Read-Only)</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="email"
                disabled
                value={formData.email}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <div className="relative">
              <Building className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                name="department"
                value={formData.department}
                onChange={handleChange}
                placeholder="Computer Science & Engineering"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <select
                name="year"
                value={formData.year}
                onChange={handleChange}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="I">Year I</option>
                <option value="II">Year II</option>
                <option value="III">Year III</option>
                <option value="IV">Year IV</option>
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">College Name</label>
            <div className="relative">
              <School className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                name="college_name"
                required
                value={formData.college_name}
                onChange={handleChange}
                placeholder="e.g. Anand Institute of Higher Technology"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md transition flex items-center space-x-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{loading ? 'Saving Changes...' : 'Save Profile Details'}</span>
          </button>
        </div>
      </form>

      {/* Danger Zone: Delete Account */}
      <div className="bg-white rounded-2xl border border-red-200 p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-red-700 flex items-center space-x-2">
              <Trash2 className="w-4 h-4" />
              <span>Delete Student Account</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-xl">
              Permanently delete your account along with your submitted project, uploaded reports, audio recordings, answers, and evaluations. This allows you to start completely fresh if you re-register later.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDeleteAccount}
            disabled={deletingAccount}
            className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 rounded-xl text-xs font-bold transition flex items-center space-x-2 whitespace-nowrap disabled:opacity-50"
          >
            {deletingAccount ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            <span>{deletingAccount ? 'Deleting...' : 'Delete Account'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentProfilePage;
