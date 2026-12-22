import type { APIContext } from 'astro'

import { createMovie, deleteMovie, updateMovie } from '@api/movies'
import { HttpError } from '@ts-types/api'
import { HTTP_STATUS } from '@ts/constants'
import { countryMocks, movieMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DELETE, PATCH, POST } from '../movies'

vi.mock('@api/movies', () => ({
  createMovie: vi.fn<typeof createMovie>(),
  deleteMovie: vi.fn<typeof deleteMovie>(),
  updateMovie: vi.fn<typeof updateMovie>()
}))

vi.mock('uuid', () => ({ v6: () => 'fixed-test-id' }))

const mockedCreateMovie = vi.mocked(createMovie)
const mockedUpdateMovie = vi.mocked(updateMovie)
const mockedDeleteMovie = vi.mocked(deleteMovie)

beforeEach(() => {
  vi.clearAllMocks()
})

const loggedUserId = movieMocks[0].userId

const buildContext = (formData: FormData, method: string): APIContext =>
  ({
    locals: { loggedUserId },
    request: new Request('http://localhost/api/movie', { body: formData, method })
  }) as unknown as APIContext

describe('POST', () => {
  it('parses form data, generates an id, coerces releaseYear to a number, and returns 200', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('name', movie.name)
    formData.append('description', movie.description ?? '')
    formData.append('countries', countryMocks[0].id)
    formData.append('releaseYear', String(movie.releaseYear))

    mockedCreateMovie.mockResolvedValue({ ...movie, countries: [countryMocks[0]] })

    const response = await POST(buildContext(formData, 'POST'))

    expect(mockedCreateMovie).toHaveBeenCalledWith({
      countries: countryMocks[0].id,
      description: movie.description,
      id: 'fixed-test-id',
      loggedUserId,
      name: movie.name,
      releaseYear: movie.releaseYear
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ message: { ...movie, countries: [countryMocks[0]] } })
  })

  it.each(['null', 'undefined'])(
    'accepts a missing description sent as the string %s (parsed to null) and returns 200',
    async description => {
      const [movie] = movieMocks
      const formData = new FormData()
      formData.append('name', movie.name)
      formData.append('description', description)
      formData.append('countries', countryMocks[0].id)
      formData.append('releaseYear', String(movie.releaseYear))
      mockedCreateMovie.mockResolvedValue({ ...movie, countries: [countryMocks[0]] })

      const response = await POST(buildContext(formData, 'POST'))

      expect(response.status).toBe(200)
      expect(mockedCreateMovie).toHaveBeenCalledWith(expect.objectContaining({ description: null }))
    }
  )

  it('returns 400 with the joined Zod issue messages when the payload fails schema validation', async () => {
    const formData = new FormData()
    formData.append('name', 'The Matrix')
    formData.append('description', '')
    formData.append('countries', countryMocks[0].id)
    formData.append('releaseYear', '100')

    const response = await POST(buildContext(formData, 'POST'))

    expect(mockedCreateMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({
      message: ['Too small: expected number to be >=1850']
    })
  })

  it.each([
    ['is empty', ''],
    ['is only commas', ',']
  ])('returns 400 with the required-country message when countries %s', async (_label, value) => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('name', movie.name)
    formData.append('releaseYear', String(movie.releaseYear))
    formData.append('countries', value)

    const response = await POST(buildContext(formData, 'POST'))

    expect(mockedCreateMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({ message: ['At least one country is required'] })
  })

  it('returns 400 when countries is missing', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('name', movie.name)
    formData.append('releaseYear', String(movie.releaseYear))

    const response = await POST(buildContext(formData, 'POST'))

    expect(mockedCreateMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(JSON.stringify(await response.json())).toMatch(/expected string/i)
  })

  it('returns 400 when the legacy countryMade field is sent', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('name', movie.name)
    formData.append('releaseYear', String(movie.releaseYear))
    formData.append('countries', countryMocks[0].id)
    formData.append('countryMade', 'USA')

    const response = await POST(buildContext(formData, 'POST'))

    expect(mockedCreateMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('propagates the status and message carried by an HttpError when createMovie rejects', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('name', movie.name)
    formData.append('description', movie.description ?? '')
    formData.append('countries', countryMocks[0].id)
    formData.append('releaseYear', String(movie.releaseYear))
    mockedCreateMovie.mockRejectedValue(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'create failed')
    )

    const response = await POST(buildContext(formData, 'POST'))

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: 'create failed' })
  })
})

describe('PATCH', () => {
  it('parses form data and coerces releaseYear to a number before forwarding to updateMovie', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('id', movie.id)
    formData.append('name', movie.name)
    formData.append('description', movie.description ?? '')
    formData.append('countries', countryMocks[0].id)
    formData.append('releaseYear', String(movie.releaseYear))

    const response = await PATCH(buildContext(formData, 'PATCH'))

    expect(mockedUpdateMovie).toHaveBeenCalledWith({
      countries: countryMocks[0].id,
      description: movie.description,
      id: movie.id,
      loggedUserId,
      name: movie.name,
      releaseYear: movie.releaseYear
    })
    expect(response.status).toBe(200)
  })

  it('returns 400 with the joined Zod issue messages when the payload fails schema validation', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('id', movie.id)
    formData.append('name', movie.name)
    formData.append('description', movie.description ?? '')
    formData.append('countries', countryMocks[0].id)
    formData.append('releaseYear', '100')

    const response = await PATCH(buildContext(formData, 'PATCH'))

    expect(mockedUpdateMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({
      message: ['Too small: expected number to be >=1850']
    })
  })

  it('returns 400 with the required-country message when countries only contains commas', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('id', movie.id)
    formData.append('name', movie.name)
    formData.append('releaseYear', String(movie.releaseYear))
    formData.append('countries', ',')

    const response = await PATCH(buildContext(formData, 'PATCH'))

    expect(mockedUpdateMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({ message: ['At least one country is required'] })
  })

  it('propagates the status and message carried by an HttpError when updateMovie rejects', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('id', movie.id)
    formData.append('name', movie.name)
    formData.append('description', movie.description ?? '')
    formData.append('countries', countryMocks[0].id)
    formData.append('releaseYear', String(movie.releaseYear))
    mockedUpdateMovie.mockRejectedValue(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'update failed')
    )

    const response = await PATCH(buildContext(formData, 'PATCH'))

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: 'update failed' })
  })
})

describe('DELETE', () => {
  it('parses just the id and forwards it to deleteMovie, returning 200', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('id', movie.id)

    const response = await DELETE(buildContext(formData, 'DELETE'))

    expect(mockedDeleteMovie).toHaveBeenCalledWith({ loggedUserId, movieId: movie.id })
    expect(response.status).toBe(200)
  })

  it.each([
    ['is not a uuid', 'abc'],
    ['is empty', '']
  ])('returns 400 and never deletes when the id %s', async (_label, id) => {
    const formData = new FormData()
    formData.append('id', id)

    const response = await DELETE(buildContext(formData, 'DELETE'))

    expect(mockedDeleteMovie).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(Array.isArray((await response.json()).message)).toBe(true)
  })

  it('propagates the status and message carried by an HttpError when deleteMovie rejects', async () => {
    const [movie] = movieMocks
    const formData = new FormData()
    formData.append('id', movie.id)
    mockedDeleteMovie.mockRejectedValue(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'delete failed')
    )

    const response = await DELETE(buildContext(formData, 'DELETE'))

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: 'delete failed' })
  })
})
