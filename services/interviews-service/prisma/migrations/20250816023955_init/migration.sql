-- CreateEnum
CREATE TYPE "interviews"."InterviewType" AS ENUM ('behavioral', 'technical', 'coding', 'system_design');

-- CreateEnum
CREATE TYPE "interviews"."InterviewStatus" AS ENUM ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');

-- CreateEnum
CREATE TYPE "interviews"."InterviewCategory" AS ENUM ('frontend', 'backend', 'web3', 'fullstack', 'mobile', 'devops');

-- CreateTable
CREATE TABLE "interviews"."Interview" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "interviewerId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "type" "interviews"."InterviewType" NOT NULL,
    "status" "interviews"."InterviewStatus" NOT NULL,
    "category" "interviews"."InterviewCategory" NOT NULL,
    "meetingUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);
