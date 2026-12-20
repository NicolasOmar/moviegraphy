import type { APIRoute } from 'astro'

import { createMovie, deleteMovie, updateMovie } from '@api/movies'
import {
  type CustomAstroLocals,
  MovieCreateSchema,
  MovieDeleteSchema,
  type MovieFormModel,
  MovieUpdateSchema
} from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import { parseHttpErrorToResponse, parseMessageToResponse, parseRequestToModel } from '@ts/parsers'
import { v6 } from 'uuid'

export const POST: APIRoute = async ({ locals, request }) => {
  const newMovieModel = await parseRequestToModel<MovieFormModel>(request)
  const movieCreationZod = await MovieCreateSchema.safeParseAsync(newMovieModel)

  if (movieCreationZod.error) {
    const movieCreateZodError = movieCreationZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(movieCreateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const movieCreated = await createMovie({
      ...newMovieModel,
      id: v6(),
      loggedUserId: (locals as CustomAstroLocals).loggedUserId,
      releaseYear: +newMovieModel.releaseYear
    })

    return parseMessageToResponse(movieCreated, HTTP_STATUS.OK)
  } catch (_createMovieError) {
    return parseHttpErrorToResponse(_createMovieError)
  }
}

export const PATCH: APIRoute = async ({ locals, request }) => {
  const updateMovieModel = await parseRequestToModel<MovieFormModel>(request)
  const movieUpdateZod = await MovieUpdateSchema.safeParseAsync(updateMovieModel)

  if (movieUpdateZod.error) {
    const movieUpdateZodError = movieUpdateZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(movieUpdateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const movieUpdated = await updateMovie({
      ...updateMovieModel,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId,
      releaseYear: +updateMovieModel.releaseYear
    })

    return parseMessageToResponse(movieUpdated, HTTP_STATUS.OK)
  } catch (_updateMovieError) {
    return parseHttpErrorToResponse(_updateMovieError)
  }
}

export const DELETE: APIRoute = async ({ locals, request }) => {
  const deleteMovieModel = await parseRequestToModel<{ id: string }>(request)
  const movieDeleteZod = await MovieDeleteSchema.safeParseAsync(deleteMovieModel)

  if (movieDeleteZod.error) {
    const movieDeleteZodError = movieDeleteZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(movieDeleteZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const deleteMovieResponse = await deleteMovie({
      loggedUserId: (locals as CustomAstroLocals).loggedUserId,
      movieId: deleteMovieModel.id
    })

    return parseMessageToResponse(deleteMovieResponse, HTTP_STATUS.OK)
  } catch (_deleteMovieError) {
    return parseHttpErrorToResponse(_deleteMovieError)
  }
}
