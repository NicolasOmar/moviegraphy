import { HttpError } from '@ts-types/api'
import { DIRECTOR_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { countryMocks, directorMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createDirector,
  deleteDirector,
  getDirectorsList,
  getDirectorWithCountries,
  updateDirector
} from '../directors'
import { prismaMock, resetPrismaMock } from '../mocks/prisma'

vi.mock('../../prisma', () => import('../mocks/prisma'))

beforeEach(() => {
  resetPrismaMock()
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
      lastName: director.lastName,
      name: director.name,
      userId: director.userId
    }
  }
  const nameUsedError = new HttpError(
    HTTP_STATUS.CONFLICT,
    DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED
  )

  it('creates a director for the logged user and returns its countries flattened', async () => {
    const [country] = countryMocks
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.create.mockResolvedValue({
      ...director,
      countries: [{ country, countryId: country.id, directorId: director.id }]
    })

    const result = await createDirector(input)

    expect(prismaMock.Directors.first).toHaveBeenCalledWith(uniqueWhere)
    expect(prismaMock.Directors.create).toHaveBeenCalledWith({
      data: {
        bornDate: director.bornDate,
        countries: [{ create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] }],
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
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.create.mockResolvedValue({
      ...director,
      countries: []
    })

    await createDirector({ ...input, countries: '' })

    expect(prismaMock.Directors.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ countries: [] }) })
    )
  })

  it('rejects and never creates when the logged user already has that name/lastName', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockResolvedValue(director)

    await expect(createDirector(input)).rejects.toEqual(nameUsedError)
    expect(prismaMock.Directors.create).not.toHaveBeenCalled()
  })

  it('returns the duplicated name error on a unique violation (23505)', async () => {
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.create.mockRejectedValue({ sqlState: '23505' })

    await expect(createDirector(input)).rejects.toEqual(nameUsedError)
  })

  it('returns a 400 when a country or gender id does not exist (23503)', async () => {
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.create.mockRejectedValue({ sqlState: '23503' })

    await expect(createDirector(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, DIRECTOR_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockRejectedValue(new Error('db down'))

    await expect(createDirector(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})

describe('getDirectorsList', () => {
  it('returns only the directors owned by the logged user, with countries flattened', async () => {
    const [country] = countryMocks
    prismaMock.Directors.all.mockResolvedValue(
      directorMocks.map(director => ({
        ...director,
        countries: [{ country, countryId: country.id, directorId: director.id }]
      })) as never
    )

    const result = await getDirectorsList(directorMocks[0].userId)

    expect(prismaMock.Directors.all).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { userId: directorMocks[0].userId }
    })
    expect(result).toEqual(directorMocks.map(director => ({ ...director, countries: [country] })))
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.all.mockRejectedValue(new Error('connection lost'))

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
    prismaMock.Directors.first.mockResolvedValue({
      ...director,
      countries: [{ country, countryId: country.id, directorId: director.id }]
    })

    const result = await getDirectorWithCountries(input)

    expect(prismaMock.Directors.first).toHaveBeenCalledWith({
      include: { countries: { include: { country: true } } },
      where: { id: director.id, userId: director.userId }
    })
    expect(result).toEqual({ ...director, countries: [country] })
  })

  it('rejects with a 404 HttpError when the director does not exist or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockResolvedValue(null)

    await expect(getDirectorWithCountries(input)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps a prisma rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockRejectedValue(new Error('db down'))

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

  it('replaces countries and updates the director in a single write scoped to the owner', async () => {
    const [country] = countryMocks
    const updated = {
      ...director,
      countries: [{ country, countryId: country.id, directorId: director.id }]
    }
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.updateFirst.mockReturnValue(updated)
    prismaMock.Directors.updateFirst.mockResolvedValue(updated)

    const result = await updateDirector(buildInput())
    expect(prismaMock.Directors.updateFirst).toHaveBeenCalledWith({
      data: {
        bornDate: director.bornDate,
        countries: [
          { deleteAll: { directorId: director.id } },
          { create: [{ countryId: 'country-1' }, { countryId: 'country-2' }] }
        ],
        deadDate: director.deadDate,
        genderId: director.genderId,
        lastName: director.lastName,
        name: director.name
      },
      include: { countries: { include: { country: true } } },
      where: { id: director.id, userId: director.userId }
    })
    expect(result).toEqual({ ...director, countries: [country] })
  })

  it('allows keeping the director own name/lastName combination', async () => {
    prismaMock.Directors.first.mockResolvedValue(director)
    prismaMock.Directors.updateFirst.mockResolvedValue({
      ...director,
      countries: []
    })

    await expect(updateDirector(buildInput({ countries: '' }))).resolves.toEqual({
      ...director,
      countries: []
    })
    expect(prismaMock.Directors.first).toHaveBeenCalledWith({
      where: {
        lastName: director.lastName,
        name: director.name,
        userId: director.userId
      }
    })
    expect(prismaMock.Directors.updateFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ countries: [{ deleteAll: { directorId: director.id } }] })
      })
    )
  })

  it('rejects with a 409 and never writes when another director of the user has that name', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockResolvedValue({
      ...directorMocks[1],
      lastName: director.lastName,
      name: director.name,
      userId: director.userId
    })

    await expect(updateDirector(buildInput())).rejects.toEqual(nameUsedError)
    expect(prismaMock.Directors.updateFirst).not.toHaveBeenCalled()
  })

  it.each([
    ['23505', nameUsedError],
    ['23503', new HttpError(HTTP_STATUS.BAD_REQUEST, DIRECTOR_ERROR_MESSAGES.INVALID_RELATIONS)]
  ])('maps a %s rejection to its HttpError', async (sqlState, error) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.updateFirst.mockRejectedValue({ sqlState })

    await expect(updateDirector(buildInput())).rejects.toEqual(error)
  })

  it('returns a 404 when the director is missing or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.updateFirst.mockResolvedValue(null)

    await expect(updateDirector(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.first.mockResolvedValue(null)
    prismaMock.Directors.updateFirst.mockRejectedValue(new Error('db down'))

    await expect(updateDirector(buildInput())).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})

describe('deleteDirector', () => {
  const [director] = directorMocks
  const deleteInput = { directorId: director.id, loggedUserId: director.userId }

  it('deletes the director scoped to its owner and resolves true', async () => {
    prismaMock.Directors.deleteFirst.mockResolvedValue(director)

    await expect(deleteDirector(deleteInput)).resolves.toBe(true)
    expect(prismaMock.Directors.deleteFirst).toHaveBeenCalledWith({
      where: { id: director.id, userId: director.userId }
    })
  })

  it('returns a 404 when the director is missing or belongs to another user', async () => {
    prismaMock.Directors.deleteFirst.mockResolvedValue(null)

    await expect(deleteDirector(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Directors.deleteFirst.mockRejectedValue(new Error('db down'))

    await expect(deleteDirector(deleteInput)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'db down')
    )
  })
})
