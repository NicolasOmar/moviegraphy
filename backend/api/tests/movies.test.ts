import { HttpError } from '@ts-types/api'
import { HTTP_STATUS, MOVIE_ERROR_MESSAGES } from '@ts/constants'
import { countryMocks, genreMocks, movieMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { prismaMock, resetPrismaMock } from '../mocks/prisma'
import {
  createMovie,
  deleteMovie,
  getMovieList,
  getMovieWithRelations,
  updateMovie
} from '../movies'

vi.mock('../../prisma', () => import('../mocks/prisma'))

beforeEach(() => {
  resetPrismaMock()
})

const INCLUDE_RELATIONS = {
  countries: { include: { country: true } },
  genres: { include: { genre: true } }
}

const buildGenreLinks = (movieId: string, genres = [genreMocks[0]]) =>
  genres.map(genre => ({ assignedAt: new Date(), genre, genreId: genre.id, movieId }))

const buildCountryLinks = (movieId: string, countries = [countryMocks[0]]) =>
  countries.map(country => ({
    assignedAt: new Date(),
    country,
    countryId: country.id,
    movieId
  }))

describe('getMovieList', () => {
  it('resolves the movies owned by the logged user with their countries and genres flattened from the join records', async () => {
    const moviesWithLinks = movieMocks.map(movie => ({
      ...movie,
      countries: buildCountryLinks(movie.id, countryMocks),
      genres: buildGenreLinks(movie.id)
    }))
    prismaMock.Movies.all.mockResolvedValue(moviesWithLinks)

    const result = await getMovieList(movieMocks[0].userId)

    expect(prismaMock.Movies.all).toHaveBeenCalledWith({
      include: INCLUDE_RELATIONS,
      where: { userId: movieMocks[0].userId }
    })
    expect(result).toEqual(
      movieMocks.map(movie => ({ ...movie, countries: countryMocks, genres: [genreMocks[0]] }))
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Movies.all.mockRejectedValue(new Error('connection refused'))

    await expect(getMovieList(movieMocks[0].userId)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('getMovieWithRelations', () => {
  it('resolves the movie with its countries and genres mapped from the join table records, scoped to the logged user', async () => {
    const [movie] = movieMocks
    const [genre] = genreMocks
    const [country] = countryMocks
    prismaMock.Movies.first.mockResolvedValue({
      ...movie,
      countries: buildCountryLinks(movie.id),
      genres: [{ assignedAt: new Date(), genre, genreId: genre.id, movieId: movie.id }]
    })

    const result = await getMovieWithRelations({ loggedUserId: movie.userId, movieId: movie.id })

    expect(prismaMock.Movies.first).toHaveBeenCalledWith({
      include: INCLUDE_RELATIONS,
      where: { id: movie.id, userId: movie.userId }
    })
    expect(result).toEqual({ ...movie, countries: [country], genres: [genre] })
  })

  it('rejects with a 404 HttpError when the movie does not exist or is not owned by the logged user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Movies.first.mockResolvedValue(null)

    await expect(
      getMovieWithRelations({ loggedUserId: 'someone-else', movieId: 'missing-id' })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND))
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Movies.first.mockRejectedValue(new Error('connection refused'))

    await expect(
      getMovieWithRelations({ loggedUserId: movieMocks[0].userId, movieId: movieMocks[0].id })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused'))
  })
})

describe('createMovie', () => {
  it('creates a movie for the logged user without leaking the loggedUserId into the stored data, wiring countries and genres into nested creates and returning flattened countries', async () => {
    const [movie] = movieMocks
    const { userId, ...movieForm } = movie
    const genres = genreMocks[0].id
    const countries = countryMocks.map(({ id }) => id).join(',')
    prismaMock.Genres.aggregate.mockResolvedValue({ ownedGenres: 1 })
    prismaMock.Movies.create.mockResolvedValue({
      ...movie,
      countries: buildCountryLinks(movie.id, countryMocks),
      genres: buildGenreLinks(movie.id)
    })

    const result = await createMovie({ ...movieForm, countries, genres, loggedUserId: userId })

    expect(prismaMock.Movies.create).toHaveBeenCalledWith({
      data: {
        ...movieForm,
        countries: [{ create: countryMocks.map(({ id }) => ({ countryId: id })) }],
        genres: [{ create: [{ genreId: genres }] }],
        userId
      },
      include: INCLUDE_RELATIONS
    })
    expect(result).toEqual({ ...movie, countries: countryMocks, genres: [genreMocks[0]] })
  })

  it('creates a movie with no genre links when genres is an empty string, instead of a bogus empty genreId', async () => {
    const [movie] = movieMocks
    const { userId, ...movieForm } = movie
    const countries = countryMocks[0].id
    prismaMock.Movies.create.mockResolvedValue({ ...movie, countries: [], genres: [] })

    await createMovie({ ...movieForm, countries, genres: '', loggedUserId: userId })

    expect(prismaMock.Movies.create).toHaveBeenCalledWith({
      data: {
        ...movieForm,
        countries: [{ create: [{ countryId: countries }] }],
        genres: [],
        userId
      },
      include: INCLUDE_RELATIONS
    })
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { userId, ...movieForm } = movieMocks[0]
    prismaMock.Movies.create.mockRejectedValue(new Error('unique constraint failed'))

    await expect(
      createMovie({
        ...movieForm,
        countries: countryMocks[0].id,
        genres: '',
        loggedUserId: userId
      })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'unique constraint failed'))
  })
})

describe('genre ownership', () => {
  const { userId, ...movieForm } = movieMocks[0]
  const [genreA, genreB] = genreMocks
  const input = {
    ...movieForm,
    countries: countryMocks[0].id,
    genres: genreA.id,
    loggedUserId: userId
  }

  it.each([
    ['createMovie', (genres: string) => createMovie({ ...input, genres })],
    ['updateMovie', (genres: string) => updateMovie({ ...input, genres })]
  ])('%s checks the genres belong to the logged user, deduping ids', async (_name, call) => {
    prismaMock.Genres.aggregate.mockResolvedValue({ ownedGenres: 2 })
    prismaMock.Movies.create.mockResolvedValue({
      ...movieMocks[0],
      countries: [],
      genres: []
    })
    prismaMock.Movies.updateFirst.mockResolvedValue({ ...movieMocks[0], countries: [], genres: [] })

    await call(`${genreA.id},${genreB.id},${genreA.id}`)

    expect(prismaMock.Genres.aggregate).toHaveBeenCalledWith({
      aggregate: { ownedGenres: 'count' },
      where: { id: { in: [genreA.id, genreB.id] }, userId }
    })
  })

  it.each([
    [
      'createMovie',
      (genres: string) => createMovie({ ...input, genres }),
      () => prismaMock.Movies.create
    ],
    [
      'updateMovie',
      (genres: string) => updateMovie({ ...input, genres }),
      () => prismaMock.Movies.updateFirst
    ]
  ])(
    '%s rejects with 400 and writes nothing when a genre is not owned',
    async (_name, call, getWrite) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      prismaMock.Genres.aggregate.mockResolvedValue({ ownedGenres: 1 })

      await expect(call(`${genreA.id},${genreB.id}`)).rejects.toEqual(
        new HttpError(HTTP_STATUS.BAD_REQUEST, MOVIE_ERROR_MESSAGES.INVALID_GENRES)
      )
      expect(getWrite()).not.toHaveBeenCalled()
      expect(prismaMock.Movies.updateFirst).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['createMovie', () => createMovie({ ...input, genres: '' })],
    ['updateMovie', () => updateMovie({ ...input, genres: '' })]
  ])('%s skips the ownership query when no genres are sent', async (_name, call) => {
    prismaMock.Movies.create.mockResolvedValue({
      ...movieMocks[0],
      countries: [],
      genres: []
    })
    prismaMock.Movies.updateFirst.mockResolvedValue({ ...movieMocks[0], countries: [], genres: [] })

    await call()

    expect(prismaMock.Genres.aggregate).not.toHaveBeenCalled()
  })
})

describe('updateMovie', () => {
  it('deletes the movie previous genre and country links (owner-scoped) before recreating them, strips the id and loggedUserId out of data, scopes the where clause to the logged user, and returns the updated record with flattened countries', async () => {
    const [movie] = movieMocks
    const { userId, ...movieForm } = movie
    const { id, ...dataToUpdate } = movieForm
    const genres = genreMocks[0].id
    const countries = countryMocks.map(({ id: countryId }) => countryId).join(',')
    prismaMock.Genres.aggregate.mockResolvedValue({ ownedGenres: 1 })
    prismaMock.Movies.updateFirst.mockResolvedValue({
      ...movie,
      countries: buildCountryLinks(movie.id, countryMocks),
      genres: buildGenreLinks(movie.id)
    })

    const result = await updateMovie({ ...movieForm, countries, genres, loggedUserId: userId })

    expect(prismaMock.Movies.updateFirst).toHaveBeenCalledWith({
      data: {
        ...dataToUpdate,
        countries: [
          { deleteAll: { movieId: id } },
          { create: countryMocks.map(({ id: countryId }) => ({ countryId })) }
        ],
        genres: [{ deleteAll: { movieId: id } }, { create: [{ genreId: genres }] }]
      },
      include: INCLUDE_RELATIONS,
      where: { id, userId }
    })
    expect(result).toEqual({ ...movie, countries: countryMocks, genres: [genreMocks[0]] })
  })

  it('updates a movie with no genre links when genres is an empty string, instead of a bogus empty genreId', async () => {
    const [movie] = movieMocks
    const { userId, ...movieForm } = movie
    const { id, ...dataToUpdate } = movieForm
    const countries = countryMocks[0].id
    prismaMock.Movies.updateFirst.mockResolvedValue({ ...movie, countries: [], genres: [] })

    await updateMovie({ ...movieForm, countries, genres: '', loggedUserId: userId })

    expect(prismaMock.Movies.updateFirst).toHaveBeenCalledWith({
      data: {
        ...dataToUpdate,
        countries: [{ deleteAll: { movieId: id } }, { create: [{ countryId: countries }] }],
        genres: [{ deleteAll: { movieId: id } }]
      },
      include: INCLUDE_RELATIONS,
      where: { id, userId }
    })
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { userId, ...movieForm } = movieMocks[0]
    prismaMock.Movies.updateFirst.mockRejectedValue(new Error('record not found'))

    await expect(
      updateMovie({ ...movieForm, countries: countryMocks[0].id, genres: '', loggedUserId: userId })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'record not found'))
  })
})

describe('deleteMovie', () => {
  it('deletes by id scoped to the logged user and resolves true', async () => {
    const [movie] = movieMocks
    prismaMock.Movies.deleteFirst.mockResolvedValue(movie)

    const result = await deleteMovie({ loggedUserId: movie.userId, movieId: movie.id })

    expect(prismaMock.Movies.deleteFirst).toHaveBeenCalledWith({
      where: { id: movie.id, userId: movie.userId }
    })
    expect(result).toBe(true)
  })

  it('rejects with a 404 HttpError when the movie is missing or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [movie] = movieMocks
    prismaMock.Movies.deleteFirst.mockResolvedValue(null)

    await expect(deleteMovie({ loggedUserId: 'someone-else', movieId: movie.id })).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [movie] = movieMocks
    prismaMock.Movies.deleteFirst.mockRejectedValue(new Error('connection refused'))

    await expect(deleteMovie({ loggedUserId: movie.userId, movieId: movie.id })).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('write error mapping', () => {
  const { userId, ...movieForm } = movieMocks[0]
  const input = { ...movieForm, countries: countryMocks[0].id, genres: '', loggedUserId: userId }

  it.each([
    ['createMovie', () => createMovie(input), prismaMock.Movies.create],
    ['updateMovie', () => updateMovie(input), prismaMock.Movies.updateFirst]
  ])('%s maps a foreign key violation (23503) to 400', async (_name, call, write) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    write.mockRejectedValue({ sqlState: '23503' })

    await expect(call()).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, MOVIE_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })

  it('updateMovie returns a 404 when the movie is missing or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Movies.updateFirst.mockResolvedValue(null)

    await expect(updateMovie(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('dedupes repeated country ids before building the nested create', async () => {
    const [movie] = movieMocks
    const id = countryMocks[0].id
    prismaMock.Movies.create.mockResolvedValue({ ...movie, countries: [], genres: [] })

    await createMovie({ ...input, countries: `${id},${id}` })

    expect(prismaMock.Movies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ countries: [{ create: [{ countryId: id }] }] })
      })
    )
  })
})
