import type { APIContext } from 'astro'

import { getActorWithCountries } from '@api/actors'
import { HttpError } from '@ts-types/api'
import { ACTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { actorMocks, countryMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET } from '../../actors/[id]'

vi.mock('@api/actors', () => ({
  getActorWithCountries: vi.fn<typeof getActorWithCountries>()
}))

const mockedGetActorWithCountries = vi.mocked(getActorWithCountries)

const loggedUserId = actorMocks[0].userId

beforeEach(() => {
  vi.clearAllMocks()
})

const buildContext = (id: string): APIContext =>
  ({ locals: { loggedUserId }, params: { id } }) as unknown as APIContext

describe('GET', () => {
  it('forwards the route id and the logged user id to getActorWithCountries, returning 200 with the actor', async () => {
    const [actor] = actorMocks
    const actorWithCountries = { ...actor, countries: [countryMocks[0]] }
    mockedGetActorWithCountries.mockResolvedValue(actorWithCountries)

    const response = await GET(buildContext(actor.id))

    expect(mockedGetActorWithCountries).toHaveBeenCalledWith({ actorId: actor.id, loggedUserId })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({
      message: JSON.parse(JSON.stringify(actorWithCountries))
    })
  })

  it('propagates the status and message carried by an HttpError when getActorWithCountries rejects', async () => {
    mockedGetActorWithCountries.mockRejectedValue(
      new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    )

    const response = await GET(buildContext('missing-id'))

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await response.json()).toEqual({ message: ACTOR_ERROR_MESSAGES.NOT_FOUND })
  })
})
