'use client';
import { useEffect, useState } from 'react';

interface Interview {
  id: string;
  candidateId: string;
  interviewerId: string;
  startsAt: string;
  durationMin: number;
  type: string;
  status: string;
  category: string;
  meetingUrl?: string;
}

export default function InterviewDetailPage({ params }: { params: { id: string } }) {
  const [item, setItem] = useState<Interview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const load = async () => {
      setError(null);
      try {
        const token = localStorage.getItem('token') || '';
        const res = await fetch(`http://localhost:4000/interviews/${params.id}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load');
        setItem(data);
      } catch (e: any) {
        setError(e.message);
      }
    };
    load();
  }, [params.id]);

  const updateStatus = async (newStatus: string) => {
    setIsUpdating(true);
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch(`http://localhost:4000/interviews/${params.id}/status`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');
      setItem(prev => prev ? { ...prev, status: newStatus } : null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const formatDateTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const getCategoryColor = (cat: string) => {
    const colors = {
      frontend: 'bg-blue-100 text-blue-800',
      backend: 'bg-green-100 text-green-800',
      web3: 'bg-purple-100 text-purple-800',
      general: 'bg-gray-100 text-gray-800'
    };
    return colors[cat as keyof typeof colors] || colors.general;
  };

  const getStatusColor = (status: string) => {
    const colors = {
      scheduled: 'bg-yellow-100 text-yellow-800',
      live: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      canceled: 'bg-red-100 text-red-800'
    };
    return colors[status as keyof typeof colors] || colors.scheduled;
  };

  if (error) return (
    <main className="mx-auto max-w-4xl p-6">
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-600">{error}</p>
      </div>
    </main>
  );
  
  if (!item) return (
    <main className="mx-auto max-w-4xl p-6">
      <div className="flex justify-center items-center py-12">
        <p className="text-gray-500">Loading...</p>
      </div>
    </main>
  );

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">Interview Details</h1>
          <p className="text-gray-600 mt-1">ID: {item.id}</p>
        </div>
        <a 
          href="/interviews" 
          className="text-blue-600 hover:text-blue-800 transition-colors"
        >
          ← Back to Interviews
        </a>
      </div>

      {/* Main Info */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold mb-3">Interview Information</h2>
            <div className="space-y-3">
              <div>
                <span className="text-sm text-gray-600">Date & Time:</span>
                <p className="font-medium">{formatDateTime(item.startsAt)}</p>
              </div>
              <div>
                <span className="text-sm text-gray-600">Duration:</span>
                <p className="font-medium">{item.durationMin} minutes</p>
              </div>
              <div>
                <span className="text-sm text-gray-600">Type:</span>
                <p className="font-medium capitalize">{item.type.replace('_', ' ')}</p>
              </div>
              <div>
                <span className="text-sm text-gray-600">Category:</span>
                <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${getCategoryColor(item.category)}`}>
                  {item.category}
                </span>
              </div>
              <div>
                <span className="text-sm text-gray-600">Status:</span>
                <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                  {item.status}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold mb-3">Participants</h2>
            <div className="space-y-3">
              <div>
                <span className="text-sm text-gray-600">Candidate:</span>
                <p className="font-medium">{item.candidateId}</p>
              </div>
              <div>
                <span className="text-sm text-gray-600">Interviewer:</span>
                <p className="font-medium">{item.interviewerId}</p>
              </div>
            </div>
          </div>

          {/* Meeting URL */}
          {item.meetingUrl && (
            <div>
              <h2 className="text-xl font-semibold mb-3">Meeting Link</h2>
              <a
                href={item.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Join Meeting
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Status Actions */}
      <div className="border-t pt-6">
        <h2 className="text-xl font-semibold mb-4">Update Status</h2>
        <div className="flex gap-3">
          {['scheduled', 'live', 'completed', 'canceled'].map((status) => (
            <button
              key={status}
              disabled={isUpdating || item.status === status}
              className={`px-4 py-2 rounded-lg border transition-colors ${
                item.status === status
                  ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                  : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50'
              }`}
              onClick={() => updateStatus(status)}
            >
              {isUpdating ? 'Updating...' : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}


