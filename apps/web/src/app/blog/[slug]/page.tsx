type Params = { slug: string };

export default function BlogDetail({ params }: { params: Params }) {
  return (
    <main className="mx-auto max-w-3xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">{decodeURIComponent(params.slug)}</h1>
      <article className="prose">
        <p>Post content coming soon. This is a placeholder.</p>
      </article>
    </main>
  );
}


