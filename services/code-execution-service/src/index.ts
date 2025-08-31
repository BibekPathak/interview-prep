import Fastify from 'fastify';
import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFile, unlink } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';

const execAsync = promisify(exec);

const app = Fastify({ logger: true });

interface CodeExecutionRequest {
  code: string;
  language: string;
  testCases: Array<{
    input: string;
    output: string;
  }>;
}

interface CodeExecutionResponse {
  success: boolean;
  output: string;
  error?: string;
  testResults?: Array<{
    passed: boolean;
    input: string;
    expected: string;
    actual: string;
    error?: string;
  }>;
}

// Language configurations
const LANGUAGE_CONFIGS = {
  javascript: {
    extension: 'js',
    runner: 'node',
    setup: (code: string) => code,
  },
  python: {
    extension: 'py',
    runner: 'python',
    setup: (code: string) => code,
  },
  java: {
    extension: 'java',
    runner: 'java',
    setup: (code: string) => code,
  },
  cpp: {
    extension: 'cpp',
    runner: 'g++',
    setup: (code: string) => `#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\n${code}`,
  },
};

app.post('/execute', async (request, reply) => {
  try {
    const { code, language, testCases } = request.body as CodeExecutionRequest;
    
    const config = LANGUAGE_CONFIGS[language as keyof typeof LANGUAGE_CONFIGS];
    if (!config) {
      return reply.code(400).send({ 
        success: false, 
        error: `Unsupported language: ${language}` 
      });
    }

    // Create temporary file
    const fileName = `code_${randomUUID()}.${config.extension}`;
    const filePath = join(process.cwd(), 'temp', fileName);
    
    // Ensure temp directory exists
    await execAsync('mkdir -p temp');
    
    // Write code to file
    const fullCode = config.setup(code);
    await writeFile(filePath, fullCode);

    let output = '';
    let error = '';

    try {
      // Execute code
      const { stdout, stderr } = await execAsync(`${config.runner} ${filePath}`, {
        timeout: 10000, // 10 second timeout
        maxBuffer: 1024 * 1024, // 1MB buffer
      });
      
      output = stdout;
      error = stderr;
    } catch (execError: any) {
      error = execError.message;
    } finally {
      // Clean up temporary file
      try {
        await unlink(filePath);
      } catch (cleanupError) {
        console.error('Failed to cleanup temp file:', cleanupError);
      }
    }

    const response: CodeExecutionResponse = {
      success: !error,
      output: output.trim(),
      error: error || undefined,
    };

    return response;
  } catch (error: any) {
    return reply.code(500).send({ 
      success: false, 
      error: error.message 
    });
  }
});

app.get('/health', async () => {
  return { status: 'ok' };
});

const start = async () => {
  try {
    await app.listen({ port: 5000, host: '0.0.0.0' });
    console.log('Code execution service running on port 5000');
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
