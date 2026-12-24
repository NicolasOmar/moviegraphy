import type { DirectorApiModel, DirectorWithCountriesModel } from '@ts-types/entities'

import { type CreateOrUpdateOne, type GetMany, HttpError } from '@ts-types/api'
import {
  DIRECTOR_ERROR_MESSAGES,
  HTTP_STATUS,
  INCLUDE_COUNTRIES,
  PRISMA_ERROR_CODES
} from '@ts/constants'
import {
  parseApiErrorToHttpError,
  parseCountriesToRelations,
  parseRecordCountries
} from '@ts/parsers'

import prismaInstance from '../prisma'

/** Director specific messages for the Prisma errors of a director write */
const DIRECTOR_WRITE_ERRORS = {
  [PRISMA_ERROR_CODES.FOREIGN_KEY_VIOLATION]: DIRECTOR_ERROR_MESSAGES.INVALID_RELATIONS,
  [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED
}

/** `[CREATE]` function for directors
 *
 * - If the logged user already has a director with the same name/lastName, it will return an error
 *
 * @param _directorFormData - A `DirectorApiModel` object to be created in the database
 * @returns The new `DirectorWithCountriesModel` (with `countries` flattened)
 */
export const createDirector: CreateOrUpdateOne<
  DirectorApiModel,
  DirectorWithCountriesModel
> = async _directorFormData => {
  try {
    const { countries, loggedUserId, ...directorToCreate } = _directorFormData
    const parsedCountries = parseCountriesToRelations(countries)

    const isDirectorNameAlreadyUsed = await prismaInstance.directors.findUnique({
      where: {
        name_lastName_userId: {
          lastName: directorToCreate.lastName,
          name: directorToCreate.name,
          userId: loggedUserId
        }
      }
    })

    if (isDirectorNameAlreadyUsed) {
      throw new HttpError(HTTP_STATUS.CONFLICT, DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const createdDirector = await prismaInstance.directors.create({
      data: {
        ...directorToCreate,
        countries: { create: parsedCountries },
        userId: loggedUserId
      },
      include: INCLUDE_COUNTRIES
    })

    return parseRecordCountries(createdDirector)
  } catch (_createDirectorError) {
    throw parseApiErrorToHttpError(
      _createDirectorError,
      '[POST /api/directors]',
      DIRECTOR_WRITE_ERRORS
    )
  }
}

/** `[GET]` function for the logged user's directors
 *
 * @returns A list of `DirectorWithCountriesModel` (with `countries` flattened)
 */
export const getDirectorsList: GetMany<
  string,
  DirectorWithCountriesModel
> = async _loggedUserId => {
  try {
    const directorsList = await prismaInstance.directors.findMany({
      include: INCLUDE_COUNTRIES,
      where: { userId: _loggedUserId }
    })

    return directorsList.map(parseRecordCountries)
  } catch (_getDirectorsListError) {
    throw parseApiErrorToHttpError(_getDirectorsListError, '[GET /api/directors]')
  }
}
