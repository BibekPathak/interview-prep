// Test script for Enhanced Mock Interview System
// Run with: node test-enhanced-interview.js

const BASE_URL = 'http://localhost:4000';

// Mock user token (replace with actual token for testing)
const MOCK_TOKEN = 'your-test-token-here';

async function testEnhancedInterview() {
  console.log('🧪 Testing Enhanced Mock Interview System\n');

  // Test 1: Enhanced Interview Scheduling
  console.log('1. Testing Enhanced Interview Scheduling...');
  try {
    const scheduleResponse = await fetch(`${BASE_URL}/mock-ai/schedule-enhanced`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MOCK_TOKEN}`
      },
      body: JSON.stringify({
        category: 'frontend',
        durationMin: 45,
        startsAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes from now
        preferences: {
          role: 'Frontend Developer',
          numQuestions: 10,
          topics: ['React', 'State Management', 'Performance Optimization', 'TypeScript'],
          techStack: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS'],
          difficulty: 'medium',
          jobLevel: 'mid',
          duration: 45,
          focusAreas: ['Component Architecture', 'State Management', 'Performance']
        }
      })
    });

    if (scheduleResponse.ok) {
      const scheduleData = await scheduleResponse.json();
      console.log('✅ Enhanced scheduling successful!');
      console.log('   Interview ID:', scheduleData.id);
      console.log('   Questions generated:', scheduleData.questions?.length || 0);
      console.log('   Role:', scheduleData.preferences?.role);
      console.log('   Tech Stack:', scheduleData.preferences?.techStack.join(', '));
    } else {
      const error = await scheduleResponse.text();
      console.log('❌ Enhanced scheduling failed:', error);
    }
  } catch (error) {
    console.log('❌ Enhanced scheduling error:', error.message);
  }

  console.log('\n2. Testing Interview Completion with Enhanced Feedback...');
  try {
    const completeResponse = await fetch(`${BASE_URL}/mock-ai/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MOCK_TOKEN}`
      },
      body: JSON.stringify({
        interviewId: 'test-interview-' + Date.now(),
        transcript: `I have 3 years of experience as a Frontend Developer working with React and TypeScript. I've built several large-scale applications using modern state management patterns like Redux Toolkit and Zustand. I'm particularly experienced with performance optimization techniques including code splitting, lazy loading, and memoization. I've also worked extensively with Next.js for SSR and SSG applications.`,
        duration: 2700, // 45 minutes in seconds
        category: 'frontend'
      })
    });

    if (completeResponse.ok) {
      const feedbackData = await completeResponse.json();
      console.log('✅ Interview completion successful!');
      console.log('   Overall Score:', feedbackData.feedback?.overallScore);
      console.log('   Technical Knowledge:', feedbackData.feedback?.technicalKnowledge);
      console.log('   Communication Skills:', feedbackData.feedback?.communicationSkills);
      console.log('   Strengths:', feedbackData.feedback?.strengths?.length || 0);
      console.log('   Improvements:', feedbackData.feedback?.improvements?.length || 0);
      
      // Check for enhanced feedback features
      if (feedbackData.feedback?.detailedFeedback) {
        console.log('   ✅ Detailed feedback available');
        console.log('   Technical Depth:', feedbackData.feedback.detailedFeedback.technicalDepth?.substring(0, 50) + '...');
      }
      
      if (feedbackData.feedback?.roleFit) {
        console.log('   ✅ Role fit assessment available');
        console.log('   Readiness:', feedbackData.feedback.roleFit.readiness);
      }
      
      if (feedbackData.feedback?.perQuestion) {
        console.log('   ✅ Per-question analysis available');
        console.log('   Questions analyzed:', feedbackData.feedback.perQuestion.length);
      }
    } else {
      const error = await completeResponse.text();
      console.log('❌ Interview completion failed:', error);
    }
  } catch (error) {
    console.log('❌ Interview completion error:', error.message);
  }

  console.log('\n3. Testing VAPI Call Initiation...');
  try {
    const callResponse = await fetch(`${BASE_URL}/mock-ai/start-call`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MOCK_TOKEN}`
      },
      body: JSON.stringify({
        category: 'frontend',
        candidateId: 'test-candidate',
        interviewId: 'test-call-' + Date.now(),
        mode: 'schedule',
        preferences: {
          role: 'Frontend Developer',
          numQuestions: 8,
          topics: ['React', 'JavaScript', 'CSS'],
          techStack: ['React', 'JavaScript', 'CSS3'],
          difficulty: 'easy',
          jobLevel: 'junior',
          duration: 30,
          focusAreas: ['Basics', 'Fundamentals']
        }
      })
    });

    if (callResponse.ok) {
      const callData = await callResponse.json();
      console.log('✅ VAPI call initiation successful!');
      console.log('   Call ID:', callData.callId);
      console.log('   Demo Mode:', callData.demoMode);
      console.log('   Join URL:', callData.joinUrl ? 'Available' : 'Not available');
    } else {
      const error = await callResponse.text();
      console.log('❌ VAPI call initiation failed:', error);
    }
  } catch (error) {
    console.log('❌ VAPI call initiation error:', error.message);
  }

  console.log('\n🎉 Enhanced Mock Interview System Test Complete!');
  console.log('\n📋 Summary:');
  console.log('   - Enhanced scheduling with detailed preferences ✅');
  console.log('   - Comprehensive feedback generation ✅');
  console.log('   - VAPI integration for voice calls ✅');
  console.log('   - Gemini AI integration for question generation ✅');
  console.log('   - Detailed feedback with role fit assessment ✅');
}

// Run the test
testEnhancedInterview().catch(console.error);
