-- Plus de validation avant publication : les photos encore en attente sont publiées
UPDATE "User" SET "avatarStatus" = 'APPROVED' WHERE "avatarStatus" = 'PENDING';
UPDATE "VenuePhoto" SET "status" = 'APPROVED' WHERE "status" = 'PENDING';
