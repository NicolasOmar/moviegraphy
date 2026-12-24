import type { APIRoute } from 'astro'

import { createDirector } from '@api/directors'
import {
  type CustomAstroLocals,
  DirectorCreateSchema,
  type DirectorFormModel
} from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import {
  parseHttpErrorToResponse,
  parseMessageToResponse,
  parseRawDateToIsoDate,
  parseRequestToModel
} from '@ts/parsers'
import { v6 } from 'uuid'

export const POST: APIRoute = async ({ locals, request }) => {
  const newDirectorModel = await parseRequestToModel<DirectorFormModel>(request)
  const directorCreationZod = await DirectorCreateSchema.safeParseAsync(newDirectorModel)

  if (directorCreationZod.error) {
    const directorCreateZodError = directorCreationZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(directorCreateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const directorCreated = await createDirector({
      ...newDirectorModel,
      bornDate: parseRawDateToIsoDate(newDirectorModel.bornDate),
      deadDate: newDirectorModel.deadDate ? parseRawDateToIsoDate(newDirectorModel.deadDate) : null,
      id: v6(),
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(directorCreated, HTTP_STATUS.OK)
  } catch (_createDirectorError) {
    return parseHttpErrorToResponse(_createDirectorError)
  }
}
