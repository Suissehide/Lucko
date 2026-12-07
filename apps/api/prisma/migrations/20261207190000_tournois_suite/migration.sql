
-- CreateEnum
CREATE TYPE "TournamentPhase" AS ENUM ('SWISS', 'ELIMINATION', 'PODS');

-- CreateEnum
CREATE TYPE "TournamentPenaltyKind" AS ENUM ('WARNING', 'GAME_LOSS', 'MATCH_LOSS', 'DISQUALIFICATION');

-- AlterEnum

ALTER TYPE "TournamentStructure" ADD VALUE 'ELIMINATION';
ALTER TYPE "TournamentStructure" ADD VALUE 'PODS';

-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN     "leagueId" TEXT,
ADD COLUMN     "topCut" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "TournamentMatch" ADD COLUMN     "disputedAt" TIMESTAMP(3),
ADD COLUMN     "reportDraws" INTEGER,
ADD COLUMN     "reportWinsA" INTEGER,
ADD COLUMN     "reportWinsB" INTEGER,
ADD COLUMN     "reportedAt" TIMESTAMP(3),
ADD COLUMN     "reportedById" TEXT;

-- AlterTable
ALTER TABLE "TournamentRound" ADD COLUMN     "phase" "TournamentPhase" NOT NULL DEFAULT 'SWISS';

-- CreateTable
CREATE TABLE "TournamentPod" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "table" INTEGER NOT NULL,
    "draw" BOOLEAN NOT NULL DEFAULT false,
    "validatedAt" TIMESTAMP(3),

    CONSTRAINT "TournamentPod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentPodSeat" (
    "podId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seat" INTEGER NOT NULL,
    "place" INTEGER,

    CONSTRAINT "TournamentPodSeat_pkey" PRIMARY KEY ("podId","userId")
);

-- CreateTable
CREATE TABLE "TournamentPenalty" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "round" INTEGER,
    "kind" "TournamentPenaltyKind" NOT NULL,
    "reason" TEXT NOT NULL,
    "givenById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentPenalty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "League" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "gameId" TEXT,
    "name" TEXT NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "participationPoints" INTEGER NOT NULL DEFAULT 1,
    "winPoints" INTEGER NOT NULL DEFAULT 1,
    "placePoints" INTEGER[] DEFAULT ARRAY[8, 5, 3, 2]::INTEGER[],
    "bestOf" INTEGER,
    "prizes" TEXT,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "League_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TournamentPod_roundId_idx" ON "TournamentPod"("roundId");

-- CreateIndex
CREATE INDEX "TournamentPenalty_tournamentId_idx" ON "TournamentPenalty"("tournamentId");

-- CreateIndex
CREATE INDEX "League_venueId_idx" ON "League"("venueId");

-- CreateIndex
CREATE INDEX "Tournament_leagueId_idx" ON "Tournament"("leagueId");

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPod" ADD CONSTRAINT "TournamentPod_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "TournamentRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPodSeat" ADD CONSTRAINT "TournamentPodSeat_podId_fkey" FOREIGN KEY ("podId") REFERENCES "TournamentPod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPodSeat" ADD CONSTRAINT "TournamentPodSeat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPenalty" ADD CONSTRAINT "TournamentPenalty_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("eventId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPenalty" ADD CONSTRAINT "TournamentPenalty_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPenalty" ADD CONSTRAINT "TournamentPenalty_givenById_fkey" FOREIGN KEY ("givenById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "League" ADD CONSTRAINT "League_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "League" ADD CONSTRAINT "League_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;

