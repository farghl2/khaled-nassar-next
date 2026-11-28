-- CreateTable
CREATE TABLE "seeded_role" (
    "key" TEXT NOT NULL,
    "seeded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seeded_role_pkey" PRIMARY KEY ("key")
);
