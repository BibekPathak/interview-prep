import Fastify from 'fastify';
import cors from '@fastify/cors';
import fetch from 'node-fetch';
import { z } from 'zod';
declare const process: any;

const app = Fastify();
app.register(cors, { origin: true, credentials: true });

app.get('/health', async () => ({ ok: true }));

// In-memory store for Q/A gathered from Vapi during a call
const interviewQaStore: Map<string, Array<{ question: string; answer: string }>> = new Map();

// Interview scheduling schema
const scheduleSchema = z.object({
  category: z.enum(['frontend','backend','web3','fullstack','mobile','devops']).default('frontend'),
  durationMin: z.number().int().min(15).max(120).default(45),
  startsAt: z.string(), // ISO date string
  candidateId: z.string().optional(),
});

// Vapi call start schema
const startCallSchema = z.object({
  category: z.enum(['frontend','backend','web3','fullstack','mobile','devops']),
  candidateId: z.string(),
  interviewId: z.string(),
  mode: z.enum(['interview','schedule']).optional(), // schedule mode uses scheduler assistant
  preferences: z.object({
    role: z.string().optional(),
    numQuestions: z.number().optional(),
    topics: z.array(z.string()).optional(),
    techStack: z.array(z.string()).optional(),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
    jobLevel: z.enum(['junior', 'mid', 'senior']).optional(),
    duration: z.number().optional(),
    focusAreas: z.array(z.string()).optional()
  }).optional()
});

// Complete interview schema
const completeInterviewSchema = z.object({
  interviewId: z.string(),
  transcript: z.string(),
  duration: z.number(), // in seconds
  category: z.enum(['frontend','backend','web3','fullstack','mobile','devops']),
  qa: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string()
      })
    )
    .optional()
});

// AI prompt templates for different categories
const getAIPrompt = (category: string) => {
  const prompts = {
    frontend: `You are an expert frontend developer conducting a technical interview. Focus on:
- React/Vue/Angular concepts
- JavaScript/TypeScript fundamentals
- CSS and responsive design
- Performance optimization
- State management (Redux, Context API)
- Modern web APIs and browser features
Ask 1-2 questions per topic, provide feedback, and guide the candidate.`,
    
    backend: `You are an expert backend developer conducting a technical interview. Focus on:
- Node.js/Express or similar frameworks
- Database design and SQL/NoSQL
- API design and REST principles
- Authentication and security
- Performance and scalability
- System design basics
Ask 1-2 questions per topic, provide feedback, and guide the candidate.`,
    
    web3: `You are an expert Web3 developer conducting a technical interview. Focus on:
- Blockchain fundamentals
- Smart contracts (Solidity)
- DeFi protocols and concepts
- Web3.js/Ethers.js libraries
- Gas optimization
- Security best practices
Ask 1-2 questions per topic, provide feedback, and guide the candidate.`,
    
    fullstack: `You are an expert fullstack developer conducting a technical interview. Focus on:
- Frontend and backend integration
- API design and consumption
- Database design and optimization
- Authentication and authorization
- Performance optimization across the stack
- Deployment and DevOps basics
Ask 1-2 questions per topic, provide feedback, and guide the candidate.`,
    
    mobile: `You are an expert mobile developer conducting a technical interview. Focus on:
- React Native or native iOS/Android development
- Mobile app architecture and patterns
- Performance optimization for mobile
- State management and data persistence
- Mobile-specific UI/UX considerations
- App store deployment and testing
Ask 1-2 questions per topic, provide feedback, and guide the candidate.`,
    
    devops: `You are an expert DevOps engineer conducting a technical interview. Focus on:
- CI/CD pipelines and automation
- Containerization (Docker, Kubernetes)
- Infrastructure as Code (Terraform, CloudFormation)
- Monitoring and logging
- Security and compliance
- Cloud platforms (AWS, Azure, GCP)
Ask 1-2 questions per topic, provide feedback, and guide the candidate.`
  };
  
  return prompts[category as keyof typeof prompts] || prompts.frontend;
};

// Generate AI interview questions using free API
async function generateQuestions(category: string): Promise<string[]> {
  try {
    // Using a free text generation API (example with HuggingFace)
    // Note: In production, you'd want to use a more reliable service
    const prompt = getAIPrompt(category);
    
    // For demo purposes, return predefined questions based on category
    const questionSets = {
      frontend: [
        "Explain the difference between React hooks and class components.",
        "How would you optimize a React application for performance?",
        "Describe the Virtual DOM and how it works.",
        "What are the benefits of TypeScript over JavaScript?",
        "How do you handle state management in a large React application?"
      ],
      backend: [
        "Explain the difference between SQL and NoSQL databases.",
        "How would you design a RESTful API for a social media platform?",
        "What are the common security vulnerabilities in web applications?",
        "How do you handle database migrations in production?",
        "Explain microservices architecture and its trade-offs."
      ],
      web3: [
        "Explain the difference between Proof of Work and Proof of Stake.",
        "How do smart contracts work and what are their limitations?",
        "What is gas optimization and why is it important?",
        "Explain the concept of decentralized applications (dApps).",
        "How do you handle private key management securely?"
      ],
      fullstack: [
        "How would you design a fullstack application architecture?",
        "Explain the trade-offs between different database choices for a fullstack app.",
        "How do you handle authentication across frontend and backend?",
        "What are the best practices for API design in a fullstack application?",
        "How would you optimize performance across the entire stack?"
      ],
      mobile: [
        "What are the key differences between React Native and native development?",
        "How do you handle state management in a mobile app?",
        "What are the best practices for mobile app performance optimization?",
        "How do you handle offline functionality in mobile apps?",
        "What are the key considerations for mobile app security?"
      ],
      devops: [
        "Explain the benefits of Infrastructure as Code.",
        "How would you design a CI/CD pipeline for a microservices application?",
        "What are the key metrics you monitor in production?",
        "How do you handle secrets management in a cloud environment?",
        "Explain the concept of blue-green deployments."
      ]
    };
    
    return questionSets[category as keyof typeof questionSets] || questionSets.frontend;
  } catch (error) {
    console.error('Error generating questions:', error);
    return ["Tell me about your experience with this technology."];
  }
}

// Start a Vapi AI interview call
app.post('/start-call', async (req, reply) => {
  try {
    const parsed = startCallSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const { category, candidateId, interviewId, mode } = parsed.data;
    
    // Get Vapi API key from environment
    const vapiApiKey = process.env.MOCK_AI_VAPI_API_KEY;
    if (!vapiApiKey) {
      // Demo mode - return mock call data
      return {
        success: true,
        callId: `demo-${Date.now()}`,
        joinUrl: null,
        category: category,
        interviewId: interviewId,
        demoMode: true,
        instructions: [
          'Demo mode: No actual call will be made',
          'Click "Complete Interview" to see sample feedback',
          'In production, this would open a real Vapi call',
          'Configure MOCK_AI_VAPI_API_KEY to enable real calls'
        ]
      };
    }

    // Get assistant ID: scheduler if in schedule mode, else category-specific/default
    const schedulerAssistant = process.env.MOCK_AI_VAPI_ASSISTANT_SCHEDULER;
    const assistantId = (mode === 'schedule' && schedulerAssistant)
      ? schedulerAssistant
      : (process.env[`MOCK_AI_VAPI_ASSISTANT_${category.toUpperCase()}`] || process.env.MOCK_AI_VAPI_ASSISTANT_DEFAULT);
    
    if (!assistantId) {
      // Demo mode - return mock call data
      return {
        success: true,
        callId: `demo-${Date.now()}`,
        joinUrl: null,
        category: category,
        interviewId: interviewId,
        demoMode: true,
        instructions: [
          'Demo mode: No actual call will be made',
          'Click "Complete Interview" to see sample feedback',
          'In production, this would open a real Vapi call',
          'Configure MOCK_AI_VAPI_ASSISTANT_DEFAULT to enable real calls'
        ]
      };
    }

    // Create Vapi call
    const vapiResponse = await fetch('https://api.vapi.ai/call/create', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${vapiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        assistantId: assistantId,
        metadata: {
          category: category,
          candidateId: candidateId,
          interviewId: interviewId,
          type: 'mock-ai-interview'
        }
      })
    });

    if (!vapiResponse.ok) {
      const errorText = await vapiResponse.text();
      console.error('Vapi API error:', errorText);
      return reply.code(500).send({ error: 'Failed to create Vapi call' });
    }

    const callData = await vapiResponse.json() as { id: string; joinUrl?: string; url?: string };
    
    return {
      success: true,
      callId: callData.id,
      joinUrl: callData.joinUrl || (callData as any).url || null,
      category: category,
      interviewId: interviewId,
      instructions: [
        'Click the join link to start your AI interview',
        'Make sure your microphone is working properly',
        'Speak clearly and take your time to answer questions',
        'The AI will ask category-specific technical questions',
        'The interview will be automatically evaluated at the end'
      ]
    };
  } catch (error) {
    console.error('Error starting Vapi call:', error);
    return reply.code(500).send({ error: 'Failed to start AI interview call' });
  }
});

// Complete interview and generate feedback
app.post('/complete', async (req, reply) => {
  try {
    const parsed = completeInterviewSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const { interviewId, transcript, duration, category, qa } = parsed.data;
    const mergedQa = (qa && qa.length ? qa : interviewQaStore.get(interviewId)) || [];
    
    // Generate AI feedback based on transcript and category
    const feedback = await generateFeedback(transcript, category, duration, mergedQa, interviewId);
    
    // Store feedback in interviews service
    try {
      const response = await fetch(`http://localhost:4000/interviews/${interviewId}/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rating: Math.round(feedback.overallScore / 20), // Convert 0-100 to 1-5
          feedback: JSON.stringify(feedback),
          passed: feedback.overallScore >= 70 // Pass if score >= 70%
        })
      });
      
      if (!response.ok) {
        console.error('Failed to store feedback:', await response.text());
      }
    } catch (error) {
      console.error('Error storing feedback:', error);
      // Continue even if storage fails
    }

    return {
      success: true,
      feedback: feedback,
      interviewId: interviewId
    };
  } catch (error) {
    console.error('Error completing interview:', error);
    return reply.code(500).send({ error: 'Failed to complete interview' });
  }
});

// Webhook to receive Q/A snippets from Vapi agent during the call
// Body: { interviewId: string, question: string, answer: string }
app.post('/webhooks/vapi/qa', async (req: any, reply) => {
  const schema = z.object({
    interviewId: z.string(),
    question: z.string(),
    answer: z.string()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

  const { interviewId, question, answer } = parsed.data;
  const list = interviewQaStore.get(interviewId) || [];
  list.push({ question, answer });
  interviewQaStore.set(interviewId, list);
  return { ok: true, count: list.length };
});

// List the current user's Mock AI interviews (proxy + filter)
app.get('/my-interviews', async (req: any, reply) => {
  try {
    const auth = req.headers['authorization'] || '';
    const res = await fetch('http://localhost:4000/interviews', {
      headers: { Authorization: auth as string }
    });
    if (!res.ok) {
      const txt = await res.text();
      return reply.code(res.status).send({ error: txt || 'Failed to fetch interviews' });
    }
    const all = (await res.json()) as any;
    const items: any[] = Array.isArray(all) ? all : (Array.isArray(all?.items) ? all.items : []);
    const now = Date.now();
    const mockItems = items.filter((i: any) => i?.interviewerId === 'mock-ai-interviewer');
    const scheduled = mockItems.filter((i: any) => new Date(i.startsAt).getTime() > now && i.status !== 'canceled');
    const completed = mockItems.filter((i: any) => (new Date(i.startsAt).getTime() + (i.durationMin || 45) * 60000) <= now && i.status !== 'canceled');
    const liveOrReady = mockItems.filter((i: any) => !scheduled.includes(i) && !completed.includes(i) && i.status !== 'canceled');
    return { scheduled, ready: liveOrReady, completed };
  } catch (e: any) {
    console.error('[mock-ai-service] /my-interviews error:', e?.message || e);
    return reply.code(500).send({ error: 'Failed to load interviews' });
  }
});

// Webhook to receive scheduling choices from Vapi scheduler
// Body: { candidateId: string, category: string, difficulty: 'easy'|'medium'|'hard', numQuestions: number, jobRole: 'junior'|'senior', preferredTimeISO?: string }
app.post('/webhooks/vapi/schedule', async (req: any, reply) => {
  const schema = z.object({
    candidateId: z.string(),
    category: z.enum(['frontend','backend','web3','fullstack','mobile','devops']),
    difficulty: z.enum(['easy','medium','hard']).optional(),
    numQuestions: z.number().int().min(1).max(20).optional(),
    jobRole: z.enum(['junior','senior']).optional(),
    preferredTimeISO: z.string().datetime().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

  const { candidateId, category, preferredTimeISO, difficulty, numQuestions, jobRole } = parsed.data;
  const startsAt = preferredTimeISO || new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const durationMin = 45;

  // Generate questions via Gemini if configured, else fallback
  let aiQuestions: string[] = [];
  try {
    aiQuestions = await generateQuestionsWithGemini({
      category,
      difficulty: difficulty || 'medium',
      numQuestions: typeof numQuestions === 'number' ? numQuestions : 8,
      jobRole: jobRole || 'junior'
    });
  } catch (e) {
    console.error('[mock-ai-service] question gen failed, fallback:', (e as any)?.message || e);
    aiQuestions = await generateQuestions(category);
  }

  // Create interview entry (mock) via interviews service
  const interviewPayload = {
    candidateId,
    interviewerId: 'mock-ai-interviewer',
    startsAt,
    durationMin,
    type: 'behavioral' as const,
    category,
    aiQuestions
  };

  try {
    const res = await fetch('http://localhost:4000/interviews/mock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(interviewPayload)
    });
    if (!res.ok) {
      const txt = await res.text();
      console.error('[mock-ai-service] schedule webhook create fail:', txt);
    }
  } catch (e) {
    console.error('[mock-ai-service] schedule webhook error:', (e as any)?.message || e);
  }

  return { ok: true, scheduled: { startsAt, durationMin, category } };
});

// Generate structured feedback from transcript
async function generateFeedback(
  transcript: string,
  category: string,
  duration: number,
  qa?: Array<{ question: string; answer: string }>,
  interviewId?: string
) {
  // Prefer Gemini evaluation when configured
  const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const geminiModel = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

  if (geminiApiKey) {
    try {
      // Get preferences from interview data if available
      let preferences: InterviewPreferences | undefined;
      if (interviewId) {
        try {
          const interviewResponse = await fetch(`http://localhost:4000/interviews/${interviewId}`);
          if (interviewResponse.ok) {
            const interviewData = await interviewResponse.json() as any;
            preferences = interviewData.preferences;
          }
        } catch (error) {
          console.error('Failed to fetch interview preferences:', error);
        }
      }

      const gemini = await evaluateWithGemini({ 
        transcript, 
        category, 
        duration, 
        qa, 
        model: geminiModel, 
        apiKey: geminiApiKey,
        preferences 
      });

      // Normalize Gemini response to our schema
      return {
        communicationSkills: clampScore(gemini.scores?.communicationSkills ?? gemini.scores?.communication ?? 0),
        technicalKnowledge: clampScore(gemini.scores?.technicalKnowledge ?? gemini.scores?.technical ?? 0),
        problemSolving: clampScore(gemini.scores?.problemSolving ?? 0),
        culturalFit: clampScore(gemini.scores?.culturalFit ?? 0),
        confidenceClarity: clampScore(gemini.scores?.confidenceClarity ?? gemini.scores?.confidence ?? 0),
        overallScore: clampScore(gemini.overallScore ?? average([
          gemini.scores?.communicationSkills,
          gemini.scores?.technicalKnowledge,
          gemini.scores?.problemSolving,
          gemini.scores?.culturalFit,
          gemini.scores?.confidenceClarity
        ].filter((n): n is number => typeof n === 'number'))),
        strengths: Array.isArray(gemini.strengths) && gemini.strengths.length ? gemini.strengths : ['Shows potential for growth'],
        improvements: Array.isArray(gemini.improvements) && gemini.improvements.length ? gemini.improvements : ['Continue practicing and learning'],
        transcript,
        duration,
        category,
        perQuestion: Array.isArray(gemini.perQuestion)
          ? gemini.perQuestion.map((p: any) => ({
              question: String(p.question || ''),
              answer: String(p.answer || ''),
              correct: Boolean(p.correct ?? (typeof p.score === 'number' ? p.score >= 60 : false)),
              score: clampScore(Number(p.score ?? (p.correct ? 100 : 0))),
              explanation: String(p.explanation || p.reason || ''),
              suggestions: String(p.suggestions || '')
            }))
          : (qa || []).map(q => ({ question: q.question, answer: q.answer, correct: false, score: 0, explanation: '', suggestions: '' })),
        detailedFeedback: gemini.detailedFeedback || {
          technicalDepth: 'Assessment of technical depth',
          communicationStyle: 'Assessment of communication style',
          problemSolvingApproach: 'Assessment of problem-solving approach',
          areasOfExcellence: ['Areas where the candidate excelled'],
          criticalGaps: ['Areas that need improvement'],
          recommendations: ['General recommendations for improvement']
        },
        roleFit: gemini.roleFit || {
          score: 70,
          assessment: 'General assessment of role fit',
          readiness: 'needs_improvement' as const
        }
      } as any;
    } catch (err) {
      console.error('[mock-ai-service] Gemini evaluation failed, falling back:', (err as any)?.message || err);
      // Fall through to heuristic
    }
  }
  
  const words = transcript.split(' ').length;
  const speakingRate = words / (duration / 60); // words per minute
  
  // Analyze technical keywords based on category
  const technicalKeywords = {
    frontend: ['react', 'javascript', 'typescript', 'css', 'html', 'dom', 'api', 'state', 'component', 'hook'],
    backend: ['node', 'express', 'database', 'sql', 'nosql', 'api', 'rest', 'authentication', 'security', 'microservice'],
    web3: ['blockchain', 'smart contract', 'solidity', 'defi', 'gas', 'wallet', 'dapp', 'ethereum', 'token', 'nft'],
    fullstack: ['frontend', 'backend', 'database', 'api', 'authentication', 'deployment', 'fullstack', 'integration'],
    mobile: ['react native', 'ios', 'android', 'mobile', 'app', 'native', 'performance', 'offline', 'store'],
    devops: ['docker', 'kubernetes', 'ci/cd', 'terraform', 'aws', 'azure', 'monitoring', 'deployment', 'infrastructure']
  };
  
  const categoryKeywords = technicalKeywords[category as keyof typeof technicalKeywords] || [];
  const technicalMentions = categoryKeywords.filter(keyword => 
    transcript.toLowerCase().includes(keyword.toLowerCase())
  ).length;
  
  // Calculate scores based on various factors
  const communicationScore = Math.min(100, Math.max(0, 
    50 + (speakingRate > 120 ? 20 : 0) + (speakingRate < 60 ? -20 : 0) + (words > 200 ? 30 : 0)
  ));
  
  const technicalScore = Math.min(100, Math.max(0,
    30 + (technicalMentions * 10) + (transcript.length > 1000 ? 30 : 0)
  ));
  
  const problemSolvingScore = Math.min(100, Math.max(0,
    40 + (transcript.includes('problem') ? 20 : 0) + (transcript.includes('solution') ? 20 : 0) + 
    (transcript.includes('approach') ? 20 : 0)
  ));
  
  const culturalFitScore = Math.min(100, Math.max(0,
    60 + (transcript.includes('team') ? 20 : 0) + (transcript.includes('collaboration') ? 20 : 0)
  ));
  
  const confidenceScore = Math.min(100, Math.max(0,
    50 + (speakingRate > 100 ? 25 : 0) + (transcript.length > 800 ? 25 : 0)
  ));
  
  const overallScore = Math.round(
    (communicationScore + technicalScore + problemSolvingScore + culturalFitScore + confidenceScore) / 5
  );
  
      // Generate strengths and improvements
    const strengths: string[] = [];
    const improvements: string[] = [];
    
    if (communicationScore > 70) strengths.push('Strong communication skills');
    else improvements.push('Work on speaking clearly and at a good pace');
    
    if (technicalScore > 70) strengths.push('Good technical knowledge');
    else improvements.push('Study more technical concepts in this area');
    
    if (problemSolvingScore > 70) strengths.push('Good problem-solving approach');
    else improvements.push('Practice explaining your problem-solving process');
    
    if (culturalFitScore > 70) strengths.push('Good team collaboration mindset');
    else improvements.push('Emphasize teamwork and collaboration experiences');
    
    if (confidenceScore > 70) strengths.push('Confident presentation');
    else improvements.push('Build confidence through more practice');
  
  return {
    communicationSkills: communicationScore,
    technicalKnowledge: technicalScore,
    problemSolving: problemSolvingScore,
    culturalFit: culturalFitScore,
    confidenceClarity: confidenceScore,
    overallScore: overallScore,
    strengths: strengths.length > 0 ? strengths : ['Shows potential for growth'],
    improvements: improvements.length > 0 ? improvements : ['Continue practicing and learning'],
    transcript: transcript,
    duration: duration,
    category: category,
    perQuestion: (qa || []).map(q => ({ question: q.question, answer: q.answer, correct: false, score: 0, explanation: '' }))
  };
}

function clampScore(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function average(nums: number[] = []): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

async function evaluateWithGemini(params: {
  transcript: string;
  category: string;
  duration: number;
  qa?: Array<{ question: string; answer: string }>;
  model: string;
  apiKey: string;
  preferences?: InterviewPreferences;
}): Promise<any> {
  const { transcript, category, duration, qa = [], model, apiKey, preferences } = params;

  let system = `You are a senior technical interviewer with expertise in ${category} development. Evaluate the candidate's performance comprehensively.
Return ONLY strict JSON matching this schema:
{
  "overallScore": number, // 0-100
  "scores": {
    "communicationSkills": number, // 0-100
    "technicalKnowledge": number, // 0-100
    "problemSolving": number, // 0-100
    "culturalFit": number, // 0-100
    "confidenceClarity": number // 0-100
  },
  "perQuestion": [
    {
      "question": string,
      "answer": string,
      "correct": boolean,
      "score": number, // 0-100 correctness/quality for this question
      "explanation": string,
      "suggestions": string
    }
  ],
  "strengths": string[],
  "improvements": string[],
  "detailedFeedback": {
    "technicalDepth": string,
    "communicationStyle": string,
    "problemSolvingApproach": string,
    "areasOfExcellence": string[],
    "criticalGaps": string[],
    "recommendations": string[]
  },
  "roleFit": {
    "score": number, // 0-100
    "assessment": string,
    "readiness": "ready" | "needs_improvement" | "not_ready"
  }
}`;

  if (preferences) {
    system += `\n\nEvaluate specifically for a ${preferences.jobLevel} ${preferences.role} position requiring expertise in: ${preferences.techStack.join(', ')}.
Focus areas: ${preferences.focusAreas?.join(', ') || 'General technical skills'}.`;
  }

  const user = `Interview duration (seconds): ${duration}
Transcript:
${transcript}

Q&A pairs (if provided):
${qa.map((q, i) => `${i + 1}. Q: ${q.question}\n   A: ${q.answer}`).join('\n') || 'N/A'}

Task:
- Evaluate each answer for correctness and quality.
- Provide per-question correctness, scores, and explanations.
- Provide category scores and an overall score.
- Provide concise strengths and areas for improvement.
OUTPUT: JSON only.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        { role: 'user', parts: [{ text: system }] },
        { role: 'user', parts: [{ text: user }] }
      ],
      generationConfig: { temperature: 0.2 }
    })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error: ${text}`);
  }

  const data = (await res.json()) as any;
  const textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

  const json = extractFirstJson(textOutput);
  if (!json) throw new Error('Gemini returned no JSON');
  return json;
}

function extractFirstJson(text: string): any | null {
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const slice = text.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    try {
      const fixed = slice.replace(/\n/g, '\\n');
      return JSON.parse(fixed);
    } catch {
      return null;
    }
  }
}

// Enhanced interview preferences interface
interface InterviewPreferences {
  role: string;
  numQuestions: number;
  topics: string[];
  techStack: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  jobLevel: 'junior' | 'mid' | 'senior';
  duration: number;
  focusAreas?: string[];
}

// Generate tailored questions via Gemini given user choices
async function generateQuestionsWithGemini(params: {
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  numQuestions: number;
  jobRole: 'junior' | 'senior';
  preferences?: InterviewPreferences;
}): Promise<string[]> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');

  let prompt = `Create ${params.numQuestions} interview questions for a ${params.category} ${params.jobRole} role.
Difficulty: ${params.difficulty}.`;

  // Add detailed preferences if available
  if (params.preferences) {
    prompt += `\n\nSpecific Requirements:
- Job Role: ${params.preferences.role}
- Number of Questions: ${params.preferences.numQuestions}
- Topics to Cover: ${params.preferences.topics.join(', ')}
- Tech Stack: ${params.preferences.techStack.join(', ')}
- Difficulty Level: ${params.preferences.difficulty}
- Job Level: ${params.preferences.jobLevel}
- Focus Areas: ${params.preferences.focusAreas?.join(', ') || 'General'}

Please create questions that are:
1. Specific to the mentioned tech stack and topics
2. Appropriate for the ${params.preferences.jobLevel} level
3. Cover both theoretical and practical aspects
4. Include scenario-based questions relevant to the role
5. Mix of technical depth and problem-solving skills`;
  }

  prompt += `\n\nOutput strict JSON array of strings only.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4 } })
  });
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as any;
  const textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  try {
    const arr = JSON.parse(textOutput);
    return Array.isArray(arr) ? arr.map((q: any) => String(q)) : [];
  } catch {
    const json = extractFirstJson(textOutput);
    if (Array.isArray(json)) return json.map((q: any) => String(q));
    return [];
  }
}

// Enhanced interview scheduling schema
const enhancedScheduleSchema = z.object({
  category: z.enum(['frontend','backend','web3','fullstack','mobile','devops']).default('frontend'),
  durationMin: z.number().int().min(15).max(120).default(45),
  startsAt: z.string(), // ISO date string
  candidateId: z.string().optional(),
  preferences: z.object({
    role: z.string(),
    numQuestions: z.number().int().min(3).max(20),
    topics: z.array(z.string()),
    techStack: z.array(z.string()),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    jobLevel: z.enum(['junior', 'mid', 'senior']),
    duration: z.number(),
    focusAreas: z.array(z.string()).optional()
  })
});

// Schedule a mock AI interview with enhanced preferences
app.post('/schedule-enhanced', async (req, reply) => {
  try {
    const parsed = enhancedScheduleSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const { category, durationMin, startsAt, candidateId, preferences } = parsed.data;
    
    // Generate unique meeting ID
    const meetingId = `mock-${category}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const meetingUrl = `https://meet.jit.si/${meetingId}`;
    
    // Generate AI questions using Gemini with preferences
    let questions: string[] = [];
    try {
      questions = await generateQuestionsWithGemini({
        category,
        difficulty: preferences.difficulty,
        numQuestions: preferences.numQuestions,
        jobRole: preferences.jobLevel === 'senior' ? 'senior' : 'junior',
        preferences
      });
    } catch (error) {
      console.error('Failed to generate questions with Gemini, falling back to default:', error);
      questions = await generateQuestions(category);
    }
    
    // Create interview entry in the interviews service
    const interviewData = {
      candidateId: candidateId || 'mock-candidate',
      interviewerId: 'mock-ai-interviewer',
      startsAt: startsAt,
      durationMin: durationMin,
      type: 'behavioral' as const,
      category: category,
      meetingUrl: meetingUrl,
      aiQuestions: questions,
      preferences: preferences
    };
    
    // Call interviews service to create the interview
    try {
      const response = await fetch('http://localhost:4000/interviews/mock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(interviewData)
      });
      
      if (!response.ok) {
        console.error('Failed to create interview:', await response.text());
      }
    } catch (error) {
      console.error('Error creating interview:', error);
    }

    return {
      success: true,
      id: meetingId,
      meetingUrl,
      category,
      durationMin,
      startsAt,
      interviewer: 'AI Interviewer',
      questions: questions.slice(0, 5), // Return first 5 questions as preview
      preferences: preferences,
      notes: `Customized interview for ${preferences.role} role focusing on ${preferences.topics.join(', ')}`,
      instructions: [
        'Join the meeting 5 minutes before the scheduled time',
        'Have your camera and microphone ready',
        'Be prepared to discuss your experience and solve technical problems',
        'The AI will ask questions specific to your role and tech stack',
        'Focus on demonstrating your knowledge in the specified areas'
      ]
    };
  } catch (error) {
    console.error('Error scheduling enhanced mock interview:', error);
    return reply.code(500).send({ error: 'Failed to schedule interview' });
  }
});

// Schedule a mock AI interview (legacy endpoint)
app.post('/schedule', async (req, reply) => {
  try {
    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const { category, durationMin, startsAt, candidateId } = parsed.data;
    
    // Generate unique meeting ID
    const meetingId = `mock-${category}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const meetingUrl = `https://meet.jit.si/${meetingId}`;
    
    // Generate AI questions for the interview
    const questions = await generateQuestions(category);
    
    // Create interview entry in the interviews service
    const interviewData = {
      candidateId: candidateId || 'mock-candidate', // Will be replaced by actual user ID
      interviewerId: 'mock-ai-interviewer',
      startsAt: startsAt,
      durationMin: durationMin,
      type: 'behavioral' as const,
      category: category,
      meetingUrl: meetingUrl,
      aiQuestions: questions
    };
    
    // Call interviews service to create the interview
    try {
      const response = await fetch('http://localhost:4000/interviews/mock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Note: In production, you'd need proper service-to-service authentication
        },
        body: JSON.stringify(interviewData)
      });
      
      if (!response.ok) {
        console.error('Failed to create interview:', await response.text());
      }
    } catch (error) {
      console.error('Error creating interview:', error);
      // Continue even if interview creation fails
    }

    return {
      success: true,
      meetingUrl,
      category,
      durationMin,
      startsAt,
      interviewer: 'AI Interviewer',
      questions: questions.slice(0, 3), // Return first 3 questions as preview
      notes: `Join this Jitsi room at ${new Date(startsAt).toLocaleString()}. The AI interviewer will ask ${category}-specific questions.`,
      instructions: [
        'Join the meeting 5 minutes before the scheduled time',
        'Have your camera and microphone ready',
        'Be prepared to discuss your experience and solve technical problems',
        'The AI will ask questions and provide feedback throughout the session'
      ]
    };
  } catch (error) {
    console.error('Error scheduling mock interview:', error);
    return reply.code(500).send({ error: 'Failed to schedule interview' });
  }
});

// Get available time slots (mock implementation)
app.get('/available-slots', async (req, reply) => {
  const { category } = req.query as { category?: string };
  
  // Generate available slots for the next 7 days
  const slots: Array<{startsAt: string; durationMin: number; available: boolean}> = [];
  const now = new Date();
  
  for (let day = 1; day <= 7; day++) {
    const date = new Date(now);
    date.setDate(date.getDate() + day);
    
    // Generate 3 slots per day (9 AM, 2 PM, 6 PM)
    const times = [9, 14, 18];
    
    for (const hour of times) {
      const slot = new Date(date);
      slot.setHours(hour, 0, 0, 0);
      
      if (slot > now) {
        slots.push({
          startsAt: slot.toISOString(),
          durationMin: 45,
          available: true
        });
      }
    }
  }
  
  return {
    category: category || 'all',
    slots: slots.slice(0, 10) // Return first 10 slots
  };
});

// Get interview categories and their descriptions
app.get('/categories', async (req, reply) => {
  return {
    categories: [
      {
        id: 'frontend',
        name: 'Frontend Development',
        description: 'React, Vue, Angular, JavaScript, TypeScript, CSS, and modern web development',
        difficulty: 'Intermediate to Advanced',
        duration: '45-60 minutes'
      },
      {
        id: 'backend',
        name: 'Backend Development',
        description: 'Node.js, databases, API design, authentication, and system architecture',
        difficulty: 'Intermediate to Advanced',
        duration: '45-60 minutes'
      },
      {
        id: 'web3',
        name: 'Web3 & Blockchain',
        description: 'Smart contracts, DeFi, blockchain fundamentals, and decentralized applications',
        difficulty: 'Advanced',
        duration: '45-60 minutes'
      },
      {
        id: 'fullstack',
        name: 'Fullstack Development',
        description: 'End-to-end application development, frontend-backend integration, and system architecture',
        difficulty: 'Advanced',
        duration: '60-90 minutes'
      },
      {
        id: 'mobile',
        name: 'Mobile Development',
        description: 'React Native, iOS/Android development, mobile app architecture, and performance optimization',
        difficulty: 'Intermediate to Advanced',
        duration: '45-60 minutes'
      },
      {
        id: 'devops',
        name: 'DevOps & Infrastructure',
        description: 'CI/CD, containerization, cloud platforms, monitoring, and infrastructure automation',
        difficulty: 'Advanced',
        duration: '60-90 minutes'
      }
    ]
  };
});

app.listen({ port: 4400, host: '0.0.0.0' }).then(() => console.log('mock-ai-service on :4400'));


