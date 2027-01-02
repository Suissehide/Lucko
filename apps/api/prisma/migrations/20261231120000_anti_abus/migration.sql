-- CreateTable
CREATE TABLE "AbuseEvent" (
    "userId" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AbuseEvent_pkey" PRIMARY KEY ("userId","day","route")
);

-- CreateIndex
CREATE INDEX "AbuseEvent_day_idx" ON "AbuseEvent"("day");

-- CreateIndex
CREATE INDEX "Room_hostId_createdAt_idx" ON "Room"("hostId", "createdAt");

-- CreateIndex
CREATE INDEX "RoomParticipant_userId_createdAt_idx" ON "RoomParticipant"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AbuseEvent" ADD CONSTRAINT "AbuseEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
