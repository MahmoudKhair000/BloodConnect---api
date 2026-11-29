/*
  Warnings:

  - You are about to drop the column `isVerified` on the `Donor` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Donor" DROP COLUMN "isVerified",
ADD COLUMN     "status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED';

-- AlterTable
ALTER TABLE "StaffMember" ADD COLUMN     "status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE';
