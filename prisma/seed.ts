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
	// Editors sit between readers and admins: everything a reader can do,
	// plus writing/editing/deleting their OWN articles. What they write is
	// saved as PENDING until an admin approves it.
	await prisma.role.create({
		data: {
			name: 'editor',
			description:
				'Writes articles; an admin approves them before they go public',
			permissions: {
				connect: allPermissions
					.filter(
						(p) =>
							(p.entity === 'user' && p.access === 'own') ||
							(p.entity === 'article' &&
								(p.action === 'read' || p.access === 'own')) ||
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
				'the cover of Transformers Volume 6: Decepticons Attack! from Skybound/Image Comics, showing Megatron roaring with his fusion cannon raised',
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
			title:
				"Blokees' 2027 Yearly Edition Brings a Holographic Optimus Prime Squad",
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
				'The mobile game Transformers: Eternal War has officially launched, with its story written by longtime Transformers comics writer Simon Furman. Early impressions point to a strategy-RPG structure layered over a genuinely plotted Cybertronian civil war campaign - a step up from the usual mobile tie-in formula.',
			images: [tfImages.eternalWar],
		},
		{
			id: '306021fb',
			category: 'media',
			title:
				'Opinion: The Autobots Spotlight Subset Is the Best Insert Since G1',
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
				'Official in-hand packaging images for the Studio Series IDW Nautica figure have surfaced ahead of her formal reveal. Nautica has been a fan-requested character for the IDW-based Studio Series line for a while now, so even an early, unofficial look at the box art is enough to get collectors talking.',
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
				// Seeded news is already live; only editor submissions wait for review.
				status: 'APPROVED',
				reviewedAt: new Date(),
				reviewedById: kody.id,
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

	console.time('✍️  Created demo editor and reader accounts...')
	// Fixed, memorable logins for the two non-admin roles so the role
	// workflow can be demoed/tested end to end (see AGENTS.md).
	const editor = await prisma.user.create({
		select: { id: true },
		data: {
			email: 'editor@example.com',
			username: 'editor',
			name: 'Edie Editor',
			title: 'Staff Writer',
			bio: 'Writes the collector guides and opinion pieces. Has strong views on yellowing plastic.',
			twitterUrl: 'https://x.com/edie_editor',
			instagramUrl: 'https://instagram.com/edie_editor',
			websiteUrl: 'https://edie.example.com',
			image: { create: { objectKey: 'transformers/eternal-war-05.jpg' } },
			password: { create: createPassword('editorwritesnews') },
			roles: { connect: [{ name: 'editor' }] },
		},
	})
	const reader = await prisma.user.create({
		select: { id: true },
		data: {
			email: 'reader@example.com',
			username: 'reader',
			name: 'Rory Reader',
			bio: 'G1 collector since the first cartoon run. Here for the toy news and the comment threads.',
			twitterUrl: 'https://x.com/rory_reader',
			instagramUrl: 'https://instagram.com/rory_reader',
			image: { create: { objectKey: 'transformers/blokees-1.jpg' } },
			password: { create: createPassword('readerlovesnews') },
			roles: { connect: [{ name: 'user' }] },
		},
	})
	// One submission waiting in the admin review queue.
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

	// Archive of older, already-approved editor pieces. These are demo
	// community-style articles (guides, opinion, build logs) whose only job is
	// to give the homepage enough content to show infinite scroll: the home
	// page loads 9 at a time, so ~50 published articles means several pages.
	// They are dated in the past so the real news above stays on top.
	const archive: Array<[category: string, title: string, summary: string]> = [
		[
			'toys',
			'Collector Guide: Storing Figures Without Yellowing',
			'Sunlight and heat are the two things that age white and grey plastic fastest. A shaded shelf, a stable room temperature and a dust cover do more than any miracle product.',
		],
		[
			'toys',
			'Five Budget Figures That Punch Above Their Price',
			'You do not need a triple-figure spend to get a satisfying transformation. These five core and deluxe class picks all hold a pose and survive being handled.',
		],
		[
			'toys',
			'How to Fix a Loose Ball Joint in Ten Minutes',
			'A thin coat of clear floor polish on the ball, left to dry overnight, tightens most loose joints. Here is the method and the mistakes to avoid.',
		],
		[
			'toys',
			'Build Log: A Weekend With a 300-Piece Brick Set',
			'Three evenings, one missing piece scare and a very patient cat. A step by step look at how a brick-built Autobot comes together.',
		],
		[
			'toys',
			'Beginner Tips for Panel Lining Your First Figure',
			'A fine-tip marker and a cotton bud are all you need to make moulded detail stand out. Start on the back of a leg where slips will not show.',
		],
		[
			'toys',
			'Display Ideas: Risers, Lighting and Backdrops',
			'Acrylic risers and a cheap LED strip turn a crowded shelf into a scene. We compare three setups at three budgets.',
		],
		[
			'toys',
			'Opinion: Why Smaller Figures Are More Fun',
			'Big figures look great, but the ones you actually pick up and transform on the sofa are the small ones. A case for the pocket-sized classes.',
		],
		[
			'toys',
			'Reader Collections: Your Shelves, Rated Kindly',
			'We asked for shelf photos and got dozens. Here are our favourite arrangements, from colour-sorted to pure chaos.',
		],
		[
			'toys',
			'What to Check Before Buying Second-Hand',
			'Stress marks, missing accessories and sticker wear are the big three. A quick checklist to run through before you pay.',
		],
		[
			'toys',
			'Sticker Sheets: Apply Them Straight Every Time',
			'Tweezers, a drop of soapy water and patience. The wet-application trick lets you slide a sticker into place before it grabs.',
		],
		[
			'toys',
			'Combiner Teams: Are They Worth the Shelf Space?',
			'Five figures, one giant robot and a lot of leftover parts. We weigh up the fun against the footprint.',
		],
		[
			'toys',
			'Travelling With Figures: A Packing Guide',
			'Bubble wrap round the limbs, accessories in a pill box, and nothing transformed halfway. How to get a collection to a convention intact.',
		],
		[
			'media',
			'Rewatch Club: The Episodes That Still Hold Up',
			'Some stories age better than others. Our writers pick the episodes they would still show a first-time viewer today.',
		],
		[
			'media',
			'A Beginner Reading Order for the Comics',
			'Decades of comics can look like a wall. This short list gives a new reader a clear place to start and a sensible next step.',
		],
		[
			'media',
			'The Best Voice Performances, Ranked by Fans',
			'We polled readers on the performances that defined their favourite characters. The top spot was not close.',
		],
		[
			'media',
			'Soundtrack Corner: Themes You Can Hum',
			'A good theme tells you who is on screen before they speak. We look at how the music does the storytelling.',
		],
		[
			'media',
			'Opinion: Villains Need Better Motives',
			'A villain who only wants to conquer is forgettable. The memorable ones have a point of view you can almost agree with.',
		],
		[
			'media',
			'How Character Designs Change Between Eras',
			'Blockier, sleeker, then blockier again. A side by side look at how one character has been redrawn over the years.',
		],
		[
			'media',
			'Five Storylines That Deserve an Adaptation',
			'Plenty of great arcs have only ever existed on the page. These are the five we would most like to see animated.',
		],
		[
			'media',
			'Behind the Panels: How a Comic Page Is Made',
			'From script to thumbnails to inks and colours. A plain-English walkthrough of the stages a single page goes through.',
		],
		[
			'media',
			'Family Viewing: Where to Start With Kids',
			'Not every series suits every age. A short guide to the gentler entry points and what to save for later.',
		],
		[
			'media',
			'The Art Books Worth Making Room For',
			'Concept art shows the ideas that did not make it. Three collections that are worth the shelf space.',
		],
		[
			'media',
			'Podcast Picks for the Commute',
			'Episode recaps, creator interviews and deep dives. Our writers share what is in their queue this month.',
		],
		[
			'media',
			'Opinion: Shorter Seasons, Tighter Stories',
			'Fewer episodes can mean less filler and a clearer arc. A defence of the short season.',
		],
		[
			'games',
			'Starter Guide: Building Your First Squad',
			'Balance matters more than raw power. Pick one tank, one healer and two damage dealers before you worry about rarity.',
		],
		[
			'games',
			'Ten Tips for New Players',
			'Finish the daily missions, do not spend premium currency on timers, and join a guild early. The basics that save you weeks.',
		],
		[
			'games',
			'Retro Corner: The Handheld Games We Still Play',
			'Short levels and simple controls have aged surprisingly well. We dust off some old cartridges.',
		],
		[
			'games',
			'How Raid Bosses Are Designed to Be Beaten',
			'Every big fight teaches you its pattern in the first minute. Learn to read the tells and the difficulty drops.',
		],
		[
			'games',
			'Controller or Touch Screen? We Tested Both',
			'We played the same missions both ways for a week. One was clearly better for aiming, the other for menus.',
		],
		[
			'games',
			'Opinion: Fair Monetisation Is Possible',
			'Cosmetics and season passes can fund a game without selling power. A look at what good practice looks like.',
		],
		[
			'games',
			'Guild Etiquette: Being a Good Teammate',
			'Turn up for raids, share resources and say when you are taking a break. Small habits that keep a guild alive.',
		],
		[
			'games',
			'Accessibility Options We Want Everywhere',
			'Remappable controls, colour-blind palettes and adjustable text size help far more players than you might think.',
		],
		[
			'games',
			'Speedrunning Basics for Curious Players',
			'Pick a short category, learn one route and time yourself. How to try a first run without any special tools.',
		],
		[
			'games',
			'The Best Co-op Missions for Two Players',
			'Some missions are simply better with a friend. Our picks for an evening of two-player sessions.',
		],
		[
			'games',
			'Tabletop Night: A Beginner Deck List',
			'A cheap, forgiving deck that teaches the core rules. Everything in it can be swapped out as you learn.',
		],
		[
			'games',
			'Patch Notes Explained in Plain English',
			'Buffs, nerfs and hotfixes decoded. What the common terms mean and how to tell if a change affects you.',
		],
	]
	const archiveImages = Object.values(tfImages).filter(
		(image): image is { altText: string; objectKey: string } =>
			'altText' in image,
	)
	const HOUR = 1000 * 60 * 60
	for (const [index, [category, title, summary]] of archive.entries()) {
		const image = archiveImages[index % archiveImages.length]
		// Spread one every 8 hours, starting a day ago.
		const createdAt = new Date(Date.now() - (24 + index * 8) * HOUR)
		await prisma.article.create({
			data: {
				title,
				content: `${summary}\n\nThis piece is part of the Transformers.Games archive. Got a tip of your own? Sign in and leave a comment - an admin approves comments before they appear.`,
				category,
				status: 'APPROVED',
				ownerId: editor.id,
				reviewedById: kody.id,
				reviewedAt: createdAt,
				createdAt,
				images: image
					? { create: [{ altText: image.altText, objectKey: image.objectKey }] }
					: undefined,
			},
		})
	}
	console.timeEnd('✍️  Created demo editor and reader accounts...')

	console.time('💬 Created example comments and reply threads...')
	// Comment threads across the demo accounts, in every moderation state, so
	// article pages, each account's "My comments" and inbox, and the admin
	// moderation queue all have something to show straight after seeding.
	// A thread is one top-level comment plus its replies (the site shows
	// replies one level deep).
	const [r0, r1, r2, r3, r4] = readers
	const people = {
		kody: kody.id,
		editor: editor.id,
		reader: reader.id,
		r0: r0?.id,
		r1: r1?.id,
		r2: r2?.id,
		r3: r3?.id,
		r4: r4?.id,
	}
	type Person = keyof typeof people
	type Status = 'APPROVED' | 'PENDING' | 'REJECTED'
	type Line = [author: Person, content: string, status?: Status]
	const threads: Array<{ articleId: string; lines: Array<Line> }> = [
		{
			articleId: 'd27a197e',
			lines: [
				[
					'r0',
					'That Hot Rod card art is incredible, hope it ends up as a promo poster too.',
				],
				[
					'kody',
					'Agreed - fingers crossed Fleer release high-res versions closer to launch 🤖',
				],
				['reader', 'A poster set would be an instant buy for me.'],
				['r0', 'Same. I would frame the Unicron one.'],
			],
		},
		{
			articleId: 'd27a197e',
			lines: [
				[
					'r1',
					'Any word yet on a release date, or just "coming soon" for now?',
					'PENDING',
				],
			],
		},
		{
			articleId: 'd27a197e',
			lines: [
				['reader', 'Do we know how many cards are in the base set?'],
				[
					'editor',
					'The checklist has not been published yet - I will update the article when it is.',
				],
				['reader', 'Thanks, appreciate it!'],
			],
		},
		{
			articleId: '414f0c09',
			lines: [['r2', faker.lorem.sentence(), 'REJECTED']],
		},
		{
			articleId: '414f0c09',
			lines: [
				[
					'reader',
					'The holographic finish looks great in photos. Is it a sticker or printed on the plastic?',
				],
				[
					'r3',
					'Printed, going by the close-ups. No peeling edges to worry about.',
				],
				[
					'kody',
					'Correct - Blokees confirmed it is a printed finish on the whole squad.',
				],
				['reader', 'Perfect, that was my only worry. Ordering one.'],
				['r4', 'Let us know how the build goes!'],
			],
		},
		{
			articleId: 'f7dc4a35',
			lines: [
				[
					'r1',
					'Our guild wiped on this boss four times last night. The second phase is brutal.',
				],
				[
					'r4',
					'Save your shields for the charge attack - it telegraphs with a red glow about two seconds before.',
				],
				['r1', 'That did it, cleared it this morning. Thank you!'],
				[
					'kody',
					'Great tip. We are putting together a full strategy guide for next week.',
				],
			],
		},
		{
			articleId: 'f7dc4a35',
			lines: [
				['reader', 'Is the raid playable solo, or do you need a full team?'],
				[
					'editor',
					'You need at least three players to start it. Matchmaking fills the gaps if your guild is short.',
				],
			],
		},
		{
			articleId: 'e6cb3f24',
			lines: [
				[
					'r2',
					'Finally, a proper PvP mode. Optimus feels slightly overtuned though.',
				],
				[
					'r3',
					'He is strong, but Megatron out-ranges him. It feels fair once you learn the spacing.',
				],
				['r2', 'Fair point, I have mostly been playing up close.'],
			],
		},
		{
			articleId: 'e6cb3f24',
			lines: [
				[
					'reader',
					'Will there be ranked seasons, or is it casual only for now?',
					'PENDING',
				],
			],
		},
		{
			articleId: '3199199e',
			lines: [
				[
					'r0',
					'Nautica finally getting a Studio Series figure is the best news of the month.',
				],
				[
					'r2',
					'The box art alone is worth it. Hoping the wrench accessory is included.',
				],
				[
					'editor',
					'It is listed on the back of the box, so it looks like it is.',
				],
				['r0', 'Day one purchase then.'],
			],
		},
		{
			articleId: '16d4912a',
			lines: [
				[
					'r4',
					'How long did the full build take you? Thinking of doing one with my kids.',
				],
				[
					'kody',
					'About three evenings at a relaxed pace. The instructions are very clear, so it is a good one to share.',
				],
				['r4', 'Brilliant, thanks. That is the weekend sorted.'],
			],
		},
		{
			articleId: '306021fb',
			lines: [
				[
					'r3',
					'Bold claim! I would still put the 1985 foil stickers ahead of it.',
				],
				[
					'kody',
					'A fair challenge - nostalgia is hard to beat. I stand by it though.',
				],
				['r1', 'I am with Kody on this one. The new art is on another level.'],
				['r3', 'Outnumbered, but unconvinced. 😄'],
			],
		},
		{
			articleId: 'bb79cf45',
			lines: [
				[
					'reader',
					'Watched it last night with the family. It still holds up, and that soundtrack!',
				],
				['r0', 'The soundtrack is the best thing about it. No notes.'],
				[
					'r2',
					'First time my daughter has seen it. She is now demanding a Hot Rod figure.',
				],
			],
		},
		{
			articleId: 'bb79cf45',
			lines: [['r4', 'Is the stream available outside the US?', 'PENDING']],
		},
		{
			articleId: '9f4308be',
			lines: [
				[
					'r1',
					'Simon Furman writing the story is a huge get. The opening chapter already feels like the old comics.',
				],
				[
					'editor',
					'We thought so too - there is an interview with him coming later this month.',
				],
				['r1', 'Looking forward to that.'],
			],
		},
		{
			articleId: '260366b1',
			lines: [
				['r3', 'Issue #38 ends on such a cliffhanger. No spoilers, but wow.'],
				[
					'reader',
					'Just finished it. Completely agree, I did not see that coming.',
				],
			],
		},
		// Threads started by the admin and the editor, so their inboxes have
		// replies in them too.
		{
			articleId: 'c4a91f02',
			lines: [
				[
					'kody',
					'Which Autobot would you most like to see in the Spotlight subset next? We will pass the top picks on to Fleer.',
				],
				['r0', 'Jazz, without question.'],
				['reader', 'Wheeljack please - the art team would have fun with him.'],
				['r2', 'Seconding Jazz. Blaster would be a great deep cut too.'],
			],
		},
		{
			articleId: 'd5ba2e13',
			lines: [
				[
					'editor',
					'I am writing a follow-up on the Dinobots cards - does anyone have photos of the Grimlock foil in hand?',
				],
				['r3', 'I pulled one yesterday, happy to send photos over.'],
				[
					'reader',
					'Mine arrives Friday, I can share then if you still need them.',
				],
				['kody', 'Great idea for a piece - count me in for the edit.'],
			],
		},
	]

	// Spread the comments over the last couple of days, oldest first, so each
	// thread reads in order and "x hours ago" varies across the site.
	let created = 0
	const totalLines = threads.reduce((n, t) => n + t.lines.length, 0)
	for (const thread of threads) {
		let parentId: string | undefined
		for (const [who, content, status = 'APPROVED'] of thread.lines) {
			const authorId = people[who]
			if (!authorId) continue
			const createdAt = new Date(
				Date.now() - (totalLines - created) * 40 * 60 * 1000,
			)
			const comment = await prisma.comment.create({
				select: { id: true },
				data: {
					articleId: thread.articleId,
					authorId,
					parentId,
					status,
					content,
					createdAt,
				},
			})
			parentId ??= comment.id
			created++
		}
	}
	console.timeEnd('💬 Created example comments and reply threads...')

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
