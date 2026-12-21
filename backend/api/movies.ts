import type { CountriesModel, GenresModel } from '@models'
import type { MovieApiModel, MovieWithRelationsModel } from '@ts-types/entities'

import {
  type CreateOrUpdateOne,
  type DeleteOne,
  type GetMany,
  type GetOne,
  HttpError
} from '@ts-types/api'
import { HTTP_STATUS, MOVIE_ERROR_MESSAGES, PRISMA_ERROR_CODES } from '@ts/constants'
import { getPrismaErrorCode, parseApiErrorToHttpError, parseIdStringToArray } from '@ts/parsers'

import prismaInstance from '../prisma'

const MOVIE_INCLUDE_RELATIONS = {
  countries: { include: { country: true } },
  genres: { include: { genre: true } }
} as const

/** Flattens a movie's `countries` and `genres` join records into plain model arrays
 *
 * @param _movie - A movie fetched with `MOVIE_INCLUDE_RELATIONS`
 * @returns The same movie with `countries` as `CountriesModel[]` and `genres` as `GenresModel[]`
 */
const flattenMovieRelations = <
  T extends { countries: { country: CountriesModel }[]; genres: { genre: GenresModel }[] }
>(
  _movie: T
) => ({
  ..._movie,
  countries: _movie.countries.map(({ country }) => country),
  genres: _movie.genres.map(({ genre }) => genre)
})

/** Ensures every genre id belongs to the logged user
 *
 * - Uses the same error for non-existent and foreign genres, so other users' data is not leaked
 * - Skips the query when no genres were sent
 *
 * @param _genreIds - Unique genre ids to verify
 * @param _loggedUserId - Logged user's id
 * @throws `HttpError` 400 when any genre is not owned by the logged user
 */
const assertGenresOwnedByUser = async (_genreIds: string[], _loggedUserId: string) => {
  if (!_genreIds.length) {
    return
  }

  const ownedGenres = await prismaInstance.genres.count({
    where: { id: { in: _genreIds }, userId: _loggedUserId }
  })

  if (ownedGenres !== _genreIds.length) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, MOVIE_ERROR_MESSAGES.INVALID_GENRES)
  }
}

/** Maps Prisma errors to the HTTP errors a movie write should return
 *
 * - `P2025` (missing or foreign movie) becomes a 404
 * - `P2003` (unknown country/genre id) becomes a 400
 */
const parseMovieWriteError = (_error: unknown, _apiPath: string): HttpError => {
  const errorCode = getPrismaErrorCode(_error)

  if (errorCode === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) {
    return new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND)
  }

  if (errorCode === PRISMA_ERROR_CODES.FOREIGN_KEY_VIOLATION) {
    return new HttpError(HTTP_STATUS.BAD_REQUEST, MOVIE_ERROR_MESSAGES.INVALID_RELATIONS)
  }

  return parseApiErrorToHttpError(_error, _apiPath)
}

/** `[GET]` function for registered movies, including their related countries and genres
 *
 * @param _loggedUserId - Logged user's id to access its registered movies
 * @returns A list of `MovieWithRelationsModel` (with `countries` and `genres` flattened)
 */
export const getMovieList: GetMany<string, MovieWithRelationsModel> = async _loggedUserId => {
  try {
    const movieList = await prismaInstance.movies.findMany({
      include: MOVIE_INCLUDE_RELATIONS,
      where: { userId: _loggedUserId }
    })

    return movieList.map(flattenMovieRelations)
  } catch (_getMovieListError) {
    throw parseApiErrorToHttpError(_getMovieListError, '[GET /api/movies]')
  }
}

/** `[GET]` function for a single movie, including its related countries and genres
 *
 * - Scoped to the logged user, so a movie id belonging to another user is never returned
 *
 * @param _movieId - A string related to an existing movie in the database
 * @param _loggedUserId - Logged user's id to scope the lookup to its own movies
 * @returns The `MovieWithRelationsModel` matching `_movieId`
 */
export const getMovieWithRelations: GetOne<
  { loggedUserId: string; movieId: string },
  MovieWithRelationsModel
> = async ({ loggedUserId, movieId }) => {
  try {
    const movieWithRelations = await prismaInstance.movies.findUnique({
      include: MOVIE_INCLUDE_RELATIONS,
      where: { id: movieId, userId: loggedUserId }
    })

    if (!movieWithRelations) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND)
    }

    return flattenMovieRelations(movieWithRelations)
  } catch (_getMovieWithRelationsError) {
    throw parseApiErrorToHttpError(_getMovieWithRelationsError, '[GET /api/movies]')
  }
}

/** `[CREATE]` function for movies
 *
 * @param _newMovie - A `MovieApiModel` object to be inserted into the database
 * @returns The new movie as `MovieWithRelationsModel` (with `countries` and `genres` flattened)
 */
export const createMovie: CreateOrUpdateOne<
  MovieApiModel,
  MovieWithRelationsModel
> = async _newMovie => {
  const { countries, genres, loggedUserId, ...movieData } = _newMovie
  const parsedCountries = parseIdStringToArray(countries).map(_countryId => ({
    countryId: _countryId
  }))
  const genreIds = parseIdStringToArray(genres)
  const parsedGenres = genreIds.map(_genreId => ({ genreId: _genreId }))

  try {
    await assertGenresOwnedByUser(genreIds, loggedUserId)

    const createdMovie = await prismaInstance.movies.create({
      data: {
        ...movieData,
        countries: { create: parsedCountries },
        genres: { create: parsedGenres },
        userId: loggedUserId
      },
      include: MOVIE_INCLUDE_RELATIONS
    })

    return flattenMovieRelations(createdMovie)
  } catch (_createMovieError) {
    throw parseMovieWriteError(_createMovieError, '[POST /api/movies]')
  }
}

/** `[UPDATE]` function for movies
 *
 * - Its related countries and genres are replaced by the provided ones in a single transaction
 *
 * @param _modifiedMovie - A `MovieApiModel` object to update an already created one
 * @returns The updated movie as `MovieWithRelationsModel` (with `countries` and `genres` flattened)
 */
export const updateMovie: CreateOrUpdateOne<
  MovieApiModel,
  MovieWithRelationsModel
> = async _modifiedMovie => {
  const { countries, genres, id: movieId, loggedUserId, ...dataToUpdate } = _modifiedMovie
  const parsedCountries = parseIdStringToArray(countries).map(_countryId => ({
    countryId: _countryId
  }))
  const genreIds = parseIdStringToArray(genres)
  const parsedGenres = genreIds.map(_genreId => ({ genreId: _genreId }))

  try {
    await assertGenresOwnedByUser(genreIds, loggedUserId)

    const [, , updatedMovie] = await prismaInstance.$transaction([
      prismaInstance.genresOnMovies.deleteMany({
        where: { movie: { userId: loggedUserId }, movieId }
      }),
      prismaInstance.countriesOnMovies.deleteMany({
        where: { movie: { userId: loggedUserId }, movieId }
      }),
      prismaInstance.movies.update({
        data: {
          ...dataToUpdate,
          countries: { create: parsedCountries },
          genres: { create: parsedGenres }
        },
        include: MOVIE_INCLUDE_RELATIONS,
        where: { id: movieId, userId: loggedUserId }
      })
    ])

    return flattenMovieRelations(updatedMovie)
  } catch (_updateMovieError) {
    throw parseMovieWriteError(_updateMovieError, '[PATCH /api/movies]')
  }
}

/** `[DELETE]` function for a single movie
 *
 * - Only deletes the movie if it belongs to the logged user
 * - Its related `CountriesOnMovies` and `GenresOnMovies` records are removed via `ON DELETE CASCADE`
 *
 * @param _deleteMovieData - An object with the logged user's id and the movie's id
 * @returns A boolean `true`
 */
export const deleteMovie: DeleteOne<{ loggedUserId: string; movieId: string }> = async ({
  loggedUserId,
  movieId
}) => {
  try {
    await prismaInstance.movies.delete({ where: { id: movieId, userId: loggedUserId } })

    return true
  } catch (_deleteMovieError) {
    if (getPrismaErrorCode(_deleteMovieError) === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) {
      throw new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND)
    }

    throw parseApiErrorToHttpError(_deleteMovieError, '[DELETE /api/movies]')
  }
}
