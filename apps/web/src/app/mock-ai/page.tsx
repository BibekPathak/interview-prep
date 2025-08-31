'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Category {
  id: string;
  name: string;
  description: string;
  difficulty: string;
  duration: string;
}

interface InterviewPreferences {
  role: string;
  numQuestions: number;
  topics: string[];
  techStack: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  jobLevel: 'junior' | 'mid' | 'senior';
  duration: number;
  focusAreas?: string[];
}

interface Feedback {
  communicationSkills: number;
  technicalKnowledge: number;
  problemSolving: number;
  culturalFit: number;
  confidenceClarity: number;
  overallScore: number;
  strengths: string[];
  improvements: string[];
  transcript: string;
  duration: number;
  category: string;
  perQuestion?: Array<{
    question: string;
    answer: string;
    correct: boolean;
    score: number;
    explanation: string;
    suggestions: string;
  }>;
  detailedFeedback?: {
    technicalDepth: string;
    communicationStyle: string;
    problemSolvingApproach: string;
    areasOfExcellence: string[];
    criticalGaps: string[];
    recommendations: string[];
  };
  roleFit?: {
    score: number;
    assessment: string;
    readiness: 'ready' | 'needs_improvement' | 'not_ready';
  };
}

export default function MockAIPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('frontend');
  const [selectedDateTime, setSelectedDateTime] = useState<string>('');
  const [durationMin, setDurationMin] = useState(45);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [userToken, setUserToken] = useState<string | null>(null);
  const [scheduledInterview, setScheduledInterview] = useState<any>(null);
  const [isStartingCall, setIsStartingCall] = useState(false);
  const [callData, setCallData] = useState<any>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showPreferencesForm, setShowPreferencesForm] = useState(false);
  const [preferences, setPreferences] = useState<InterviewPreferences>({
    role: '',
    numQuestions: 10,
    topics: [],
    techStack: [],
    difficulty: 'medium',
    jobLevel: 'mid',
    duration: 45,
    focusAreas: []
  });

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    setUserToken(token);

    // Initialize default date/time to 15 minutes from now for convenience
    const d = new Date(Date.now() + 15 * 60 * 1000);
    setSelectedDateTime(formatForDateTimeLocal(d));
  }, [router]);

  // Helpers
  function pad(n: number) { return n < 10 ? `0${n}` : `${n}`; }
  function formatForDateTimeLocal(date: Date) {
    const yyyy = date.getFullYear();
    const mm = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const min = pad(date.getMinutes());
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  }

  const onScheduleEnhanced = async () => {
    if (!selectedDateTime || !preferences.role || preferences.topics.length === 0 || preferences.techStack.length === 0) {
      setError('Please fill in all required fields');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('http://localhost:4000/mock-ai/schedule-enhanced', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({ 
          category: selectedCategory, 
          durationMin: preferences.duration, 
          startsAt: new Date(selectedDateTime).toISOString(),
          preferences: preferences
        }),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule enhanced mock AI interview');
      setResult(data);
      setScheduledInterview(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Start the Vapi Scheduler assistant to gather details by voice and book the interview
  const startSchedulerCall = async () => {
    setIsStartingCall(true);
    setError(null);
    try {
      // Identify user
      const userRes = await fetch('http://localhost:4000/auth/me', {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      const userData = await userRes.json();

      const res = await fetch('http://localhost:4000/mock-ai/start-call', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({
          category: selectedCategory || 'frontend',
          candidateId: userData.id,
          interviewId: `sched-${Date.now()}`,
          mode: 'schedule'
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start scheduler call');
      setCallData(data);
      if (data.joinUrl && !data.demoMode) {
        window.open(data.joinUrl, '_blank', 'width=800,height=600');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsStartingCall(false);
    }
  };

  const startAICall = async () => {
    if (!scheduledInterview) {
      setError('No interview scheduled');
      return;
    }

    setIsStartingCall(true);
    setError(null);

    try {
      // Get user ID from token
      const userRes = await fetch('http://localhost:4000/auth/me', {
        headers: {
          'Authorization': `Bearer ${userToken}`
        }
      });
      const userData = await userRes.json();
      
      const res = await fetch('http://localhost:4000/mock-ai/start-call', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({ 
          category: selectedCategory,
          candidateId: userData.id,
          interviewId: scheduledInterview.id || 'mock-interview',
          preferences: scheduledInterview.preferences
        }),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start AI call');
      setCallData(data);
      
      // Open Vapi call in new window (only if not in demo mode)
      if (data.joinUrl && !data.demoMode) {
        window.open(data.joinUrl, '_blank', 'width=800,height=600');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsStartingCall(false);
    }
  };

  const completeInterview = async () => {
    if (!callData) {
      setError('No active call to complete');
      return;
    }

    setIsCompleting(true);
    setError(null);

    try {
      // For demo purposes, we'll use a mock transcript
      // In a real implementation, you'd get this from the Vapi call
      const mockTranscript = `I have experience with ${selectedCategory} development. I've worked on several projects using modern technologies and best practices. I'm comfortable with problem-solving and enjoy collaborating with teams.`;
      
      const res = await fetch('http://localhost:4000/mock-ai/complete', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({ 
          interviewId: callData.interviewId,
          transcript: mockTranscript,
          duration: durationMin * 60, // Convert to seconds
          category: selectedCategory
        }),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to complete interview');
      setFeedback(data.feedback);
      setCallData(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsCompleting(false);
    }
  };

  const formatDateTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const renderScoreBar = (score: number, label: string) => (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm font-bold">{score}/100</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${
            score >= 80 ? 'bg-green-500' : 
            score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
          }`}
          style={{ width: `${score}%` }}
        ></div>
      </div>
    </div>
  );

  if (!userToken) {
    return <div className="flex justify-center items-center min-h-screen">Loading...</div>;
  }

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-2">Mock AI Interview</h1>
        <p className="text-gray-600">Practice with our AI-powered interview system. Start a call and the agent will schedule your interview conversationally.</p>
      </div>

      {/* Hero: Start an Interview via Vapi Scheduler */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-6 text-white shadow">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
          <div className="flex-1">
            <h2 className="text-2xl font-semibold mb-2">Get Interview-Ready with AI-Powered Practice & Feedback</h2>
            <p className="opacity-90">Start a voice call with our AI agent to set up your mock interview. The agent will collect your preferences and schedule it for you.</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={startSchedulerCall}
              disabled={isStartingCall}
              className={`px-6 py-3 rounded-lg font-medium ${isStartingCall ? 'bg-white/30 cursor-not-allowed' : 'bg-white text-indigo-700 hover:bg-gray-100'}`}
            >
              {isStartingCall ? 'Starting…' : 'Start Voice Interview'}
            </button>
            <button
              onClick={() => setShowPreferencesForm(true)}
              className="px-6 py-3 rounded-lg font-medium bg-transparent border border-white text-white hover:bg-white/10"
            >
              Custom Interview
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Custom Interview Preferences Form */}
      {showPreferencesForm && (
        <div className="border border-gray-200 rounded-lg p-6 bg-white shadow">
          <h3 className="text-xl font-semibold mb-4">Customize Your Interview</h3>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium mb-2">Job Role *</label>
              <input
                type="text"
                value={preferences.role}
                onChange={(e) => setPreferences({...preferences, role: e.target.value})}
                placeholder="e.g., Frontend Developer, Full Stack Engineer"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Number of Questions</label>
              <select
                value={preferences.numQuestions}
                onChange={(e) => setPreferences({...preferences, numQuestions: parseInt(e.target.value)})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={5}>5 questions</option>
                <option value={10}>10 questions</option>
                <option value={15}>15 questions</option>
                <option value={20}>20 questions</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Topics to Cover *</label>
              <input
                type="text"
                value={preferences.topics.join(', ')}
                onChange={(e) => setPreferences({...preferences, topics: e.target.value.split(',').map(t => t.trim()).filter(t => t)})}
                placeholder="e.g., React, State Management, Performance"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Tech Stack *</label>
              <input
                type="text"
                value={preferences.techStack.join(', ')}
                onChange={(e) => setPreferences({...preferences, techStack: e.target.value.split(',').map(t => t.trim()).filter(t => t)})}
                placeholder="e.g., React, TypeScript, Node.js"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Difficulty Level</label>
              <select
                value={preferences.difficulty}
                onChange={(e) => setPreferences({...preferences, difficulty: e.target.value as any})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Job Level</label>
              <select
                value={preferences.jobLevel}
                onChange={(e) => setPreferences({...preferences, jobLevel: e.target.value as any})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="junior">Junior</option>
                <option value="mid">Mid-level</option>
                <option value="senior">Senior</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Duration (minutes)</label>
              <select
                value={preferences.duration}
                onChange={(e) => setPreferences({...preferences, duration: parseInt(e.target.value)})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
                <option value={90}>90 minutes</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Focus Areas</label>
              <input
                type="text"
                value={preferences.focusAreas?.join(', ') || ''}
                onChange={(e) => setPreferences({...preferences, focusAreas: e.target.value.split(',').map(t => t.trim()).filter(t => t)})}
                placeholder="e.g., System Design, Algorithms, Architecture"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button
              onClick={onScheduleEnhanced}
              disabled={isLoading}
              className={`px-6 py-2 rounded-lg font-medium ${
                isLoading ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {isLoading ? 'Scheduling...' : 'Schedule Custom Interview'}
            </button>
            <button
              onClick={() => setShowPreferencesForm(false)}
              className="px-6 py-2 rounded-lg font-medium border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Scheduled Interview Result */}
      {result && !callData && !feedback && (
        <div className="border border-green-200 rounded-lg p-6 bg-green-50">
          <div className="text-center">
            <h3 className="text-xl font-semibold text-green-800 mb-4">Interview Scheduled Successfully!</h3>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Role:</span>
                  <span className="ml-2 font-medium">{result.preferences?.role || result.category}</span>
                </div>
                <div>
                  <span className="text-gray-600">Duration:</span>
                  <span className="ml-2 font-medium">{result.durationMin} minutes</span>
                </div>
                <div>
                  <span className="text-gray-600">Date:</span>
                  <span className="ml-2 font-medium">{formatDateTime(result.startsAt)}</span>
                </div>
                <div>
                  <span className="text-gray-600">Interviewer:</span>
                  <span className="ml-2 font-medium">{result.interviewer}</span>
                </div>
              </div>

              {result.preferences && (
                <div className="text-left bg-white p-4 rounded-lg">
                  <h4 className="font-semibold mb-2">Interview Details:</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Tech Stack:</span>
                      <span className="ml-2 font-medium">{result.preferences.techStack.join(', ')}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Topics:</span>
                      <span className="ml-2 font-medium">{result.preferences.topics.join(', ')}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Difficulty:</span>
                      <span className="ml-2 font-medium capitalize">{result.preferences.difficulty}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Level:</span>
                      <span className="ml-2 font-medium capitalize">{result.preferences.jobLevel}</span>
                    </div>
                  </div>
              </div>
              )}

              <div className="text-left">
                <p className="text-sm text-gray-600 mb-2">Generated Questions Preview:</p>
                <ul className="text-sm space-y-1">
                  {result.questions?.map((question: string, index: number) => (
                    <li key={index} className="flex items-start">
                      <span className="text-blue-600 mr-2">•</span>
                      {question}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4">
                <button
                  className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                    isStartingCall
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                  onClick={startAICall}
                  disabled={isStartingCall}
                >
                  {isStartingCall ? 'Starting...' : 'Start AI Interview Call'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Call */}
      {callData && (
        <div className="border border-blue-200 rounded-lg p-6 bg-blue-50">
          <div className="text-center">
            <h3 className="text-xl font-semibold text-blue-800 mb-4">
              {callData.demoMode ? 'Demo Mode - AI Interview' : 'AI Interview in Progress'}
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              {callData.demoMode 
                ? 'This is a demo mode. No actual call will be made. Click the button below to see sample feedback.'
                : 'Your AI interview call is active. Complete the interview and then click the button below to get your feedback.'
              }
            </p>
            <button
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                isCompleting
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
              onClick={completeInterview}
              disabled={isCompleting}
            >
              {isCompleting ? 'Generating Feedback...' : 'Complete Interview & Get Feedback'}
            </button>
          </div>
        </div>
      )}

      {/* Enhanced Feedback Results */}
      {feedback && (
        <div className="border border-purple-200 rounded-lg p-6 bg-purple-50">
          <div className="text-center mb-6">
            <h3 className="text-2xl font-bold text-purple-800 mb-2">Interview Feedback</h3>
            <div className="text-4xl font-bold text-purple-600 mb-2">{feedback.overallScore}/100</div>
            <div className={`text-lg font-medium ${
              feedback.overallScore >= 80 ? 'text-green-600' : 
              feedback.overallScore >= 60 ? 'text-yellow-600' : 'text-red-600'
            }`}>
              {feedback.overallScore >= 80 ? 'Excellent' : 
               feedback.overallScore >= 60 ? 'Good' : 'Needs Improvement'}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Score Breakdown */}
            <div>
              <h4 className="text-lg font-semibold mb-4">Score Breakdown</h4>
              {renderScoreBar(feedback.communicationSkills, 'Communication Skills')}
              {renderScoreBar(feedback.technicalKnowledge, 'Technical Knowledge')}
              {renderScoreBar(feedback.problemSolving, 'Problem Solving')}
              {renderScoreBar(feedback.culturalFit, 'Cultural Fit')}
              {renderScoreBar(feedback.confidenceClarity, 'Confidence & Clarity')}
            </div>

            {/* Strengths and Improvements */}
            <div className="space-y-6">
              <div>
                <h4 className="text-lg font-semibold mb-3 text-green-700">Strengths</h4>
                <ul className="space-y-2">
                  {feedback.strengths.map((strength, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-green-600 mr-2">✓</span>
                      <span className="text-sm">{strength}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-lg font-semibold mb-3 text-orange-700">Areas for Improvement</h4>
                <ul className="space-y-2">
                  {feedback.improvements.map((improvement, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-orange-600 mr-2">→</span>
                      <span className="text-sm">{improvement}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Detailed Feedback */}
          {feedback.detailedFeedback && (
          <div className="mt-6 pt-6 border-t">
              <h4 className="text-lg font-semibold mb-4">Detailed Analysis</h4>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h5 className="font-medium mb-2">Technical Depth</h5>
                  <p className="text-sm text-gray-700">{feedback.detailedFeedback.technicalDepth}</p>
                </div>
                <div>
                  <h5 className="font-medium mb-2">Communication Style</h5>
                  <p className="text-sm text-gray-700">{feedback.detailedFeedback.communicationStyle}</p>
                </div>
                <div>
                  <h5 className="font-medium mb-2">Problem-Solving Approach</h5>
                  <p className="text-sm text-gray-700">{feedback.detailedFeedback.problemSolvingApproach}</p>
                </div>
                <div>
                  <h5 className="font-medium mb-2">Areas of Excellence</h5>
                  <ul className="text-sm text-gray-700 space-y-1">
                    {feedback.detailedFeedback.areasOfExcellence.map((area, index) => (
                      <li key={index}>• {area}</li>
                    ))}
                  </ul>
                </div>
          </div>
        </div>
      )}

          {/* Role Fit Assessment */}
          {feedback.roleFit && (
            <div className="mt-6 pt-6 border-t">
              <h4 className="text-lg font-semibold mb-4">Role Fit Assessment</h4>
              <div className="bg-white p-4 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">Role Readiness</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    feedback.roleFit.readiness === 'ready' ? 'bg-green-100 text-green-800' :
                    feedback.roleFit.readiness === 'needs_improvement' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {feedback.roleFit.readiness.replace('_', ' ').toUpperCase()}
                  </span>
            </div>
                <p className="text-sm text-gray-700">{feedback.roleFit.assessment}</p>
          </div>
            </div>
          )}

          {/* Per Question Feedback */}
          {feedback.perQuestion && feedback.perQuestion.length > 0 && (
            <div className="mt-6 pt-6 border-t">
              <h4 className="text-lg font-semibold mb-4">Question-by-Question Analysis</h4>
              <div className="space-y-4">
                {feedback.perQuestion.map((q, index) => (
                  <div key={index} className="bg-white p-4 rounded-lg border">
                    <div className="flex items-start justify-between mb-2">
                      <h5 className="font-medium">Question {index + 1}</h5>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          q.correct ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {q.correct ? 'Correct' : 'Incorrect'}
                        </span>
                        <span className="text-sm font-medium">{q.score}/100</span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 mb-2">{q.question}</p>
                    <p className="text-sm text-gray-600 mb-2"><strong>Your Answer:</strong> {q.answer}</p>
                    <p className="text-sm text-gray-700 mb-2"><strong>Explanation:</strong> {q.explanation}</p>
                    {q.suggestions && (
                      <p className="text-sm text-blue-700"><strong>Suggestions:</strong> {q.suggestions}</p>
                    )}
              </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 pt-6 border-t">
            <button
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
              onClick={() => {
                setScheduledInterview(null);
                setCallData(null);
                setFeedback(null);
                setResult(null);
                setShowPreferencesForm(false);
              }}
            >
              Schedule Another Interview
            </button>
          </div>
        </div>
      )}
    </main>
  );
}


