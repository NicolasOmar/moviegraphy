import type { APIContext } from 'astro'

import { createDirector, deleteDirector, updateDirector } from '@api/directors'
import { HttpError } from '@ts-types/api'
import { HTTP_STATUS } from '@ts/constants'
import { directorMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DELETE, PATCH, POST } from '../directors'

vi.mock('@api/directors', () => ({
  createDirector: vi.fn<typeof createDirector>(),
  deleteDirector: vi.fn<typeof deleteDirector>(),
  updateDirector: vi.fn<typeof updateDirector>()
}))
vi.mock('uuid', () => ({ v6: () => 'fixed-test-id' }))

const mockedCreateDirector = vi.mocked(createDirector)
const mockedDeleteDirector = vi.mocked(deleteDirector)
const mockedUpdateDirector = vi.mocked(updateDirector)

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

describe('PATCH', () => {
  const buildPatchContext = (overrides: Record<string, string> = {}) =>
    buildContext({ id: director.id, ...overrides })

  it('keeps the provided id, converts the dates and updates the director of the logged user', async () => {
    mockedUpdateDirector.mockResolvedValue(director)

    const response = await PATCH(buildPatchContext())

    expect(mockedUpdateDirector).toHaveBeenCalledWith({
      bornDate: director.bornDate,
      countries: 'country-1,country-2',
      deadDate: null,
      genderId: director.genderId,
      id: director.id,
      lastName: director.lastName,
      loggedUserId,
      name: director.name
    })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: JSON.parse(JSON.stringify(director)) })
  })

  it('converts a provided deadDate to an ISO date', async () => {
    mockedUpdateDirector.mockResolvedValue(director)
    const deadDate = '2020-01-01T00:00:00.000Z'

    await PATCH(buildPatchContext({ deadDate }))

    expect(mockedUpdateDirector).toHaveBeenCalledWith(
      expect.objectContaining({ deadDate: new Date(deadDate) })
    )
  })

  it('returns 400 with the Zod issue messages when the id is not a uuid', async () => {
    const response = await PATCH(buildPatchContext({ id: 'not-a-uuid' }))

    expect(mockedUpdateDirector).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({ message: ['Invalid UUID'] })
  })

  it('returns 400 when the id is missing', async () => {
    const response = await PATCH(buildContext())

    expect(mockedUpdateDirector).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('returns 400 and never updates when the payload tries to reassign the owner via userId', async () => {
    const response = await PATCH(buildPatchContext({ userId: 'another-user-id' }))

    expect(mockedUpdateDirector).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('propagates the status and message carried by an HttpError when updateDirector rejects', async () => {
    mockedUpdateDirector.mockRejectedValue(
      new HttpError(HTTP_STATUS.NOT_FOUND, 'Director not found')
    )

    const response = await PATCH(buildPatchContext())

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await response.json()).toEqual({ message: 'Director not found' })
  })
})

describe('DELETE', () => {
  const buildDeleteContext = (fields: Record<string, string>): APIContext => {
    const formData = new FormData()
    Object.entries(fields).forEach(([key, value]) => formData.append(key, value))

    return {
      locals: { loggedUserId },
      request: new Request('http://localhost/api/directors', { body: formData, method: 'DELETE' })
    } as unknown as APIContext
  }

  it('forwards the director id with the logged user id and returns 200', async () => {
    mockedDeleteDirector.mockResolvedValue(true)

    const response = await DELETE(buildDeleteContext({ id: director.id }))

    expect(mockedDeleteDirector).toHaveBeenCalledWith({ directorId: director.id, loggedUserId })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: true })
  })

  it.each([
    ['is not a uuid', { id: 'not-a-uuid' }],
    ['carries extra fields', { id: director.id, userId: 'another-user-id' }]
  ])('returns 400 and never deletes when the payload %s', async (_case, fields) => {
    const response = await DELETE(buildDeleteContext(fields))

    expect(mockedDeleteDirector).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('propagates the status and message carried by an HttpError when deleteDirector rejects', async () => {
    mockedDeleteDirector.mockRejectedValue(
      new HttpError(HTTP_STATUS.NOT_FOUND, 'Director not found')
    )

    const response = await DELETE(buildDeleteContext({ id: director.id }))

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await response.json()).toEqual({ message: 'Director not found' })
  })
})
