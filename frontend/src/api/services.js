import api from './client';

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  deleteAccount: () => api.delete('/auth/account'),
};

export const projectAPI = {
  list: (params) => api.get('/projects', { params }),
  get: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
};

export const fileAPI = {
  uploadPdf: (projectId, formData) =>
    api.post(`/projects/${projectId}/upload/pdf`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadPpt: (projectId, formData) =>
    api.post(`/projects/${projectId}/upload/ppt`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadAudio: (projectId, formData) =>
    api.post(`/projects/${projectId}/upload/audio`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getFiles: (projectId) => api.get(`/projects/${projectId}/files`),
  getRecordings: (projectId) => api.get(`/projects/${projectId}/recordings`),
  deleteFile: (projectId, fileId) => api.delete(`/projects/${projectId}/files/${fileId}`),
};

export const analysisAPI = {
  runAnalysis: (projectId) => api.post(`/projects/${projectId}/analyze`),
  getAnalysis: (projectId) => api.get(`/projects/${projectId}/analysis`),
  getMissingAreas: (projectId) => api.get(`/projects/${projectId}/missing-areas`),
  verifyMissingArea: (projectId, areaId) => api.post(`/projects/${projectId}/missing-areas/${areaId}/verify`),
  getConsistency: (projectId) => api.get(`/projects/${projectId}/consistency`),
  getTranscripts: (projectId) => api.get(`/projects/${projectId}/transcript`),
  updateTranscript: (projectId, transcriptId, data) => api.put(`/projects/${projectId}/transcript/${transcriptId}`, data),
  explainTerm: (term, context) => api.post('/explain-term', { term, context }),
};


export const questionAPI = {
  list: (projectId, params) => api.get(`/projects/${projectId}/questions`, { params }),
  regenerate: (projectId, data = {}) => api.post(`/projects/${projectId}/questions/generate`, data),
  toggleAsked: (projectId, questionId) => api.post(`/projects/${projectId}/questions/${questionId}/asked`),
  update: (projectId, questionId, data) => api.put(`/projects/${projectId}/questions/${questionId}`, data),
  addCustom: (projectId, data) => api.post(`/projects/${projectId}/questions/add`, data),
  submitAnswer: (projectId, questionId, answer) => api.post(`/projects/${projectId}/questions/${questionId}/answer`, { answer }),
  submitAllAnswers: (projectId, answers) => api.post(`/projects/${projectId}/questions/submit-all`, { answers }),
  evaluateAnswer: (projectId, questionId, data) => api.post(`/projects/${projectId}/questions/${questionId}/evaluate-answer`, data),
  overrideEvaluation: (projectId, questionId, data) => api.put(`/projects/${projectId}/questions/${questionId}/mentor-evaluation`, data),
  updateApproval: (projectId, questionId, data) => api.put(`/projects/${projectId}/questions/${questionId}/approval`, data),
};

export const reviewAPI = {
  get: (projectId) => api.get(`/projects/${projectId}/review`),
  save: (projectId, data) => api.post(`/projects/${projectId}/review`, data),
  exportPdf: (projectId) => api.get(`/projects/${projectId}/review/export-pdf`, { responseType: 'blob' }),
  getExportPdfUrl: (projectId) => `${api.defaults.baseURL}/projects/${projectId}/review/export-pdf`,
};

export const sessionAPI = {
  list: () => api.get('/sessions'),
  create: (data) => api.post('/sessions', data),
};

export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getEvaluators: () => api.get('/admin/evaluators'),
  getMentors: () => api.get('/admin/mentors'),
};

export const demoAPI = {
  reset: () => api.post('/demo/seed'),
  getFlagship: () => api.get('/demo/flagship'),
};

// 8th Semester Multimodal Extensions API
export const liveSessionAPI = {
  start: (projectId, data) => api.post(`/projects/${projectId}/live-sessions/start`, data),
  sendFrame: (projectId, sessionId, data) => api.post(`/projects/${projectId}/live-sessions/${sessionId}/frame`, data),
  complete: (projectId, sessionId, data) => api.post(`/projects/${projectId}/live-sessions/${sessionId}/complete`, data),
  list: (projectId) => api.get(`/projects/${projectId}/live-sessions`),
};

export const crossSourceAPI = {
  get: (projectId) => api.get(`/projects/${projectId}/cross-source-comparison`),
  generate: (projectId) => api.post(`/projects/${projectId}/cross-source-comparison/generate`),
  verify: (projectId, categoryIndex) => api.post(`/projects/${projectId}/cross-source-comparison/${categoryIndex}/verify`),
  getSourceAvailability: (projectId) => api.get(`/projects/${projectId}/source-availability`),
};

export const notesAPI = {
  get: (projectId) => api.get(`/projects/${projectId}/presentation-notes`),
  generate: (projectId) => api.post(`/projects/${projectId}/presentation-notes/generate`),
  update: (projectId, data) => api.put(`/projects/${projectId}/presentation-notes`, data),
};

export const journalAPI = {
  recommend: (projectId, data) => api.post(`/projects/${projectId}/journal-recommendations`, data),
  getSaved: (projectId) => api.get(`/projects/${projectId}/journal-recommendations`),
  toggleShortlist: (projectId, data) => api.post(`/projects/${projectId}/journal-shortlist/toggle`, data),
  getShortlist: (projectId) => api.get(`/projects/${projectId}/journal-shortlist`),
};

// Mentor-Initiated Live Video Review API
export const liveReviewAPI = {
  createSession: (data) => api.post('/live-review/create', data),
  getStudentInvitations: () => api.get('/live-review/student/invitations'),
  respondInvitation: (sessionId, data) => api.post(`/live-review/${sessionId}/respond`, data),
  getSessionDetails: (sessionId) => api.get(`/live-review/${sessionId}/details`),
  transcribeChunk: (sessionId, data) => api.post(`/live-review/${sessionId}/transcribe-chunk`, data),
  generateQuestions: (sessionId, data = {}) => api.post(`/live-review/${sessionId}/generate-questions`, data),
  getQuestions: (sessionId) => api.get(`/live-review/${sessionId}/questions`),
  updateQuestion: (sessionId, questionId, data) => api.put(`/live-review/${sessionId}/questions/${questionId}`, data),
  rejectQuestion: (sessionId, questionId) => api.post(`/live-review/${sessionId}/questions/${questionId}/reject`),
  generateFollowUp: (sessionId, questionId, data) => api.post(`/live-review/${sessionId}/questions/${questionId}/follow-up`, data),
  selectQuestion: (sessionId, data) => api.post(`/live-review/${sessionId}/select-question`, data),
  sendFrameSnapshot: (sessionId, data) => api.post(`/live-review/${sessionId}/frame-snapshot`, data),
  evaluateAnswer: (sessionId, data) => api.post(`/live-review/${sessionId}/evaluate-answer`, data),
  overrideAnswer: (sessionId, answerId, data) => api.put(`/live-review/${sessionId}/answers/${answerId}/override`, data),
  getAnswers: (sessionId) => api.get(`/live-review/${sessionId}/answers`),
  endSession: (sessionId, data = {}) => api.post(`/live-review/${sessionId}/end`, data),
  getSummary: (sessionId) => api.get(`/live-review/${sessionId}/summary`),
  updateSummary: (sessionId, data) => api.put(`/live-review/${sessionId}/summary`, data),

  // Feature 5: Automatic PPT Notes Generation (Mentor Only)
  analyzeNotesDraft: (sessionId) => api.post(`/live-review/${sessionId}/notes/analyze`),
  getNotesStatus: (sessionId) => api.get(`/live-review/${sessionId}/notes/status`),
  getNotesPreview: (sessionId) => api.get(`/live-review/${sessionId}/notes/preview`),
  finalizeNotes: (sessionId) => api.post(`/live-review/${sessionId}/notes/finalize`),
  regenerateNotes: (sessionId) => api.post(`/live-review/${sessionId}/notes/regenerate`),
  downloadNotesPdfUrl: (sessionId) => `${api.defaults.baseURL}/live-review/${sessionId}/notes/download`,
  downloadNotes: (sessionId) => api.get(`/live-review/${sessionId}/notes/download`, { responseType: 'blob' }),
};


