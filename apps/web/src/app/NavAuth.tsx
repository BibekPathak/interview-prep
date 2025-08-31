'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function NavAuth() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userData, setUserData] = useState<{id: string, email: string, displayName: string, role: string} | null>(null);
  
  // Function to verify token with the server
  const verifyToken = async (token) => {
    if (!token) return false;
    
    try {
      console.log('Verifying token with server...');
      console.log('Token being verified:', token);
      const response = await fetch('http://localhost:4000/auth/me', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Cache-Control': 'no-cache'
        }
      });
      
      console.log('Token verification response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('User data from server:', data);
        setUserData(data);
        return true;
      } else {
        console.log('Token verification failed');
        // If verification fails, clear the invalid token
        localStorage.removeItem('token');
        return false;
      }
    } catch (error) {
      console.error('Error verifying token:', error);
      return false;
    }
  };
  
  useEffect(() => {
    // Check authentication status when component mounts
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('token');
        console.log('Token in NavAuth:', token ? 'exists' : 'not found');
        
        if (token) {
          // Verify token with server
          const isValid = await verifyToken(token);
          console.log('Token verification result:', isValid);
          setIsLoggedIn(isValid);
          console.log('isLoggedIn state set to:', isValid);
        } else {
          setIsLoggedIn(false);
          console.log('No token found, isLoggedIn set to false');
        }
      } catch (error) {
        console.error('Error checking authentication:', error);
        setIsLoggedIn(false);
      }
    };
    
    // Initial check - run after a small delay to ensure localStorage is available
    setTimeout(() => {
      checkAuth();
    }, 0);
    
    // Listen for storage events (when token is added/removed in other tabs)
    window.addEventListener('storage', checkAuth);
    
    // Custom event for auth changes within the same window
    window.addEventListener('auth-change', checkAuth);
    console.log('NavAuth: Event listeners added');
    
    return () => {
      window.removeEventListener('storage', checkAuth);
      window.removeEventListener('auth-change', checkAuth);
      console.log('NavAuth: Event listeners removed');
    };
  }, []);
  
  const handleLogout = () => {
    console.log('Logout clicked');
    localStorage.removeItem('token');
    setIsLoggedIn(false);
    
    // Dispatch auth-change event
    try {
      window.dispatchEvent(new Event('auth-change'));
      console.log('Auth-change event dispatched during logout');
    } catch (error) {
      console.error('Error dispatching auth-change event:', error);
    }
    
    window.location.href = '/';
  };
  
  const forceRecheck = async () => {
    console.log('Forcing re-check of authentication...');
    const token = localStorage.getItem('token');
    if (token) {
      const isValid = await verifyToken(token);
      console.log('Force re-check result:', isValid);
      setIsLoggedIn(isValid);
    } else {
      console.log('No token found during force re-check');
      setIsLoggedIn(false);
    }
  };

  return (
    <div className="ml-auto flex gap-3 items-center">
      {/* Only show Schedule link for interviewers */}
      {isLoggedIn && userData && userData.role === 'interviewer' && (
        <Link href="/interviews/new" className="mr-4">Schedule</Link>
      )}
      <button 
        onClick={forceRecheck} 
        className="text-xs bg-gray-200 px-2 py-1 rounded"
        title="Debug: Force re-check authentication"
      >
        ⟳
      </button>
      {isLoggedIn ? (
        <>
          <Link href="/profile/me" className="flex items-center gap-2 mr-2" title="My profile">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gray-200 text-gray-700 text-xs font-medium">
              {(userData?.displayName || userData?.email || 'U').slice(0,1).toUpperCase()}
            </span>
            <span className="hidden sm:inline text-sm">{userData?.displayName || userData?.email}</span>
          </Link>
          <button onClick={handleLogout} className="underline">Logout</button>
        </>
      ) : (
        <>
          <span className="text-red-600 mr-2">Unauthorized</span>
          <Link href="/login" className="underline">Login</Link>
          <Link href="/register" className="underline ml-3">Register</Link>
        </>
      )}
    </div>
  );
}