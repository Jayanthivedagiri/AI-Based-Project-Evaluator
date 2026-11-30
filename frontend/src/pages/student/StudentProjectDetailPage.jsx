import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { projectAPI } from '../../api/services';
import {
  FileText,
  User,
  Cpu,
  HelpCircle,
  ArrowRight,
  Database,
  Layers,
  Code2,
  CheckCircle2,
  Clock,
  Loader2,
  UserCheck
} from 'lucide-react';

const StudentProjectDetailPage = () => {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      if (id) {
        const pRes = await projectAPI.get(id);
        setProject(pRes.data);
      } else {
        const listRes = await projectAPI.list();
        if (listRes.data && listRes.data.length > 0) {
          setProject(listRes.data[0]);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 max-w-2xl mx-auto">
        <h3 className="text-lg font-bold text-slate-800">No Project Added</h3>
        <p className="text-sm text-slate-500">You haven't submitted a project yet. Submit your project details to begin your review.</p>
        <Link
          to="/student/projects/new"
          className="inline-block px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition"
        >
          Submit Project Details
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
              {project.domain || 'Engineering'}
            </span>
            <span className="text-xs text-slate-500">
              Roll No: {project.student?.register_number}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">{project.title}</h1>
        </div>

        <div className="flex items-center space-x-2">
          <Link
            to={`/student/projects/${project.id}/questions`}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center space-x-1.5"
          >
            <HelpCircle className="w-4 h-4" />
            <span>View Questions ({project.questions_count || 0})</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Review Status Info Banner */}
      <div className="bg-blue-50/70 border border-blue-200/60 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 text-sm">
              Assigned Mentor: {project.mentor_name && project.mentor_name !== 'Not Assigned' ? project.mentor_name : 'Mentor Not Assigned'}
            </div>
            <div className="text-slate-600">
              Review Status: <span className="font-semibold text-blue-700">{project.review_status || 'Pending'}</span>
            </div>
          </div>
        </div>

        <div className="text-slate-500 text-right sm:max-w-xs">
          Your mentor will conduct your live oral project explanation and generate questions for you to answer.
        </div>
      </div>

      {/* Section 1: Student Information */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center space-x-2.5 pb-2 border-b border-slate-100">
          <User className="w-5 h-5 text-blue-600" />
          <h2 className="font-bold text-slate-900 text-sm sm:text-base">1. Student Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Student Name</span>
            <span className="font-bold text-slate-800 text-sm">{project.student?.name}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Register Number</span>
            <span className="font-bold text-slate-800 text-sm">{project.student?.register_number}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Department</span>
            <span className="font-bold text-slate-800 text-sm">{project.student?.department}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Year & Section</span>
            <span className="font-bold text-slate-800 text-sm">Year {project.student?.year} - Sec {project.student?.section}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Email</span>
            <span className="font-bold text-slate-800 text-sm truncate block">{project.student?.email}</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Assigned Guide / Mentor</span>
            <span className="font-bold text-slate-800 text-sm">
              {project.mentor_name && project.mentor_name !== 'Not Assigned' ? project.mentor_name : 'Mentor Not Assigned'}
            </span>
          </div>
        </div>
      </div>

      {/* Section 2: Project Specifications */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center space-x-2.5 pb-2 border-b border-slate-100">
          <FileText className="w-5 h-5 text-indigo-600" />
          <h2 className="font-bold text-slate-900 text-sm sm:text-base">2. Project Information</h2>
        </div>

        <div className="space-y-4 text-xs">
          <div>
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Project Title</span>
            <p className="font-bold text-slate-900 text-sm mt-0.5">{project.title}</p>
          </div>

          <div>
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Project Objective</span>
            <p className="text-slate-700 mt-1 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {project.objective || 'Not specified'}
            </p>
          </div>

          <div>
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Problem Statement</span>
            <p className="text-slate-700 mt-1 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {project.problem_statement || 'Not specified'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="text-slate-400 font-semibold block text-[10px] uppercase">Existing System</span>
              <p className="text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                {project.existing_system || 'Not specified'}
              </p>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block text-[10px] uppercase">Proposed System</span>
              <p className="text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                {project.proposed_system || 'Not specified'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="text-slate-400 font-semibold block text-[10px] uppercase">Methodology</span>
              <p className="text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                {project.methodology || project.proposed_system || 'Not specified'}
              </p>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block text-[10px] uppercase">Expected Outcome</span>
              <p className="text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                {project.expected_outcome || 'Not specified'}
              </p>
            </div>
          </div>

          {project.modules && project.modules.length > 0 && (
            <div>
              <span className="text-slate-400 font-semibold block text-[10px] uppercase mb-1.5">Project Modules</span>
              <div className="flex flex-wrap gap-2">
                {project.modules.map((m, idx) => (
                  <span key={idx} className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg font-medium">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section 3: Technical Stack */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center space-x-2.5 pb-2 border-b border-slate-100">
          <Cpu className="w-5 h-5 text-emerald-600" />
          <h2 className="font-bold text-slate-900 text-sm sm:text-base">3. Technical Architecture</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Languages</span>
            <p className="font-semibold text-slate-800 mt-1">
              {project.programming_languages?.join(', ') || 'Python, JavaScript'}
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Frameworks</span>
            <p className="font-semibold text-slate-800 mt-1">
              {project.frameworks?.join(', ') || 'FastAPI, React'}
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Database</span>
            <p className="font-semibold text-slate-800 mt-1">
              {project.database_used || 'MongoDB'}
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Algorithms</span>
            <p className="font-semibold text-slate-800 mt-1">
              {project.algorithms_used?.join(', ') || 'Not specified'}
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Deployment</span>
            <p className="font-semibold text-slate-800 mt-1">
              {project.deployment_tech || 'Docker / Cloud'}
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Tools & Libraries</span>
            <p className="font-semibold text-slate-800 mt-1">
              {project.tools_used?.join(', ') || 'Git, VS Code'}
            </p>
          </div>
        </div>

        {project.other_details && (
          <div className="pt-2 text-xs">
            <span className="text-slate-400 font-semibold block text-[10px] uppercase">Other Details</span>
            <p className="text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
              {project.other_details}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Action: Proceed to Questions */}
      <div className="flex items-center justify-end">
        <Link
          to={`/student/projects/${project.id}/questions`}
          className="flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition"
        >
          <HelpCircle className="w-4 h-4" />
          <span>Go to Questions ({project.questions_count || 0})</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};

export default StudentProjectDetailPage;
