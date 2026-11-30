import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { adminAPI } from '../api/services';
import {
  GraduationCap, Lock, Mail, User, Building, ArrowRight, ArrowLeft,
  AlertCircle, Hash, Calendar, Phone, School, Eye, EyeOff, FolderGit2,
  Cpu, UserCheck, BookOpen
} from 'lucide-react';

const StudentRegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [mentorsList, setMentorsList] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    mobile_number: '',
    register_number: '',
    college_name: '',
    department: 'Computer Science and Engineering',
    year: 'IV',
    section: 'A',
    email: '',
    password: '',
    confirmPassword: '',

    // Project & Mentor details
    project_title: '',
    project_domain: 'Artificial Intelligence & Machine Learning',
    project_objective: '',
    technologies: 'React.js, Python, FastAPI, MongoDB',
    programming_languages: 'Python, JavaScript',
    frameworks: 'FastAPI, React',
    database: 'MongoDB',
    methodology: 'Agile & Experimental Prototyping',
    assigned_mentor_id: '',
    assigned_mentor_name: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchMentors = async () => {
      try {
        const res = await adminAPI.getMentors();
        if (res.data && res.data.length > 0) {
          setMentorsList(res.data);
        }
      } catch (err) {
        console.warn('Could not load mentors:', err);
      }
    };
    fetchMentors();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'assigned_mentor_id') {
      const selectedMentor = mentorsList.find(m => String(m.id || m._id) === value);
      setFormData(prev => ({
        ...prev,
        assigned_mentor_id: value,
        assigned_mentor_name: selectedMentor?.name || ''
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!formData.register_number.trim()) {
      setError('Registration Number is required');
      return;
    }

    if (!formData.mobile_number.trim()) {
      setError('Mobile Number is required');
      return;
    }

    if (!formData.college_name.trim()) {
      setError('College Name is required');
      return;
    }

    setLoading(true);
    try {
      await register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: 'student',
        mobile_number: formData.mobile_number,
        phone: formData.mobile_number,
        college_name: formData.college_name,
        institution: formData.college_name,
        department: formData.department,
        register_number: formData.register_number,
        year: formData.year,
        section: formData.section,
        project_title: formData.project_title,
        project_domain: formData.project_domain,
        project_objective: formData.project_objective,
        technologies: formData.technologies,
        programming_languages: formData.programming_languages,
        frameworks: formData.frameworks,
        database: formData.database,
        methodology: formData.methodology,
        assigned_mentor_id: formData.assigned_mentor_id,
        assigned_mentor_name: formData.assigned_mentor_name
      });
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-3.5 sm:px-4 py-8 sm:py-12 bg-slate-50">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-xl max-w-2xl w-full space-y-6">
        {/* Back to Account Type Selection */}
        <Link
          to="/register"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Account Selection</span>
        </Link>

        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md">
            <GraduationCap className="w-7 h-7" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 tracking-wide">
            Student Portal
          </span>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Student Registration & Mentor Assignment</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create your unique student account, submit capstone details, and select your assigned faculty project mentor.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <span>{error}</span>
              {error.toLowerCase().includes('already exists') && (
                <div className="mt-1.5 flex items-center space-x-3 text-xs font-semibold">
                  <Link to="/student/login" className="text-blue-600 hover:underline">
                    Sign In to Student Portal →
                  </Link>
                  <span className="text-slate-300">•</span>
                  <Link to="/forgot-password" className="text-blue-600 hover:underline">
                    Forgot Password?
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          
          {/* Section 1: Academic & Personal Profile */}
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>Student Academic Information</span>
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Student Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Jebilin D.M"
                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      name="mobile_number"
                      required
                      value={formData.mobile_number}
                      onChange={handleChange}
                      placeholder="e.g. 9876543210"
                      className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Registration Number
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      name="register_number"
                      required
                      value={formData.register_number}
                      onChange={handleChange}
                      placeholder="e.g. 310123104031"
                      className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition font-mono uppercase"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  College / Institution Name
                </label>
                <div className="relative">
                  <School className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    name="college_name"
                    required
                    value={formData.college_name}
                    onChange={handleChange}
                    placeholder="e.g. Anand Institute of Higher Technology"
                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      name="department"
                      required
                      value={formData.department}
                      onChange={handleChange}
                      className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Year & Section
                  </label>
                  <select
                    name="year"
                    value={formData.year}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition bg-white"
                  >
                    <option value="IV">Final Year (IV)</option>
                    <option value="III">Third Year (III)</option>
                    <option value="II">Second Year (II)</option>
                    <option value="I">First Year (I)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Project Details & Mentor Selection */}
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <FolderGit2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>Project Details & Mentor Selection</span>
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Assigned Project Mentor <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <select
                    name="assigned_mentor_id"
                    value={formData.assigned_mentor_id}
                    onChange={handleChange}
                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition bg-white font-medium"
                  >
                    <option value="">-- Select Your Assigned Mentor --</option>
                    {mentorsList.map((m) => (
                      <option key={m.id || m._id} value={m.id || m._id}>
                        {m.name} ({m.department || 'Evaluator / Mentor'})
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Select the faculty member officially appointed to evaluate your project defense.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Project Title
                </label>
                <input
                  type="text"
                  name="project_title"
                  value={formData.project_title}
                  onChange={handleChange}
                  placeholder="e.g. CARE+: Smart QR-Based Hospital Waiting-Time Prediction System"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Project Domain
                  </label>
                  <input
                    type="text"
                    name="project_domain"
                    value={formData.project_domain}
                    onChange={handleChange}
                    placeholder="e.g. AI / Machine Learning"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Database System
                  </label>
                  <input
                    type="text"
                    name="database"
                    value={formData.database}
                    onChange={handleChange}
                    placeholder="e.g. MongoDB"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Core Technologies & Frameworks
                </label>
                <input
                  type="text"
                  name="technologies"
                  value={formData.technologies}
                  onChange={handleChange}
                  placeholder="e.g. React.js, Python, FastAPI, MongoDB, WebRTC"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Credentials */}
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="student@university.edu"
                  className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    required
                    minLength={6}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold shadow-md transition disabled:opacity-50 flex items-center justify-center space-x-2 pt-2"
          >
            <span>{loading ? 'Creating Student Account...' : 'Complete Registration & Assign Mentor'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/student/login" className="text-blue-600 hover:underline font-semibold">
              Sign In to Student Portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default StudentRegisterPage;

