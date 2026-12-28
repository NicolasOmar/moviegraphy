import type { GenresModel } from '@models'
import type { GenreApiModel, GenreWithMovieAmount } from '@ts-types/entities'

import { type CreateOrUpdateOne, type DeleteOne, type GetMany, HttpError } from '@ts-types/api'
import { GENRE_ERROR_MESSAGES, HTTP_STATUS, PRISMA_ERROR_CODES } from '@ts/constants'
import { assertRecordFound, parseApiErrorToHttpError } from '@ts/parsers'
import { v6 } from 'uuid'

import prismaInstance from '../prisma'

/** `[CREATE]` function for genres
 *
 * - If the provided name on the genre has been already added, it will return an error
 *
 * @param _genreFormData - A `GenreApiModel` object to be created in the database
 * @returns The new `GenresModel`
 */
export const createGenre: CreateOrUpdateOne<GenreApiModel, GenresModel> = async ({
  loggedUserId,
  name
}) => {
  try {
    const alreadyUsedName = await prismaInstance.orm.public.Genres.where({ name }).first()

    if (alreadyUsedName) {
      throw new HttpError(HTTP_STATUS.CONFLICT, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    return await prismaInstance.orm.public.Genres.create({
      id: v6(),
      name,
      userId: loggedUserId
    })
  } catch (_createGerneError) {
    throw parseApiErrorToHttpError(_createGerneError, '[POST /api/genres]', {
      [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: GENRE_ERROR_MESSAGES.NAME_ALREADY_USED
    })
  }
}

/** [UPDATE] function for genres
 *
 * - If the provided name is used by another genre, it will return an error (keeping its own name is allowed)
 * - A missing or foreign genre returns a 404
 *
 * @param _genreFormData - A `GenreApiModel` object to udpate an already created one
 * @returns The updated Genre as `GenresModel`
 */
export const updateGenre: CreateOrUpdateOne<GenreApiModel, GenresModel> = async ({
  id,
  loggedUserId,
  name
}) => {
  try {
    const isNameAlreadyUsed = await prismaInstance.orm.public.Genres.where({ name }).first()

    if (isNameAlreadyUsed && isNameAlreadyUsed.id !== id) {
      throw new HttpError(HTTP_STATUS.CONFLICT, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    const updatedGenre = await prismaInstance.orm.public.Genres.where({
      id,
      userId: loggedUserId
    }).updateFirst({ name })

    return assertRecordFound(updatedGenre, GENRE_ERROR_MESSAGES.NOT_FOUND)
  } catch (_updateGenreError) {
    throw parseApiErrorToHttpError(_updateGenreError, '[PATCH /api/genres]', {
      [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: GENRE_ERROR_MESSAGES.NAME_ALREADY_USED
    })
  }
}

/** `[GET]` function for genres registered by the logged user
 *
 * - Gets user's ids based on its session token
 *
 * @param _loggedUserId - Logged user's id to access its registered genres
 * @returns A list of `GenreWithMovieAmount`
 */
export const getGenreList: GetMany<string, GenreWithMovieAmount> = async _loggedUserId => {
  try {
    const genreList = await prismaInstance.orm.public.Genres.where({ userId: _loggedUserId })
      .include('movies', _movies => _movies.count())
      .all()

    return genreList.map(_genre => ({
      id: _genre.id,
      moviesAmount: _genre.movies,
      name: _genre.name,
      userId: _genre.userId
    }))
  } catch (_getGenreListError) {
    throw parseApiErrorToHttpError(_getGenreListError, '[GET /api/genres]')
  }
}

/** `[DELETE]` function for a single genre
 *
 * - Only deletes the genre if it belongs to the logged user (otherwise 404)
 * - Its related `GenresOnMovies` records are removed automatically via `ON DELETE CASCADE`
 *
 * @param _deleteGenreData - An object with the logged user's id and the genre's id
 * @returns A boolean `true`
 */
export const deleteGenre: DeleteOne<{ genreId: string; loggedUserId: string }> = async ({
  genreId,
  loggedUserId
}) => {
  try {
    const deletedGenre = await prismaInstance.orm.public.Genres.where({
      id: genreId,
      userId: loggedUserId
    }).deleteFirst()

    assertRecordFound(deletedGenre, GENRE_ERROR_MESSAGES.NOT_FOUND)

    return true
  } catch (_deleteGenreError) {
    throw parseApiErrorToHttpError(_deleteGenreError, '[DELETE /api/genres]')
  }
}
