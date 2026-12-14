// One-off helper: adds the demo `editor` and `reader` accounts (and one
// pending article) to an EXISTING database without wiping it. A fresh
// `prisma db seed` creates the same rows. Run: npx tsx prisma/add-demo-accounts.ts
import { prisma } from '#app/utils/db.server.ts'
import { createPassword } from '#tests/db-utils.ts'

const accounts = [
	{
		username: 'editor',
		email: 'editor@example.com',
		name: 'Edie Editor',
		title: 'Staff Writer',
		password: 'editorwritesnews',
		role: 'editor',
	},
	{
		username: 'reader',
		email: 'reader@example.com',
		name: 'Rory Reader',
		title: null,
		password: 'readerlovesnews',
		role: 'user',
	},
]
for (const a of accounts) {
	const existing = await prisma.user.findUnique({
		where: { username: a.username },
		select: { id: true },
	})
	if (existing) continue
	await prisma.user.create({
		data: {
			username: a.username,
			email: a.email,
			name: a.name,
			title: a.title,
			password: { create: createPassword(a.password) },
			roles: { connect: [{ name: a.role }] },
		},
	})
	console.log(`created ${a.username} (${a.role})`)
}
const editor = await prisma.user.findUniqueOrThrow({
	where: { username: 'editor' },
	select: { id: true },
})
if ((await prisma.article.count({ where: { ownerId: editor.id } })) === 0) {
	await prisma.article.create({
		data: {
			title: 'Rumour: Legacy United Wave 4 Leaks Ahead of Reveal',
			content:
				'Retailer listings point to a fourth Legacy United wave arriving early next year.\n\nNothing here is confirmed yet, so treat the line-up as a rumour until the official reveal.',
			category: 'toys',
			status: 'PENDING',
			ownerId: editor.id,
		},
	})
	console.log('created pending article')
}
await prisma.$disconnect()

// we are ok to import from the test directory in this file (same as seed.ts)
/*
eslint
	no-restricted-imports: "off",
*/
