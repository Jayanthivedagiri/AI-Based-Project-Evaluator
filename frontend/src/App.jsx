import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Layouts
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import StudentSidebar from './components/layout/StudentSidebar';
import ProjectLayout from './components/layout/ProjectLayout';

// Public Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import StudentLoginPage from './pages/StudentLoginPage';
import StudentRegisterPage from './pages/StudentRegisterPage';
import MentorLoginPage from './pages/MentorLoginPage';
import MentorRegisterPage from './pages/MentorRegisterPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ResearchPage from './pages/ResearchPage';
import AboutPage from './pages/AboutPage';

// Student Pages
import StudentDashboard from './pages/student/StudentDashboard';
import StudentNewProjectPage from './pages/student/StudentNewProjectPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import StudentProjectDetailPage from './pages/student/StudentProjectDetailPage';
import StudentQuestionsPage from './pages/student/StudentQuestionsPage';

// Evaluator Pages
import EvaluatorDashboard from './pages/EvaluatorDashboard';
import ProjectListPage from './pages/ProjectListPage';
import NewProjectPage from './pages/NewProjectPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import TechnicalDetailsPage from './pages/TechnicalDetailsPage';
import MissingAreasPage from './pages/MissingAreasPage';
import QuestionsPage from './pages/QuestionsPage';
import ConsistencyPage from './pages/ConsistencyPage';
import ReviewWorkspacePage from './pages/ReviewWorkspacePage';
import MaterialsPage from './pages/MaterialsPage';
import ReviewSessionsPage from './pages/ReviewSessionsPage';
import UploadPage from './pages/UploadPage';

// 8th Semester Extension Modules
import CrossSourceComparisonPage from './pages/CrossSourceComparisonPage';
import PresentationNotesPage from './pages/PresentationNotesPage';
import JournalRecommendationPage from './pages/JournalRecommendationPage';
import MentorLiveReviewPage from './pages/MentorLiveReviewPage';
import StudentLiveReviewPage from './pages/StudentLiveReviewPage';

// Admin Pages
import AdminDashboard from './pages/AdminDashboard';

// Protected Route Wrapper
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-12 text-center text-slate-500 text-sm">Validating session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role) && user.role !== 'admin') {
    if (user.role === 'student') return <Navigate to="/student/dashboard" replace />;
    return <Navigate to="/evaluator/dashboard" replace />;
  }
  return children;
};

// Workspace Layout with Responsive Sidebar
const DashboardLayout = ({ children }) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-4rem)] w-full">
      {/* Mobile Evaluator Sub-Bar for Quick Navigation */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between shadow-xs">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="flex items-center space-x-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg border border-slate-300 transition"
        >
          <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
          </svg>
          <span>Workspace Menu</span>
        </button>
        <span className="text-[11px] font-medium text-slate-400">Evaluator Workstation</span>
      </div>

      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 bg-slate-50 overflow-y-auto w-full min-w-0">
        {children}
      </main>
    </div>
  );
};

// Student Workspace Layout with StudentSidebar
const StudentDashboardLayout = ({ children }) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-4rem)] w-full">
      {/* Mobile Student Sub-Bar */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between shadow-xs">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="flex items-center space-x-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg border border-slate-300 transition"
        >
          <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
          </svg>
          <span>Student Menu</span>
        </button>
        <span className="text-[11px] font-medium text-slate-400">Student Portal</span>
      </div>

      <StudentSidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 bg-slate-50 overflow-y-auto w-full min-w-0">
        {children}
      </main>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50">
          <Navbar />
          <div className="flex-1">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/student/login" element={<StudentLoginPage />} />
              <Route path="/student/register" element={<StudentRegisterPage />} />
              <Route path="/register/student" element={<StudentRegisterPage />} />
              <Route path="/mentor/login" element={<MentorLoginPage />} />
              <Route path="/mentor/register" element={<MentorRegisterPage />} />
              <Route path="/register/mentor" element={<MentorRegisterPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/research" element={<div className="p-6 lg:p-10"><ResearchPage /></div>} />
              <Route path="/about" element={<div className="p-6 lg:p-10"><AboutPage /></div>} />

              {/* Student Portal Protected Routes */}
              <Route
                path="/student/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentDashboard />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/profile"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentProfilePage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/project"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentProjectDetailPage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/projects"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentDashboard />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/projects/new"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentNewProjectPage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/projects/:id"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentProjectDetailPage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/questions"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentQuestionsPage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/projects/:id/questions"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <StudentQuestionsPage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/journals"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardLayout>
                      <JournalRecommendationPage />
                    </StudentDashboardLayout>
                  </ProtectedRoute>
                }
              />

              {/* Protected Evaluator & Mentor Routes */}
              <Route path="/dashboard" element={<Navigate to="/evaluator/dashboard" replace />} />
              <Route path="/mentor/dashboard" element={<Navigate to="/evaluator/dashboard" replace />} />
              <Route path="/mentor/projects" element={<Navigate to="/evaluator/projects" replace />} />
              <Route
                path="/evaluator/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <EvaluatorDashboard />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              <Route path="/projects" element={<Navigate to="/evaluator/projects" replace />} />
              <Route
                path="/evaluator/projects"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin', 'student']}>
                    <DashboardLayout>
                      <ProjectListPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              <Route path="/projects/new" element={<Navigate to="/evaluator/projects/new" replace />} />
              <Route
                path="/evaluator/projects/new"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <NewProjectPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/upload"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin', 'student']}>
                    <DashboardLayout>
                      <UploadPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/voice-analysis"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin', 'student']}>
                    <DashboardLayout>
                      <UploadPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route path="/upload/voice" element={<Navigate to="/voice-analysis" replace />} />

              <Route
                path="/cross-source-comparison"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <CrossSourceComparisonPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cross-source-comparison/:id"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <CrossSourceComparisonPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/presentation-notes"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <PresentationNotesPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/journal-recommendations"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin', 'student']}>
                    <DashboardLayout>
                      <JournalRecommendationPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              <Route path="/sessions" element={<Navigate to="/evaluator/sessions" replace />} />
              <Route
                path="/evaluator/sessions"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <ReviewSessionsPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              {/* Nested Project Sub-Tabs Routes */}
              <Route path="/projects/:id" element={<Navigate to="/evaluator/projects/:id" replace />} />
              <Route
                path="/evaluator/projects/:id"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <DashboardLayout>
                      <ProjectLayout />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              >
                <Route index element={<ProjectDetailPage />} />
                <Route path="technical" element={<TechnicalDetailsPage />} />
                <Route path="analysis" element={<TechnicalDetailsPage />} />
                <Route path="missing" element={<MissingAreasPage />} />
                <Route path="missing-areas" element={<MissingAreasPage />} />
                <Route path="questions" element={<QuestionsPage />} />
                <Route path="consistency" element={<CrossSourceComparisonPage />} />
                <Route path="notes" element={<PresentationNotesPage />} />
                <Route path="presentation-notes" element={<PresentationNotesPage />} />
                <Route path="journals" element={<JournalRecommendationPage />} />
                <Route path="review" element={<ReviewWorkspacePage />} />
                <Route path="report" element={<ReviewWorkspacePage />} />
                <Route path="reports" element={<ReviewWorkspacePage />} />
                <Route path="materials" element={<MaterialsPage />} />
              </Route>

              {/* Live Review Session Pages (Standalone immersive layouts) */}
              <Route
                path="/evaluator/live-review/:sessionId"
                element={
                  <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                    <MentorLiveReviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/live-review/:sessionId"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentLiveReviewPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DashboardLayout>
                      <AdminDashboard />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
