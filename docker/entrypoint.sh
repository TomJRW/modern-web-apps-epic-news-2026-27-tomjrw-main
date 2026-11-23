#!/bin/sh
# Prepares the database (and generates the Prisma client) every time the
# container starts, then hands off to the normal dev server. Safe to run
# repeatedly: migrations and seeding are both no-ops once already applied.
set -e

npx prisma generate --sql
npx prisma migrate deploy

# A migrated SQLite file always has some bytes (schema, no rows), so we
# check the actual row count rather than the file size.
user_count=$(sqlite3 "$DATABASE_PATH" 'select count(*) from User;' 2>/dev/null || echo 0)
if [ "$user_count" = "0" ]; then
	echo "No users found — seeding..."
	npx prisma db seed
fi

exec npm run dev
