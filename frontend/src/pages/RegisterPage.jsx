import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Users, ArrowRight, ShieldCheck, BookOpen, CheckCircle2 } from 'lucide-react';

const RegisterPage = () => {
  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-3.5 sm:px-4 py-8 sm:py-14 bg-slate-50">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-12 shadow-2xl max-w-2xl w-full space-y-8 animate-fade-in">
        {/* Header Section */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-500/20">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 tracking-wide border border-blue-200/60">
              Account Registration
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Create Your Account
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Choose your account type to continue
            </p>
          </div>
        </div>

        {/* Account Type Selection Cards: Exactly TWO Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 pt-2">
          {/* 1. Student Card */}
          <Link
            to="/student/register"
            className="group relative flex flex-col justify-between p-6 rounded-2xl border-2 border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/30 transition-all duration-200 shadow-sm hover:shadow-md text-left"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors duration-200">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                  Student
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Register engineering final-year projects, upload reports, review generated questions, and submit defense answers.
                </p>
              </div>

              <ul className="space-y-1.5 pt-2 text-[11px] text-slate-600">
                <li className="flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                  <span>Project registration & details</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                  <span>Answer defense questions</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                  <span>View locked submission status</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform">
              <span>Register as Student</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          {/* 2. Project Mentor Card */}
          <Link
            to="/mentor/register"
            className="group relative flex flex-col justify-between p-6 rounded-2xl border-2 border-slate-200 hover:border-indigo-500 bg-white hover:bg-indigo-50/30 transition-all duration-200 shadow-sm hover:shadow-md text-left"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-200">
                <Users className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  Project Mentor
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Review student projects, record live oral defense explanations, analyze consistency, and evaluate answers.
                </p>
              </div>

              <ul className="space-y-1.5 pt-2 text-[11px] text-slate-600">
                <li className="flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                  <span>Mentor dashboard & assignments</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                  <span>AI analysis & question review</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                  <span>Live audio recording & grading</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-indigo-600 group-hover:translate-x-1 transition-transform">
              <span>Register as Mentor</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>

        {/* Existing User Login Prompt */}
        <div className="text-center pt-2 border-t border-slate-100 space-y-2">
          <p className="text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/student/login" className="text-blue-600 hover:underline font-semibold">
              Student Sign In
            </Link>
            {' '}&bull;{' '}
            <Link to="/mentor/login" className="text-indigo-600 hover:underline font-semibold">
              Mentor Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
