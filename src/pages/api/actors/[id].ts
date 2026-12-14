import type { APIRoute } from 'astro'

import { getActorWithCountries } from '@api/actors'
import { type CustomAstroLocals } from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import { parseHttpErrorToResponse, parseMessageToResponse } from '@ts/parsers'

export const GET: APIRoute = async ({ locals, params }) => {
  const actorId = params.id as string

  try {
    const actorWithCountries = await getActorWithCountries({
      actorId,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(actorWithCountries, HTTP_STATUS.OK)
  } catch (_getActorWithCountriesError) {
    return parseHttpErrorToResponse(_getActorWithCountriesError)
  }
}
