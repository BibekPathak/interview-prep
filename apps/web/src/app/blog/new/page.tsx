'use client';

import { useState } from 'react';

export default function NewPostPage() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  return (
    <main className="mx-auto max-w-2xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">Write your interview experience</h1>
      <input
        className="w-full border rounded p-2"
        placeholder="Post title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        className="w-full h-64 border rounded p-2"
        placeholder="Your story..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <button
        className="bg-black text-white px-4 py-2 rounded disabled:opacity-50"
        disabled={!title || !content}
      >
        Save Draft
      </button>
    </main>
  );
}


