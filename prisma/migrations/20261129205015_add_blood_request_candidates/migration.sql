-- CreateTable
CREATE TABLE "_BloodRequestCandidates" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_BloodRequestCandidates_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_BloodRequestCandidates_B_index" ON "_BloodRequestCandidates"("B");

-- AddForeignKey
ALTER TABLE "_BloodRequestCandidates" ADD CONSTRAINT "_BloodRequestCandidates_A_fkey" FOREIGN KEY ("A") REFERENCES "BloodRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_BloodRequestCandidates" ADD CONSTRAINT "_BloodRequestCandidates_B_fkey" FOREIGN KEY ("B") REFERENCES "Donor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
