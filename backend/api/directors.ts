import type { DirectorApiModel, DirectorWithCountriesModel } from '@ts-types/entities'

import {
  type CreateOrUpdateOne,
  type DeleteOne,
  type GetMany,
  type GetOne,
  HttpError
} from '@ts-types/api'
import { DIRECTOR_ERROR_MESSAGES, HTTP_STATUS, PRISMA_ERROR_CODES } from '@ts/constants'
import {
  assertRecordFound,
  parseApiErrorToHttpError,
  parseCountriesToRelations,
  parseRecordCountries,
  parseRowsToNestedCreate
} from '@ts/parsers'

import prismaInstance from '../prisma'

/** Directors query that brings each director with its related countries */
const directorsWithCountries = () =>
  prismaInstance.orm.public.Directors.include('countries', _link => _link.include('country'))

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

    const isDirectorNameAlreadyUsed = await prismaInstance.orm.public.Directors.where({
      lastName: directorToCreate.lastName,
      name: directorToCreate.name,
      userId: loggedUserId
    }).first()

    if (isDirectorNameAlreadyUsed) {
      throw new HttpError(HTTP_STATUS.CONFLICT, DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const createdDirector = await directorsWithCountries().create({
      ...directorToCreate,
      countries: _countries => parseRowsToNestedCreate(_countries, parsedCountries),
      userId: loggedUserId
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
    const directorsList = await directorsWithCountries().where({ userId: _loggedUserId }).all()

    return directorsList.map(parseRecordCountries)
  } catch (_getDirectorsListError) {
    throw parseApiErrorToHttpError(_getDirectorsListError, '[GET /api/directors]')
  }
}

/** `[GET]` function for a single director with its related countries
 *
 * - Only returns the director if it belongs to the logged user
 *
 * @param _getDirectorData - An object with the logged user's id and the director's id
 * @returns A `DirectorWithCountriesModel` (with `countries` flattened)
 */
export const getDirectorWithCountries: GetOne<
  { directorId: string; loggedUserId: string },
  DirectorWithCountriesModel
> = async ({ directorId, loggedUserId }) => {
  try {
    const directorWithCountries = await directorsWithCountries()
      .where({ id: directorId, userId: loggedUserId })
      .first()

    if (!directorWithCountries) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    }

    return parseRecordCountries(directorWithCountries)
  } catch (_getDirectorWithCountriesError) {
    throw parseApiErrorToHttpError(_getDirectorWithCountriesError, '[GET /api/directors/[id]]')
  }
}

/** `[UPDATE]` function for a single director
 *
 * - Only updates the director if it belongs to the logged user
 * - If another director of the logged user already has the same name/lastName, it will return an error
 * - Its related countries are replaced by the given ones
 *
 * @param _directorFormData - A `DirectorApiModel` object with the director's id and its new data
 * @returns The updated `DirectorWithCountriesModel` (with `countries` flattened)
 */
export const updateDirector: CreateOrUpdateOne<
  DirectorApiModel,
  DirectorWithCountriesModel
> = async _directorFormData => {
  try {
    const { countries, id: directorId, loggedUserId, ...dataToUpdate } = _directorFormData
    const parsedCountries = parseCountriesToRelations(countries)

    const directorWithSameName = await prismaInstance.orm.public.Directors.where({
      lastName: dataToUpdate.lastName,
      name: dataToUpdate.name,
      userId: loggedUserId
    }).first()

    if (directorWithSameName && directorWithSameName.id !== directorId) {
      throw new HttpError(HTTP_STATUS.CONFLICT, DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const updatedDirector = await directorsWithCountries()
      .where({ id: directorId, userId: loggedUserId })
      .updateFirst({
        ...dataToUpdate,
        countries: _countries => [
          _countries.where({ directorId }).deleteAll(),
          ...parseRowsToNestedCreate(_countries, parsedCountries)
        ]
      })

    return parseRecordCountries(
      assertRecordFound(updatedDirector, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  } catch (_updateDirectorError) {
    throw parseApiErrorToHttpError(
      _updateDirectorError,
      '[PATCH /api/directors]',
      DIRECTOR_WRITE_ERRORS
    )
  }
}

/** `[DELETE]` function for a single director
 *
 * - Only deletes the director if it belongs to the logged user
 * - Its related `CountriesOnDirectors` records are removed automatically via `ON DELETE CASCADE`
 *
 * @param _deleteDirectorData - An object with the logged user's id and the director's id
 * @returns A boolean `true`
 */
export const deleteDirector: DeleteOne<{ directorId: string; loggedUserId: string }> = async ({
  directorId,
  loggedUserId
}) => {
  try {
    const deletedDirector = await prismaInstance.orm.public.Directors.where({
      id: directorId,
      userId: loggedUserId
    }).deleteFirst()

    assertRecordFound(deletedDirector, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)

    return true
  } catch (_deleteDirectorError) {
    throw parseApiErrorToHttpError(_deleteDirectorError, '[DELETE /api/directors]')
  }
}
