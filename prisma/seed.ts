import { faker } from '@faker-js/faker'
import { prisma } from '#app/utils/db.server.ts'
import { MOCK_CODE_GITHUB } from '#app/utils/providers/constants'
import { cleanupDb, createPassword, createUser } from '#tests/db-utils.ts'
import { insertGitHubUser } from '#tests/mocks/github.ts'

async function seed() {
	console.log('🌱 Seeding...')
	console.time(`🌱 Database has been seeded`)

	console.log('🧹 Cleaning up existing data...')
	console.time('🧹 Database cleanup completed')
	await cleanupDb()
	console.timeEnd('🧹 Database cleanup completed')

	console.time('🔑 Created permissions and roles...')
	// Every entity/action/access combination becomes its own Permission row,
	// e.g. "create:comment:own" or "update:article:any". Roles are just a
	// named bundle of these permissions. We always rebuild roles and
	// permissions from scratch so re-running the seed can't leave stale or
	// duplicate rows behind.
	await prisma.role.deleteMany()
	await prisma.permission.deleteMany()

	const entities = ['user', 'article', 'comment']
	const actions = ['create', 'read', 'update', 'delete']
	const accesses = ['own', 'any'] as const

	for (const entity of entities) {
		for (const action of actions) {
			for (const access of accesses) {
				await prisma.permission.create({ data: { entity, action, access } })
			}
		}
	}

	const allPermissions = await prisma.permission.findMany()

	// Admins can do anything.
	await prisma.role.create({
		data: {
			name: 'admin',
			permissions: { connect: allPermissions.map((p) => ({ id: p.id })) },
		},
	})

	// Regular readers can manage their own account, read articles, and
	// comment on them - but they can't create or publish articles, and
	// they can't moderate other people's comments.
	await prisma.role.create({
		data: {
			name: 'user',
			permissions: {
				connect: allPermissions
					.filter(
						(p) =>
							(p.entity === 'user' && p.access === 'own') ||
							(p.entity === 'article' && p.action === 'read') ||
							(p.entity === 'comment' &&
								(p.action === 'read' ||
									((p.action === 'create' || p.action === 'delete') &&
										p.access === 'own'))),
					)
					.map((p) => ({ id: p.id })),
			},
		},
	})
	console.timeEnd('🔑 Created permissions and roles...')

	// Each reader gets a different Autobot character card as their avatar -
	// real press images from Upper Deck's 40th Anniversary trading card set
	// (news.tfw2005.com, November 2026), not AI-generated art.
	const readerAvatars = [
		{ objectKey: 'transformers/card-03.jpg' }, // Ironhide
		{ objectKey: 'transformers/card-05.jpg' }, // Bumblebee
		{ objectKey: 'transformers/card-06.jpg' }, // Arcee
		{ objectKey: 'transformers/card-07.jpg' }, // Grimlock
		{ objectKey: 'transformers/card-04.jpg' }, // Ratchet
	]

	// Team profile info for the "Meet the team" cards on the About page -
	// these readers double as the site's community team, alongside Kody.
	const teamProfiles = [
		{
			title: 'Community Moderator',
			bio: 'Keeps the comment queue tidy and the Decepticon trolls out.',
			social: { twitter: true, instagram: true, website: false },
		},
		{
			title: 'Fan Correspondent',
			bio: 'Covers conventions, panels and anything that leaks early.',
			social: { twitter: true, instagram: false, website: true },
		},
		{
			title: 'Contributing Writer',
			bio: 'Writes opinion pieces and the occasional hot take on G1.',
			social: { twitter: true, instagram: true, website: false },
		},
		{
			title: 'Social Media Lead',
			bio: 'Runs the socials and hunts down fresh product photography.',
			social: { twitter: true, instagram: true, website: true },
		},
		{
			title: 'Letters Editor',
			bio: 'Reads every comment so the editors do not have to.',
			social: { twitter: false, instagram: true, website: false },
		},
	]

	const totalUsers = teamProfiles.length
	console.time(`👤 Created ${totalUsers} users...`)

	// These are regular readers - they can log in and comment on news
	// articles, but (unlike the admin) they can't publish articles.
	const readers: Array<{ id: string }> = []
	for (let index = 0; index < totalUsers; index++) {
		const userData = createUser()
		const profile = teamProfiles[index]
		const user = await prisma.user.create({
			select: { id: true },
			data: {
				...userData,
				password: { create: createPassword(userData.username) },
				roles: { connect: { name: 'user' } },
				title: profile?.title,
				bio: profile?.bio,
				twitterUrl: profile?.social.twitter
					? `https://x.com/${userData.username}`
					: null,
				instagramUrl: profile?.social.instagram
					? `https://instagram.com/${userData.username}`
					: null,
				websiteUrl: profile?.social.website
					? `https://${userData.username}.example.com`
					: null,
			},
		})
		readers.push(user)

		const avatar = readerAvatars[index % readerAvatars.length]
		if (avatar) {
			await prisma.userImage.create({
				data: { userId: user.id, objectKey: avatar.objectKey },
			})
		}
	}
	console.timeEnd(`👤 Created ${totalUsers} users...`)

	console.time(`🤖 Created admin user "kody"`)

	// Real Transformers press/product photography (news.tfw2005.com,
	// November 2026) rather than generated art - see docs/devlog.md.
	const tfImages = {
		editorAvatar: { objectKey: 'transformers/card-02.jpg' }, // Rodimus Prime
		fleerCollage: {
			altText:
				"a promotional collage for Fleer's The Transformers: The Movie 40th Anniversary trading card set, showing the pack box and several insert cards",
			objectKey: 'transformers/card-01.jpg',
		},
		bumblebeeCard: {
			altText:
				"a Fleer 'Autobots Spotlight' trading card of Bumblebee from The Transformers: The Movie 40th Anniversary set",
			objectKey: 'transformers/card-05.jpg',
		},
		blokeesBox: {
			altText:
				'the front of the Transformers Blokees Yearly Edition 2027 box, showing a holographic Optimus Prime leading five other Autobots',
			objectKey: 'transformers/blokees-1.jpg',
		},
		blokeesColourways: {
			altText:
				'a holographic sheet showing the six Blokees Yearly Edition 2027 colourway variants',
			objectKey: 'transformers/blokees-2.jpg',
		},
		blokeesInstructions: {
			altText:
				'an open Blokees instruction booklet showing the build steps for the SG Optimus Prime figure',
			objectKey: 'transformers/blokees-4.jpg',
		},
		nautica: {
			altText:
				'a Studio Series IDW Autobot Nautica figure in its packaging, photographed on a wire shelf',
			objectKey: 'transformers/nautica-01.jpg',
		},
		eternalWar: {
			altText:
				"key art for the mobile game Transformers: Eternal War, showing Optimus Prime and Megatron standing together against the Chaos Legion under the tagline 'Stand As One! Defeat The Chaos Legion'",
			objectKey: 'transformers/eternal-war-04.jpg',
		},
		decepticonsAttack: {
			altText:
				"the cover of Transformers Volume 6: Decepticons Attack! from Skybound/Image Comics, showing Megatron roaring with his fusion cannon raised",
			objectKey: 'transformers/decepticons-attack.jpg',
		},
		movieCountdown: {
			altText:
				"a starfield teaser graphic reading 'The Countdown Begins', promoting the free YouTube stream of The Transformers: The Movie",
			objectKey: 'transformers/movie-stream.jpg',
		},
		ironhideCard: {
			altText:
				"a Fleer 'Autobots Spotlight' trading card of Ironhide from The Transformers: The Movie 40th Anniversary set",
			objectKey: 'transformers/card-03.jpg',
		},
		grimlockCard: {
			altText:
				"a Fleer 'Autobots Spotlight' trading card of Grimlock from The Transformers: The Movie 40th Anniversary set",
			objectKey: 'transformers/card-07.jpg',
		},
		eternalWarArena: {
			altText:
				"key art for the mobile game Transformers: Eternal War, showing Optimus Prime and Megatron facing off under the tagline 'Stand As One! Defeat The Chaos Legion'",
			objectKey: 'transformers/eternal-war-05.jpg',
		},
		eternalWarBoss: {
			altText:
				'key art for the mobile game Transformers: Eternal War, showing the hulking Chaos Legion raid boss looming over a ruined city',
			objectKey: 'transformers/eternal-war-06.jpg',
		},
	}

	const githubUser = await insertGitHubUser(MOCK_CODE_GITHUB)

	const kody = await prisma.user.create({
		select: { id: true },
		data: {
			email: 'kody@kcd.dev',
			username: 'kody',
			name: 'Kody',
			title: 'Editor-in-Chief',
			bio: 'Runs the front page and writes most of the breaking news.',
			twitterUrl: 'https://x.com/kody',
			instagramUrl: 'https://instagram.com/kody',
			websiteUrl: 'https://kody.example.com',
			password: { create: createPassword('kodylovesyou') },
			connections: {
				create: {
					providerName: 'github',
					providerId: String(githubUser.profile.id),
				},
			},
			roles: { connect: [{ name: 'admin' }, { name: 'user' }] },
		},
	})

	await prisma.userImage.create({
		data: { userId: kody.id, objectKey: tfImages.editorAvatar.objectKey },
	})

	// Kody is Transformers.Games' editor - every article is real November 2026
	// Transformers news, sourced from tformers.com and news.tfw2005.com.
	const kodyArticles = [
		{
			id: 'd27a197e',
			category: 'media',
			title: 'Fleer Unveils 40th Anniversary Transformers: The Movie Card Set',
			content:
				"Upper Deck's Fleer brand has revealed new images for its The Transformers: The Movie 40th Anniversary trading card set, marking four decades since the 1986 film hit theatres. Each hobby box ships with 15 packs of 6 cards, including an 'Autobots Spotlight' insert subset and hobby-exclusive memorabilia cards. The showcased lineup leans hard into movie-accurate art, with Optimus Prime, Hot Rod, Grimlock and Megatron all getting dedicated cards. No release date has been confirmed yet, but collectors are already combing through the preview images panel by panel.",
			images: [tfImages.fleerCollage, tfImages.bumblebeeCard],
		},
		{
			id: '414f0c09',
			category: 'toys',
			title: "Blokees' 2027 Yearly Edition Brings a Holographic Optimus Prime Squad",
			content:
				"Hasbro has revealed the Blokees Yearly Edition for 2027: a 282-piece, six-figure set (item 71197) built around clear-plastic repaints of the Optimus Prime mould from Galaxy Wave 8: One Shall Fall. The holographic box art shows the full colourway lineup, including a pink 'Flame' variant and a purple Decepticon-coded repaint alongside the classic red-and-blue Prime. It's a yearly tradition for the brick-built line, and this one leans further into display-piece territory than past editions.",
			images: [tfImages.blokeesBox, tfImages.blokeesColourways],
		},
		{
			id: '260366b1',
			category: 'media',
			title: 'Transformers #38 and Decepticons Attack! Hit Shelves',
			content:
				"Skybound Entertainment released both Transformers #38 and Transformers Volume 6: Decepticons Attack! (collecting issues #31-36) on November 11th. The ongoing series continues to build out Skybound's take on the IDW-adjacent Transformers universe, and the new trade paperback is the fastest way to catch up before the next arc kicks off.",
			images: [tfImages.decepticonsAttack],
		},
		{
			id: 'bb79cf45',
			category: 'media',
			title: 'Watch The Transformers: The Movie Free This Thursday',
			content:
				"To mark the 40th anniversary, The Transformers: The Movie and the short film Optimus Prime: Awakening will stream free on YouTube on November 27th. If you've only ever seen it in clips and memes, this is the easiest way to finally watch Unicron devour a planet on the big (or small) screen, no subscription required.",
			images: [tfImages.movieCountdown],
		},
		{
			id: '9f4308be',
			category: 'games',
			title: 'Transformers: Eternal War Goes Live, Written by Simon Furman',
			content:
				"The mobile game Transformers: Eternal War has officially launched, with its story written by longtime Transformers comics writer Simon Furman. Early impressions point to a strategy-RPG structure layered over a genuinely plotted Cybertronian civil war campaign - a step up from the usual mobile tie-in formula.",
			images: [tfImages.eternalWar],
		},
		{
			id: '306021fb',
			category: 'media',
			title: 'Opinion: The Autobots Spotlight Subset Is the Best Insert Since G1',
			content:
				"I've been collecting Transformers cards since the original Topps stickers, and I'll say it plainly: Fleer's Autobots Spotlight subset is the best single-character insert the hobby has seen in years. The Bumblebee card alone - that close crop, that lighting - looks like a poster shrunk down to card size rather than a screenshot with a border slapped on. If the rest of the set holds this line, the hobby-exclusive memorabilia cards are going to be fought over.",
			images: [tfImages.bumblebeeCard],
		},
		{
			id: '16d4912a',
			category: 'toys',
			title: 'My Blokees Build Weekend',
			content:
				"Spent the whole weekend building the new Blokees Yearly Edition set, and I have thoughts.\n\nFirst: 282 pieces sounds like a lot until you're actually doing it. The instruction booklet breaks the build into clean stages - chest, crotch, legs, arms, head, armor, weapon - and I never once had to backtrack to fix a mistake, which is rarer than it should be for a set this size.\n\nSecond: the clear-plastic holographic finish is genuinely the star here. Under normal light it just looks like translucent red-and-blue Optimus Prime, but catch it at an angle and the whole figure shimmers rainbow. My desk lamp turned this into an unreasonably long photography session.\n\nThird, and this is the part I wasn't expecting: building all six colourways back to back (yes, I did all six, no I don't regret it) really drives home how much personality a recolour can add without changing a single piece of geometry. The purple Decepticon-coded one in particular reads as a completely different character purely through colour.\n\nAnyway, if you're on the fence about picking this set up - it's worth it just for the build experience, never mind the shelf display afterward. Cheers!",
			images: [tfImages.blokeesInstructions],
		},
		{
			id: '3199199e',
			category: 'toys',
			title: 'Studio Series Nautica Packaging Leaks Early',
			content:
				"Official in-hand packaging images for the Studio Series IDW Nautica figure have surfaced ahead of her formal reveal. Nautica has been a fan-requested character for the IDW-based Studio Series line for a while now, so even an early, unofficial look at the box art is enough to get collectors talking.",
			images: [tfImages.nautica],
		},
		{
			id: 'c4a91f02',
			category: 'media',
			title: 'Fleer Adds Ironhide to the Autobots Spotlight Lineup',
			content:
				"Upper Deck's Fleer brand has revealed the next card in its Autobots Spotlight subset: a close-up portrait of Ironhide, rendered in the same movie-accurate animation style as the Bumblebee card that kicked the line off. No word yet on how many characters the full subset will cover, but the drip-feed reveal strategy is clearly working - collectors are refreshing the Fleer socials daily.",
			images: [tfImages.ironhideCard],
		},
		{
			id: 'd5ba2e13',
			category: 'media',
			title: "Grimlock Joins Fleer's Autobots Spotlight Subset",
			content:
				"The Autobots Spotlight subset keeps growing: Grimlock is the latest character to get the close-up treatment, snarling straight off the card in full Dinobot glory. Between Bumblebee, Ironhide, and now Grimlock, the subset is shaping up to be a genuine who's who of the original cast rather than a token handful of fan favourites.",
			images: [tfImages.grimlockCard],
		},
		{
			id: 'e6cb3f24',
			category: 'games',
			title: 'Transformers: Eternal War Adds Optimus vs. Megatron PvP Arena',
			content:
				"Transformers: Eternal War's first major content update has gone live, adding a head-to-head PvP Arena mode built around the game's marquee rivalry. Players queue up as either faction and battle for seasonal rewards, with Simon Furman reportedly contributing new arena-specific dialogue so the mode doesn't feel bolted on. Early leaderboards are already brutal.",
			images: [tfImages.eternalWarArena],
		},
		{
			id: 'f7dc4a35',
			category: 'games',
			title: 'Transformers: Eternal War Reveals Chaos Legion Raid Boss',
			content:
				"The next Eternal War update isn't just new missions - it's a full raid encounter against the Chaos Legion's hulking enforcer, a corrupted colossus built from salvaged Decepticon parts. Wanda Cinemas Games is pitching it as the toughest co-op fight in the game so far, requiring a full squad to even scratch its shields. The key art alone has the Discord strategy threads lighting up.",
			images: [tfImages.eternalWarBoss],
		},
	]

	for (const articleData of kodyArticles) {
		const article = await prisma.article.create({
			select: { id: true },
			data: {
				id: articleData.id,
				title: articleData.title,
				content: articleData.content,
				category: articleData.category,
				ownerId: kody.id,
			},
		})

		for (const image of articleData.images) {
			await prisma.articleImage.create({
				data: {
					articleId: article.id,
					altText: image.altText,
					objectKey: image.objectKey,
				},
			})
		}
	}

	console.timeEnd(`🤖 Created admin user "kody"`)

	console.time('💬 Created some example comments...')
	// A handful of comments in different moderation states, so the admin
	// comment-moderation dashboard and reader inbox both have something to
	// show straight after seeding.
	const [firstArticleId, secondArticleId] = kodyArticles.map((a) => a.id)
	const [readerOne, readerTwo, readerThree] = readers

	if (firstArticleId && readerOne && readerTwo) {
		const approvedComment = await prisma.comment.create({
			select: { id: true },
			data: {
				articleId: firstArticleId,
				authorId: readerOne.id,
				status: 'APPROVED',
				content: 'That Hot Rod card art is incredible, hope it ends up as a promo poster too.',
			},
		})

		// Kody (the admin) replies - this shows up in readerOne's inbox.
		await prisma.comment.create({
			data: {
				articleId: firstArticleId,
				authorId: kody.id,
				parentId: approvedComment.id,
				status: 'APPROVED',
				content: "Agreed - fingers crossed Fleer release high-res versions closer to launch 🤖",
			},
		})

		await prisma.comment.create({
			data: {
				articleId: firstArticleId,
				authorId: readerTwo.id,
				status: 'PENDING',
				content: 'Any word yet on a release date, or just "coming soon" for now?',
			},
		})
	}

	if (secondArticleId && readerThree) {
		await prisma.comment.create({
			data: {
				articleId: secondArticleId,
				authorId: readerThree.id,
				status: 'REJECTED',
				content: faker.lorem.sentence(),
			},
		})
	}
	console.timeEnd('💬 Created some example comments...')

	console.timeEnd(`🌱 Database has been seeded`)
}

seed()
	.catch((e) => {
		console.error(e)
		process.exit(1)
	})
	.finally(async () => {
		await prisma.$disconnect()
	})

// we're ok to import from the test directory in this file
/*
eslint
	no-restricted-imports: "off",
*/
