import Fastify from 'fastify';
import cors from '@fastify/cors';
import { PrismaClient } from '@prisma/client';
import jwt from '@fastify/jwt';
import { z } from 'zod';

const app = Fastify();
const prisma = new PrismaClient();

app.register(cors, { origin: true, credentials: true });
// For local development, force a stable JWT secret to match auth-service
app.register(jwt, { secret: 'dev-secret' });

// Debug: log basic startup info
// eslint-disable-next-line no-console
console.log('[interviews-service] JWT secret configured:', process.env.JWT_SECRET ? 'env-provided' : 'using dev-secret');

app.get('/health', async () => ({ ok: true }));

const scheduleSchema = z.object({
  candidateId: z.string().optional(),
  interviewerId: z.string(),
  startsAt: z.string(),
  durationMin: z.number().int().min(15).max(180),
  type: z.enum(['coding', 'behavioral', 'system_design']).default('coding'),
  category: z.enum(['frontend', 'backend', 'web3', 'fullstack', 'mobile', 'devops']).default('frontend'),
  meetingUrl: z.string().optional(),
});

// Status mapping between API (client) and DB
function toDbStatus(status: string): string {
  if (status === 'live') return 'in_progress';
  if (status === 'canceled') return 'cancelled';
  return status;
}

function toClientStatus(status: string): string {
  if (status === 'in_progress') return 'live';
  if (status === 'cancelled') return 'canceled';
  return status;
}

// Special route for mock AI interviews (no authentication required)
app.post('/mock', async (req, reply) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
  
  const interview = await prisma.interview.create({
    data: {
      candidateId: parsed.data.candidateId || 'mock-candidate',
      interviewerId: parsed.data.interviewerId,
      startsAt: new Date(parsed.data.startsAt),
      durationMin: parsed.data.durationMin,
      type: parsed.data.type,
      category: parsed.data.category,
      meetingUrl: parsed.data.meetingUrl,
      status: 'scheduled',
    } as any,
  });
  return interview;
});

app.post('/', async (req: any, reply) => {
  // eslint-disable-next-line no-console
  console.log('[interviews-service] POST / - Authorization:', req.headers.authorization || 'none');
  try {
    await req.jwtVerify();
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] JWT verification failed:', err?.message || err);
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  if (!req.user || req.user.role !== 'interviewer') {
    return reply.code(403).send({ error: 'Forbidden: interviewer role required' });
  }
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
  try {
    const interview = await prisma.interview.create({
      data: {
        candidateId: parsed.data.candidateId || req.user.sub,
        interviewerId: parsed.data.interviewerId,
        startsAt: new Date(parsed.data.startsAt),
        durationMin: parsed.data.durationMin,
        type: parsed.data.type,
        category: parsed.data.category,
        meetingUrl: parsed.data.meetingUrl,
        status: 'scheduled',
      } as any,
    });
    return interview;
  } catch (dbErr: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] DB error on create:', dbErr?.message || dbErr);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

app.get('/', async (req: any, reply) => {
  // eslint-disable-next-line no-console
  console.log('[interviews-service] GET / - Authorization:', req.headers.authorization || 'none');
  try {
    await req.jwtVerify();
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] JWT verification failed:', err?.message || err);
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  const q = (req.query || {}) as { role?: 'candidate' | 'interviewer'; status?: string; category?: 'frontend'|'backend'|'web3'|'fullstack'|'mobile'|'devops' };
  const filters: any[] = [];
  if (!q.role || q.role === 'candidate') {
    filters.push({ candidateId: req.user.sub });
  }
  if (!q.role || q.role === 'interviewer') {
    filters.push({ interviewerId: req.user.sub });
  }
  const where: any = filters.length > 1 ? { OR: filters } : filters[0] || {};
  if (q.status) where.status = toDbStatus(q.status);
  if (q.category) where.category = q.category;
  try {
    const list = await prisma.interview.findMany({ where, orderBy: { startsAt: 'desc' } });
    // Map DB status to client-facing values
    return list.map((i: any) => ({ ...i, status: toClientStatus(i.status) }));
  } catch (dbErr: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] DB error on findMany:', dbErr?.message || dbErr);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

app.get('/:id', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  try {
    const interview: any = await prisma.interview.findUnique({ where: { id } });
    if (!interview) return reply.code(404).send({ error: 'Not found' });
    interview.status = toClientStatus(interview.status);
    return interview;
  } catch (dbErr: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] DB error on findUnique:', dbErr?.message || dbErr);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

app.patch('/:id/status', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  if (!req.user || req.user.role !== 'interviewer') {
    return reply.code(403).send({ error: 'Forbidden: interviewer role required' });
  }
  const { id } = req.params as { id: string };
  const body = z.object({ status: z.enum(['scheduled', 'live', 'completed', 'canceled', 'no_show']) }).safeParse(req.body);
  if (!body.success) return reply.code(400).send({ error: body.error.flatten() });
  try {
    const updated: any = await prisma.interview.update({ where: { id }, data: { status: toDbStatus(body.data.status) as any } });
    updated.status = toClientStatus(updated.status);
    return updated;
  } catch (dbErr: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] DB error on update:', dbErr?.message || dbErr);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

// Feedback submission endpoint
app.post('/:id/feedback', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  
  const { id } = req.params as { id: string };
  const feedbackSchema = z.object({
    rating: z.number().min(1).max(5),
    feedback: z.string().min(1),
    passed: z.boolean().optional() // Only required for interviewers
  });
  
  const body = feedbackSchema.safeParse(req.body);
  if (!body.success) return reply.code(400).send({ error: body.error.flatten() });
  
  try {
    // Check if user is part of this interview
    const interview = await prisma.interview.findUnique({ where: { id } });
    if (!interview) return reply.code(404).send({ error: 'Interview not found' });
    
    if (interview.candidateId !== req.user.sub && interview.interviewerId !== req.user.sub) {
      return reply.code(403).send({ error: 'Forbidden: not part of this interview' });
    }
    
    // Validate that passed is provided for interviewers
    if (req.user.role === 'interviewer' && body.data.passed === undefined) {
      return reply.code(400).send({ error: 'Pass/fail decision is required for interviewers' });
    }
    
    // Create or update feedback
    const feedbackData = {
      interviewId: id,
      userId: req.user.sub,
      rating: body.data.rating,
      feedback: body.data.feedback,
      ...(req.user.role === 'interviewer' && { passed: body.data.passed })
    };
    
    // Check if feedback already exists
    const existingFeedback = await prisma.interviewFeedback.findFirst({
      where: {
        interviewId: id,
        userId: req.user.sub
      }
    });
    
    let result;
    if (existingFeedback) {
      // Update existing feedback
      result = await prisma.interviewFeedback.update({
        where: { id: existingFeedback.id },
        data: feedbackData
      });
    } else {
      // Create new feedback
      result = await prisma.interviewFeedback.create({
        data: feedbackData
      });
    }
    
    return result;
  } catch (dbErr: any) {
    // eslint-disable-next-line no-console
    console.error('[interviews-service] DB error on feedback:', dbErr?.message || dbErr);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

// Blogs: CRUD and comments
const blogCreateSchema = z.object({
  title: z
    .string()
    .transform((s) => s.trim())
    .refine((v) => v.length > 0, 'Title is required'),
  content: z
    .string()
    .transform((s) => s.trim())
    .refine((v) => v.length > 0, 'Content is required'),
  tags: z
    .preprocess((val) => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') return val.split(',').map((t) => String(t).trim()).filter(Boolean);
      return [];
    }, z.array(z.string()))
    .default([]),
  interviewId: z.string().optional(),
});

app.get('/blogs', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const q = (req.query || {}) as { authorId?: string; tag?: string };
  const where: any = {};
  if (q.authorId) where.authorId = q.authorId;
  if (q.tag) where.tags = { has: q.tag };
  const posts = await (prisma as any).blogPost.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { comments: true },
  });
  return posts;
});

app.get('/blogs/:id', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const post = await (prisma as any).blogPost.findUnique({ where: { id }, include: { comments: true } });
  if (!post) return reply.code(404).send({ error: 'Not found' });
  return post;
});

app.post('/blogs', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const body = blogCreateSchema.safeParse(req.body);
  if (!body.success) {
    const message = (body.error.issues || []).map((i) => i.message).join(', ') || 'Invalid payload';
    return reply.code(400).send({ error: message });
  }
  const role = req.user?.role === 'interviewer' ? 'interviewer' : 'candidate';
  const created = await (prisma as any).blogPost.create({
    data: {
      authorId: req.user.sub,
      authorRole: role as any,
      title: body.data.title,
      content: body.data.content,
      tags: body.data.tags,
      interviewId: body.data.interviewId,
    },
  });
  return created;
});

app.patch('/blogs/:id', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const body = blogCreateSchema.partial().safeParse(req.body);
  if (!body.success) return reply.code(400).send({ error: body.error.flatten() });
  const existing = await (prisma as any).blogPost.findUnique({ where: { id } });
  if (!existing) return reply.code(404).send({ error: 'Not found' });
  if (existing.authorId !== req.user.sub) return reply.code(403).send({ error: 'Forbidden' });
  const updated = await (prisma as any).blogPost.update({ where: { id }, data: body.data });
  return updated;
});

app.delete('/blogs/:id', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const existing = await (prisma as any).blogPost.findUnique({ where: { id } });
  if (!existing) return reply.code(404).send({ error: 'Not found' });
  if (existing.authorId !== req.user.sub) return reply.code(403).send({ error: 'Forbidden' });
  await (prisma as any).blogPost.delete({ where: { id } });
  return { ok: true };
});

const commentSchema = z.object({ content: z.string().min(1) });

app.post('/blogs/:id/comments', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const body = commentSchema.safeParse(req.body);
  if (!body.success) return reply.code(400).send({ error: body.error.flatten() });
  const post = await (prisma as any).blogPost.findUnique({ where: { id } });
  if (!post) return reply.code(404).send({ error: 'Not found' });
  const comment = await (prisma as any).blogComment.create({
    data: { postId: id, authorId: req.user.sub, content: body.data.content },
  });
  return comment;
});

// Profiles
const profileSchema = z.object({ handle: z.string().min(2).max(30).optional(), name: z.string().max(80).optional(), bio: z.string().max(280).optional(), avatarUrl: z.string().url().optional() });

app.get('/profiles/me', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  try {
    const [me, followers, following] = await Promise.all([
      (prisma as any).userProfile.findUnique({ where: { userId: req.user.sub } }),
      (prisma as any).userFollow.count({ where: { followingId: req.user.sub } }),
      (prisma as any).userFollow.count({ where: { followerId: req.user.sub } })
    ]);
    return { ...(me || { userId: req.user.sub }), followers, following };
  } catch (e: any) {
    return reply.code(500).send({ error: e?.message || 'Internal Server Error' });
  }
});

app.get('/profiles/me/bookmarks', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  try {
    const bms = await (prisma as any).blogBookmark.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: 'desc' },
      select: { id: true, postId: true, createdAt: true }
    });
    const postIds = bms.map((b: any) => b.postId);
    const posts = await (prisma as any).blogPost.findMany({
      where: { id: { in: postIds } },
      select: { id: true, title: true, createdAt: true }
    });
    const map = new Map(posts.map((p: any) => [p.id, p]));
    const result = bms.map((b: any) => ({ id: b.id, createdAt: b.createdAt, post: map.get(b.postId) }));
    return result;
  } catch (e: any) {
    return reply.code(500).send({ error: e?.message || 'Internal Server Error' });
  }
});

app.post('/profiles/me', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const body = profileSchema.safeParse(req.body);
  if (!body.success) return reply.code(400).send({ error: body.error.flatten() });
  const existing = await (prisma as any).userProfile.findUnique({ where: { userId: req.user.sub } });
  const data = body.data as any;
  const saved = existing
    ? await (prisma as any).userProfile.update({ where: { userId: req.user.sub }, data })
    : await (prisma as any).userProfile.create({ data: { userId: req.user.sub, ...data } });
  return saved;
});

app.get('/profiles/:id', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const [prof, followers, following, posts] = await Promise.all([
    (prisma as any).userProfile.findUnique({ where: { userId: id } }),
    (prisma as any).userFollow.count({ where: { followingId: id } }),
    (prisma as any).userFollow.count({ where: { followerId: id } }),
    (prisma as any).blogPost.findMany({ where: { authorId: id }, orderBy: { createdAt: 'desc' } })
  ]);
  if (!prof) return reply.code(404).send({ error: 'Not found' });
  return { ...prof, followers, following, posts };
});

app.get('/profiles/search', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const q = ((req.query || {}) as any).q || '';
  if (!q || String(q).trim().length === 0) return [];
  const list = await (prisma as any).userProfile.findMany({
    where: {
      OR: [
        { handle: { contains: q, mode: 'insensitive' } },
        { name: { contains: q, mode: 'insensitive' } },
      ],
    },
    select: { userId: true, handle: true, name: true, avatarUrl: true },
    take: 20,
    orderBy: { createdAt: 'desc' },
  });
  return list;
});

// Blog actions (toggle)
async function toggleAction({ table, postId, userId }: { table: 'blogLike'|'blogBookmark'|'blogRepost'; postId: string; userId: string; }) {
  const delegate = (prisma as any)[table];
  const existing = await delegate.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
  if (existing) {
    await delegate.delete({ where: { postId_userId: { postId, userId } } });
    return false;
  } else {
    await delegate.create({ data: { postId, userId } });
    return true;
  }
}

async function recount(postId: string) {
  const [likes, bookmarks] = await Promise.all([
    (prisma as any).blogLike.count({ where: { postId } }),
    (prisma as any).blogBookmark.count({ where: { postId } }),
  ]);
  await (prisma as any).blogPost.update({ where: { id: postId }, data: { likesCount: likes, bookmarksCount: bookmarks } });
  return { likes, bookmarks };
}

app.post('/blogs/:id/like', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const liked = await toggleAction({ table: 'blogLike', postId: id, userId: req.user.sub });
  const counts = await recount(id);
  return { liked, likesCount: counts.likes };
});

app.post('/blogs/:id/bookmark', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  const bookmarked = await toggleAction({ table: 'blogBookmark', postId: id, userId: req.user.sub });
  const counts = await recount(id);
  return { bookmarked, bookmarksCount: counts.bookmarks };
});
// Follow / Unfollow
app.post('/profiles/:id/follow', async (req: any, reply) => {
  try { await req.jwtVerify(); } catch { return reply.code(401).send({ error: 'Unauthorized' }); }
  const { id } = req.params as { id: string };
  if (id === req.user.sub) return reply.code(400).send({ error: 'Cannot follow yourself' });
  const existing = await (prisma as any).userFollow.findUnique({ where: { followerId_followingId: { followerId: req.user.sub, followingId: id } } }).catch(() => null);
  if (existing) {
    await (prisma as any).userFollow.delete({ where: { followerId_followingId: { followerId: req.user.sub, followingId: id } } });
    return { following: false };
  }
  await (prisma as any).userFollow.create({ data: { followerId: req.user.sub, followingId: id } });
  return { following: true };
});


// Repost endpoint removed

app.listen({ port: 4300, host: '0.0.0.0' }).then(() => console.log('interviews-service on :4300'));


