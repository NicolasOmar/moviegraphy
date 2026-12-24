import type { APIContext } from 'astro'

import { getDirectorWithCountries } from '@api/directors'
import { HttpError } from '@ts-types/api'
import { DIRECTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { countryMocks, directorMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET } from '../../directors/[id]'

vi.mock('@api/directors', () => ({
  getDirectorWithCountries: vi.fn<typeof getDirectorWithCountries>()
}))

const mockedGetDirectorWithCountries = vi.mocked(getDirectorWithCountries)

const loggedUserId = directorMocks[0].userId

beforeEach(() => {
  vi.clearAllMocks()
})

const buildContext = (id: string): APIContext =>
  ({ locals: { loggedUserId }, params: { id } }) as unknown as APIContext

describe('GET', () => {
  it('forwards the route id and the logged user id to getDirectorWithCountries, returning 200 with the director', async () => {
    const [director] = directorMocks
    const directorWithCountries = { ...director, countries: [countryMocks[0]] }
    mockedGetDirectorWithCountries.mockResolvedValue(directorWithCountries)

    const response = await GET(buildContext(director.id))

    expect(mockedGetDirectorWithCountries).toHaveBeenCalledWith({
      directorId: director.id,
      loggedUserId
    })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({
      message: JSON.parse(JSON.stringify(directorWithCountries))
    })
  })

  it('propagates the status and message carried by an HttpError when getDirectorWithCountries rejects', async () => {
    mockedGetDirectorWithCountries.mockRejectedValue(
      new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )

    const response = await GET(buildContext('missing-id'))

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await response.json()).toEqual({ message: DIRECTOR_ERROR_MESSAGES.NOT_FOUND })
  })
})
