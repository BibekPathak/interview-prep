# Interview Preparation Platform

A comprehensive platform for conducting real interviews and practicing with AI-powered mock interviews.

## Features

- **Authentication System**: User registration, login, and role-based access control
- **Interview Management**: Schedule, manage, and track interviews
- **Mock AI Interviews**: Practice with AI-generated questions for different categories
- **Blog System**: Share interview experiences and insights
- **Role-Based Access**: Candidates can view interviews, interviewers can schedule them

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Node.js, Fastify, TypeScript
- **Database**: PostgreSQL (via NeonDB)
- **ORM**: Prisma
- **Authentication**: JWT
- **Architecture**: Monorepo with microservices

## Project Structure

```
interview-prep/
├── apps/
│   └── web/                 # Next.js frontend application
├── services/
│   ├── api-gateway/         # Fastify API gateway
│   ├── auth-service/        # User authentication service
│   ├── interviews-service/  # Interview management service
│   └── mock-ai-service/     # AI interview scheduling service
├── packages/
│   └── shared/              # Shared TypeScript types
└── docs/                    # Documentation
```

## Database Setup (PostgreSQL)

### 1. Create NeonDB Account

1. Go to [neon.tech](https://neon.tech)
2. Sign up for a free account
3. Create a new project
4. Copy your connection string

### 2. Update Environment Variables

Create `.env` files in each service directory:

**services/auth-service/.env:**
```env
DATABASE_URL="postgresql://your-username:your-password@your-host.neon.tech/your-database?sslmode=require"
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
```

**services/interviews-service/.env:**
```env
DATABASE_URL="postgresql://your-username:your-password@your-host.neon.tech/your-database?sslmode=require"
```

### 3. Install Dependencies

```bash
# Install dependencies for all services
cd services/auth-service && npm install
cd ../interviews-service && npm install
cd ../mock-ai-service && npm install
cd ../../apps/web && npm install
```

### 4. Generate Prisma Client

```bash
cd services/auth-service
npx prisma generate
npx prisma migrate dev --name init

cd ../interviews-service
npx prisma generate
npx prisma migrate dev --name init
```

## Running the Application

### 1. Start Services

```bash
# Terminal 1: API Gateway
cd services/api-gateway
npm run dev

# Terminal 2: Auth Service
cd services/auth-service
npm run dev

# Terminal 3: Interviews Service
cd services/interviews-service
npm run dev

# Terminal 4: Mock AI Service
cd services/mock-ai-service
npm run dev

# Terminal 5: Web App
cd apps/web
npm run dev
```

### 2. Access the Application

- **Frontend**: http://localhost:3000
- **API Gateway**: http://localhost:4000
- **Auth Service**: http://localhost:4200
- **Interviews Service**: http://localhost:4300
- **Mock AI Service**: http://localhost:4400

## API Endpoints

### Authentication
- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `GET /auth/me` - Get current user profile
- `GET /auth/users` - List users (filtered by role)

### Interviews
- `POST /interviews` - Schedule new interview (interviewers only)
- `GET /interviews` - List interviews
- `GET /interviews/:id` - Get interview details
- `PATCH /interviews/:id/status` - Update interview status

### Mock AI
- `POST /mock-ai/schedule` - Schedule mock AI interview
- `GET /mock-ai/categories` - Get available categories
- `GET /mock-ai/available-slots` - Get available time slots

## Interview Categories

- **Frontend**: React, Vue, Angular, JavaScript, TypeScript, CSS
- **Backend**: Node.js, databases, API design, authentication
- **Web3**: Blockchain, smart contracts, DeFi, decentralized apps
- **Fullstack**: End-to-end development, integration, architecture
- **Mobile**: React Native, iOS/Android, mobile optimization
- **DevOps**: CI/CD, containers, cloud platforms, automation

## User Roles

- **Candidate**: Can view scheduled interviews, join meetings
- **Interviewer**: Can schedule interviews, update status
- **Admin**: Full access to all features

## Development

### Adding New Features

1. Update Prisma schemas if needed
2. Run `npx prisma migrate dev` to apply changes
3. Update TypeScript types in `packages/shared`
4. Implement backend logic in services
5. Update frontend components

### Code Quality

- ESLint for code linting
- TypeScript for type safety
- Prettier for code formatting
- Husky for pre-commit hooks

## Deployment

### Environment Variables

Ensure all required environment variables are set:
- Database connection strings
- JWT secrets
- API keys for external services

### Database Migrations

Run migrations in production:
```bash
npx prisma migrate deploy
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details
