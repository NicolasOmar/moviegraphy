import type { ActorsModel } from '@models'
import type { ActorApiModel, ActorWithCountriesModel } from '@ts-types/entities'

import {
  type CreateOrUpdateOne,
  type DeleteOne,
  type GetMany,
  type GetOne,
  HttpError
} from '@ts-types/api'
import { ACTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { parseApiErrorToHttpError, parseIdStringToArray } from '@ts/parsers'

import prismaInstance from '../prisma'

const PRISMA_RECORD_NOT_FOUND = 'P2025'

/** Prisma's "record not found" means a missing actor or another user's actor */
const isActorNotFoundError = (_error: unknown): boolean =>
  (_error as null | { code?: string })?.code === PRISMA_RECORD_NOT_FOUND

/** `[CREATE]` function for actors
 *
 * - If the provided name/lastName combination has already been added, it will return an error
 *
 * @param _actorFormData - A `ActorApiModel` object to be created in the database
 * @returns The new `ActorsModel`
 */
export const createActor: CreateOrUpdateOne<ActorApiModel, ActorsModel> = async _actorFormData => {
  try {
    const { countries, loggedUserId, ...actorToCreate } = _actorFormData
    const parsedCountries = parseIdStringToArray(countries).map(_countryId => ({
      countryId: _countryId
    }))

    const isActorNameAlreadyUsed = await prismaInstance.actors.findUnique({
      where: { name_lastName: { lastName: _actorFormData.lastName, name: _actorFormData.name } }
    })

    if (isActorNameAlreadyUsed) {
      throw new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    return await prismaInstance.actors.create({
      data: {
        ...actorToCreate,
        countries: { create: parsedCountries },
        userId: loggedUserId
      }
    })
  } catch (_createActorError) {
    throw parseApiErrorToHttpError(_createActorError, '[POST /api/actors]')
  }
}

/** `[GET]` function for registered actors
 *
 * @returns A list of `ActorsModel`
 */
export const getActorsList: GetMany<string, ActorsModel> = async _loggedUserId => {
  try {
    const actorsList = await prismaInstance.actors.findMany({
      where: { userId: _loggedUserId }
    })

    return actorsList
  } catch (_getActorsListError) {
    throw parseApiErrorToHttpError(_getActorsListError, '[GET /api/actors]')
  }
}

/** `[GET]` function for a single actor with its related countries
 *
 * - Only returns the actor if it belongs to the logged user
 *
 * @param _getActorData - An object with the logged user's id and the actor's id
 * @returns An `ActorWithCountriesModel`
 */
export const getActorWithCountries: GetOne<
  { actorId: string; loggedUserId: string },
  ActorWithCountriesModel
> = async ({ actorId, loggedUserId }) => {
  try {
    const actorWithCountries = await prismaInstance.actors.findUnique({
      include: { countries: { include: { country: true } } },
      where: { id: actorId, userId: loggedUserId }
    })

    if (!actorWithCountries) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    }

    return {
      ...actorWithCountries,
      countries: actorWithCountries.countries.map(({ country }) => country)
    }
  } catch (_getActorWithCountriesError) {
    throw parseApiErrorToHttpError(_getActorWithCountriesError, '[GET /api/actors/[id]]')
  }
}

/** `[UPDATE]` function for actors
 *
 * - If the provided name/lastName combination is used by another actor, it will return an error
 * - Its related countries are replaced by the provided ones in a single transaction
 *
 * @param _actorFormData - A `ActorApiModel` object to update an already created one
 * @returns The updated `ActorsModel`
 */
export const updateActor: CreateOrUpdateOne<ActorApiModel, ActorsModel> = async _actorFormData => {
  try {
    const { countries, id: actorId, loggedUserId, ...dataToUpdate } = _actorFormData
    const parsedCountries = parseIdStringToArray(countries).map(_countryId => ({
      countryId: _countryId
    }))

    const actorWithSameName = await prismaInstance.actors.findUnique({
      where: { name_lastName: { lastName: dataToUpdate.lastName, name: dataToUpdate.name } }
    })

    if (actorWithSameName && actorWithSameName.id !== actorId) {
      throw new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const [, updatedActor] = await prismaInstance.$transaction([
      prismaInstance.countriesOnActors.deleteMany({
        where: { actor: { userId: loggedUserId }, actorId }
      }),
      prismaInstance.actors.update({
        data: {
          ...dataToUpdate,
          countries: { create: parsedCountries }
        },
        where: { id: actorId, userId: loggedUserId }
      })
    ])

    return updatedActor
  } catch (_updateActorError) {
    if (isActorNotFoundError(_updateActorError)) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    }

    throw parseApiErrorToHttpError(_updateActorError, '[PATCH /api/actors]')
  }
}

/** `[DELETE]` function for a single actor
 *
 * - Only deletes the actor if it belongs to the logged user
 * - Its related `CountriesOnActors` records are removed automatically via `ON DELETE CASCADE`
 *
 * @param _deleteActorData - An object with the logged user's id and the actor's id
 * @returns A boolean `true`
 */
export const deleteActor: DeleteOne<{ actorId: string; loggedUserId: string }> = async ({
  actorId,
  loggedUserId
}) => {
  try {
    await prismaInstance.actors.delete({ where: { id: actorId, userId: loggedUserId } })

    return true
  } catch (_deleteActorError) {
    if (isActorNotFoundError(_deleteActorError)) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    }

    throw parseApiErrorToHttpError(_deleteActorError, '[DELETE /api/actors]')
  }
}
