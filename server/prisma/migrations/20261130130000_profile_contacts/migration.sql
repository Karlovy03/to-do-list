-- CreateEnum
CREATE TYPE "MobileVisibility" AS ENUM ('ALL', 'UNIT');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarAt" TIMESTAMP(3),
ADD COLUMN     "email" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "mobilePhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "mobileVisibility" "MobileVisibility" NOT NULL DEFAULT 'ALL',
ADD COLUMN     "workPhone" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "Avatar" (
    "userId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Avatar_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "Avatar" ADD CONSTRAINT "Avatar_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

