-- CreateEnum
CREATE TYPE "VenueAlertKind" AS ENUM ('NEW_EVENTS', 'FILL_TONIGHT');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "announcedAt" TIMESTAMP(3);

-- Les événements déjà publiés ne sont pas annoncés aux futurs abonnés
UPDATE "Event" SET "announcedAt" = "createdAt";

-- CreateTable
CREATE TABLE "VenueFollow" (
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "notifyPush" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueFollow_pkey" PRIMARY KEY ("userId","venueId")
);

-- CreateTable
CREATE TABLE "VenueAlert" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "kind" "VenueAlertKind" NOT NULL,
    "campaignId" TEXT,
    "follower" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FillTonightCampaign" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "localDate" DATE NOT NULL,
    "message" TEXT NOT NULL,
    "perk" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FillTonightCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VenueFollow_venueId_idx" ON "VenueFollow"("venueId");

-- CreateIndex
CREATE INDEX "VenueAlert_userId_kind_sentAt_idx" ON "VenueAlert"("userId", "kind", "sentAt");

-- CreateIndex
CREATE INDEX "VenueAlert_campaignId_idx" ON "VenueAlert"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "FillTonightCampaign_eventId_key" ON "FillTonightCampaign"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "FillTonightCampaign_venueId_localDate_key" ON "FillTonightCampaign"("venueId", "localDate");

-- AddForeignKey
ALTER TABLE "VenueFollow" ADD CONSTRAINT "VenueFollow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueFollow" ADD CONSTRAINT "VenueFollow_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueAlert" ADD CONSTRAINT "VenueAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueAlert" ADD CONSTRAINT "VenueAlert_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueAlert" ADD CONSTRAINT "VenueAlert_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "FillTonightCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FillTonightCampaign" ADD CONSTRAINT "FillTonightCampaign_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FillTonightCampaign" ADD CONSTRAINT "FillTonightCampaign_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FillTonightCampaign" ADD CONSTRAINT "FillTonightCampaign_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
