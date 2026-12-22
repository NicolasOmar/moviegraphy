import type { APIRoute } from 'astro'

import { getMovieWithRelations } from '@api/movies'
import { type CustomAstroLocals } from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import { parseHttpErrorToResponse, parseMessageToResponse } from '@ts/parsers'

export const GET: APIRoute = async ({ locals, params }) => {
  const movieId = params.id as string

  try {
    const movieFound = await getMovieWithRelations({
      loggedUserId: (locals as CustomAstroLocals).loggedUserId,
      movieId
    })

    return parseMessageToResponse(movieFound, HTTP_STATUS.OK)
  } catch (_getMovieWithRelationsError) {
    return parseHttpErrorToResponse(_getMovieWithRelationsError)
  }
}
