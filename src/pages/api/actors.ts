import type { APIRoute } from 'astro'

import { createActor, updateActor } from '@api/actors'
import {
  ActorCreateSchema,
  type ActorFormModel,
  ActorUpdateSchema,
  type CustomAstroLocals
} from '@ts-types/entities'
import { HTTP_STATUS } from '@ts/constants'
import {
  parseHttpErrorToResponse,
  parseMessageToResponse,
  parseRequestToModel,
  parseValueToIsoDate
} from '@ts/parsers'
import { v6 } from 'uuid'

export const POST: APIRoute = async ({ locals, request }) => {
  const newActorModel = await parseRequestToModel<ActorFormModel>(request)
  const actorCreationZod = await ActorCreateSchema.safeParseAsync(newActorModel)

  if (actorCreationZod.error) {
    const actorCreateZodError = actorCreationZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(actorCreateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const actorCreated = await createActor({
      ...newActorModel,
      bornDate: parseValueToIsoDate(newActorModel.bornDate),
      deadDate: newActorModel.deadDate ? parseValueToIsoDate(newActorModel.deadDate) : null,
      id: v6(),
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(actorCreated, HTTP_STATUS.OK)
  } catch (_createActorError) {
    return parseHttpErrorToResponse(_createActorError)
  }
}

export const PATCH: APIRoute = async ({ locals, request }) => {
  const updatedActorModel = await parseRequestToModel<ActorFormModel>(request)
  const actorUpdateZod = await ActorUpdateSchema.safeParseAsync(updatedActorModel)

  if (actorUpdateZod.error) {
    const actorUpdateZodError = actorUpdateZod.error.issues.map(({ message }) => message)
    return parseMessageToResponse(actorUpdateZodError, HTTP_STATUS.BAD_REQUEST)
  }

  try {
    const actorUpdated = await updateActor({
      ...updatedActorModel,
      bornDate: parseValueToIsoDate(updatedActorModel.bornDate),
      deadDate: updatedActorModel.deadDate ? parseValueToIsoDate(updatedActorModel.deadDate) : null,
      loggedUserId: (locals as CustomAstroLocals).loggedUserId
    })

    return parseMessageToResponse(actorUpdated, HTTP_STATUS.OK)
  } catch (_updateActorError) {
    return parseHttpErrorToResponse(_updateActorError)
  }
}
