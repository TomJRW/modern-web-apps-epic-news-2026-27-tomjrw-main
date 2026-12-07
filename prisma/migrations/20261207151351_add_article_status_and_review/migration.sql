-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Article" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'toys',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewedAt" DATETIME,
    "reviewedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "ownerId" TEXT NOT NULL,
    CONSTRAINT "Article_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Article_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Article" ("category", "content", "createdAt", "id", "ownerId", "title", "updatedAt") SELECT "category", "content", "createdAt", "id", "ownerId", "title", "updatedAt" FROM "Article";
DROP TABLE "Article";
ALTER TABLE "new_Article" RENAME TO "Article";
CREATE INDEX "Article_ownerId_idx" ON "Article"("ownerId");
CREATE INDEX "Article_ownerId_updatedAt_idx" ON "Article"("ownerId", "updatedAt");
CREATE INDEX "Article_status_idx" ON "Article"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Everything published before the approval workflow existed stays public.
UPDATE "Article" SET "status" = 'APPROVED', "reviewedAt" = CURRENT_TIMESTAMP;

-- New "editor" role: everything a regular user can do, plus writing,
-- editing and deleting their OWN articles (which then need admin approval).
INSERT INTO "Role" ("id", "name", "description", "createdAt", "updatedAt")
SELECT 'role_editor_0000000000000', 'editor', 'Writes articles; an admin approves them before they go public', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Role" WHERE "name" = 'editor');

INSERT INTO "_PermissionToRole" ("A", "B")
SELECT p."id", r."id" FROM "Permission" p, "Role" r
WHERE r."name" = 'editor' AND (
     (p."entity" = 'user' AND p."access" = 'own')
  OR (p."entity" = 'article' AND p."action" = 'read')
  OR (p."entity" = 'article' AND p."action" IN ('create', 'update', 'delete') AND p."access" = 'own')
  OR (p."entity" = 'comment' AND (p."action" = 'read' OR (p."action" IN ('create', 'delete') AND p."access" = 'own')))
);

UPDATE "Role" SET "description" = 'IT / site administrators: full access, approve articles, moderate comments, manage accounts' WHERE "name" = 'admin' AND "description" = '';
UPDATE "Role" SET "description" = 'Readers: can comment on articles and manage their own account' WHERE "name" = 'user' AND "description" = '';
