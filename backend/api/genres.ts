import type { GenresModel } from '@models'
import type { GenreApiModel, GenreWithMovieAmount } from '@ts-types/entities'

import { type CreateOrUpdateOne, type DeleteOne, type GetMany, HttpError } from '@ts-types/api'
import { GENRE_ERROR_MESSAGES, HTTP_STATUS, PRISMA_ERROR_CODES } from '@ts/constants'
import { getPrismaErrorCode, parseApiErrorToHttpError } from '@ts/parsers'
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
    const alreadyUsedName = await prismaInstance.genres.findUnique({
      where: { name }
    })

    if (alreadyUsedName) {
      throw new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    return await prismaInstance.genres.create({
      data: {
        id: v6(),
        name,
        userId: loggedUserId
      }
    })
  } catch (_createGerneError) {
    throw parseApiErrorToHttpError(_createGerneError, '[POST /api/genres]')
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
    const isNameAlreadyUsed = await prismaInstance.genres.findUnique({
      where: { name }
    })

    if (isNameAlreadyUsed && isNameAlreadyUsed.id !== id) {
      throw new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED)
    }

    return await prismaInstance.genres.update({
      data: { name },
      where: { id, userId: loggedUserId }
    })
  } catch (_updateGenreError) {
    if (getPrismaErrorCode(_updateGenreError) === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, GENRE_ERROR_MESSAGES.NOT_FOUND)
    }

    throw parseApiErrorToHttpError(_updateGenreError, '[PATCH /api/genres]')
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
    const genreList = await prismaInstance.genres.findMany({
      include: { _count: { select: { movies: true } } },
      where: { userId: _loggedUserId }
    })

    return genreList.map(_genre => ({
      id: _genre.id,
      moviesAmount: _genre._count.movies,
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
    await prismaInstance.genres.delete({ where: { id: genreId, userId: loggedUserId } })

    return true
  } catch (_deleteGenreError) {
    if (getPrismaErrorCode(_deleteGenreError) === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, GENRE_ERROR_MESSAGES.NOT_FOUND)
    }

    throw parseApiErrorToHttpError(_deleteGenreError, '[DELETE /api/genres]')
  }
}
