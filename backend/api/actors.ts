import type { ActorApiModel, ActorWithCountriesModel } from '@ts-types/entities'

import {
  type CreateOrUpdateOne,
  type DeleteOne,
  type GetMany,
  type GetOne,
  HttpError
} from '@ts-types/api'
import { ACTOR_ERROR_MESSAGES, HTTP_STATUS, PRISMA_ERROR_CODES } from '@ts/constants'
import {
  assertRecordFound,
  parseApiErrorToHttpError,
  parseCountriesToRelations,
  parseRecordCountries,
  parseRowsToNestedCreate
} from '@ts/parsers'

import prismaInstance from '../prisma'

/** Actors query that brings each actor with its related countries */
const actorsWithCountries = () =>
  prismaInstance.orm.public.Actors.include('countries', _link => _link.include('country'))

/** Actor specific messages for the Prisma errors of an actor write */
const ACTOR_WRITE_ERRORS = {
  [PRISMA_ERROR_CODES.FOREIGN_KEY_VIOLATION]: ACTOR_ERROR_MESSAGES.INVALID_RELATIONS,
  [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED
}

/** `[CREATE]` function for actors
 *
 * - If the logged user already has an actor with that name/lastName, it will return an error
 *
 * @param _actorFormData - A `ActorApiModel` object to be created in the database
 * @returns The new `ActorWithCountriesModel` (with `countries` flattened)
 */
export const createActor: CreateOrUpdateOne<
  ActorApiModel,
  ActorWithCountriesModel
> = async _actorFormData => {
  try {
    const { countries, loggedUserId, ...actorToCreate } = _actorFormData
    const parsedCountries = parseCountriesToRelations(countries)

    const isActorNameAlreadyUsed = await prismaInstance.orm.public.Actors.where({
      lastName: _actorFormData.lastName,
      name: _actorFormData.name,
      userId: loggedUserId
    }).first()

    if (isActorNameAlreadyUsed) {
      throw new HttpError(HTTP_STATUS.CONFLICT, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const createdActor = await actorsWithCountries().create({
      ...actorToCreate,
      countries: _countries => parseRowsToNestedCreate(_countries, parsedCountries),
      userId: loggedUserId
    })

    return parseRecordCountries(createdActor)
  } catch (_createActorError) {
    throw parseApiErrorToHttpError(_createActorError, '[POST /api/actors]', ACTOR_WRITE_ERRORS)
  }
}

/** `[GET]` function for registered actors
 *
 * @returns A list of `ActorWithCountriesModel` (with `countries` flattened)
 */
export const getActorsList: GetMany<string, ActorWithCountriesModel> = async _loggedUserId => {
  try {
    const actorsList = await actorsWithCountries().where({ userId: _loggedUserId }).all()

    return actorsList.map(parseRecordCountries)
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
    const actorWithCountries = await actorsWithCountries()
      .where({ id: actorId, userId: loggedUserId })
      .first()

    if (!actorWithCountries) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    }

    return parseRecordCountries(actorWithCountries)
  } catch (_getActorWithCountriesError) {
    throw parseApiErrorToHttpError(_getActorWithCountriesError, '[GET /api/actors/[id]]')
  }
}

/** `[UPDATE]` function for actors
 *
 * - If the provided name/lastName combination is used by another actor of the same user, it will return an error
 * - Its related countries are replaced by the provided ones in a single transaction
 *
 * @param _actorFormData - A `ActorApiModel` object to update an already created one
 * @returns The updated `ActorWithCountriesModel` (with `countries` flattened)
 */
export const updateActor: CreateOrUpdateOne<
  ActorApiModel,
  ActorWithCountriesModel
> = async _actorFormData => {
  try {
    const { countries, id: actorId, loggedUserId, ...dataToUpdate } = _actorFormData
    const parsedCountries = parseCountriesToRelations(countries)

    const actorWithSameName = await prismaInstance.orm.public.Actors.where({
      lastName: dataToUpdate.lastName,
      name: dataToUpdate.name,
      userId: loggedUserId
    }).first()

    if (actorWithSameName && actorWithSameName.id !== actorId) {
      throw new HttpError(HTTP_STATUS.CONFLICT, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const updatedActor = await actorsWithCountries()
      .where({ id: actorId, userId: loggedUserId })
      .updateFirst({
        ...dataToUpdate,
        countries: _countries => [
          _countries.where({ actorId }).deleteAll(),
          ...parseRowsToNestedCreate(_countries, parsedCountries)
        ]
      })

    return parseRecordCountries(assertRecordFound(updatedActor, ACTOR_ERROR_MESSAGES.NOT_FOUND))
  } catch (_updateActorError) {
    throw parseApiErrorToHttpError(_updateActorError, '[PATCH /api/actors]', ACTOR_WRITE_ERRORS)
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
    const deletedActor = await prismaInstance.orm.public.Actors.where({
      id: actorId,
      userId: loggedUserId
    }).deleteFirst()

    assertRecordFound(deletedActor, ACTOR_ERROR_MESSAGES.NOT_FOUND)

    return true
  } catch (_deleteActorError) {
    throw parseApiErrorToHttpError(_deleteActorError, '[DELETE /api/actors]')
  }
}
