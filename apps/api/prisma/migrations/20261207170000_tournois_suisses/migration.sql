-- CreateEnum
CREATE TYPE "TournamentStructure" AS ENUM ('SWISS');

-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('SETUP', 'RUNNING', 'FINISHED');

-- AlterTable
ALTER TABLE "EventRegistration" ADD COLUMN     "decklist" TEXT,
ADD COLUMN     "droppedAt" TIMESTAMP(3),
ADD COLUMN     "paid" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "RatingChange" ADD COLUMN     "eventId" TEXT;

-- AlterTable
ALTER TABLE "VenuePhoto" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "status" "AvatarStatus" NOT NULL DEFAULT 'APPROVED';

-- CreateTable
CREATE TABLE "Tournament" (
    "eventId" TEXT NOT NULL,
    "formatId" TEXT,
    "structure" "TournamentStructure" NOT NULL DEFAULT 'SWISS',
    "roundsPlanned" INTEGER,
    "roundMinutes" INTEGER NOT NULL DEFAULT 50,
    "ranked" BOOLEAN NOT NULL DEFAULT true,
    "decklistRequired" BOOLEAN NOT NULL DEFAULT false,
    "prizes" TEXT,
    "status" "TournamentStatus" NOT NULL DEFAULT 'SETUP',
    "seed" TEXT NOT NULL,
    "tvToken" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Tournament_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "TournamentRound" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "endsAt" TIMESTAMP(3),
    "pausedRemainingSec" INTEGER,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentMatch" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "table" INTEGER NOT NULL,
    "playerAId" TEXT NOT NULL,
    "playerBId" TEXT,
    "winsA" INTEGER,
    "winsB" INTEGER,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "validatedAt" TIMESTAMP(3),

    CONSTRAINT "TournamentMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tournament_tvToken_key" ON "Tournament"("tvToken");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentRound_tournamentId_number_key" ON "TournamentRound"("tournamentId", "number");

-- CreateIndex
CREATE INDEX "TournamentMatch_roundId_idx" ON "TournamentMatch"("roundId");

-- AddForeignKey
ALTER TABLE "RatingChange" ADD CONSTRAINT "RatingChange_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_formatId_fkey" FOREIGN KEY ("formatId") REFERENCES "GameFormat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentRound" ADD CONSTRAINT "TournamentRound_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("eventId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "TournamentRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_playerAId_fkey" FOREIGN KEY ("playerAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_playerBId_fkey" FOREIGN KEY ("playerBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AlterEnum
ALTER TYPE "AdminActionKind" ADD VALUE 'VENUE_PHOTO_APPROVE';
ALTER TYPE "AdminActionKind" ADD VALUE 'VENUE_PHOTO_REJECT';
