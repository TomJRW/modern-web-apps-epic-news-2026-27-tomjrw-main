import { parseWithZod } from '@conform-to/zod'
import { parseFormData } from '@mjackson/form-data-parser'
import { createId as cuid } from '@paralleldrive/cuid2'
import { data, type ActionFunctionArgs } from 'react-router'
import { z } from 'zod'
import { requireUserId } from '#app/utils/auth.server.ts'
import { validateCSRF } from '#app/utils/csrf.server.ts'
import { prisma } from '#app/utils/db.server.ts'
import {
	requireUserWithPermission,
	userIdHasPermission,
} from '#app/utils/permissions.server.ts'
import {
	fetchRemoteImage,
	RemoteImageError,
} from '#app/utils/remote-image.server.ts'
import { uploadArticleImage } from '#app/utils/storage.server.ts'
import { redirectWithToast } from '#app/utils/toast.server.ts'
import {
	MAX_UPLOAD_SIZE,
	ArticleEditorSchema,
	type ImageFieldset,
} from './__article-editor'

function imageHasFile(
	image: ImageFieldset,
): image is ImageFieldset & { file: NonNullable<ImageFieldset['file']> } {
	return Boolean(image.file?.size && image.file?.size > 0)
}

function imageHasUrl(
	image: ImageFieldset,
): image is ImageFieldset & { url: string } {
	return Boolean(image.url) && !imageHasFile(image)
}

function imageHasId(
	image: ImageFieldset,
): image is ImageFieldset & { id: string } {
	return Boolean(image.id)
}

export async function action({ request }: ActionFunctionArgs) {
	const userId = await requireUserId(request)

	const formData = await parseFormData(request, {
		maxFileSize: MAX_UPLOAD_SIZE,
	})
	await validateCSRF(formData, request.headers)

	// Admins and editors can write articles. Posting a new article needs
	// "create", editing an existing one needs "update". Editors only hold the
	// "own" flavour of those permissions, so they can't touch anyone else's
	// article, and whatever they save goes back to PENDING for an admin to
	// approve. Admins ("any") publish straight away.
	const existingId = formData.get('id')
	await requireUserWithPermission(
		request,
		existingId ? 'update:article:own,any' : 'create:article:own,any',
	)
	const isAdmin = await userIdHasPermission(userId, 'update:article:any')
	if (existingId && !isAdmin) {
		const own = await prisma.article.findFirst({
			select: { id: true },
			where: { id: String(existingId), ownerId: userId },
		})
		if (!own) {
			throw data(
				{
					error: 'Unauthorized',
					message: 'You can only edit your own articles',
				},
				{ status: 403 },
			)
		}
	}

	// Images given as links are downloaded while validating, so a bad link is
	// reported next to its field. The downloaded copies are kept here and
	// stored below like any other upload.
	const linkedImages = new Map<number, File>()

	const submission = await parseWithZod(formData, {
		schema: ArticleEditorSchema.superRefine(async (data, ctx) => {
			for (const [index, image] of (data.images ?? []).entries()) {
				if (!imageHasUrl(image)) continue
				try {
					linkedImages.set(
						index,
						await fetchRemoteImage(image.url, MAX_UPLOAD_SIZE),
					)
				} catch (error) {
					if (!(error instanceof RemoteImageError)) throw error
					ctx.addIssue({
						code: z.ZodIssueCode.custom,
						path: ['images', index, 'url'],
						message: error.message,
					})
				}
			}
			if (!data.id) return

			const article = await prisma.article.findUnique({
				select: { id: true },
				where: { id: data.id },
			})
			if (!article) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: 'Article not found',
				})
			}
		}).transform(async ({ images: rawImages = [], ...data }) => {
			const articleId = data.id ?? cuid()
			// A link that was downloaded counts as an uploaded file.
			const images = rawImages.map((image, index) => {
				const file = linkedImages.get(index)
				return file ? { ...image, file } : image
			})
			return {
				...data,
				id: articleId,
				imageUpdates: await Promise.all(
					images.filter(imageHasId).map(async (i) => {
						if (imageHasFile(i)) {
							return {
								id: i.id,
								altText: i.altText,
								objectKey: await uploadArticleImage(userId, articleId, i.file),
							}
						} else {
							return {
								id: i.id,
								altText: i.altText,
							}
						}
					}),
				),
				newImages: await Promise.all(
					images
						.filter(imageHasFile)
						.filter((i) => !i.id)
						.map(async (image) => {
							return {
								altText: image.altText,
								objectKey: await uploadArticleImage(
									userId,
									articleId,
									image.file,
								),
							}
						}),
				),
			}
		}),
		async: true,
	})

	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{ status: submission.status === 'error' ? 400 : 200 },
		)
	}

	const {
		id: articleId,
		title,
		content,
		category,
		imageUpdates = [],
		newImages = [],
	} = submission.value

	const updatedArticle = await prisma.article.upsert({
		select: { id: true, owner: { select: { username: true } } },
		where: { id: articleId },
		create: {
			id: articleId,
			ownerId: userId,
			title,
			content,
			category,
			status: isAdmin ? 'APPROVED' : 'PENDING',
			reviewedAt: isAdmin ? new Date() : null,
			reviewedById: isAdmin ? userId : null,
			images: { create: newImages },
		},
		update: {
			title,
			content,
			category,
			// An editor's changes need a fresh review; an admin's edit keeps the
			// article's current status.
			...(isAdmin
				? {}
				: { status: 'PENDING', reviewedAt: null, reviewedById: null }),
			images: {
				deleteMany: { id: { notIn: imageUpdates.map((i) => i.id) } },
				updateMany: imageUpdates.map((updates) => ({
					where: { id: updates.id },
					data: {
						...updates,
						// If the image is new, we need to generate a new ID to bust the cache.
						id: updates.objectKey ? cuid() : updates.id,
					},
				})),
				create: newImages,
			},
		},
	})

	return redirectWithToast(
		`/users/${updatedArticle.owner.username}/articles/${updatedArticle.id}`,
		isAdmin
			? { type: 'success', title: 'Saved', description: 'Article saved.' }
			: {
					type: 'message',
					title: 'Submitted for approval',
					description:
						'An admin will review your article before it goes public.',
				},
	)
}
