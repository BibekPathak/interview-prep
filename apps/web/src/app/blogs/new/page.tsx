'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewBlogPostPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = localStorage.getItem('token');
    setToken(t);
  }, []);

  const tags = useMemo(() =>
    tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
  [tagsText]);

  const onSubmit = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('http://localhost:4000/blogs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          content,
          tags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = typeof data?.error === 'string' ? data.error : JSON.stringify(data?.error || data);
        throw new Error(errMsg);
      }
      router.push(`/blogs/${data.id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = title.trim().length >= 3 && content.trim().length >= 10;

  if (!token) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded">
          <p className="text-yellow-800 text-sm">Please log in to write a blog post.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Write a Blog Post</h1>
        <a href="/blogs" className="text-sm text-blue-600 hover:text-blue-700">Back to Blogs</a>
      </header>

      {error && (
        <div className="bg-red-50 border border-red-200 p-3 rounded text-red-700 text-sm">{error}</div>
      )}

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Title</label>
          <input
            className="border rounded w-full p-2"
            placeholder="Share your interview experience…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Content</label>
          <textarea
            className="border rounded w-full p-2 min-h-[220px]"
            placeholder="Write details, what went well, what was asked, tips…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Tags (comma separated)</label>
          <input
            className="border rounded w-full p-2"
            placeholder="frontend, system-design, dsa"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
        </div>
        
        <div className="flex items-center justify-end">
          <button
            onClick={onSubmit}
            disabled={!canSubmit || loading}
            className={`px-4 py-2 rounded text-white text-sm ${
              !canSubmit || loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {loading ? 'Publishing…' : 'Publish Post'}
          </button>
        </div>
      </div>
    </main>
  );
}


