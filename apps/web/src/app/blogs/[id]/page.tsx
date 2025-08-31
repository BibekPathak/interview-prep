'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type BlogPost = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  authorId: string;
  authorRole: 'candidate' | 'interviewer';
  createdAt: string;
  comments: Array<{
    id: string;
    authorId: string;
    content: string;
    createdAt: string;
  }>;
  likesCount?: number;
  bookmarksCount?: number;
  // reposts removed
};

export default function BlogDetailPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [token, setToken] = useState<string | null>(null);
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<null | 'like' | 'bookmark'>(null);

  useEffect(() => {
    setToken(localStorage.getItem('token'));
  }, []);

  const load = async (tok: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`http://localhost:4000/blogs/${id}`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load post');
      setPost(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token || !id) return;
    load(token);
  }, [token, id]);

  const onAddComment = async () => {
    if (!token || !post || !comment.trim()) return;
    setCommentLoading(true);
    try {
      const res = await fetch(`http://localhost:4000/blogs/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: comment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add comment');
      setComment('');
      await load(token);
    } catch (e) {
    } finally {
      setCommentLoading(false);
    }
  };

  const onAction = async (action: 'like'|'bookmark') => {
    if (!token || !post) return;
    setActionLoading(action);
    try {
      const res = await fetch(`http://localhost:4000/blogs/${post.id}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      setPost((prev) => prev ? {
        ...prev,
        likesCount: action === 'like' ? data.likesCount : prev.likesCount,
        bookmarksCount: action === 'bookmark' ? data.bookmarksCount : prev.bookmarksCount,
      } : prev);
    } catch (e) {
    } finally {
      setActionLoading(null);
    }
  };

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
      <main className="mx-auto max-w-3xl p-6">
        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded">
          <p className="text-yellow-800 text-sm">Please log in to view this post.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <header className="flex items-center justify-between">
        <a href="/blogs" className="text-sm text-blue-600 hover:text-blue-700">← Back to Blogs</a>
      </header>

      {error && (
        <div className="bg-red-50 border border-red-200 p-3 rounded text-red-700 text-sm">{error}</div>
      )}

      {loading || !post ? (
        <div className="text-sm text-gray-600">Loading…</div>
      ) : (
        <div className="space-y-6">
          <article className="space-y-3">
            <h1 className="text-4xl font-extrabold tracking-tight">{post.title}</h1>
            <div className="text-xs text-muted">
              {formatDateTime(post.createdAt)} • <span className="capitalize">{post.authorRole}</span>
            </div>
            <div className="flex flex-wrap gap-1 mt-1">
              {post.tags?.map((t, idx) => (
                <span key={idx} className="tag">#{t}</span>
              ))}
            </div>
            <div className="card p-5">
              <div className="prose max-w-none whitespace-pre-wrap text-gray-800 dark:text-gray-100 leading-relaxed">
                {post.content}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <button disabled={actionLoading==='like'} onClick={() => onAction('like')} className="btn-outline hover:bg-gray-50">❤ {post.likesCount ?? 0}</button>
              <button disabled={actionLoading==='bookmark'} onClick={() => onAction('bookmark')} className="btn-outline hover:bg-gray-50">🔖 {post.bookmarksCount ?? 0}</button>
            </div>
          </article>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Comments</h2>
            {post.comments?.length ? (
              <div className="space-y-3">
                {post.comments.map((c) => (
                  <div key={c.id} className="card p-3">
                    <div className="text-xs text-gray-500 mb-1">{formatDateTime(c.createdAt)} • {c.authorId.slice(0, 6)}…</div>
                    <div className="text-sm text-gray-800 whitespace-pre-wrap">{c.content}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-600">No comments yet.</p>
            )}

            <div className="card p-3 space-y-2">
              <textarea
                className="border rounded w-full p-2 min-h-[80px]"
                placeholder="Add a comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <div className="flex justify-end">
                <button
                  onClick={onAddComment}
                  disabled={!comment.trim() || commentLoading}
                  className={`px-4 py-2 rounded text-white text-sm ${
                    !comment.trim() || commentLoading ? 'bg-gray-300 cursor-not-allowed' : 'btn-primary'
                  }`}
                >
                  {commentLoading ? 'Posting…' : 'Post Comment'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}


