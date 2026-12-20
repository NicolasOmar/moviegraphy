import type { APIContext } from 'astro'

import { getMovieWithRelations } from '@api/movies'
import { HttpError } from '@ts-types/api'
import { HTTP_STATUS, MOVIE_ERROR_MESSAGES } from '@ts/constants'
import { countryMocks, genreMocks, movieMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET } from '../../movies/[id]'

vi.mock('@api/movies', () => ({
  getMovieWithRelations: vi.fn<typeof getMovieWithRelations>()
}))

const mockedGetMovieWithRelations = vi.mocked(getMovieWithRelations)

const loggedUserId = movieMocks[0].userId

beforeEach(() => {
  vi.clearAllMocks()
})

const buildContext = (id: string): APIContext =>
  ({ locals: { loggedUserId }, params: { id } }) as unknown as APIContext

describe('GET', () => {
  it('forwards the route id and the logged user id to getMovieWithRelations, returning 200 with the resolved movie', async () => {
    const [movie] = movieMocks
    const movieWithRelations = { ...movie, countries: [countryMocks[0]], genres: [genreMocks[0]] }
    mockedGetMovieWithRelations.mockResolvedValue(movieWithRelations)

    const response = await GET(buildContext(movie.id))

    expect(mockedGetMovieWithRelations).toHaveBeenCalledWith({ loggedUserId, movieId: movie.id })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: movieWithRelations })
  })

  it('propagates the status and message carried by an HttpError when getMovieWithRelations rejects', async () => {
    mockedGetMovieWithRelations.mockRejectedValue(
      new HttpError(HTTP_STATUS.NOT_FOUND, MOVIE_ERROR_MESSAGES.NOT_FOUND)
    )

    const response = await GET(buildContext('missing-id'))

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await response.json()).toEqual({ message: MOVIE_ERROR_MESSAGES.NOT_FOUND })
  })
})
