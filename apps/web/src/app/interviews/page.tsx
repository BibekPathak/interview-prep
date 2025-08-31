'use client';
import { useEffect, useState } from 'react';

type Interview = {
  id: string;
  candidateId: string;
  interviewerId: string;
  startsAt: string;
  durationMin: number;
  type: string;
  status: string;
  category: string;
  meetingUrl?: string;
};

type User = {
  id: string;
  email: string;
  displayName: string;
  role: string;
};

export default function InterviewsListPage() {
  const [items, setItems] = useState<Interview[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<'candidate' | 'interviewer' | ''>('');
  const [category, setCategory] = useState<string>('');
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const token = localStorage.getItem('token') || '';
        const res = await fetch('http://localhost:4000/auth/me', { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (res.ok) setUser(data);
      } catch (e) {
        console.error('Failed to load user:', e);
      }
    };
    loadUser();
  }, []);

  useEffect(() => {
    const load = async () => {
      setError(null);
      try {
        const token = localStorage.getItem('token') || '';
        const params = new URLSearchParams();
        if (role) params.append('role', role);
        if (category) params.append('category', category);
        const qs = params.toString() ? `?${params.toString()}` : '';
        const res = await fetch(`http://localhost:4000/interviews${qs}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load');
        setItems(data);
      } catch (e: any) {
        setError(e.message);
      }
    };
    load();
  }, [role, category]);

  const formatDateTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      month: 'short',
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
      fullstack: 'bg-indigo-100 text-indigo-800',
      mobile: 'bg-orange-100 text-orange-800',
      devops: 'bg-teal-100 text-teal-800'
    };
    return colors[cat as keyof typeof colors] || colors.frontend;
  };

  const getStatusColor = (status: string) => {
    const colors = {
      scheduled: 'bg-yellow-100 text-yellow-800',
      in_progress: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
      no_show: 'bg-gray-100 text-gray-800'
    };
    return colors[status as keyof typeof colors] || colors.scheduled;
  };

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">My Interviews</h1>
        {user?.role === 'interviewer' && (
          <a 
            href="/interviews/new" 
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Schedule New Interview
          </a>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4 items-center">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">Category:</label>
          <select 
            className="border rounded-lg px-3 py-2 text-sm" 
            value={category} 
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            <option value="frontend">Frontend</option>
            <option value="backend">Backend</option>
            <option value="web3">Web3</option>
            <option value="fullstack">Fullstack</option>
            <option value="mobile">Mobile</option>
            <option value="devops">DevOps</option>
          </select>
        </div>
      </div>

      {/* Interviews List */}
      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No interviews found. {user?.role === 'interviewer' ? 'Schedule your first interview to get started!' : 'Interviews will appear here when scheduled by an interviewer.'}</p>
          </div>
        ) : (
          items.map((interview) => (
            <div key={interview.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="font-semibold text-lg">
                    <a href={`/interviews/${interview.id}`} className="hover:text-blue-600 transition-colors">
                      {formatDateTime(interview.startsAt)}
                    </a>
                  </h3>
                  <p className="text-sm text-gray-600">
                    {interview.durationMin} minutes • {interview.type}
                  </p>
                </div>
                <div className="flex gap-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getCategoryColor(interview.category)}`}>
                    {interview.category}
                  </span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(interview.status)}`}>
                    {interview.status}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-500">
                  <span>Candidate: {interview.candidateId}</span>
                  <span className="mx-2">•</span>
                  <span>Interviewer: {interview.interviewerId}</span>
                </div>

                {interview.meetingUrl && (
                  <a
                    href={interview.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 transition-colors"
                  >
                    Join Meeting
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}


