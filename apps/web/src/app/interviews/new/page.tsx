'use client';
import { useEffect, useState } from 'react';

export default function NewInterviewPage() {
  const [candidateId, setCandidateId] = useState('');
  const [interviewerId, setInterviewerId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [durationMin, setDurationMin] = useState(60);
  const [type, setType] = useState<'coding' | 'behavioral' | 'system_design'>('coding');
  const [category, setCategory] = useState<'frontend' | 'backend' | 'web3' | 'fullstack' | 'mobile' | 'devops'>('frontend');
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [interviewers, setInterviewers] = useState<Array<{ id: string; displayName: string }>>([]);

  // Check user role and load interviewer list for selection
  useEffect(() => {
    const checkRoleAndLoadData = async () => {
      try {
        const token = localStorage.getItem('token') || '';
        
        // First check if user is an interviewer
        const meRes = await fetch('http://localhost:4000/auth/me', { 
          headers: { Authorization: `Bearer ${token}` } 
        });
        
        if (!meRes.ok) {
          throw new Error('Not authenticated');
        }
        
        const userData = await meRes.json();
        
        // Redirect if user is not an interviewer
        if (userData.role !== 'interviewer') {
          setError('Only interviewers can schedule interviews');
          // Redirect to interviews page after a short delay
          setTimeout(() => {
            window.location.href = '/interviews';
          }, 2000);
          return;
        }
        
        // Load interviewers list
        const res = await fetch('http://localhost:4000/auth/users?role=interviewer', { 
          headers: { Authorization: `Bearer ${token}` } 
        });
        const data = await res.json();
        if (res.ok) setInterviewers(data);
      } catch (e) {
        setError('Authentication error. Please log in again.');
      }
    };
    
    checkRoleAndLoadData();
  }, []);

  const onSubmit = async () => {
    setError(null); setCreatedId(null);
    try {
      const meRes = await fetch('http://localhost:4000/auth/me', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token') || ''}` }
      });
      if (!meRes.ok) throw new Error('Not logged in');
      const me = await meRes.json();
      if (!candidateId) setCandidateId(me.id);
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:4000/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ candidateId, interviewerId, startsAt, durationMin, type, category }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule');
      setCreatedId(data.id);
      
      // Redirect to home page after successful creation
      setTimeout(() => {
        window.location.href = '/';
      }, 1500);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <main className="mx-auto max-w-lg p-6 space-y-4">
      <h1 className="text-2xl font-bold">Schedule Interview</h1>
      
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded relative" role="alert">
          <span className="block sm:inline">{error}</span>
        </div>
      )}
      {createdId && <p className="text-green-700 text-sm">Created: {createdId}</p>}
      <input className="w-full border rounded p-2" placeholder="Candidate ID" value={candidateId} onChange={(e) => setCandidateId(e.target.value)} />
      <input className="w-full border rounded p-2" placeholder="Interviewer ID" value={interviewerId} onChange={(e) => setInterviewerId(e.target.value)} />
      <div className="text-xs text-gray-500">or choose interviewer:</div>
      <select className="w-full border rounded p-2" value={interviewerId} onChange={(e) => setInterviewerId(e.target.value)}>
        <option value="">Select interviewer</option>
        {interviewers.map((u) => (
          <option key={u.id} value={u.id}>{u.displayName}</option>
        ))}
      </select>
      <input className="w-full border rounded p-2" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
      <input className="w-full border rounded p-2" type="number" min={15} max={180} value={durationMin} onChange={(e) => setDurationMin(parseInt(e.target.value || '0', 10))} />
      <select className="w-full border rounded p-2" value={type} onChange={(e) => setType(e.target.value as any)}>
        <option value="coding">Coding</option>
        <option value="behavioral">Behavioral</option>
        <option value="system_design">System design</option>
      </select>
      <select className="w-full border rounded p-2" value={category} onChange={(e) => setCategory(e.target.value as any)}>
        <option value="frontend">Frontend</option>
        <option value="backend">Backend</option>
        <option value="web3">Web3</option>
        <option value="fullstack">Fullstack</option>
        <option value="mobile">Mobile</option>
        <option value="devops">DevOps</option>
      </select>
      <button className="bg-black text-white px-4 py-2 rounded" onClick={onSubmit} disabled={!candidateId || !interviewerId || !startsAt}>Create</button>
    </main>
  );
}


