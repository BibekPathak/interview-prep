import Fastify from 'fastify';
import proxy from '@fastify/http-proxy';
import cors from '@fastify/cors';
import { FastifyRequest } from 'fastify';

const app = Fastify();
app.register(cors, {
  origin: true,
  credentials: true,
  allowedHeaders: ['content-type', 'authorization', 'cache-control', 'accept'],
});

app.register(proxy, {
  upstream: 'http://localhost:4200',
  prefix: '/auth',
  http2: false,
  replyOptions: {
    rewriteRequestHeaders: (originalReq: any, headers: Record<string, any>) => {
      const { expect, Expect, ...rest } = headers as any;
      return {
        ...rest,
        authorization: originalReq.headers.authorization || headers.authorization,
      };
    },
  },
});

app.register(proxy, {
  upstream: 'http://localhost:4300',
  prefix: '/interviews',
  http2: false,
  replyOptions: {
    rewriteRequestHeaders: (originalReq: any, headers: Record<string, any>) => {
      const { expect, Expect, ...rest } = headers as any;
      return {
        ...rest,
        authorization: originalReq.headers.authorization || headers.authorization,
      };
    },
  },
});

// Blogs are hosted in interviews-service for now
app.register(proxy, {
  upstream: 'http://localhost:4300',
  prefix: '/blogs',
  rewritePrefix: '/blogs',
  http2: false,
  replyOptions: {
    rewriteRequestHeaders: (originalReq: any, headers: Record<string, any>) => {
      const { expect, Expect, ...rest } = headers as any;
      return {
        ...rest,
        authorization: originalReq.headers.authorization || headers.authorization,
      };
    },
  },
});

app.register(proxy, {
  upstream: 'http://localhost:4300',
  prefix: '/profiles',
  http2: false,
  replyOptions: {
    rewriteRequestHeaders: (originalReq: any, headers: Record<string, any>) => {
      return {
        ...headers,
        authorization: originalReq.headers.authorization || headers.authorization,
      };
    },
  },
});

app.register(proxy, {
  upstream: 'http://localhost:4400',
  prefix: '/mock-ai',
  http2: false,
  replyOptions: {
    rewriteRequestHeaders: (originalReq: any, headers: Record<string, any>) => {
      const { expect, Expect, ...rest } = headers as any;
      return {
        ...rest,
        authorization: originalReq.headers.authorization || headers.authorization,
      };
    },
  },
});

app.register(proxy, {
  upstream: 'http://localhost:5000',
  prefix: '/code-execution',
  http2: false,
  replyOptions: {
    rewriteRequestHeaders: (originalReq: any, headers: Record<string, any>) => {
      const { expect, Expect, ...rest } = headers as any;
      return {
        ...rest,
        authorization: originalReq.headers.authorization || headers.authorization,
      };
    },
  },
});

// Note: WebSocket connections go directly to the signaling server on port 4500
// The frontend should connect to ws://localhost:4500/interview-signaling/{interviewId}

app.get('/health', async () => ({ ok: true }));

app.listen({ port: 4000, host: '0.0.0.0' }).then(() => {
  // eslint-disable-next-line no-console
  console.log('api-gateway on :4000');
});


