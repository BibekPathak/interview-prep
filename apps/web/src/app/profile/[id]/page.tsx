'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';

type Profile = {
  userId: string;
  handle?: string | null;
  name?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  followers?: number;
  following?: number;
  posts?: Array<{ id: string; title: string; createdAt: string }>;
};

export default function ProfilePage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [following, setFollowing] = useState<boolean>(false);
  const [meId, setMeId] = useState<string | null>(null);

  useEffect(() => { setToken(localStorage.getItem('token')); }, []);
  useEffect(() => {
    try {
      const me = localStorage.getItem('me-id');
      if (me) setMeId(me);
    } catch {}
  }, []);
  useEffect(() => {
    if (!token || !id) return;
    const load = async () => {
      try {
        const res = await fetch(`http://localhost:4000/profiles/${id}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load profile');
        setProfile(data);
      } catch (e: any) {
        setError(e.message);
      }
    };
    load();
  }, [token, id]);

  const toggleFollow = async () => {
    if (!token || !id) return;
    if (meId && id === meId) return; // cannot follow self
    try {
      const res = await fetch(`http://localhost:4000/profiles/${id}/follow`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setFollowing(data.following);
    } catch {}
  };

  if (!token) return <main className="mx-auto max-w-3xl p-6">Log in to view profiles.</main>;
  if (!profile) return <main className="mx-auto max-w-3xl p-6">{error || 'Loading…'}</main>;

  const isMe = useMemo(() => meId && profile?.userId === meId, [meId, profile]);

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-8">
      {/* Hero Section with Cover Photo */}
      <div className="relative overflow-hidden rounded-2xl">
        <div className="h-48 bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 relative">
          <div className="absolute inset-0 bg-black/20"></div>
          <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black/40 to-transparent"></div>
        </div>
        
        {/* Profile Info Overlay */}
        <div className="relative -mt-16 px-6 pb-6">
          <div className="flex items-end gap-6">
            {/* Avatar */}
            <div className="relative">
              {profile.avatarUrl ? (
                <img 
                  src={profile.avatarUrl} 
                  alt="avatar" 
                  className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg" 
                />
              ) : (
                <div className="w-32 h-32 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 border-4 border-white shadow-lg flex items-center justify-center">
                  <span className="text-4xl font-bold text-white">
                    {(profile.name || profile.handle || profile.userId).slice(0,1).toUpperCase()}
                  </span>
                </div>
              )}
            </div>
            
            {/* Profile Details */}
            <div className="flex-1 pb-4">
              <h1 className="text-3xl font-bold text-white mb-2">
                {profile.name || profile.handle || profile.userId.slice(0,6)}
              </h1>
              <div className="flex items-center gap-6 text-white/90">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{profile.followers ?? 0}</span>
                  <span className="text-sm">followers</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{profile.following ?? 0}</span>
                  <span className="text-sm">following</span>
                </div>
              </div>
            </div>
            
            {/* Action Button */}
            {!isMe ? (
              <button 
                onClick={toggleFollow} 
                className={`px-6 py-2.5 rounded-full font-medium transition-all duration-200 ${
                  following 
                    ? 'bg-white/20 backdrop-blur-sm border border-white/30 text-white hover:bg-white/30' 
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg'
                }`}
              >
                {following ? 'Following' : 'Follow'}
              </button>
            ) : (
              <a 
                href="/profile/me" 
                className="px-6 py-2.5 bg-white/20 backdrop-blur-sm border border-white/30 rounded-full text-white hover:bg-white/30 transition-all duration-200 font-medium"
              >
                Edit Profile
              </a>
            )}
          </div>
        </div>
      </div>
      
      {/* Bio Section */}
      {profile.bio && (
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">About</h2>
          <p className="text-gray-700 leading-relaxed">{profile.bio}</p>
        </div>
      )}
      
      {/* Posts Section */}
      <div className="bg-white rounded-xl shadow-sm border">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-xl font-semibold text-gray-900">Posts</h2>
          <p className="text-sm text-gray-600 mt-1">Blog posts by this user</p>
        </div>
        
        <div className="p-6">
          {!profile.posts?.length ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-gray-500 font-medium">No posts yet</p>
              <p className="text-sm text-gray-400 mt-1">This user hasn't published any blog posts</p>
            </div>
          ) : (
            <div className="space-y-4">
              {profile.posts.map((p) => (
                <a 
                  key={p.id} 
                  href={`/blogs/${p.id}`} 
                  className="block p-4 rounded-lg border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all duration-200 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900 group-hover:text-indigo-700 transition-colors">
                        {p.title}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        Published on {new Date(p.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-indigo-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}


