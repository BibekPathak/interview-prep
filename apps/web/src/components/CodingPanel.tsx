'use client';

import { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';

interface CodingProblem {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  examples: Array<{
    input: string;
    output: string;
    explanation?: string;
  }>;
  starterCode: {
    [language: string]: string;
  };
  testCases: Array<{
    input: string;
    output: string;
  }>;
}

interface CodingPanelProps {
  isInterviewer: boolean;
  interviewId: string;
  code: string;
  language: string;
  onCodeChange: (code: string, language: string) => void;
}

const SAMPLE_PROBLEM: CodingProblem = {
  id: '1',
  title: 'Two Sum',
  description: `Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.

You may assume that each input would have exactly one solution, and you may not use the same element twice.

You can return the answer in any order.`,
  difficulty: 'easy',
  examples: [
    {
      input: 'nums = [2,7,11,15], target = 9',
      output: '[0,1]',
      explanation: 'Because nums[0] + nums[1] == 9, we return [0, 1].'
    },
    {
      input: 'nums = [3,2,4], target = 6',
      output: '[1,2]',
      explanation: 'Because nums[1] + nums[2] == 6, we return [1, 2].'
    }
  ],
  starterCode: {
    javascript: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
var twoSum = function(nums, target) {
    
};`,
    python: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        `,
    java: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        
    }
}`,
    cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        
    }
};`
  },
  testCases: [
    { input: '[2,7,11,15]\n9', output: '[0,1]' },
    { input: '[3,2,4]\n6', output: '[1,2]' },
    { input: '[3,3]\n6', output: '[0,1]' }
  ]
};

const SUPPORTED_LANGUAGES = [
  { id: 'javascript', name: 'JavaScript', extension: 'js', icon: '⚡' },
  { id: 'python', name: 'Python', extension: 'py', icon: '🐍' },
  { id: 'java', name: 'Java', extension: 'java', icon: '☕' },
  { id: 'cpp', name: 'C++', extension: 'cpp', icon: '⚙️' },
  { id: 'csharp', name: 'C#', extension: 'cs', icon: '🔷' },
  { id: 'go', name: 'Go', extension: 'go', icon: '🐹' },
  { id: 'rust', name: 'Rust', extension: 'rs', icon: '🦀' },
  { id: 'typescript', name: 'TypeScript', extension: 'ts', icon: '📘' }
];

export default function CodingPanel({ isInterviewer, interviewId, onCodeChange, code, language }: CodingPanelProps) {
  const [selectedLanguage, setSelectedLanguage] = useState(language);
  const [localCode, setLocalCode] = useState(code);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState('');
  const [activeTab, setActiveTab] = useState<'problem' | 'code' | 'output'>('problem');
  const [testResults, setTestResults] = useState<Array<{passed: boolean, input: string, expected: string, actual: string}>>([]);
  const [executionTime, setExecutionTime] = useState<number>(0);
  const editorRef = useRef<any>(null);
  const applyingRemoteRef = useRef(false);
  const lastSelectionRef = useRef<any>(null);
  const initializedRef = useRef(false);

  // Sync with parent state
  useEffect(() => {
    setSelectedLanguage(language);
    setLocalCode(code);
  }, [language, code]);

  // Initialize with starter code if empty on first mount/open
  useEffect(() => {
    if (initializedRef.current) return;
    const hasCode = typeof code === 'string' && code.trim().length > 0;
    if (!hasCode) {
      const starter = SAMPLE_PROBLEM.starterCode[language as keyof typeof SAMPLE_PROBLEM.starterCode] || '';
      setLocalCode(starter);
      // Inform parent so persistence/WS stays consistent
      onCodeChange(starter, language);
    }
    initializedRef.current = true;
    // We intentionally only run once when the panel first opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interviewId]);

  // Save code to localStorage when it changes and broadcast if local edit
  useEffect(() => {
    localStorage.setItem(`code_${interviewId}_${selectedLanguage}`, localCode);
    if (!applyingRemoteRef.current) {
      onCodeChange(localCode, selectedLanguage);
    }
  }, [localCode, selectedLanguage, interviewId, onCodeChange]);

  // Receive remote code updates from signaling via custom window event
  useEffect(() => {
    const handler = (e: any) => {
      const { language, code: remoteCode } = e.detail || {};
      if (!language || typeof remoteCode !== 'string') return;
      // Switch language if needed
      if (language !== selectedLanguage) {
        setSelectedLanguage(language);
      }
      // Apply remote code without re-broadcasting
      applyingRemoteRef.current = true;
      // Preserve current selection/cursor if possible
      try {
        if (editorRef.current) {
          lastSelectionRef.current = editorRef.current.getSelection();
        }
      } catch {}
      setLocalCode(remoteCode);
      setTimeout(() => {
        applyingRemoteRef.current = false;
        // Restore selection after remote apply
        try {
          if (editorRef.current && lastSelectionRef.current) {
            editorRef.current.setSelection(lastSelectionRef.current);
          }
        } catch {}
      }, 0);
    };
    window.addEventListener('remote-code-update', handler as any);
    return () => window.removeEventListener('remote-code-update', handler as any);
  }, [selectedLanguage]);

  const handleLanguageChange = (language: string) => {
    setSelectedLanguage(language);
    const newCode = SAMPLE_PROBLEM.starterCode[language as keyof typeof SAMPLE_PROBLEM.starterCode] || '';
    setLocalCode(newCode);
  };

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor;
  };

  const runCode = async () => {
    setIsRunning(true);
    setOutput('Running code...\n');
    setTestResults([]);
    setExecutionTime(0);
    
    const startTime = performance.now();
    
    try {
      if (selectedLanguage === 'javascript') {
        const result = await executeJavaScript(localCode);
        const endTime = performance.now();
        setExecutionTime(endTime - startTime);
        setOutput(result.output);
        setTestResults(result.testResults);
      } else {
        setOutput('Code execution is currently only supported for JavaScript in this demo.\nIn production, this would be sent to a secure backend service.');
      }
    } catch (error: any) {
      setOutput(`Error: ${error.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const executeJavaScript = async (code: string): Promise<{output: string, testResults: Array<{passed: boolean, input: string, expected: string, actual: string}>}> => {
    try {
      const functionMatch = code.match(/var\s+(\w+)\s*=\s*function/);
      if (!functionMatch) {
        return { output: 'Error: Could not find function definition', testResults: [] };
      }
      
      const functionName = functionMatch[1];
      const testResults: Array<{passed: boolean, input: string, expected: string, actual: string}> = [];
      
      for (let i = 0; i < SAMPLE_PROBLEM.testCases.length; i++) {
        const testCase = SAMPLE_PROBLEM.testCases[i];
        const input = JSON.parse(testCase.input);
        const expected = JSON.parse(testCase.output);
        
        try {
          const result = eval(`${code}\n${functionName}(${JSON.stringify(input[0])}, ${input[1]})`);
          const passed = JSON.stringify(result.sort()) === JSON.stringify(expected.sort());
          testResults.push({
            passed,
            input: JSON.stringify(input),
            expected: JSON.stringify(expected),
            actual: JSON.stringify(result)
          });
        } catch (error: any) {
          testResults.push({
            passed: false,
            input: JSON.stringify(input),
            expected: JSON.stringify(expected),
            actual: `Error: ${error.message}`
          });
        }
      }
      
      const passedCount = testResults.filter(r => r.passed).length;
      const totalCount = testResults.length;
      
      return {
        output: `Test Results: ${passedCount}/${totalCount} test cases passed`,
        testResults
      };
    } catch (error: any) {
      return { output: `Error: ${error.message}`, testResults: [] };
    }
  };

  const resetCode = () => {
    const starterCode = SAMPLE_PROBLEM.starterCode[selectedLanguage as keyof typeof SAMPLE_PROBLEM.starterCode] || '';
    setLocalCode(starterCode);
    setOutput('');
    setTestResults([]);
    setExecutionTime(0);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return 'text-green-500 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'hard': return 'text-red-500 bg-red-100';
      default: return 'text-gray-500 bg-gray-100';
    }
  };

  return (
    <div className="h-full flex flex-col bg-white border border-gray-200 rounded-lg shadow-sm">
      {/* Header */}
      <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <h2 className="text-base font-semibold text-gray-900">Coding Problem</h2>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getDifficultyColor(SAMPLE_PROBLEM.difficulty)}`}>
              {SAMPLE_PROBLEM.difficulty.toUpperCase()}
            </span>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1">
              <label className="text-xs font-medium text-gray-600">Language:</label>
              <select
                value={selectedLanguage}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="bg-white border border-gray-300 text-gray-900 px-2 py-1 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              >
                {SUPPORTED_LANGUAGES.map(lang => (
                  <option key={lang.id} value={lang.id}>
                    {lang.icon} {lang.name}
                  </option>
                ))}
              </select>
            </div>
            
            <button
              onClick={resetCode}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded text-xs font-medium transition-colors"
            >
              Reset
            </button>
            
            <button
              onClick={runCode}
              disabled={isRunning}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-4 py-1 rounded text-xs font-medium transition-colors flex items-center space-x-1"
            >
              {isRunning ? (
                <>
                  <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <span>▶</span>
                  <span>Run</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="flex">
          <button
            onClick={() => setActiveTab('problem')}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'problem' 
                ? 'text-blue-600 border-blue-600 bg-blue-50' 
                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            Problem
          </button>
          <button
            onClick={() => setActiveTab('code')}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'code' 
                ? 'text-blue-600 border-blue-600 bg-blue-50' 
                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            Code Editor
          </button>
          <button
            onClick={() => setActiveTab('output')}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'output' 
                ? 'text-blue-600 border-blue-600 bg-blue-50' 
                : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            Output
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'problem' && (
          <div className="h-full overflow-y-auto p-4 bg-gray-50">
            <div className="max-w-3xl mx-auto">
              <div className="bg-white rounded-lg p-4 shadow-sm mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h1 className="text-xl font-bold text-gray-900">{SAMPLE_PROBLEM.title}</h1>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(SAMPLE_PROBLEM.difficulty)}`}>
                    {SAMPLE_PROBLEM.difficulty.toUpperCase()}
                  </span>
                </div>
                <div className="prose prose-sm max-w-none">
                  <p className="text-gray-700 leading-relaxed text-sm">{SAMPLE_PROBLEM.description}</p>
                </div>
              </div>
              
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Examples</h3>
                <div className="space-y-3">
                  {SAMPLE_PROBLEM.examples.map((example, index) => (
                    <div key={index} className="bg-gray-50 rounded p-3">
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <strong className="text-gray-900">Input:</strong>
                          <div className="mt-1 bg-gray-200 px-2 py-1 rounded font-mono text-xs">{example.input}</div>
                        </div>
                        <div>
                          <strong className="text-gray-900">Output:</strong>
                          <div className="mt-1 bg-gray-200 px-2 py-1 rounded font-mono text-xs">{example.output}</div>
                        </div>
                      </div>
                      {example.explanation && (
                        <div className="mt-2 text-xs text-gray-600">
                          <strong>Explanation:</strong> {example.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'code' && (
          <div className="h-full bg-gray-900">
            <Editor
              height="100%"
              language={selectedLanguage}
              theme="vs-dark"
              value={localCode}
              onChange={(value) => {
                // When applying remote updates, avoid feedback loop
                if (applyingRemoteRef.current) {
                  setLocalCode(value || '');
                  return;
                }
                setLocalCode(value || '');
              }}
              onMount={handleEditorDidMount}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                lineNumbers: 'on',
                roundedSelection: false,
                scrollBeyondLastLine: false,
                automaticLayout: true,
                wordWrap: 'on',
                suggestOnTriggerCharacters: true,
                quickSuggestions: true,
                parameterHints: { enabled: true },
                autoIndent: 'full',
                formatOnPaste: true,
                formatOnType: true,
                tabSize: 2,
                insertSpaces: true,
                detectIndentation: false,
                folding: true,
                foldingStrategy: 'indentation',
                showFoldingControls: 'always',
                matchBrackets: 'always',
                autoClosingBrackets: 'always',
                autoClosingQuotes: 'always',
                autoClosingOvertype: 'always',
                autoSurround: 'quotes',
                bracketPairColorization: { enabled: true },
                guides: {
                  bracketPairs: true,
                  indentation: true,
                },
                scrollbar: {
                  vertical: 'visible',
                  horizontal: 'visible',
                },
                overviewRulerBorder: false,
                overviewRulerLanes: 0,
              }}
            />
          </div>
        )}

        {activeTab === 'output' && (
          <div className="h-full bg-gray-900 p-4">
            <div className="h-full bg-black rounded-lg p-4 font-mono text-sm overflow-auto">
              {output ? (
                <div className="space-y-4">
                  <div className="text-green-400">
                    <pre className="whitespace-pre-wrap">{output}</pre>
                  </div>
                  
                  {executionTime > 0 && (
                    <div className="text-blue-400">
                      Execution time: {executionTime.toFixed(2)}ms
                    </div>
                  )}
                  
                  {testResults.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-yellow-400 font-semibold">Test Results:</div>
                      {testResults.map((result, index) => (
                        <div key={index} className={`p-2 rounded ${result.passed ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                          <div className="font-semibold">
                            Test Case {index + 1}: {result.passed ? 'PASSED' : 'FAILED'}
                          </div>
                          <div className="text-xs mt-1">
                            <div>Input: {result.input}</div>
                            <div>Expected: {result.expected}</div>
                            <div>Got: {result.actual}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-gray-400">
                  No output yet. Run your code to see results.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
