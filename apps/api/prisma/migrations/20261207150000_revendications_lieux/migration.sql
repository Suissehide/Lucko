-- Accès à l'espace lieu : « C'est mon lieu » (LKO-172, 173) et équipe du lieu tracée (LKO-168, 169)
-- CreateEnum
CREATE TYPE "VenueClaimStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum

ALTER TYPE "AdminActionKind" ADD VALUE 'VENUE_STAFF_SET';
ALTER TYPE "AdminActionKind" ADD VALUE 'VENUE_STAFF_REMOVE';
ALTER TYPE "AdminActionKind" ADD VALUE 'VENUE_CLAIM_DECIDE';

-- CreateTable
CREATE TABLE "VenueClaim" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "VenueClaimStatus" NOT NULL DEFAULT 'PENDING',
    "message" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueClaim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VenueClaim_status_createdAt_idx" ON "VenueClaim"("status", "createdAt");

-- CreateIndex
CREATE INDEX "VenueClaim_userId_venueId_idx" ON "VenueClaim"("userId", "venueId");

-- AddForeignKey
ALTER TABLE "VenueClaim" ADD CONSTRAINT "VenueClaim_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueClaim" ADD CONSTRAINT "VenueClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueClaim" ADD CONSTRAINT "VenueClaim_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Une seule demande en attente par joueur et par lieu
CREATE UNIQUE INDEX "VenueClaim_pending_user_venue_key" ON "VenueClaim"("userId", "venueId") WHERE "status" = 'PENDING';
