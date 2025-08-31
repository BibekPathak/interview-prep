'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

interface Interview {
  id: string;
  candidateId: string;
  interviewerId: string;
  startsAt: string;
  durationMin: number;
  type: string;
  status: string;
  category: string;
  candidateName?: string;
  interviewerName?: string;
}

interface User {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

interface FeedbackData {
  rating: number;
  feedback: string;
  passed?: boolean; // Only for interviewers
}

export default function InterviewFeedbackPage() {
  const params = useParams();
  const router = useRouter();
  const interviewId = params.id as string;
  
  const [interview, setInterview] = useState<Interview | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [passed, setPassed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const token = localStorage.getItem('token') || '';
        if (!token) {
          router.push('/login');
          return;
        }

        // Load user details
        const userRes = await fetch('http://localhost:4000/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const userData = await userRes.json();
        if (!userRes.ok) throw new Error('Failed to load user');
        setUser(userData);

        // Load interview details
        const interviewRes = await fetch(`http://localhost:4000/interviews/${interviewId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const interviewData = await interviewRes.json();
        if (!interviewRes.ok) throw new Error('Failed to load interview');
        setInterview(interviewData);

        // Load other participant's name
        if (userData.role === 'interviewer') {
          // Load candidate name
          const candidateRes = await fetch(`http://localhost:4000/auth/users/${interviewData.candidateId}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (candidateRes.ok) {
            const candidateData = await candidateRes.json();
            setInterview(prev => prev ? { ...prev, candidateName: candidateData.displayName } : null);
          }
        } else {
          // Load interviewer name
          const interviewerRes = await fetch(`http://localhost:4000/auth/users/${interviewData.interviewerId}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (interviewerRes.ok) {
            const interviewerData = await interviewerRes.json();
            setInterview(prev => prev ? { ...prev, interviewerName: interviewerData.displayName } : null);
          }
        }

      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [interviewId, router]);

  const handleSubmit = async () => {
    if (rating === 0) {
      setError('Please provide a rating');
      return;
    }

    if (user?.role === 'interviewer' && passed === null) {
      setError('Please select whether the candidate passed or failed');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const token = localStorage.getItem('token') || '';
      const feedbackData: FeedbackData = {
        rating,
        feedback,
        ...(user?.role === 'interviewer' && { passed })
      };

      const response = await fetch(`http://localhost:4000/interviews/${interviewId}/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(feedbackData)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to submit feedback');
      }

      // Redirect to home page with success message
      router.push('/?feedback=success');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const StarRating = ({ value, onChange }: { value: number; onChange: (rating: number) => void }) => (
    <div className="flex items-center space-x-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          onClick={() => onChange(star)}
          className={`text-2xl transition-colors ${
            star <= value ? 'text-yellow-400' : 'text-gray-300'
          } hover:text-yellow-400`}
        >
          ★
        </button>
      ))}
      <span className="ml-2 text-sm text-gray-600">
        {value > 0 ? `${value} star${value !== 1 ? 's' : ''}` : 'Click to rate'}
      </span>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (error && !interview) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 text-lg mb-4">{error}</div>
          <button
            onClick={() => router.push('/')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (!interview || !user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Interview not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-sm p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Interview Feedback
            </h1>
            <p className="text-gray-600">
              {user.role === 'interviewer' ? 'Rate the candidate' : 'Rate your interview experience'}
            </p>
          </div>

          {/* Interview Details */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <h2 className="font-semibold text-gray-900 mb-2">Interview Details</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Type:</span>
                <span className="ml-2 font-medium">{interview.category} {interview.type}</span>
              </div>
              <div>
                <span className="text-gray-600">Duration:</span>
                <span className="ml-2 font-medium">{interview.durationMin} minutes</span>
              </div>
              <div>
                <span className="text-gray-600">Date:</span>
                <span className="ml-2 font-medium">
                  {new Date(interview.startsAt).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-gray-600">
                  {user.role === 'interviewer' ? 'Candidate:' : 'Interviewer:'}
                </span>
                <span className="ml-2 font-medium">
                  {user.role === 'interviewer' 
                    ? interview.candidateName || 'Unknown'
                    : interview.interviewerName || 'Unknown'
                  }
                </span>
              </div>
            </div>
          </div>

          {/* Rating Section */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {user.role === 'interviewer' 
                ? 'Rate the candidate\'s performance' 
                : 'Rate your interview experience'
              }
            </label>
            <StarRating value={rating} onChange={setRating} />
          </div>

          {/* Feedback Section */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {user.role === 'interviewer' 
                ? 'Provide feedback for the candidate' 
                : 'Share your feedback about the interview'
              }
            </label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder={
                user.role === 'interviewer'
                  ? 'Share your thoughts about the candidate\'s technical skills, problem-solving approach, communication, and areas for improvement...'
                  : 'Share your thoughts about the interview process, questions asked, interviewer\'s approach, and overall experience...'
              }
            />
          </div>

          {/* Pass/Fail Section (Interviewers Only) */}
          {user.role === 'interviewer' && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Interview Result
              </label>
              <div className="flex space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="result"
                    value="pass"
                    checked={passed === true}
                    onChange={() => setPassed(true)}
                    className="mr-2 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-green-600 font-medium">Pass</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="result"
                    value="fail"
                    checked={passed === false}
                    onChange={() => setPassed(false)}
                    className="mr-2 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-red-600 font-medium">Fail</span>
                </label>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex justify-end space-x-4">
            <button
              onClick={() => router.push('/')}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-6 py-2 rounded-md font-medium transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
