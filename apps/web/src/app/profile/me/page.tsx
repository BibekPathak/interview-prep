'use client';

import { useEffect, useState } from 'react';

type Profile = {
  userId: string;
  handle?: string | null;
  name?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  followers?: number;
  following?: number;
  bookmarks?: Array<{ id: string; postId: string; createdAt: string; post: { id: string; title: string; createdAt: string } }>;
};

export default function MyProfilePage() {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => { setToken(localStorage.getItem('token')); }, []);
  useEffect(() => {
    try {
      const token = localStorage.getItem('token');
      if (token && profile?.userId) localStorage.setItem('me-id', profile.userId);
    } catch {}
  }, [profile?.userId]);

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const bases = ['http://localhost:4000', 'http://localhost:4300'];
        let profileLoaded = false;
        for (const base of bases) {
          const res = await fetch(`${base}/profiles/me`, { headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) {
            const data = await res.json();
            setProfile(data);
            profileLoaded = true;
            // Load bookmarks
            const bmRes = await fetch(`${base}/profiles/me/bookmarks`, { headers: { Authorization: `Bearer ${token}` } });
            if (bmRes.ok) {
              const bmData = await bmRes.json();
              setProfile((p) => ({ ...(p as Profile), bookmarks: bmData }));
            }
            break;
          }
        }
        if (!profileLoaded) throw new Error('Profile endpoint not found');
      } catch (e: any) {
        setError(e.message);
      }
    };
    load();
  }, [token]);

  const update = async () => {
    if (!token || !profile) return;
    setSaving(true);
    try {
      const bases = ['http://localhost:4000', 'http://localhost:4300'];
      let saved = null as any;
      let usedBase = '';
      for (const base of bases) {
        const res = await fetch(`${base}/profiles/me`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ handle: profile.handle || undefined, name: profile.name || undefined, bio: profile.bio || undefined, avatarUrl: profile.avatarUrl || undefined }),
        });
        const data = await res.json();
        if (res.ok) { saved = data; usedBase = base; break; }
      }
      if (!saved) throw new Error('Failed to save profile');
      // Preserve bookmarks if fetch below fails
      setProfile((prev) => ({ ...(saved as Profile), bookmarks: (prev as Profile)?.bookmarks }));
      // Re-fetch bookmarks after save so UI doesn't drop them
      try {
        if (usedBase) {
          const bmRes = await fetch(`${usedBase}/profiles/me/bookmarks`, { headers: { Authorization: `Bearer ${token}` } });
          if (bmRes.ok) {
            const bmData = await bmRes.json();
            setProfile((p) => ({ ...(p as Profile), bookmarks: bmData }));
          }
        }
      } catch {}
    } catch (e) {
    } finally {
      setSaving(false);
    }
  };

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setProfile({ ...(profile as Profile), avatarUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  if (!token) return <main className="mx-auto max-w-3xl p-6">Log in to view your profile.</main>;
  if (!profile) return <main className="mx-auto max-w-3xl p-6">{error || 'Loading…'}</main>;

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
              {editing && (
                <label className="absolute bottom-0 right-0 bg-white rounded-full p-2 shadow-lg cursor-pointer hover:bg-gray-50 transition-colors">
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <input type="file" accept="image/*" onChange={onAvatarChange} className="hidden" />
                </label>
              )}
            </div>
            
            {/* Profile Details */}
            <div className="flex-1 pb-4">
              <h1 className="text-3xl font-bold text-white mb-2">
                {profile.handle || profile.name || profile.userId.slice(0,6)}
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
            
            {/* Edit Button */}
            {!editing && (
              <button 
                onClick={() => setEditing(true)} 
                className="px-6 py-2.5 bg-white/20 backdrop-blur-sm border border-white/30 rounded-full text-white hover:bg-white/30 transition-all duration-200 font-medium"
              >
                Edit Profile
              </button>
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
      
      {/* Edit Form */}
      {editing && (
        <div className="bg-white rounded-xl p-6 shadow-sm border space-y-6">
          <h2 className="text-xl font-semibold text-gray-900">Edit Profile</h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Handle</label>
              <input 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors" 
                value={profile.handle || ''} 
                onChange={(e) => setProfile({ ...(profile as Profile), handle: e.target.value })} 
                placeholder="your-handle" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
              <input 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors" 
                value={profile.name || ''} 
                onChange={(e) => setProfile({ ...(profile as Profile), name: e.target.value })} 
                placeholder="Your Name" 
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Bio</label>
            <textarea 
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors min-h-[100px]" 
              value={profile.bio || ''} 
              onChange={(e) => setProfile({ ...(profile as Profile), bio: e.target.value })} 
              placeholder="Tell us about yourself..." 
            />
          </div>
          
          <div className="flex items-center gap-3 pt-4">
            <button 
              onClick={() => setEditing(false)} 
              className="px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button 
              onClick={update} 
              disabled={saving} 
              className={`px-6 py-2.5 rounded-lg font-medium transition-colors ${
                saving 
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed' 
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}
      
      {/* Bookmarks Section */}
      <div className="bg-white rounded-xl shadow-sm border">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-xl font-semibold text-gray-900">Bookmarks</h2>
          <p className="text-sm text-gray-600 mt-1">Your saved blog posts</p>
        </div>
        
        <div className="p-6">
          {!profile.bookmarks?.length ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
              </div>
              <p className="text-gray-500 font-medium">No bookmarks yet</p>
              <p className="text-sm text-gray-400 mt-1">Start reading and bookmarking posts you like</p>
            </div>
          ) : (
            <div className="space-y-4">
              {profile.bookmarks.map((b) => (
                <a 
                  key={b.id} 
                  href={`/blogs/${b.post.id}`} 
                  className="block p-4 rounded-lg border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all duration-200 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900 group-hover:text-indigo-700 transition-colors">
                        {b.post.title}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        Bookmarked on {new Date(b.post.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-indigo-500 transition-colors" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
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


