# Enhanced Mock Interview System Guide

## Overview

The enhanced mock interview system provides a comprehensive AI-powered interview experience with the following features:

1. **Voice-based Interview Scheduling** - Start a conversation with VAPI agent to collect preferences
2. **Custom Interview Configuration** - Manually configure interview parameters
3. **AI-Generated Questions** - Gemini AI generates tailored questions based on preferences
4. **Real-time Interview** - Conduct the interview with VAPI agent
5. **Detailed Feedback** - Comprehensive analysis and recommendations

## System Architecture

### Frontend (Next.js)
- **Location**: `apps/web/src/app/mock-ai/page.tsx`
- **Features**:
  - Voice call initiation with VAPI
  - Custom interview preferences form
  - Real-time interview interface
  - Detailed feedback display

### Backend Services
- **Mock AI Service**: `services/mock-ai-service/src/index.ts`
- **VAPI Integration**: Voice call management
- **Gemini AI Integration**: Question generation and feedback analysis

## Key Features

### 1. Interview Preferences Collection

The system collects detailed preferences through two methods:

#### Voice-based Collection (VAPI Agent)
- Start a voice call with the AI scheduler
- Agent asks about:
  - Job role and level
  - Number of questions
  - Topics to cover
  - Tech stack
  - Difficulty level
  - Duration

#### Manual Configuration
- Fill out a detailed form with:
  - Job role (e.g., "Frontend Developer")
  - Number of questions (5-20)
  - Topics (e.g., "React, State Management, Performance")
  - Tech stack (e.g., "React, TypeScript, Node.js")
  - Difficulty (Easy/Medium/Hard)
  - Job level (Junior/Mid/Senior)
  - Duration (30-90 minutes)
  - Focus areas (optional)

### 2. AI Question Generation

Questions are generated using Gemini AI with the following process:

1. **Preference Analysis**: System analyzes collected preferences
2. **Context Building**: Creates detailed prompt with role, tech stack, and topics
3. **Question Generation**: Gemini generates tailored questions
4. **Quality Assurance**: Questions are validated and formatted

### 3. Interview Execution

The interview process includes:

1. **Call Initiation**: Start VAPI call with generated questions
2. **Real-time Interaction**: Agent asks questions and records responses
3. **Adaptive Flow**: Agent can ask follow-up questions based on responses
4. **Time Management**: Interview runs for specified duration

### 4. Comprehensive Feedback

The system provides detailed feedback including:

#### Score Breakdown
- Communication Skills (0-100)
- Technical Knowledge (0-100)
- Problem Solving (0-100)
- Cultural Fit (0-100)
- Confidence & Clarity (0-100)

#### Detailed Analysis
- Technical depth assessment
- Communication style evaluation
- Problem-solving approach analysis
- Areas of excellence
- Critical gaps identification
- Specific recommendations

#### Role Fit Assessment
- Role readiness score
- Overall assessment
- Readiness level (Ready/Needs Improvement/Not Ready)

#### Question-by-Question Analysis
- Individual question scores
- Correctness evaluation
- Detailed explanations
- Improvement suggestions

## API Endpoints

### Enhanced Scheduling
```
POST /mock-ai/schedule-enhanced
```
Schedules interview with detailed preferences and generates custom questions.

### Voice Call Management
```
POST /mock-ai/start-call
```
Initiates VAPI call for scheduling or interview execution.

### Interview Completion
```
POST /mock-ai/complete
```
Completes interview and generates comprehensive feedback.

## Environment Variables

Required environment variables for full functionality:

```bash
# VAPI Configuration
MOCK_AI_VAPI_API_KEY=your_vapi_api_key
MOCK_AI_VAPI_ASSISTANT_SCHEDULER=your_scheduler_assistant_id
MOCK_AI_VAPI_ASSISTANT_DEFAULT=your_default_assistant_id

# Gemini AI Configuration
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-1.5-flash

# Optional: Category-specific assistants
MOCK_AI_VAPI_ASSISTANT_FRONTEND=your_frontend_assistant_id
MOCK_AI_VAPI_ASSISTANT_BACKEND=your_backend_assistant_id
MOCK_AI_VAPI_ASSISTANT_FULLSTACK=your_fullstack_assistant_id
```

## Usage Flow

### Option 1: Voice-based Scheduling
1. Click "Start Voice Interview"
2. Join the VAPI call
3. Answer the agent's questions about your preferences
4. Agent schedules the interview automatically
5. Click "Start AI Interview Call" when ready
6. Complete the interview
7. Review detailed feedback

### Option 2: Manual Configuration
1. Click "Custom Interview"
2. Fill out the preferences form
3. Click "Schedule Custom Interview"
4. Review generated questions
5. Click "Start AI Interview Call"
6. Complete the interview
7. Review detailed feedback

## Demo Mode

When environment variables are not configured, the system runs in demo mode:
- No actual VAPI calls are made
- Sample questions and feedback are provided
- Perfect for testing and development

## Customization

### Adding New Categories
1. Update the category enum in the backend
2. Add category-specific prompts
3. Configure VAPI assistants for the category
4. Update frontend category options

### Modifying Question Generation
1. Update the `generateQuestionsWithGemini` function
2. Modify the prompt templates
3. Adjust question parameters and constraints

### Enhancing Feedback
1. Update the `evaluateWithGemini` function
2. Modify the feedback schema
3. Add new evaluation criteria

## Troubleshooting

### Common Issues

1. **VAPI Call Not Starting**
   - Check VAPI API key configuration
   - Verify assistant IDs are correct
   - Ensure network connectivity

2. **Gemini API Errors**
   - Verify Gemini API key
   - Check API quota and limits
   - Review prompt formatting

3. **Interview Not Scheduling**
   - Check backend service status
   - Verify database connectivity
   - Review request payload format

### Debug Mode

Enable debug logging by setting:
```bash
DEBUG=mock-ai-service:*
```

## Future Enhancements

1. **Multi-language Support**: Add support for interviews in different languages
2. **Video Integration**: Add video call capabilities
3. **Interview Templates**: Pre-defined interview templates for common roles
4. **Progress Tracking**: Track improvement over multiple interviews
5. **Peer Comparison**: Compare performance with other candidates
6. **Interview Recording**: Store and replay interview sessions
7. **Custom Scoring**: Allow customization of scoring criteria
8. **Integration APIs**: Connect with external HR systems

## Support

For technical support or feature requests, please contact the development team or create an issue in the project repository.
