import type { DirectorApiModel, DirectorWithCountriesModel } from '@ts-types/entities'

import { type CreateOrUpdateOne, type GetMany, HttpError } from '@ts-types/api'
import { DIRECTOR_ERROR_MESSAGES, HTTP_STATUS, PRISMA_ERROR_CODES } from '@ts/constants'
import { getPrismaErrorCode, parseApiErrorToHttpError, parseIdStringToArray } from '@ts/parsers'

import prismaInstance from '../prisma'

const DIRECTOR_INCLUDE_COUNTRIES = { countries: { include: { country: true } } } as const

/** Maps Prisma errors to the HTTP errors a director write should return
 *
 * - `P2002` (name/lastName taken by a concurrent create) gets the duplicated name error
 * - `P2003` (unknown country or gender id) becomes a 400
 */
const parseDirectorWriteError = (_error: unknown, _apiPath: string): HttpError => {
  const errorCode = getPrismaErrorCode(_error)

  if (errorCode === PRISMA_ERROR_CODES.UNIQUE_VIOLATION) {
    return new HttpError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED
    )
  }

  if (errorCode === PRISMA_ERROR_CODES.FOREIGN_KEY_VIOLATION) {
    return new HttpError(HTTP_STATUS.BAD_REQUEST, DIRECTOR_ERROR_MESSAGES.INVALID_RELATIONS)
  }

  return parseApiErrorToHttpError(_error, _apiPath)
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
    const parsedCountries = parseIdStringToArray(countries).map(_countryId => ({
      countryId: _countryId
    }))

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
      throw new HttpError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED
      )
    }

    const createdDirector = await prismaInstance.directors.create({
      data: {
        ...directorToCreate,
        countries: { create: parsedCountries },
        userId: loggedUserId
      },
      include: DIRECTOR_INCLUDE_COUNTRIES
    })

    return {
      ...createdDirector,
      countries: createdDirector.countries.map(({ country }) => country)
    }
  } catch (_createDirectorError) {
    throw parseDirectorWriteError(_createDirectorError, '[POST /api/directors]')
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
      include: DIRECTOR_INCLUDE_COUNTRIES,
      where: { userId: _loggedUserId }
    })

    return directorsList.map(_director => ({
      ..._director,
      countries: _director.countries.map(({ country }) => country)
    }))
  } catch (_getDirectorsListError) {
    throw parseApiErrorToHttpError(_getDirectorsListError, '[GET /api/directors]')
  }
}
