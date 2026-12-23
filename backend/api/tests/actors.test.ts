import { HttpError } from '@ts-types/api'
import { ACTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { actorMocks, countryMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockReset } from 'vitest-mock-extended'

import prisma from '../../prisma'
import {
  createActor,
  deleteActor,
  getActorsList,
  getActorWithCountries,
  updateActor
} from '../actors'

vi.mock('../../prisma', () => import('../mocks/prisma'))

const mockedPrisma = vi.mocked(prisma, { deep: true })

beforeEach(() => {
  mockReset(mockedPrisma)
})

describe('createActor', () => {
  it('creates an actor for the logged user, splitting the countries string into related records', async () => {
    const [actor] = actorMocks
    const [country] = countryMocks
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.actors.create.mockResolvedValue({
      ...actor,
      countries: [{ actorId: actor.id, country, countryId: country.id }]
    } as never)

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

    expect(mockedPrisma.actors.findUnique).toHaveBeenCalledWith({
      where: {
        name_lastName_userId: {
          lastName: actor.lastName,
          name: actor.name,
          userId: actor.userId
        }
      }
    })
    expect(mockedPrisma.actors.create).toHaveBeenCalledWith({
      data: {
        bornDate: actor.bornDate,
        countries: { create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] },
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
    mockedPrisma.actors.findUnique.mockImplementation((({
      where
    }: {
      where: { name_lastName_userId: { userId: string } }
    }) =>
      Promise.resolve(
        where.name_lastName_userId.userId === otherUsersActor.userId ? otherUsersActor : null
      )) as never)
    mockedPrisma.actors.create.mockResolvedValue({ ...actor, countries: [] } as never)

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
    expect(mockedPrisma.actors.create).toHaveBeenCalled()
  })

  it('creates an actor with no related countries when countries is empty', async () => {
    const [actor] = actorMocks
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.actors.create.mockResolvedValue({ ...actor, countries: [] } as never)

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

    expect(mockedPrisma.actors.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ countries: { create: [] } }) })
    )
  })

  it('rejects with a 500 HttpError and never creates when the name/lastName combination is already taken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [actor] = actorMocks
    mockedPrisma.actors.findUnique.mockResolvedValue(actor)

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
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Name already used'))
    expect(mockedPrisma.actors.create).not.toHaveBeenCalled()
  })

  it('wraps a rejection from actors.create into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [actor] = actorMocks
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.actors.create.mockRejectedValue(new Error('unique constraint failed'))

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

  it('wraps a non-Error rejection from actors.findUnique into a 500 HttpError with the stringified value', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [actor] = actorMocks
    mockedPrisma.actors.findUnique.mockRejectedValue('connection refused')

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
    mockedPrisma.actors.findMany.mockResolvedValue(
      actorMocks.map(actor => ({
        ...actor,
        countries: [{ actorId: actor.id, country, countryId: country.id }]
      })) as never
    )

    const result = await getActorsList(actorMocks[0].userId)

    expect(mockedPrisma.actors.findMany).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { userId: actorMocks[0].userId }
    })
    expect(result).toEqual(actorMocks.map(actor => ({ ...actor, countries: [country] })))
  })

  it('wraps a rejection from actors.findMany into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findMany.mockRejectedValue(new Error('connection lost'))

    await expect(getActorsList(actorMocks[0].userId)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection lost')
    )
  })
})

describe('getActorWithCountries', () => {
  it('returns the actor flattening its countries and scopes the query to the logged user', async () => {
    const [actor] = actorMocks
    const [country] = countryMocks
    mockedPrisma.actors.findUnique.mockResolvedValue({
      ...actor,
      countries: [{ actorId: actor.id, country, countryId: country.id }]
    } as never)

    const result = await getActorWithCountries({ actorId: actor.id, loggedUserId: actor.userId })

    expect(mockedPrisma.actors.findUnique).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { id: actor.id, userId: actor.userId }
    })
    expect(result).toEqual({ ...actor, countries: [country] })
  })

  it('rejects with a 404 HttpError when the actor does not exist or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findUnique.mockResolvedValue(null)

    await expect(
      getActorWithCountries({ actorId: 'missing', loggedUserId: actorMocks[0].userId })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND))
  })

  it('wraps a prisma rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findUnique.mockRejectedValue(new Error('db down'))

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

  it('replaces countries and updates the actor in a single transaction scoped to the owner', async () => {
    const deleteResult = { count: 1 }
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.countriesOnActors.deleteMany.mockReturnValue(deleteResult as never)
    mockedPrisma.actors.update.mockReturnValue(actor as never)
    const [country] = countryMocks
    const updated = {
      ...actor,
      countries: [{ actorId: actor.id, country, countryId: country.id }]
    }
    mockedPrisma.actors.update.mockReturnValue(updated as never)
    mockedPrisma.$transaction.mockResolvedValue([deleteResult, updated] as never)

    const result = await updateActor(buildInput())

    expect(mockedPrisma.countriesOnActors.deleteMany).toHaveBeenCalledWith({
      where: { actor: { userId: actor.userId }, actorId: actor.id }
    })
    expect(mockedPrisma.actors.update).toHaveBeenCalledWith({
      data: {
        bornDate: actor.bornDate,
        countries: { create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] },
        deadDate: actor.deadDate,
        genderId: actor.genderId,
        lastName: actor.lastName,
        name: actor.name
      },
      include: { countries: { include: { country: true } } },
      where: { id: actor.id, userId: actor.userId }
    })
    expect(mockedPrisma.$transaction).toHaveBeenCalledWith([deleteResult, updated])
    expect(result).toEqual({ ...actor, countries: [country] })
  })

  it('allows keeping the actor own name/lastName combination', async () => {
    mockedPrisma.actors.findUnique.mockResolvedValue(actor)
    mockedPrisma.$transaction.mockResolvedValue([
      { count: 0 },
      { ...actor, countries: [] }
    ] as never)

    await expect(updateActor(buildInput({ countries: '' }))).resolves.toEqual({
      ...actor,
      countries: []
    })
    expect(mockedPrisma.actors.findUnique).toHaveBeenCalledWith({
      where: {
        name_lastName_userId: {
          lastName: actor.lastName,
          name: actor.name,
          userId: actor.userId
        }
      }
    })
    expect(mockedPrisma.actors.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ countries: { create: [] } })
      })
    )
  })

  it('rejects with a 500 HttpError and never writes when another actor uses the name/lastName', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findUnique.mockResolvedValue(actorMocks[1])

    await expect(updateActor(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED)
    )
    expect(mockedPrisma.$transaction).not.toHaveBeenCalled()
  })

  it('wraps a transaction rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.$transaction.mockRejectedValue(new Error('record not found'))

    await expect(updateActor(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'record not found')
    )
  })

  it('returns a 404 when the actor is missing or belongs to another user (Prisma P2025)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.$transaction.mockRejectedValue(
      Object.assign(new Error('Record to update not found'), { code: 'P2025' })
    )

    await expect(updateActor(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })
})

describe('actor write P2003 mapping', () => {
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
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.actors.create.mockRejectedValue({ code: 'P2003' })

    await expect(createActor(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, ACTOR_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })

  it('updateActor returns a 400 when a country id does not exist', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.$transaction.mockRejectedValue({ code: 'P2003' })

    await expect(updateActor(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, ACTOR_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })
})

describe('actor write P2002 mapping', () => {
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
  const nameUsedError = new HttpError(
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ACTOR_ERROR_MESSAGES.NAME_ALREADY_USED
  )

  it('createActor returns the duplicated name error', async () => {
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.actors.create.mockRejectedValue({ code: 'P2002' })

    await expect(createActor(input)).rejects.toEqual(nameUsedError)
  })

  it('updateActor returns the duplicated name error', async () => {
    mockedPrisma.actors.findUnique.mockResolvedValue(null)
    mockedPrisma.$transaction.mockRejectedValue({ code: 'P2002' })

    await expect(updateActor(input)).rejects.toEqual(nameUsedError)
  })
})

describe('deleteActor', () => {
  const [actor] = actorMocks
  const deleteInput = { actorId: actor.id, loggedUserId: actor.userId }

  it('deletes the actor scoped to its owner and resolves true', async () => {
    mockedPrisma.actors.delete.mockResolvedValue(actor)

    await expect(deleteActor(deleteInput)).resolves.toBe(true)
    expect(mockedPrisma.actors.delete).toHaveBeenCalledWith({
      where: { id: actor.id, userId: actor.userId }
    })
  })

  it('returns a 404 when the actor is missing or belongs to another user (Prisma P2025)', async () => {
    mockedPrisma.actors.delete.mockRejectedValue(
      Object.assign(new Error('Record to delete does not exist'), { code: 'P2025' })
    )

    await expect(deleteActor(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, ACTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.actors.delete.mockRejectedValue(new Error('db down'))

    await expect(deleteActor(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})
