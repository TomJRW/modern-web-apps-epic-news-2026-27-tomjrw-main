#!/bin/sh
# Prepares the database (and generates the Prisma client) every time the
# container starts, then hands off to the normal dev server. Safe to run
# repeatedly: migrations and seeding are both no-ops once already applied.
set -e

# RESEED=true throws the database away so the demo content is loaded fresh.
if [ "$RESEED" = "true" ]; then
	echo "RESEED=true — deleting the existing database..."
	rm -f "$DATABASE_PATH" "$DATABASE_PATH-journal" "$CACHE_DATABASE_PATH"
fi

# Tables first: the typed SQL queries (prisma/sql) are checked against the
# real database, so they can only be generated once it has been migrated.
npx prisma migrate deploy
npx prisma generate --sql

# A migrated SQLite file always has some bytes (schema, no rows), so we
# check the actual row count rather than the file size.
user_count=$(sqlite3 "$DATABASE_PATH" 'select count(*) from User;' 2>/dev/null || echo 0)
if [ "$user_count" = "0" ]; then
	echo "No users found — loading the demo articles, comments and accounts..."
	npx prisma db seed
fi

echo ""
echo "Database ready:"
sqlite3 "$DATABASE_PATH" "select '  ' || count(*) || ' users' from User; select '  ' || count(*) || ' articles (' || sum(status = 'PENDING') || ' waiting for approval)' from Article; select '  ' || count(*) || ' comments' from Comment;"
echo "Open http://localhost:3500 — demo logins are in docs/docker-setup.md"
echo ""

exec npm run dev
