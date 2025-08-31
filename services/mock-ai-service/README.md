# Mock AI Service

This service provides AI-powered mock interviews using Vapi for voice calls and automated feedback generation.

## Setup

### 1. Vapi Configuration

1. Sign up at [vapi.ai](https://vapi.ai) and get your API key
2. Create an assistant in Vapi for conducting interviews
3. Create a `.env` file in this directory with the following variables:

```env
# Vapi API Configuration
MOCK_AI_VAPI_API_KEY=your_vapi_api_key_here

# Default assistant ID (required)
MOCK_AI_VAPI_ASSISTANT_DEFAULT=your_default_assistant_id_here

# Optional: Category-specific assistants
# MOCK_AI_VAPI_ASSISTANT_FRONTEND=your_frontend_assistant_id
# MOCK_AI_VAPI_ASSISTANT_BACKEND=your_backend_assistant_id
# MOCK_AI_VAPI_ASSISTANT_WEB3=your_web3_assistant_id
# MOCK_AI_VAPI_ASSISTANT_FULLSTACK=your_fullstack_assistant_id
# MOCK_AI_VAPI_ASSISTANT_MOBILE=your_mobile_assistant_id
# MOCK_AI_VAPI_ASSISTANT_DEVOPS=your_devops_assistant_id
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run the Service

```bash
npm run dev
```

## API Endpoints

### POST /schedule
Schedule a mock AI interview with category and time selection.

### POST /start-call
Start a Vapi AI interview call for the scheduled interview.

### POST /complete
Complete the interview and generate structured feedback with scores.

### GET /categories
Get available interview categories and their descriptions.

### GET /available-slots
Get available time slots for scheduling.

## Features

- **Category-based Interviews**: Different technical categories (frontend, backend, web3, etc.)
- **Voice AI Calls**: Integration with Vapi for real-time voice interviews
- **Automated Feedback**: AI-generated feedback with scores for:
  - Communication Skills
  - Technical Knowledge
  - Problem Solving
  - Cultural Fit
  - Confidence & Clarity
- **Structured Feedback**: Detailed strengths and improvement areas
- **Interview Scheduling**: Flexible time slot selection

## Integration

This service integrates with:
- **Interviews Service**: For storing interview data and feedback
- **Auth Service**: For user authentication and role verification
- **Frontend**: For the user interface and call management
