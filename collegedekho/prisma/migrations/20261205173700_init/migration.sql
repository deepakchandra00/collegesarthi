-- CreateTable
CREATE TABLE "College" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "aisheCode" TEXT,
    "type" TEXT NOT NULL,
    "category" TEXT,
    "streams" TEXT NOT NULL,
    "established" INTEGER,
    "university" TEXT,
    "approvalBody" TEXT,
    "accreditation" TEXT,
    "nirfRank" INTEGER,
    "city" TEXT NOT NULL,
    "district" TEXT,
    "state" TEXT NOT NULL,
    "address" TEXT,
    "website" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "latitude" REAL,
    "longitude" REAL,
    "rating" REAL,
    "reviewsCount" INTEGER NOT NULL DEFAULT 0,
    "feesMin" INTEGER,
    "feesMax" INTEGER,
    "examsAccepted" TEXT,
    "campusSize" INTEGER,
    "hostelAvailable" BOOLEAN NOT NULL DEFAULT false,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "lastVerifiedAt" DATETIME,
    "completeness" INTEGER NOT NULL DEFAULT 0,
    "profileSummary" TEXT,
    "imageUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Course" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collegeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "stream" TEXT NOT NULL,
    "duration" TEXT,
    "feesAnnual" INTEGER,
    "seatsTotal" INTEGER,
    "eligibility" TEXT,
    "sourceUrl" TEXT,
    "confidence" INTEGER NOT NULL DEFAULT 100,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Course_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Cutoff" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collegeId" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "exam" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "round" TEXT,
    "category" TEXT,
    "openingRank" INTEGER,
    "closingRank" INTEGER,
    "sourceUrl" TEXT,
    "confidence" INTEGER NOT NULL DEFAULT 100,
    CONSTRAINT "Cutoff_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Facility" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collegeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "Facility_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collegeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "course" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Enquiry_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "College_slug_key" ON "College"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "College_aisheCode_key" ON "College"("aisheCode");

-- CreateIndex
CREATE INDEX "College_state_type_idx" ON "College"("state", "type");

-- CreateIndex
CREATE INDEX "College_category_idx" ON "College"("category");

-- CreateIndex
CREATE INDEX "College_name_idx" ON "College"("name");

-- CreateIndex
CREATE INDEX "Course_collegeId_idx" ON "Course"("collegeId");

-- CreateIndex
CREATE INDEX "Course_stream_idx" ON "Course"("stream");

-- CreateIndex
CREATE INDEX "Cutoff_collegeId_exam_year_idx" ON "Cutoff"("collegeId", "exam", "year");

-- CreateIndex
CREATE INDEX "Facility_collegeId_idx" ON "Facility"("collegeId");

-- CreateIndex
CREATE INDEX "Enquiry_collegeId_idx" ON "Enquiry"("collegeId");

-- CreateIndex
CREATE INDEX "Enquiry_status_idx" ON "Enquiry"("status");
