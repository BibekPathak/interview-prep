'use client';

import { useEffect, useMemo, useState } from 'react';

type Interview = {
  id: string;
  candidateId: string;
  interviewerId: string;
  startsAt: string;
  durationMin: number;
  type: string;
  status: 'scheduled' | 'live' | 'completed' | 'canceled';
  category?: 'general' | 'frontend' | 'backend' | 'web3';
  meetingUrl?: string | null;
};

type CodingProblem = {
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  prompt: string;
  examples: Array<{ input: string; output: string }>;
};

const problemBank: Record<string, CodingProblem[]> = {
  general: [
    {
      title: 'Two Sum',
      difficulty: 'Easy',
      prompt:
        'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
      examples: [
        { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]' },
      ],
    },
  ],
  frontend: [
    {
      title: 'Debounce Function',
      difficulty: 'Medium',
      prompt:
        'Implement a debounce(fn, delay) utility that returns a debounced version of fn. Write a short example of usage as well.',
      examples: [
        { input: 'debounce(() => console.log("hi"), 300)', output: 'Logs after 300ms of inactivity' },
      ],
    },
  ],
  backend: [
    {
      title: 'Rate Limiter',
      difficulty: 'Medium',
      prompt:
        'Design an in-memory token bucket rate limiter function allowRequest(userId) that allows N requests per T seconds.',
      examples: [
        { input: 'N=3, T=10s', output: 'Only 3 requests succeed in any 10-second window' },
      ],
    },
  ],
  web3: [
    {
      title: 'Event Log Parser',
      difficulty: 'Medium',
      prompt:
        'Given an ABI and a hex log topic array, parse and return a readable event object. Assume an ERC20 Transfer event.',
      examples: [
        { input: 'topics=[Transfer signature, from, to], data=value', output: '{ from, to, value }' },
      ],
    },
  ],
};

export default function HomeDashboard() {
  const [token, setToken] = useState<string | null>(null);
  const [items, setItems] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showProblem, setShowProblem] = useState(false);
  const [activeProblem, setActiveProblem] = useState<CodingProblem | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<string[]>([]);

  useEffect(() => {
    const t = localStorage.getItem('token');
    setToken(t);
    
    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        // First get user info to determine role
        const meRes = await fetch('http://localhost:4000/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!meRes.ok) throw new Error('Failed to get user info');
        const userData = await meRes.json();
        setUserRole(userData.role);
        
        // Load interviews - for interviewers show all, for candidates show only their own
        const interviewsUrl = userData.role === 'interviewer' 
          ? 'http://localhost:4000/interviews' 
          : 'http://localhost:4000/interviews?role=candidate';
          
        const res = await fetch(interviewsUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load interviews');
        setItems(data);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  // Auto-update interview status when time comes
  useEffect(() => {
    if (!token || !items.length) return;

    const checkAndUpdateStatus = async () => {
      const now = new Date();
      const interviewsToUpdate = items.filter(
        (i) => i.status === 'scheduled' && new Date(i.startsAt) <= now
      );

      // Check for interviews starting soon (within 5 minutes)
      const interviewsStartingSoon = items.filter((i) => {
        if (i.status !== 'scheduled') return false;
        const startTime = new Date(i.startsAt);
        const timeUntilStart = startTime.getTime() - now.getTime();
        return timeUntilStart <= 5 * 60 * 1000 && timeUntilStart > 0;
      });

      // Check for interviews that should be completed (duration expired)
      const interviewsToComplete = items.filter((i) => {
        if (i.status !== 'live') return false;
        const startTime = new Date(i.startsAt);
        const endTime = new Date(startTime.getTime() + i.durationMin * 60 * 1000);
        return now >= endTime;
      });

      // Check for live interviews ending soon (within 5 minutes of end time)
      const interviewsEndingSoon = items.filter((i) => {
        if (i.status !== 'live') return false;
        const startTime = new Date(i.startsAt);
        const endTime = new Date(startTime.getTime() + i.durationMin * 60 * 1000);
        const timeUntilEnd = endTime.getTime() - now.getTime();
        return timeUntilEnd <= 5 * 60 * 1000 && timeUntilEnd > 0;
      });

      // Show notifications for interviews starting soon
      interviewsStartingSoon.forEach((interview) => {
        const startTime = new Date(interview.startsAt);
        const timeUntilStart = Math.ceil((startTime.getTime() - now.getTime()) / 60000);
        const notification = `Interview starting in ${timeUntilStart} minute${timeUntilStart !== 1 ? 's' : ''}!`;
        
        if (!notifications.includes(notification)) {
          setNotifications(prev => [...prev, notification]);
          
          // Show browser notification if supported
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Interview Starting Soon', {
              body: `${interview.category} ${interview.type} interview starts in ${timeUntilStart} minute${timeUntilStart !== 1 ? 's' : ''}`,
              icon: '/favicon.ico'
            });
          }
          
          // Auto-remove notification after 10 seconds
          setTimeout(() => {
            setNotifications(prev => prev.filter(n => n !== notification));
          }, 10000);
        }
      });

      // Show notifications for interviews ending soon
      interviewsEndingSoon.forEach((interview) => {
        const startTime = new Date(interview.startsAt);
        const endTime = new Date(startTime.getTime() + interview.durationMin * 60 * 1000);
        const timeUntilEnd = Math.ceil((endTime.getTime() - now.getTime()) / 60000);
        const notification = `Interview ending in ${timeUntilEnd} minute${timeUntilEnd !== 1 ? 's' : ''}!`;
        
        if (!notifications.includes(notification)) {
          setNotifications(prev => [...prev, notification]);
          
          // Show browser notification if supported
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Interview Ending Soon', {
              body: `${interview.category} ${interview.type} interview ends in ${timeUntilEnd} minute${timeUntilEnd !== 1 ? 's' : ''}`,
              icon: '/favicon.ico'
            });
          }
          
          // Auto-remove notification after 10 seconds
          setTimeout(() => {
            setNotifications(prev => prev.filter(n => n !== notification));
          }, 10000);
        }
      });

      // Update interviews to live status
      for (const interview of interviewsToUpdate) {
        try {
          await fetch(`http://localhost:4000/interviews/${interview.id}/status`, {
            method: 'PATCH',
            headers: { 
              'Content-Type': 'application/json', 
              Authorization: `Bearer ${token}` 
            },
            body: JSON.stringify({ status: 'live' }),
          });
        } catch (error) {
          console.error('Failed to update interview status to live:', error);
        }
      }

      // Update interviews to completed status
      for (const interview of interviewsToComplete) {
        try {
          await fetch(`http://localhost:4000/interviews/${interview.id}/status`, {
            method: 'PATCH',
            headers: { 
              'Content-Type': 'application/json', 
              Authorization: `Bearer ${token}` 
            },
            body: JSON.stringify({ status: 'completed' }),
          });
        } catch (error) {
          console.error('Failed to update interview status to completed:', error);
        }
      }

      // Reload interviews if any were updated
      if (interviewsToUpdate.length > 0 || interviewsToComplete.length > 0) {
        const load = async () => {
          try {
            const interviewsUrl = userRole === 'interviewer' 
              ? 'http://localhost:4000/interviews' 
              : 'http://localhost:4000/interviews?role=candidate';
              
            const res = await fetch(interviewsUrl, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) setItems(data);
          } catch (e) {
            console.error('Failed to reload interviews:', e);
          }
        };
        load();
      }
    };

    // Check every 30 seconds for interviews that should go live
    const interval = setInterval(checkAndUpdateStatus, 30000);
    
    // Also check immediately
    checkAndUpdateStatus();

    return () => clearInterval(interval);
  }, [token, items, userRole, notifications]);

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(tick);
  }, []);

  const upcoming = useMemo(
    () =>
      items
        .filter((i) => i.status === 'scheduled' && new Date(i.startsAt) > now)
        .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt)),
    [items, now]
  );
  const live = useMemo(() => {
    return items.filter((i) => {
      const startTime = new Date(i.startsAt);
      const endTime = new Date(startTime.getTime() + i.durationMin * 60 * 1000);
      const isWithinWindow = now >= startTime && now < endTime;
      // Consider live if explicitly live and not past end, or if scheduled but currently within window
      return (i.status === 'live' && now < endTime) || (i.status === 'scheduled' && isWithinWindow);
    });
  }, [items, now]);
  const completed = useMemo(() => {
    const list = items.filter((i) => {
      const startTime = new Date(i.startsAt);
      const endTime = new Date(startTime.getTime() + i.durationMin * 60 * 1000);
      const timeHasPassed = now >= endTime;
      // Treat as completed if backend already marked completed, or time has passed (excluding canceled)
      return i.status === 'completed' || (timeHasPassed && i.status !== 'canceled');
    });
    return list.sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt));
  }, [items, now]);

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

  const pickProblem = (category?: string): CodingProblem => {
    const key = (category || 'general').toLowerCase();
    const bank = problemBank[key] || problemBank.general;
    return bank[Math.floor(Math.random() * bank.length)];
  };

  const onJoinLive = async (i: Interview) => {
    if (!token) return;
    try {
      await fetch(`http://localhost:4000/interviews/${i.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'live' }),
      });
    } catch {}

    // Redirect to custom WebRTC interview room
    window.location.href = `/interview-room/${i.id}`;
  };

  if (!token) {
  return (
      <main className="mx-auto max-w-5xl p-6">
        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded">
          <p className="text-yellow-800 text-sm">Please log in to see your interview dashboard.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <div>
        <h1 className="text-3xl font-bold">Your Interview Dashboard</h1>
          {userRole && (
            <p className="text-sm text-gray-600 mt-1">
              Role: <span className="font-medium capitalize">{userRole}</span>
              {userRole === 'interviewer' && ' • Showing interviews you conduct and participate in'}
              {userRole === 'candidate' && ' • Showing your scheduled interviews'}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          <a href="/interviews" className="px-4 py-2 rounded bg-gray-100 hover:bg-gray-200 text-sm text-gray-900">View All</a>
          {userRole === 'interviewer' && (
            <a href="/interviews/new" className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 text-sm">Schedule Interview</a>
          )}
        </div>
      </header>

      {error && (
        <div className="bg-red-50 border border-red-200 p-3 rounded text-red-700 text-sm">{error}</div>
      )}

      {/* Notifications */}
      {notifications.length > 0 && (
        <div className="space-y-2">
          {notifications.map((notification, index) => (
            <div key={index} className="bg-blue-50 border border-blue-200 p-3 rounded text-blue-700 text-sm flex items-center justify-between">
              <span>🔔 {notification}</span>
              <button 
                onClick={() => setNotifications(prev => prev.filter((_, i) => i !== index))}
                className="text-blue-500 hover:text-blue-700"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-gray-600">Loading interviews…</div>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-semibold mb-3">Live Interviews</h2>
            {live.length === 0 ? (
              <p className="text-sm text-gray-600">No interviews are live right now.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {live.map((i) => {
                  const startTime = new Date(i.startsAt);
                  const endTime = new Date(startTime.getTime() + i.durationMin * 60 * 1000);
                  const timeUntilEnd = endTime.getTime() - now.getTime();
                  const isEndingSoon = timeUntilEnd <= 5 * 60 * 1000 && timeUntilEnd > 0; // Within 5 minutes of end
                  
                  return (
                    <div key={i.id} className={`border rounded p-4 flex items-center justify-between ${isEndingSoon ? 'border-red-300 bg-red-50' : ''}`}>
                    <div>
                      <div className="font-medium">{i.category || 'general'} • {i.type}</div>
                      <div className="text-sm text-gray-600">Started {formatDateTime(i.startsAt)}</div>
                        <div className="text-xs text-blue-600 mt-1">
                          Role: {userRole === 'interviewer' ? 'Interviewer' : 'Candidate'}
                        </div>
                        {isEndingSoon && (
                          <div className="text-xs text-red-600 mt-1 font-medium">
                            ⏰ Ending soon! ({Math.ceil(timeUntilEnd / 60000)} min left)
                          </div>
                        )}
                    </div>
                    <button
                      onClick={() => onJoinLive(i)}
                        className={`px-4 py-2 rounded text-white text-sm ${
                          isEndingSoon 
                            ? 'bg-red-600 hover:bg-red-700' 
                            : 'bg-green-600 hover:bg-green-700'
                        }`}
                      >
                        {isEndingSoon ? 'Join Now' : 'Join Live'}
                    </button>
                  </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Upcoming</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-gray-600">No upcoming interviews scheduled.</p>
            ) : (
              <div className="space-y-3">
                {upcoming.map((i) => {
                  const startTime = new Date(i.startsAt);
                  const timeUntilStart = startTime.getTime() - now.getTime();
                  const isStartingSoon = timeUntilStart <= 5 * 60 * 1000 && timeUntilStart > 0; // Within 5 minutes
                  
                  return (
                    <div key={i.id} className={`border rounded p-4 flex items-center justify-between ${isStartingSoon ? 'border-orange-300 bg-orange-50' : ''}`}>
                    <div>
                      <div className="font-medium">{i.category || 'general'} • {i.type}</div>
                      <div className="text-sm text-gray-600">{formatDateTime(i.startsAt)} • {i.durationMin} min</div>
                        <div className="text-xs text-blue-600 mt-1">
                          Role: {userRole === 'interviewer' ? 'Interviewer' : 'Candidate'}
                        </div>
                        {isStartingSoon && (
                          <div className="text-xs text-orange-600 mt-1 font-medium">
                            ⏰ Starting soon! ({Math.ceil(timeUntilStart / 60000)} min)
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {isStartingSoon && (
                          <button
                            onClick={() => onJoinLive(i)}
                            className="px-3 py-1.5 rounded bg-orange-600 text-white hover:bg-orange-700 text-sm"
                          >
                            Join Now
                          </button>
                        )}
                        <a href={`/interviews/${i.id}`} className="px-3 py-1.5 rounded bg-gray-100 hover:bg-gray-200 text-sm text-gray-900">Details</a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Completed</h2>
            {completed.length === 0 ? (
              <p className="text-sm text-gray-600">No completed interviews yet.</p>
            ) : (
              <div className="space-y-3">
                {completed.map((i) => (
                  <div key={i.id} className="border rounded p-4 flex items-center justify-between">
                    <div>
                      <div className="font-medium">{i.category || 'general'} • {i.type}</div>
                      <div className="text-sm text-gray-600">{formatDateTime(i.startsAt)} • {i.durationMin} min</div>
                      <div className="text-xs text-blue-600 mt-1">
                        Role: {userRole === 'interviewer' ? 'Interviewer' : 'Candidate'}
                      </div>
                    </div>
                    <a href={`/interviews/${i.id}`} className="px-3 py-1.5 rounded bg-gray-100 hover:bg-gray-200 text-sm text-gray-900">View</a>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {showProblem && activeProblem && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-semibold">{activeProblem.title}</h3>
                <div className="text-sm text-gray-600">Difficulty: {activeProblem.difficulty}</div>
              </div>
              <button className="text-gray-500 hover:text-gray-700" onClick={() => setShowProblem(false)}>✕</button>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-6">{activeProblem.prompt}</p>
            <div className="space-y-2">
              <div className="font-medium text-sm">Examples</div>
              {activeProblem.examples.map((ex, idx) => (
                <div key={idx} className="bg-gray-50 rounded p-3 text-xs">
                  <div><span className="font-semibold">Input:</span> {ex.input}</div>
                  <div><span className="font-semibold">Output:</span> {ex.output}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 text-sm" onClick={() => setShowProblem(false)}>Got it</button>
            </div>
          </div>
    </div>
      )}
    </main>
  );
}
