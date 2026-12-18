import type { APIContext } from 'astro'

import { createActor, deleteActor, updateActor } from '@api/actors'
import { HttpError } from '@ts-types/api'
import { HTTP_STATUS } from '@ts/constants'
import { actorMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DELETE, PATCH, POST } from '../actors'

vi.mock('@api/actors', () => ({
  createActor: vi.fn<typeof createActor>(),
  deleteActor: vi.fn<typeof deleteActor>(),
  updateActor: vi.fn<typeof updateActor>()
}))
vi.mock('uuid', () => ({ v6: () => 'fixed-test-id' }))

const mockedCreateActor = vi.mocked(createActor)
const mockedDeleteActor = vi.mocked(deleteActor)
const mockedUpdateActor = vi.mocked(updateActor)

beforeEach(() => {
  vi.clearAllMocks()
})

const loggedUserId = actorMocks[0].userId

const buildContext = (formData: FormData): APIContext =>
  ({
    locals: { loggedUserId },
    request: new Request('http://localhost/api/actors', { body: formData, method: 'POST' })
  }) as unknown as APIContext

const buildValidFormData = (overrides: Record<string, string> = {}): FormData => {
  const [actor] = actorMocks
  const formData = new FormData()
  const fields = {
    bornDate: actor.bornDate.toISOString(),
    countries: 'country-1,country-2',
    deadDate: '',
    genderId: actor.genderId,
    lastName: actor.lastName,
    name: actor.name,
    ...overrides
  }

  Object.entries(fields).forEach(([key, value]) => formData.append(key, value))

  return formData
}

describe('POST', () => {
  it('parses form data, generates an id, converts bornDate to an ISO date, and returns 200', async () => {
    const [actor] = actorMocks
    mockedCreateActor.mockResolvedValue(actor)

    const response = await POST(buildContext(buildValidFormData()))

    expect(mockedCreateActor).toHaveBeenCalledWith({
      bornDate: new Date(actor.bornDate.toISOString()),
      countries: 'country-1,country-2',
      deadDate: null,
      genderId: actor.genderId,
      id: 'fixed-test-id',
      lastName: actor.lastName,
      loggedUserId,
      name: actor.name
    })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: JSON.parse(JSON.stringify(actor)) })
  })

  it('converts a provided deadDate to an ISO date instead of null', async () => {
    const [actor] = actorMocks
    mockedCreateActor.mockResolvedValue(actor)
    const deadDate = '2020-01-01T00:00:00.000Z'

    await POST(buildContext(buildValidFormData({ deadDate })))

    expect(mockedCreateActor).toHaveBeenCalledWith(
      expect.objectContaining({ deadDate: new Date(deadDate) })
    )
  })

  it('returns 400 with the joined Zod issue messages when the payload fails schema validation', async () => {
    const response = await POST(buildContext(buildValidFormData({ name: 'a' })))

    expect(mockedCreateActor).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({
      message: ['Too small: expected string to have >=2 characters']
    })
  })

  it('propagates the status and message carried by an HttpError when createActor rejects', async () => {
    mockedCreateActor.mockRejectedValue(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'create failed')
    )

    const response = await POST(buildContext(buildValidFormData()))

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: 'create failed' })
  })
})

describe('PATCH', () => {
  const buildPatchContext = (formData: FormData): APIContext =>
    ({
      locals: { loggedUserId },
      request: new Request('http://localhost/api/actors', { body: formData, method: 'PATCH' })
    }) as unknown as APIContext

  const buildPatchFormData = (overrides: Record<string, string> = {}): FormData => {
    const formData = buildValidFormData(overrides)
    if (!formData.has('id') || overrides.id !== undefined) {
      formData.set('id', overrides.id ?? actorMocks[0].id)
    }
    return formData
  }

  it('parses form data, keeps the provided id, converts dates and returns 200', async () => {
    const [actor] = actorMocks
    mockedUpdateActor.mockResolvedValue(actor)

    const response = await PATCH(buildPatchContext(buildPatchFormData()))

    expect(mockedUpdateActor).toHaveBeenCalledWith({
      bornDate: new Date(actor.bornDate.toISOString()),
      countries: 'country-1,country-2',
      deadDate: null,
      genderId: actor.genderId,
      id: actor.id,
      lastName: actor.lastName,
      loggedUserId,
      name: actor.name
    })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: JSON.parse(JSON.stringify(actor)) })
  })

  it('converts a provided deadDate to an ISO date instead of null', async () => {
    mockedUpdateActor.mockResolvedValue(actorMocks[0])
    const deadDate = '2020-01-01T00:00:00.000Z'

    await PATCH(buildPatchContext(buildPatchFormData({ deadDate })))

    expect(mockedUpdateActor).toHaveBeenCalledWith(
      expect.objectContaining({ deadDate: new Date(deadDate) })
    )
  })

  it('returns 400 with the Zod issue messages when the payload is invalid', async () => {
    const response = await PATCH(buildPatchContext(buildPatchFormData({ id: 'not-a-uuid' })))

    expect(mockedUpdateActor).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(await response.json()).toEqual({ message: ['Invalid UUID'] })
  })

  it('returns 400 when the id is missing', async () => {
    const response = await PATCH(buildPatchContext(buildValidFormData()))

    expect(mockedUpdateActor).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('returns 400 and never updates when the payload tries to reassign the owner via userId', async () => {
    const response = await PATCH(
      buildPatchContext(buildPatchFormData({ userId: 'another-user-id' }))
    )

    expect(mockedUpdateActor).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('propagates the status and message carried by an HttpError when updateActor rejects', async () => {
    mockedUpdateActor.mockRejectedValue(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'update failed')
    )

    const response = await PATCH(buildPatchContext(buildPatchFormData()))

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: 'update failed' })
  })
})

describe('DELETE', () => {
  const buildDeleteContext = (fields: Record<string, string>): APIContext => {
    const formData = new FormData()
    Object.entries(fields).forEach(([key, value]) => formData.append(key, value))

    return {
      locals: { loggedUserId },
      request: new Request('http://localhost/api/actors', { body: formData, method: 'DELETE' })
    } as unknown as APIContext
  }

  it('forwards the actor id with the logged user id and returns 200', async () => {
    mockedDeleteActor.mockResolvedValue(true)

    const response = await DELETE(buildDeleteContext({ id: actorMocks[0].id }))

    expect(mockedDeleteActor).toHaveBeenCalledWith({ actorId: actorMocks[0].id, loggedUserId })
    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: true })
  })

  it.each([
    ['is not a uuid', { id: 'not-a-uuid' }],
    ['carries extra fields', { id: actorMocks[0].id, userId: 'another-user-id' }]
  ])('returns 400 and never deletes when the payload %s', async (_case, fields) => {
    const response = await DELETE(buildDeleteContext(fields))

    expect(mockedDeleteActor).not.toHaveBeenCalled()
    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })

  it('propagates the status and message carried by an HttpError when deleteActor rejects', async () => {
    mockedDeleteActor.mockRejectedValue(new HttpError(HTTP_STATUS.NOT_FOUND, 'Actor not found'))

    const response = await DELETE(buildDeleteContext({ id: actorMocks[0].id }))

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await response.json()).toEqual({ message: 'Actor not found' })
  })
})
