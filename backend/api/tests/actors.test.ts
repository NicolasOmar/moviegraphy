import { HttpError } from '@ts-types/api'
import { ACTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { actorMocks, countryMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createActor,
  deleteActor,
  getActorsList,
  getActorWithCountries,
  updateActor
} from '../actors'
import { prismaMock, resetPrismaMock } from '../mocks/prisma'

vi.mock('../../prisma', () => import('../mocks/prisma'))

beforeEach(() => {
  resetPrismaMock()
})

describe('createActor', () => {
  it('creates an actor for the logged user, splitting the countries string into related records', async () => {
    const [actor] = actorMocks
    const [country] = countryMocks
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.create.mockResolvedValue({
      ...actor,
      countries: [{ actorId: actor.id, country, countryId: country.id }]
    })

    const result = await createActor({
      bornDate: actor.bornDate,
      countries: 'country-1,country-2',
      deadDate: actor.deadDate,
      genderId: actor.genderId,
      id: actor.id,
      lastName: actor.lastName,
      loggedUserId: actor.userId,
      name: actor.name
    })

    expect(prismaMock.Actors.first).toHaveBeenCalledWith({
      where: {
        lastName: actor.lastName,
        name: actor.name,
        userId: actor.userId
      }
    })
    expect(prismaMock.Actors.create).toHaveBeenCalledWith({
      data: {
        bornDate: actor.bornDate,
        countries: [{ create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] }],
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        id: actor.id,
        lastName: actor.lastName,
        name: actor.name,
        userId: actor.userId
      },
      include: { countries: { include: { country: true } } }
    })
    expect(result).toEqual({ ...actor, countries: [country] })
  })

  it("is not blocked by another user's actor with the same name/lastName", async () => {
    const [actor, otherActor] = actorMocks
    const otherUsersActor = { ...actor, id: 'other-id', userId: otherActor.userId }
    prismaMock.Actors.first.mockImplementation(({ where }: { where: { userId: string } }) =>
      Promise.resolve(where.userId === otherUsersActor.userId ? otherUsersActor : null)
    )
    prismaMock.Actors.create.mockResolvedValue({
      ...actor,
      countries: []
    })

    await expect(
      createActor({
        bornDate: actor.bornDate,
        countries: '',
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        id: actor.id,
        lastName: actor.lastName,
        loggedUserId: actor.userId,
        name: actor.name
      })
    ).resolves.toEqual({ ...actor, countries: [] })
    expect(prismaMock.Actors.create).toHaveBeenCalled()
  })

  it('creates an actor with no related countries when countries is empty', async () => {
    const [actor] = actorMocks
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.create.mockResolvedValue({
      ...actor,
      countries: []
    })

    await createActor({
      bornDate: actor.bornDate,
      countries: '',
      deadDate: actor.deadDate,
      genderId: actor.genderId,
      id: actor.id,
      lastName: actor.lastName,
      loggedUserId: actor.userId,
      name: actor.name
    })

    expect(prismaMock.Actors.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ countries: [] }) })
    )
  })

  it('rejects with a 409 HttpError and never creates when the name/lastName combination is already taken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [actor] = actorMocks
    prismaMock.Actors.first.mockResolvedValue(actor)

    await expect(
      createActor({
        bornDate: actor.bornDate,
        countries: '',
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        id: actor.id,
        lastName: actor.lastName,
        loggedUserId: actor.userId,
        name: actor.name
      })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.CONFLICT, 'Name already used'))
    expect(prismaMock.Actors.create).not.toHaveBeenCalled()
  })

  it('wraps a rejection from actors.create into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [actor] = actorMocks
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.create.mockRejectedValue(new Error('unique constraint failed'))

    await expect(
      createActor({
        bornDate: actor.bornDate,
        countries: '',
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        id: actor.id,
        lastName: actor.lastName,
        loggedUserId: actor.userId,
        name: actor.name
      })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'unique constraint failed'))
  })

  it('wraps a non-Error rejection from actors.first into a 500 HttpError with the stringified value', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [actor] = actorMocks
    prismaMock.Actors.first.mockRejectedValue('connection refused')

    await expect(
      createActor({
        bornDate: actor.bornDate,
        countries: '',
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        id: actor.id,
        lastName: actor.lastName,
        loggedUserId: actor.userId,
        name: actor.name
      })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused'))
  })
})

describe('getActorsList', () => {
  it('returns only the actors owned by the logged user', async () => {
    const [country] = countryMocks
    prismaMock.Actors.all.mockResolvedValue(
      actorMocks.map(actor => ({
        ...actor,
        countries: [{ actorId: actor.id, country, countryId: country.id }]
      })) as never
    )

    const result = await getActorsList(actorMocks[0].userId)

    expect(prismaMock.Actors.all).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { userId: actorMocks[0].userId }
    })
    expect(result).toEqual(actorMocks.map(actor => ({ ...actor, countries: [country] })))
  })

  it('wraps a rejection from actors.findMany into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.all.mockRejectedValue(new Error('connection lost'))

    await expect(getActorsList(actorMocks[0].userId)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection lost')
    )
  })
})

describe('getActorWithCountries', () => {
  it('returns the actor flattening its countries and scopes the query to the logged user', async () => {
    const [actor] = actorMocks
    const [country] = countryMocks
    prismaMock.Actors.first.mockResolvedValue({
      ...actor,
      countries: [{ actorId: actor.id, country, countryId: country.id }]
    })

    const result = await getActorWithCountries({ actorId: actor.id, loggedUserId: actor.userId })

    expect(prismaMock.Actors.first).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { id: actor.id, userId: actor.userId }
    })
    expect(result).toEqual({ ...actor, countries: [country] })
  })

  it('rejects with a 404 HttpError when the actor does not exist or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockResolvedValue(null)

    await expect(
      getActorWithCountries({ actorId: 'missing', loggedUserId: actorMocks[0].userId })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND))
  })

  it('wraps a prisma rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockRejectedValue(new Error('db down'))

    await expect(
      getActorWithCountries({ actorId: 'x', loggedUserId: actorMocks[0].userId })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down'))
  })
})

describe('updateActor', () => {
  const [actor] = actorMocks
  const buildInput = (overrides = {}) => ({
    bornDate: actor.bornDate,
    countries: 'country-1,country-2',
    deadDate: actor.deadDate,
    genderId: actor.genderId,
    id: actor.id,
    lastName: actor.lastName,
    loggedUserId: actor.userId,
    name: actor.name,
    ...overrides
  })

  it('replaces countries and updates the actor in a single write scoped to the owner', async () => {
    prismaMock.Actors.first.mockResolvedValue(null)
    const [country] = countryMocks
    const updated = {
      ...actor,
      countries: [{ actorId: actor.id, country, countryId: country.id }]
    }
    prismaMock.Actors.updateFirst.mockResolvedValue(updated)

    const result = await updateActor(buildInput())

    expect(prismaMock.Actors.updateFirst).toHaveBeenCalledWith({
      data: {
        bornDate: actor.bornDate,
        countries: [
          { deleteAll: { actorId: actor.id } },
          { create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] }
        ],
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        lastName: actor.lastName,
        name: actor.name
      },
      include: { countries: { include: { country: true } } },
      where: { id: actor.id, userId: actor.userId }
    })
    expect(result).toEqual({ ...actor, countries: [country] })
  })

  it('allows keeping the actor own name/lastName combination', async () => {
    prismaMock.Actors.first.mockResolvedValue(actor)
    prismaMock.Actors.updateFirst.mockResolvedValue({
      ...actor,
      countries: []
    })

    await expect(updateActor(buildInput({ countries: '' }))).resolves.toEqual({
      ...actor,
      countries: []
    })
    expect(prismaMock.Actors.first).toHaveBeenCalledWith({
      where: {
        lastName: actor.lastName,
        name: actor.name,
        userId: actor.userId
      }
    })
    expect(prismaMock.Actors.updateFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ countries: [{ deleteAll: { actorId: actor.id } }] })
      })
    )
  })

  it('rejects with a 409 HttpError and never writes when another actor uses the name/lastName', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockResolvedValue(actorMocks[1])

    await expect(updateActor(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.CONFLICT, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    )
    expect(prismaMock.Actors.updateFirst).not.toHaveBeenCalled()
  })

  it('wraps a rejection from actors.updateFirst into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.updateFirst.mockRejectedValue(new Error('record not found'))

    await expect(updateActor(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'record not found')
    )
  })

  it('returns a 404 when the actor is missing or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.updateFirst.mockResolvedValue(null)

    await expect(updateActor(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })
})

describe('actor write 23503 mapping', () => {
  const [actor] = actorMocks
  const input = {
    bornDate: actor.bornDate,
    countries: 'unknown-country',
    deadDate: actor.deadDate,
    genderId: actor.genderId,
    id: actor.id,
    lastName: actor.lastName,
    loggedUserId: actor.userId,
    name: actor.name
  }

  it('createActor returns a 400 when a country id does not exist', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.create.mockRejectedValue({ sqlState: '23503' })

    await expect(createActor(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, ACTOR_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })

  it('updateActor returns a 400 when a country id does not exist', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.updateFirst.mockRejectedValue({ sqlState: '23503' })

    await expect(updateActor(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, ACTOR_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })
})

describe('actor write 23505 mapping', () => {
  const [actor] = actorMocks
  const input = {
    bornDate: actor.bornDate,
    countries: '',
    deadDate: actor.deadDate,
    genderId: actor.genderId,
    id: actor.id,
    lastName: actor.lastName,
    loggedUserId: actor.userId,
    name: actor.name
  }
  const nameUsedError = new HttpError(HTTP_STATUS.CONFLICT, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)

  it('createActor returns the duplicated name error', async () => {
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.create.mockRejectedValue({ sqlState: '23505' })

    await expect(createActor(input)).rejects.toEqual(nameUsedError)
  })

  it('updateActor returns the duplicated name error', async () => {
    prismaMock.Actors.first.mockResolvedValue(null)
    prismaMock.Actors.updateFirst.mockRejectedValue({ sqlState: '23505' })

    await expect(updateActor(input)).rejects.toEqual(nameUsedError)
  })
})

describe('deleteActor', () => {
  const [actor] = actorMocks
  const deleteInput = { actorId: actor.id, loggedUserId: actor.userId }

  it('deletes the actor scoped to its owner and resolves true', async () => {
    prismaMock.Actors.deleteFirst.mockResolvedValue(actor)

    await expect(deleteActor(deleteInput)).resolves.toBe(true)
    expect(prismaMock.Actors.deleteFirst).toHaveBeenCalledWith({
      where: { id: actor.id, userId: actor.userId }
    })
  })

  it('returns a 404 when the actor is missing or belongs to another user', async () => {
    prismaMock.Actors.deleteFirst.mockResolvedValue(null)

    await expect(deleteActor(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Actors.deleteFirst.mockRejectedValue(new Error('db down'))

    await expect(deleteActor(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})
