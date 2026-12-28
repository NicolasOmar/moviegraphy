import { HttpError } from '@ts-types/api'
import { GENRE_ERROR_MESSAGES, HTTP_STATUS } from '@ts/constants'
import { genreMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createGenre, deleteGenre, getGenreList, updateGenre } from '../genres'
import { prismaMock, resetPrismaMock } from '../mocks/prisma'

vi.mock('../../prisma', () => import('../mocks/prisma'))
vi.mock('uuid', () => ({ v6: () => 'fixed-test-id' }))

beforeEach(() => {
  resetPrismaMock()
})

describe('createGenre', () => {
  it('creates a genre for the logged user once the name is free, generating a new id', async () => {
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.create.mockResolvedValue(genre)

    const result = await createGenre({
      id: genre.id,
      loggedUserId: genre.userId,
      name: genre.name
    })

    expect(prismaMock.Genres.first).toHaveBeenCalledWith({ where: { name: genre.name } })
    expect(prismaMock.Genres.create).toHaveBeenCalledWith({
      data: { id: 'fixed-test-id', name: genre.name, userId: genre.userId }
    })
    expect(result).toEqual(genre)
  })

  it('rejects with a 409 HttpError and never creates when the genre name is already taken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(genre)

    await expect(
      createGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.CONFLICT, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED))
    expect(prismaMock.Genres.create).not.toHaveBeenCalled()
  })

  it('wraps a rejection from genres.create into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.create.mockRejectedValue(new Error('unique constraint failed'))

    await expect(
      createGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'unique constraint failed'))
  })

  it('returns a 409 on a unique violation (23505)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.create.mockRejectedValue({ sqlState: '23505' })

    await expect(
      createGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.CONFLICT, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED))
  })

  it('wraps a non-Error rejection from genres.first into a 500 HttpError with the stringified value', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockRejectedValue('connection refused')

    await expect(
      createGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused'))
  })
})

describe('updateGenre', () => {
  it('updates a genre owned by the logged user once the new name is free', async () => {
    const [genre] = genreMocks
    const updatedGenre = { ...genre, name: 'Sci-Fi Renamed' }
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.updateFirst.mockResolvedValue(updatedGenre)

    const result = await updateGenre({
      id: genre.id,
      loggedUserId: genre.userId,
      name: updatedGenre.name
    })

    expect(prismaMock.Genres.first).toHaveBeenCalledWith({
      where: { name: updatedGenre.name }
    })
    expect(prismaMock.Genres.updateFirst).toHaveBeenCalledWith({
      data: { name: updatedGenre.name },
      where: { id: genre.id, userId: genre.userId }
    })
    expect(result).toEqual(updatedGenre)
  })

  it('allows keeping the genre own name (the name lookup finds the same genre)', async () => {
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(genre)
    prismaMock.Genres.updateFirst.mockResolvedValue(genre)

    await expect(
      updateGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).resolves.toEqual(genre)
    expect(prismaMock.Genres.updateFirst).toHaveBeenCalled()
  })

  it('returns a 404 when the genre is missing or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.updateFirst.mockResolvedValue(null)

    await expect(
      updateGenre({ id: genre.id, loggedUserId: 'someone-else', name: 'Whatever' })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.NOT_FOUND, GENRE_ERROR_MESSAGES.NOT_FOUND))
  })

  it('rejects with a 409 HttpError and never updates when another genre uses the name', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre, otherGenre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(otherGenre)

    await expect(
      updateGenre({ id: genre.id, loggedUserId: genre.userId, name: otherGenre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.CONFLICT, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED))
    expect(prismaMock.Genres.updateFirst).not.toHaveBeenCalled()
  })

  it('returns a 409 on a unique violation while updating (23505)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.updateFirst.mockRejectedValue({ sqlState: '23505' })

    await expect(
      updateGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.CONFLICT, GENRE_ERROR_MESSAGES.NAME_ALREADY_USED))
  })

  it('wraps a rejection from genres.update into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.first.mockResolvedValue(null)
    prismaMock.Genres.updateFirst.mockRejectedValue(new Error('record not found'))

    await expect(
      updateGenre({ id: genre.id, loggedUserId: genre.userId, name: genre.name })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'record not found'))
  })
})

describe('getGenreList', () => {
  it('resolves the genres owned by the logged user, mapping their movie count to moviesAmount', async () => {
    const genresWithCount = genreMocks.map(_genre => ({
      ..._genre,
      movies: 3
    }))
    prismaMock.Genres.all.mockResolvedValue(genresWithCount)

    const result = await getGenreList(genreMocks[0].userId)

    expect(prismaMock.Genres.all).toHaveBeenCalledWith({
      include: { movies: 'count' },
      where: { userId: genreMocks[0].userId }
    })
    expect(result).toEqual(genreMocks.map(_genre => ({ ..._genre, moviesAmount: 3 })))
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Genres.all.mockRejectedValue(new Error('connection refused'))

    await expect(getGenreList(genreMocks[0].userId)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('deleteGenre', () => {
  it('deletes by id scoped to the logged user and resolves true, relying on ON DELETE CASCADE for its movie relations', async () => {
    const [genre] = genreMocks
    prismaMock.Genres.deleteFirst.mockResolvedValue(genre)

    const result = await deleteGenre({ genreId: genre.id, loggedUserId: genre.userId })

    expect(prismaMock.Genres.deleteFirst).toHaveBeenCalledWith({
      where: { id: genre.id, userId: genre.userId }
    })
    expect(result).toBe(true)
  })

  it('rejects with a 404 HttpError when the genre is missing or belongs to another user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.deleteFirst.mockResolvedValue(null)

    await expect(deleteGenre({ genreId: genre.id, loggedUserId: 'someone-else' })).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, GENRE_ERROR_MESSAGES.NOT_FOUND)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [genre] = genreMocks
    prismaMock.Genres.deleteFirst.mockRejectedValue(new Error('foreign key constraint failed'))

    await expect(deleteGenre({ genreId: genre.id, loggedUserId: genre.userId })).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'foreign key constraint failed')
    )
  })
})
