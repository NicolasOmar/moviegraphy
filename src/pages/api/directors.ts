import type { APIRoute } from 'astro'

import { createDirector, deleteDirector, updateDirector } from '@api/directors'
import {
  type CustomAstroLocals,
  DirectorCreateSchema,
  DirectorDeleteSchema,
  type DirectorFormModel,
  DirectorUpdateSchema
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

export const PATCH: APIRoute = async ({ locals, request }) => {
  const updatedDirectorModel = await parseRequestToModel<DirectorFormModel>(request)
  const directorUpdateZod = await DirectorUpdateSchema.safeParseAsync(updatedDirectorModel)

  if (directorUpdateZod.error) {
    const directorUpdateZodError = directorUpdateZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(directorUpdateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const directorUpdated = await updateDirector({
      ...updatedDirectorModel,
      bornDate: parseRawDateToIsoDate(updatedDirectorModel.bornDate),
      deadDate: updatedDirectorModel.deadDate
        ? parseRawDateToIsoDate(updatedDirectorModel.deadDate)
        : null,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(directorUpdated, HTTP_STATUS.OK)
  } catch (_updateDirectorError) {
    return parseHttpErrorToResponse(_updateDirectorError)
  }
}

export const DELETE: APIRoute = async ({ locals, request }) => {
  const deleteDirectorModel = await parseRequestToModel<{ id: string }>(request)
  const directorDeleteZod = await DirectorDeleteSchema.safeParseAsync(deleteDirectorModel)

  if (directorDeleteZod.error) {
    const directorDeleteZodError = directorDeleteZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(directorDeleteZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const directorDeleted = await deleteDirector({
      directorId: deleteDirectorModel.id,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(directorDeleted, HTTP_STATUS.OK)
  } catch (_deleteDirectorError) {
    return parseHttpErrorToResponse(_deleteDirectorError)
  }
}
