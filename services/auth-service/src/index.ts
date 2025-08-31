import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import bcrypt from 'bcryptjs';

const app = Fastify();
const prisma = new PrismaClient();

app.register(cors, { origin: true, credentials: true });
// For local development, force a stable JWT secret to match other services
app.register(jwt, { secret: 'dev-secret' });

app.get('/health', async () => ({ ok: true }));

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().min(2),
  role: z.enum(['candidate', 'interviewer', 'admin']).default('candidate'),
});

app.post('/register', async (req, reply) => {
  console.log('Registration request received:', req.body);
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      console.log('Validation error:', parsed.error.flatten());
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    
    const { email, password, displayName, role } = parsed.data;
    console.log('Validated registration data:', { email, displayName, role });
    
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log('Email already registered:', email);
      return reply.code(409).send({ error: 'Email already registered' });
    }
    
    console.log('Hashing password...');
    const passwordHash = await bcrypt.hash(password, 10);
    
    console.log('Creating user in database...');
    const user = await prisma.user.create({
      data: { email, passwordHash, displayName, role },
    }).catch(err => {
      console.error('Database error during user creation:', err);
      throw err;
    });
    
    console.log('User created successfully:', { id: user.id, email: user.email });
    const token = app.jwt.sign({ sub: user.id, role: user.role, displayName: user.displayName });
    
    return { token, user: { id: user.id, email: user.email, displayName: user.displayName, role: user.role } };
  } catch (error) {
    console.error('Registration error:', error);
    return reply.code(500).send({ error: 'Internal server error during registration' });
  }
});

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });

app.post('/login', async (req, reply) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    const { email, password } = parsed.data;
    // Debug logs to help trace 500s
    console.log('[auth-service] Login attempt for:', email);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return reply.code(401).send({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return reply.code(401).send({ error: 'Invalid credentials' });
    const token = app.jwt.sign({ sub: user.id, role: user.role, displayName: user.displayName });
    return { token, user: { id: user.id, email: user.email, displayName: user.displayName, role: user.role } };
  } catch (err: any) {
    console.error('[auth-service] Login error:', err?.message || err);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

app.get('/me', async (req: any, reply) => {
  console.log('ME endpoint called with headers:', req.headers);
  
  try {
    console.log('Attempting to verify JWT token...');
    await req.jwtVerify();
    console.log('JWT verification successful, user:', req.user);
  } catch (err) {
    console.error('JWT verification failed:', err);
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  
  try {
    console.log('Looking up user with ID:', req.user.sub);
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } });
    
    if (!user) {
      console.log('User not found with ID:', req.user.sub);
      return reply.code(404).send({ error: 'User not found' });
    }
    
    console.log('User found:', { id: user.id, email: user.email, role: user.role });
    return { id: user.id, email: user.email, displayName: user.displayName, role: user.role };
  } catch (dbError) {
    console.error('Database error in /me endpoint:', dbError);
    return reply.code(500).send({ error: 'Internal server error' });
  }
});

// list users with optional role filter (secured)
app.get('/users', async (req: any, reply) => {
  try {
    await req.jwtVerify();
  } catch (err) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  const q = (req.query || {}) as { role?: 'candidate' | 'interviewer' | 'admin' };
  const where = q.role ? { role: q.role } : {};
  const users = await prisma.user.findMany({ where, select: { id: true, displayName: true, role: true, email: true } });
  return users;
});

app.get('/users/:id', async (req: any, reply) => {
  try {
    await req.jwtVerify();
  } catch (err) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  const { id } = req.params as { id: string };
  const user = await prisma.user.findUnique({ 
    where: { id }, 
    select: { id: true, displayName: true, role: true, email: true } 
  });
  if (!user) return reply.code(404).send({ error: 'User not found' });
  return user;
});

app.listen({ port: 4200, host: '0.0.0.0' }).then(() => console.log('auth-service on :4200'));


