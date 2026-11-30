import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectAPI, adminAPI } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import {
  FileText,
  User,
  Cpu,
  Layers,
  Save,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Database,
  Code2
} from 'lucide-react';

const StudentNewProjectPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mentorsList, setMentorsList] = useState([]);

  // Form State
  const [formData, setFormData] = useState({
    // Personal Details
    name: user?.name || '',
    register_number: '',
    department: user?.department || 'Computer Science and Engineering',
    year: 'IV',
    section: 'A',
    email: user?.email || '',
    contact_number: '',
    institution: '',

    // Project Details
    title: '',
    domain: 'Artificial Intelligence & Machine Learning',
    project_type: 'Individual',
    mentor_name: '',
    mentor_id: '',
    objective: '',
    problem_statement: '',
    existing_system: '',
    proposed_system: '',
    modules: '',
    methodology: '',
    expected_outcome: '',

    // Technical Details
    technologies: '',
    programming_languages: 'Python, JavaScript',
    frameworks: 'FastAPI, React, PyTorch',
    database_used: 'MongoDB',
    apis_used: '',
    libraries_used: '',
    algorithms_used: '',
    tools_used: 'Git, VS Code, Postman',
    deployment_tech: 'Docker / Cloud Run',
    other_details: ''
  });

  useEffect(() => {
    const fetchMentors = async () => {
      try {
        const res = await adminAPI.getMentors();
        if (res.data && res.data.length > 0) {
          setMentorsList(res.data);
        }
      } catch (err) {
        console.warn('Could not fetch mentors list:', err);
      }
    };
    fetchMentors();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'mentor_id') {
      const selected = mentorsList.find(m => m.id === value);
      setFormData(prev => ({
        ...prev,
        mentor_id: value,
        mentor_name: selected ? selected.name : ''
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.title.trim()) {
      setError('Project title is required');
      return;
    }
    if (!formData.register_number.trim()) {
      setError('Student register number is required');
      return;
    }

    setLoading(true);
    try {
      const splitCsv = (val) => val ? val.split(',').map(s => s.trim()).filter(Boolean) : [];

      const payload = {
        title: formData.title,
        domain: formData.domain,
        project_type: formData.project_type,
        mentor_name: formData.mentor_name,
        mentor_id: formData.mentor_id || undefined,
        student: {
          name: formData.name,
          register_number: formData.register_number,
          department: formData.department,
          year: formData.year,
          section: formData.section,
          email: formData.email,
          contact_number: formData.contact_number,
          institution: formData.institution
        },
        objective: formData.objective,
        problem_statement: formData.problem_statement,
        existing_system: formData.existing_system,
        proposed_system: formData.proposed_system,
        modules: splitCsv(formData.modules),
        methodology: formData.methodology,
        expected_outcome: formData.expected_outcome,
        technologies: splitCsv(formData.technologies),
        programming_languages: splitCsv(formData.programming_languages),
        frameworks: splitCsv(formData.frameworks),
        database_used: formData.database_used,
        apis_used: splitCsv(formData.apis_used),
        libraries_used: splitCsv(formData.libraries_used),
        algorithms_used: splitCsv(formData.algorithms_used),
        tools_used: splitCsv(formData.tools_used),
        deployment_tech: formData.deployment_tech,
        other_details: formData.other_details
      };

      const res = await projectAPI.create(payload);
      navigate(`/student/projects/${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create project profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Create Student Project Profile</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Provide your project overview, personal identification, and full technical stack specifications.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm text-red-700 flex items-center space-x-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Student Information */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
            <User className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900 text-base">1. Student Identification</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder="Student Name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Register / Roll Number *</label>
              <input
                type="text"
                name="register_number"
                required
                value={formData.register_number}
                onChange={handleChange}
                placeholder="e.g. 717821F101"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <input
                type="text"
                name="department"
                required
                value={formData.department}
                onChange={handleChange}
                placeholder="e.g. Computer Science and Engineering"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Year</label>
                <select
                  name="year"
                  value={formData.year}
                  onChange={handleChange}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white outline-none"
                >
                  <option value="I">I</option>
                  <option value="II">II</option>
                  <option value="III">III</option>
                  <option value="IV">IV</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  name="section"
                  value={formData.section}
                  onChange={handleChange}
                  placeholder="A"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="student@university.edu"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                name="contact_number"
                value={formData.contact_number}
                onChange={handleChange}
                placeholder="+91 9876543210"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">College / Institution</label>
              <input
                type="text"
                name="institution"
                value={formData.institution}
                onChange={handleChange}
                placeholder="University Department of Computer Science & Engineering"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Project Specifications */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
            <FileText className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-slate-900 text-base">2. Project Specifications</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Project Title *</label>
              <input
                type="text"
                name="title"
                required
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Real-Time Autonomous Plant Disease Detection via Vision Transformers"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Domain</label>
                <select
                  name="domain"
                  value={formData.domain}
                  onChange={handleChange}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white outline-none"
                >
                  <option value="Artificial Intelligence & Machine Learning">AI & Machine Learning</option>
                  <option value="Web & Full Stack Development">Web & Full Stack</option>
                  <option value="Mobile Applications">Mobile Applications</option>
                  <option value="Internet of Things (IoT)">IoT & Embedded Systems</option>
                  <option value="Cybersecurity">Cybersecurity & Forensics</option>
                  <option value="Cloud & Distributed Systems">Cloud Computing</option>
                  <option value="Blockchain & Web3">Blockchain</option>
                  <option value="Computer Vision">Computer Vision</option>
                  <option value="Natural Language Processing">NLP & Speech</option>
                  <option value="Data Science & Analytics">Data Science & Analytics</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project Type</label>
                <select
                  name="project_type"
                  value={formData.project_type}
                  onChange={handleChange}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white outline-none"
                >
                  <option value="Individual">Individual Project</option>
                  <option value="Team">Team / Group Project</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Guide / Mentor</label>
                {mentorsList && mentorsList.length > 0 ? (
                  <select
                    name="mentor_id"
                    value={formData.mentor_id}
                    onChange={handleChange}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="">Select College Mentor...</option>
                    {mentorsList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.department || 'Faculty'})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    name="mentor_name"
                    value={formData.mentor_name}
                    onChange={handleChange}
                    placeholder="e.g. Dr. A. Sharma"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm outline-none"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Project Objective</label>
              <textarea
                name="objective"
                rows={2}
                value={formData.objective}
                onChange={handleChange}
                placeholder="State the core objective and goals of the proposed project..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Problem Statement</label>
              <textarea
                name="problem_statement"
                rows={2}
                value={formData.problem_statement}
                onChange={handleChange}
                placeholder="Explain the real-world problem being addressed and why existing solutions are inadequate..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Existing System & Drawbacks</label>
                <textarea
                  name="existing_system"
                  rows={2}
                  value={formData.existing_system}
                  onChange={handleChange}
                  placeholder="Manual observation, high latency, low accuracy..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Proposed System & Novelty</label>
                <textarea
                  name="proposed_system"
                  rows={2}
                  value={formData.proposed_system}
                  onChange={handleChange}
                  placeholder="Automated vision-based classification pipeline with edge inferences..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Project Methodology & Architecture Flow</label>
              <textarea
                name="methodology"
                rows={2}
                value={formData.methodology}
                onChange={handleChange}
                placeholder="Explain the workflow, step-by-step pipeline, data flow, algorithm pipeline, or implementation methodology..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Main Modules (Comma separated)</label>
                <input
                  type="text"
                  name="modules"
                  value={formData.modules}
                  onChange={handleChange}
                  placeholder="Data Ingestion, Preprocessing Filter, Model Inference, Web Dashboard"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Outcome</label>
                <input
                  type="text"
                  name="expected_outcome"
                  value={formData.expected_outcome}
                  onChange={handleChange}
                  placeholder="92%+ classification accuracy with under 300ms inference time"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Technical Details */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
            <Cpu className="w-5 h-5 text-emerald-600" />
            <h2 className="font-bold text-slate-900 text-base">3. Technical Architecture & Tech Stack</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Programming Languages</label>
              <input
                type="text"
                name="programming_languages"
                value={formData.programming_languages}
                onChange={handleChange}
                placeholder="Python, JavaScript, TypeScript, C++"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frameworks & Libraries</label>
              <input
                type="text"
                name="frameworks"
                value={formData.frameworks}
                onChange={handleChange}
                placeholder="React, FastAPI, PyTorch, TailwindCSS"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Database Used</label>
              <input
                type="text"
                name="database_used"
                value={formData.database_used}
                onChange={handleChange}
                placeholder="MongoDB / PostgreSQL / SQLite / Redis"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Algorithms / Architectures</label>
              <input
                type="text"
                name="algorithms_used"
                value={formData.algorithms_used}
                onChange={handleChange}
                placeholder="Vision Transformer (ViT), ResNet-50, Adam Optimizer"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">APIs / Services</label>
              <input
                type="text"
                name="apis_used"
                value={formData.apis_used}
                onChange={handleChange}
                placeholder="REST APIs, WebSockets, OpenWeather API"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deployment & Hosting</label>
              <input
                type="text"
                name="deployment_tech"
                value={formData.deployment_tech}
                onChange={handleChange}
                placeholder="Docker, Render, AWS EC2, Vercel"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm outline-none"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/student/dashboard')}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md transition flex items-center space-x-2 disabled:opacity-50 min-h-[44px]"
          >
            <Save className="w-4 h-4" />
            <span>{loading ? 'Creating Profile...' : 'Save & Continue to Materials'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default StudentNewProjectPage;
