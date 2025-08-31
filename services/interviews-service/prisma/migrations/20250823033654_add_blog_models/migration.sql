-- CreateEnum
CREATE TYPE "interviews"."UserRole" AS ENUM ('candidate', 'interviewer');

-- CreateTable
CREATE TABLE "interviews"."blog_posts" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorRole" "interviews"."UserRole" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tags" TEXT[],
    "interviewId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "bookmarksCount" INTEGER NOT NULL DEFAULT 0,
    "repostsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "blog_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."blog_comments" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blog_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."blog_likes" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blog_likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."blog_bookmarks" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blog_bookmarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."blog_reposts" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blog_reposts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."user_profiles" (
    "userId" TEXT NOT NULL,
    "handle" TEXT,
    "name" TEXT,
    "bio" TEXT,
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "blog_likes_postId_userId_key" ON "interviews"."blog_likes"("postId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "blog_bookmarks_postId_userId_key" ON "interviews"."blog_bookmarks"("postId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "blog_reposts_postId_userId_key" ON "interviews"."blog_reposts"("postId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_handle_key" ON "interviews"."user_profiles"("handle");

-- AddForeignKey
ALTER TABLE "interviews"."blog_posts" ADD CONSTRAINT "blog_posts_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "interviews"."interviews"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews"."blog_comments" ADD CONSTRAINT "blog_comments_postId_fkey" FOREIGN KEY ("postId") REFERENCES "interviews"."blog_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews"."blog_likes" ADD CONSTRAINT "blog_likes_postId_fkey" FOREIGN KEY ("postId") REFERENCES "interviews"."blog_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews"."blog_bookmarks" ADD CONSTRAINT "blog_bookmarks_postId_fkey" FOREIGN KEY ("postId") REFERENCES "interviews"."blog_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews"."blog_reposts" ADD CONSTRAINT "blog_reposts_postId_fkey" FOREIGN KEY ("postId") REFERENCES "interviews"."blog_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
