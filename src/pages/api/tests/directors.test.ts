import type { APIContext } from 'astro'

import { createDirector, getDirectorsList } from '@api/directors'
import { HttpError } from '@ts-types/api'
import { HTTP_STATUS } from '@ts/constants'
import { directorMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET, POST } from '../directors'

vi.mock('@api/directors', () => ({
  createDirector: vi.fn<typeof createDirector>(),
  getDirectorsList: vi.fn<typeof getDirectorsList>()
}))
vi.mock('uuid', () => ({ v6: () => 'fixed-test-id' }))

const mockedCreateDirector = vi.mocked(createDirector)
const mockedGetDirectorsList = vi.mocked(getDirectorsList)

beforeEach(() => {
  vi.clearAllMocks()
})

const [director] = directorMocks
const loggedUserId = director.userId

const buildContext = (overrides: Record<string, string> = {}): APIContext => {
  const formData = new FormData()
  const fields = {
    bornDate: director.bornDate.toISOString(),
    countries: 'country-1,country-2',
    deadDate: 'null',
    genderId: director.genderId,
    lastName: director.lastName,
    name: director.name,
    ...overrides
  }

  Object.entries(fields).forEach(([key, value]) => formData.append(key, value))

  return {
    locals: { loggedUserId },
    request: new Request('http://localhost/api/directors', { body: formData, method: 'POST' })
  } as unknown as APIContext
}

describe('GET', () => {
  it("returns 200 with the logged user's directors", async () => {
    mockedGetDirectorsList.mockResolvedValue(directorMocks)

    const response = await GET({ locals: { loggedUserId } } as unknown as APIContext)

    expect(mockedGetDirectorsList).toHaveBeenCalledWith(loggedUserId)
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: JSON.parse(JSON.stringify(directorMocks)) })
  })

  it('propagates the status and message carried by an HttpError', async () => {
    mockedGetDirectorsList.mockRejectedValue(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'list failed')
    )

    const response = await GET({ locals: { loggedUserId } } as unknown as APIContext)

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: 'list failed' })
  })
})

describe('POST', () => {
  it('generates an id, converts the dates and creates the director for the logged user', async () => {
    mockedCreateDirector.mockResolvedValue(director)

    const response = await POST(buildContext())

    expect(mockedCreateDirector).toHaveBeenCalledWith({
      bornDate: director.bornDate,
      countries: 'country-1,country-2',
      deadDate: null,
      genderId: director.genderId,
      id: 'fixed-test-id',
      lastName: director.lastName,
      loggedUserId,
      name: director.name
    })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: JSON.parse(JSON.stringify(director)) })
  })

  it('converts a provided deadDate to an ISO date', async () => {
    mockedCreateDirector.mockResolvedValue(director)
    const deadDate = '2020-01-01T00:00:00.000Z'

    await POST(buildContext({ deadDate }))

    expect(mockedCreateDirector).toHaveBeenCalledWith(
      expect.objectContaining({ deadDate: new Date(deadDate) })
    )
  })

  it.each([
    ['has a too short name', { name: 'a' }],
    ['tries to set the owner via userId', { userId: 'another-user-id' }]
  ])('returns 400 and never creates when the payload %s', async (_case, fields) => {
    const response = await POST(buildContext(fields as Record<string, string>))

    expect(mockedCreateDirector).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('propagates the status and message carried by an HttpError when createDirector rejects', async () => {
    mockedCreateDirector.mockRejectedValue(new HttpError(HTTP_STATUS.BAD_REQUEST, 'create failed'))

    const response = await POST(buildContext())

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({ message: 'create failed' })
  })
})
