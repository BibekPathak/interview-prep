'use client';

import { useEffect, useState } from 'react';

type BlogPost = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  authorId: string;
  authorRole: 'candidate' | 'interviewer';
  createdAt: string;
  likesCount?: number;
  bookmarksCount?: number;
  repostsCount?: number;
};

export default function BlogsListPage() {
  const [token, setToken] = useState<string | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setToken(localStorage.getItem('token'));
  }, []);

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('http://localhost:4000/blogs', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load blog posts');
        const cleaned = Array.isArray(data)
          ? data.filter((p: any) => p && typeof p.title === 'string' && p.title.trim().length > 0)
          : [];
        setPosts(cleaned);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

  if (!token) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded">
          <p className="text-yellow-800 text-sm">Please log in to view blogs.</p>
        </div>
      </main>
    );
  }

  const postAction = async (postId: string, action: 'like'|'bookmark'|'repost') => {
    if (!token) return;
    try {
      const res = await fetch(`http://localhost:4000/blogs/${postId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      setPosts((prev) => prev.map((p) => {
        if (p.id !== postId) return p;
        if (action === 'like') return { ...p, likesCount: data.likesCount };
        if (action === 'bookmark') return { ...p, bookmarksCount: data.bookmarksCount };
        if (action === 'repost') return { ...p, repostsCount: data.repostsCount };
        return p;
      }));
    } catch (e) {
      // no-op UI error for now
    }
  };

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Community Blogs</h1>
          <p className="text-sm text-gray-600 mt-1">Interview experiences and tips from candidates and interviewers.</p>
        </div>
        <a href="/blogs/new" className="btn-primary text-sm">Write a Post</a>
      </header>

      {error && (
        <div className="bg-red-50 border border-red-200 p-3 rounded text-red-700 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="text-sm text-gray-600">Loading posts…</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {posts.length === 0 ? (
            <p className="text-sm text-gray-600">No posts yet. Be the first to share your experience!</p>
          ) : (
            posts.map((p) => (
              <div key={p.id} className="card p-4 card-hover">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <a href={`/blogs/${p.id}`} className="text-lg font-semibold hover:underline">{p.title}</a>
                    <div className="text-xs text-muted mt-0.5">
                      {formatDateTime(p.createdAt)} • <span className="capitalize">{p.authorRole}</span>
                      {p.authorId && (
                        <>
                          {' '}• <a className="hover:underline" href={`/profile/${p.authorId}`}>{(p.authorId || '').slice(0,6)}…</a>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {p.tags?.slice(0, 4)?.map((t, idx) => (
                      <span key={idx} className="tag">#{t}</span>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-gray-700 mt-2 line-clamp-2">
                  {(p.content || '').length > 220 ? `${(p.content || '').slice(0, 220)}…` : (p.content || '')}
                </p>
                <div className="flex items-center gap-3 mt-3 text-xs">
                  <button onClick={() => postAction(p.id, 'like')} className="btn-outline hover:bg-gray-50">❤ {p.likesCount ?? 0}</button>
                  <button onClick={() => postAction(p.id, 'bookmark')} className="btn-outline hover:bg-gray-50">🔖 {p.bookmarksCount ?? 0}</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
}


