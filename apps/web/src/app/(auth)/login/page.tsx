'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    try {
      console.log('Attempting login with:', { email });
      
      const res = await fetch('http://localhost:4000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      
      console.log('Login response status:', res.status);
      const data = await res.json();
      console.log('Login response data:', data);
      
      if (!res.ok) throw new Error(data.error || 'Login failed');
      
      // Store token in localStorage
      try {
        localStorage.setItem('token', data.token);
        console.log('Token stored in localStorage:', data.token);
        
        // Verify token was stored
        const storedToken = localStorage.getItem('token');
        console.log('Verified token in localStorage:', storedToken);
        
        // Force a reload to ensure the NavAuth component re-renders with the new token
        window.location.href = '/';
        return; // Stop execution here to allow the page reload
      } catch (storageError) {
        console.error('Error storing token:', storageError);
      }
      
      // Dispatch auth-change event to notify components about authentication change
      try {
        window.dispatchEvent(new Event('auth-change'));
        console.log('Auth-change event dispatched');
      } catch (eventError) {
        console.error('Error dispatching auth-change event:', eventError);
      }
      
      // Navigate to home page
      console.log('Navigating to home page');
      router.push('/');
    } catch (e: any) {
      console.error('Login error:', e);
      setError(e.message);
    }
  };

  return (
    <main className="mx-auto max-w-sm p-6 space-y-4">
      <h1 className="text-2xl font-bold">Login</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input className="w-full border rounded p-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="w-full border rounded p-2" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="bg-black text-white px-4 py-2 rounded disabled:opacity-50" onClick={onSubmit} disabled={!email || !password}>Login</button>
    </main>
  );
}


