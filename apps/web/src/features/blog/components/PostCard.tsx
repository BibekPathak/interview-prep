import Link from 'next/link';

export function PostCard({
  title,
  slug,
  tags,
}: {
  title: string;
  slug: string;
  tags: string[];
}) {
  return (
    <div className="border rounded p-4 hover:shadow-sm transition">
      <Link href={`/blog/${slug}`} className="text-lg font-semibold">
        {title}
      </Link>
      <div className="mt-2 flex gap-2 text-xs text-gray-500">
        {tags.map((t) => (
          <span key={t}>#{t}</span>
        ))}
      </div>
    </div>
  );
}


