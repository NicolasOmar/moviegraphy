import { HttpError } from '@ts-types/api'
import { DIRECTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { countryMocks, directorMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockReset } from 'vitest-mock-extended'

import prisma from '../../prisma'
import {
  createDirector,
  deleteDirector,
  getDirectorsList,
  getDirectorWithCountries,
  updateDirector
} from '../directors'

vi.mock('../../prisma', () => import('../mocks/prisma'))

const mockedPrisma = vi.mocked(prisma, { deep: true })

beforeEach(() => {
  mockReset(mockedPrisma)
})

describe('createDirector', () => {
  const [director] = directorMocks
  const input = {
    bornDate: director.bornDate,
    countries: 'country-1,country-2',
    deadDate: director.deadDate,
    genderId: director.genderId,
    id: director.id,
    lastName: director.lastName,
    loggedUserId: director.userId,
    name: director.name
  }
  const uniqueWhere = {
    where: {
      name_lastName_userId: {
        lastName: director.lastName,
        name: director.name,
        userId: director.userId
      }
    }
  }
  const nameUsedError = new HttpError(
    HTTP_STATUS.CONFLICT,
    DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED
  )

  it('creates a director for the logged user and returns its countries flattened', async () => {
    const [country] = countryMocks
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.directors.create.mockResolvedValue({
      ...director,
      countries: [{ country, countryId: country.id, directorId: director.id }]
    } as never)

    const result = await createDirector(input)

    expect(mockedPrisma.directors.findUnique).toHaveBeenCalledWith(uniqueWhere)
    expect(mockedPrisma.directors.create).toHaveBeenCalledWith({
      data: {
        bornDate: director.bornDate,
        countries: { create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] },
        deadDate: director.deadDate,
        genderId: director.genderId,
        id: director.id,
        lastName: director.lastName,
        name: director.name,
        userId: director.userId
      },
      include: { countries: { include: { country: true } } }
    })
    expect(result).toEqual({ ...director, countries: [country] })
  })

  it('creates a director with no related countries when countries is empty', async () => {
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.directors.create.mockResolvedValue({ ...director, countries: [] } as never)

    await createDirector({ ...input, countries: '' })

    expect(mockedPrisma.directors.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ countries: { create: [] } }) })
    )
  })

  it('rejects and never creates when the logged user already has that name/lastName', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockResolvedValue(director)

    await expect(createDirector(input)).rejects.toEqual(nameUsedError)
    expect(mockedPrisma.directors.create).not.toHaveBeenCalled()
  })

  it('returns the duplicated name error on a unique violation (Prisma P2002)', async () => {
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.directors.create.mockRejectedValue({ code: 'P2002' })

    await expect(createDirector(input)).rejects.toEqual(nameUsedError)
  })

  it('returns a 400 when a country or gender id does not exist (Prisma P2003)', async () => {
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.directors.create.mockRejectedValue({ code: 'P2003' })

    await expect(createDirector(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, DIRECTOR_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockRejectedValue(new Error('db down'))

    await expect(createDirector(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})

describe('getDirectorsList', () => {
  it('returns only the directors owned by the logged user, with countries flattened', async () => {
    const [country] = countryMocks
    mockedPrisma.directors.findMany.mockResolvedValue(
      directorMocks.map(director => ({
        ...director,
        countries: [{ country, countryId: country.id, directorId: director.id }]
      })) as never
    )

    const result = await getDirectorsList(directorMocks[0].userId)

    expect(mockedPrisma.directors.findMany).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { userId: directorMocks[0].userId }
    })
    expect(result).toEqual(directorMocks.map(director => ({ ...director, countries: [country] })))
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findMany.mockRejectedValue(new Error('connection lost'))

    await expect(getDirectorsList(directorMocks[0].userId)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection lost')
    )
  })
})

describe('getDirectorWithCountries', () => {
  const [director] = directorMocks
  const input = { directorId: director.id, loggedUserId: director.userId }

  it('returns the director flattening its countries and scopes the query to the logged user', async () => {
    const [country] = countryMocks
    mockedPrisma.directors.findUnique.mockResolvedValue({
      ...director,
      countries: [{ country, countryId: country.id, directorId: director.id }]
    } as never)

    const result = await getDirectorWithCountries(input)

    expect(mockedPrisma.directors.findUnique).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { id: director.id, userId: director.userId }
    })
    expect(result).toEqual({ ...director, countries: [country] })
  })

  it('rejects with a 404 HttpError when the director does not exist or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockResolvedValue(null)

    await expect(getDirectorWithCountries(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps a prisma rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockRejectedValue(new Error('db down'))

    await expect(getDirectorWithCountries(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})

describe('updateDirector', () => {
  const [director] = directorMocks
  const buildInput = (overrides = {}) => ({
    bornDate: director.bornDate,
    countries: 'country-1,country-2',
    deadDate: director.deadDate,
    genderId: director.genderId,
    id: director.id,
    lastName: director.lastName,
    loggedUserId: director.userId,
    name: director.name,
    ...overrides
  })
  const nameUsedError = new HttpError(
    HTTP_STATUS.CONFLICT,
    DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED
  )

  it('replaces countries and updates the director in a single transaction scoped to the owner', async () => {
    const [country] = countryMocks
    const deleteResult = { count: 1 }
    const updated = {
      ...director,
      countries: [{ country, countryId: country.id, directorId: director.id }]
    }
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.countriesOnDirectors.deleteMany.mockReturnValue(deleteResult as never)
    mockedPrisma.directors.update.mockReturnValue(updated as never)
    mockedPrisma.$transaction.mockResolvedValue([deleteResult, updated] as never)

    const result = await updateDirector(buildInput())

    expect(mockedPrisma.countriesOnDirectors.deleteMany).toHaveBeenCalledWith({
      where: { director: { userId: director.userId }, directorId: director.id }
    })
    expect(mockedPrisma.directors.update).toHaveBeenCalledWith({
      data: {
        bornDate: director.bornDate,
        countries: { create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] },
        deadDate: director.deadDate,
        genderId: director.genderId,
        lastName: director.lastName,
        name: director.name
      },
      include: { countries: { include: { country: true } } },
      where: { id: director.id, userId: director.userId }
    })
    expect(mockedPrisma.$transaction).toHaveBeenCalledWith([deleteResult, updated])
    expect(result).toEqual({ ...director, countries: [country] })
  })

  it('allows keeping the director own name/lastName combination', async () => {
    mockedPrisma.directors.findUnique.mockResolvedValue(director)
    mockedPrisma.$transaction.mockResolvedValue([
      { count: 0 },
      { ...director, countries: [] }
    ] as never)

    await expect(updateDirector(buildInput({ countries: '' }))).resolves.toEqual({
      ...director,
      countries: []
    })
    expect(mockedPrisma.directors.findUnique).toHaveBeenCalledWith({
      where: {
        name_lastName_userId: {
          lastName: director.lastName,
          name: director.name,
          userId: director.userId
        }
      }
    })
    expect(mockedPrisma.directors.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ countries: { create: [] } }) })
    )
  })

  it('rejects with a 409 and never writes when another director of the user has that name', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockResolvedValue({
      ...directorMocks[1],
      lastName: director.lastName,
      name: director.name,
      userId: director.userId
    })

    await expect(updateDirector(buildInput())).rejects.toEqual(nameUsedError)
    expect(mockedPrisma.$transaction).not.toHaveBeenCalled()
  })

  it.each([
    ['P2002', nameUsedError],
    ['P2003', new HttpError(HTTP_STATUS.BAD_REQUEST, DIRECTOR_ERROR_MESSAGES.INVALID_RELATIONS)],
    ['P2025', new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)]
  ])('maps a Prisma %s rejection of the transaction to its HttpError', async (code, error) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.$transaction.mockRejectedValue({ code })

    await expect(updateDirector(buildInput())).rejects.toEqual(error)
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.findUnique.mockResolvedValue(null)
    mockedPrisma.$transaction.mockRejectedValue(new Error('db down'))

    await expect(updateDirector(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})

describe('deleteDirector', () => {
  const [director] = directorMocks
  const deleteInput = { directorId: director.id, loggedUserId: director.userId }

  it('deletes the director scoped to its owner and resolves true', async () => {
    mockedPrisma.directors.delete.mockResolvedValue(director)

    await expect(deleteDirector(deleteInput)).resolves.toBe(true)
    expect(mockedPrisma.directors.delete).toHaveBeenCalledWith({
      where: { id: director.id, userId: director.userId }
    })
  })

  it('returns a 404 when the director is missing or belongs to another user (Prisma P2025)', async () => {
    mockedPrisma.directors.delete.mockRejectedValue(
      Object.assign(new Error('Record to delete does not exist'), { code: 'P2025' })
    )

    await expect(deleteDirector(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedPrisma.directors.delete.mockRejectedValue(new Error('db down'))

    await expect(deleteDirector(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})
