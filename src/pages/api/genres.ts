import type { APIRoute } from 'astro'

import { createGenre, deleteGenre, updateGenre } from '@api/genres'
import {
  type CustomAstroLocals,
  GenreCreateSchema,
  GenreDeleteSchema,
  type GenreFormModel,
  GenreUpdateSchema
} from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import { parseHttpErrorToResponse, parseMessageToResponse, parseRequestToModel } from '@ts/parsers'

export const POST: APIRoute = async ({ locals, request }) => {
  const newGenreModel = await parseRequestToModel<GenreFormModel>(request)
  const genreCreationZod = await GenreCreateSchema.safeParseAsync(newGenreModel)

  if (genreCreationZod.error) {
    const genreCreateZodError = genreCreationZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(genreCreateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const genreCreated = await createGenre({
      ...newGenreModel,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(genreCreated, HTTP_STATUS.OK)
  } catch (_createGenreError) {
    return parseHttpErrorToResponse(_createGenreError)
  }
}

export const PATCH: APIRoute = async ({ locals, request }) => {
  const updatedGenreModel = await parseRequestToModel<GenreFormModel>(request)
  const genreUpdateZod = await GenreUpdateSchema.safeParseAsync(updatedGenreModel)

  if (genreUpdateZod.error) {
    const genreUpdateZodError = genreUpdateZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(genreUpdateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const genreUpdated = await updateGenre({
      ...updatedGenreModel,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(genreUpdated, HTTP_STATUS.OK)
  } catch (_updateGenreError) {
    return parseHttpErrorToResponse(_updateGenreError)
  }
}

export const DELETE: APIRoute = async ({ locals, request }) => {
  const deleteGenreModel = await parseRequestToModel<{ id: string }>(request)
  const genreDeleteZod = await GenreDeleteSchema.safeParseAsync(deleteGenreModel)

  if (genreDeleteZod.error) {
    const genreDeleteZodError = genreDeleteZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(genreDeleteZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const deleteGenreResponse = await deleteGenre({
      genreId: deleteGenreModel.id,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(deleteGenreResponse, HTTP_STATUS.OK)
  } catch (_deleteGenreError) {
    return parseHttpErrorToResponse(_deleteGenreError)
  }
}
