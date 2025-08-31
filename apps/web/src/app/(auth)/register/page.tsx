'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('candidate');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    try {
      console.log('Submitting registration data:', { email, displayName, role });
      const res = await fetch('http://localhost:4000/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName, role }),
      });
      
      // Log the raw response for debugging
      console.log('Registration response status:', res.status);
      
      // Try to parse the response as JSON, but handle non-JSON responses
      let data;
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await res.json();
        console.log('Registration response data:', data);
      } else {
        const text = await res.text();
        console.log('Registration response text:', text);
        data = { error: text || 'Registration failed with non-JSON response' };
      }
      
      if (!res.ok) throw new Error(data.error || `Registration failed with status ${res.status}`);
      
      // After successful registration, redirect to login instead of auto-login
      router.push('/login');
    } catch (e: any) {
      console.error('Registration error:', e);
      setError(e.message || 'An unexpected error occurred during registration');
    }
  };

  return (
    <main className="mx-auto max-w-sm p-6 space-y-4">
      <h1 className="text-2xl font-bold">Create account</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input className="w-full border rounded p-2" placeholder="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      <input className="w-full border rounded p-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="w-full border rounded p-2" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <select className="w-full border rounded p-2" value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="candidate">Candidate</option>
        <option value="interviewer">Interviewer</option>
      </select>
      <button className="bg-black text-white px-4 py-2 rounded disabled:opacity-50" onClick={onSubmit} disabled={!email || !password || !displayName}>Register</button>
    </main>
  );
}


