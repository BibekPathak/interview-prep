/*
  Warnings:

  - You are about to drop the column `repostsCount` on the `blog_posts` table. All the data in the column will be lost.
  - You are about to drop the `blog_reposts` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "interviews"."blog_reposts" DROP CONSTRAINT "blog_reposts_postId_fkey";

-- AlterTable
ALTER TABLE "interviews"."blog_posts" DROP COLUMN "repostsCount";

-- DropTable
DROP TABLE "interviews"."blog_reposts";
