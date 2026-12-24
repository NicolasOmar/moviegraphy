import type { APIRoute } from 'astro'

import { getDirectorWithCountries } from '@api/directors'
import { type CustomAstroLocals } from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import { parseHttpErrorToResponse, parseMessageToResponse } from '@ts/parsers'

export const GET: APIRoute = async ({ locals, params }) => {
  const directorId = params.id as string

  try {
    const directorWithCountries = await getDirectorWithCountries({
      directorId,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(directorWithCountries, HTTP_STATUS.OK)
  } catch (_getDirectorWithCountriesError) {
    return parseHttpErrorToResponse(_getDirectorWithCountriesError)
  }
}
