import { HttpError } from '@ts-types/api'
import { HTTP_STATUS, USER_ERROR_MESSAGES } from '@ts/constants'
import { buildUsernameTakenMessage } from '@ts/helpers'
import { sessionMocks, userMocks } from '@ts/mocks'
import { compareHashed, hashString } from '@ts/tokens'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { prismaMock, resetPrismaMock } from '../mocks/prisma'
import {
  createUser,
  findUserBySession,
  findUserByUsername,
  updatePassword,
  updateUser
} from '../users'

vi.mock('../../prisma', () => import('../mocks/prisma'))

beforeEach(() => {
  resetPrismaMock()
  vi.stubEnv('JWT_SECRET', 'test-jwt-secret')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('createUser', () => {
  it('creates a user, persists a hashed refresh token for it, and returns the email with a raw token', async () => {
    const [user] = userMocks
    prismaMock.Users.create.mockResolvedValue(user)

    const result = await createUser(user)

    expect(prismaMock.Users.create).toHaveBeenCalledWith({
      data: { ...user, password: expect.any(String) }
    })

    const [[{ data: createdUserData }]] = prismaMock.Users.create.mock.calls
    expect(createdUserData.password).not.toBe(user.password)
    await expect(compareHashed(user.password, createdUserData.password)).resolves.toBe(true)

    expect(prismaMock.Sessions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        expiresAt: expect.any(Date),
        token: expect.any(String),
        userId: user.id
      })
    })
    expect(result).toEqual(expect.any(String))
  })

  it('translates a unique violation (23505) into a 409 duplicate-email HttpError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    prismaMock.Users.create.mockRejectedValue(
      Object.assign(new Error('duplicate key value violates unique constraint'), {
        sqlState: '23505'
      })
    )

    await expect(createUser(user)).rejects.toEqual(
      new HttpError(HTTP_STATUS.CONFLICT, USER_ERROR_MESSAGES.DUPLICATE_EMAIL)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    prismaMock.Users.create.mockRejectedValue(new Error('connection refused'))

    await expect(createUser(user)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('updatePassword', () => {
  const buildPasswords = (overrides: Partial<Parameters<typeof updatePassword>[0]> = {}) => ({
    loggedUserId: userMocks[0].id,
    newPassword: 'brandNewPassword123',
    oldPassword: userMocks[0].password,
    ...overrides
  })

  it('hashes and persists the new password when the logged user and old password are valid', async () => {
    const [user] = userMocks
    const hashedOldPassword = await hashString(user.password)
    prismaMock.Users.first.mockResolvedValue({ ...user, password: hashedOldPassword })

    const result = await updatePassword(buildPasswords())

    expect(prismaMock.Users.first).toHaveBeenCalledWith({ where: { id: user.id } })
    expect(prismaMock.Users.updateFirst).toHaveBeenCalledWith({
      data: { password: expect.any(String) },
      where: { id: user.id }
    })

    const [[{ data: updatedData }]] = prismaMock.Users.updateFirst.mock.calls
    expect(typeof updatedData.password).toBe('string')
    await expect(
      compareHashed('brandNewPassword123', updatedData.password as string)
    ).resolves.toBe(true)
    expect(result).toBe(true)
  })

  it('rejects with a 400 invalid-credentials HttpError when no user matches the loggedUserId', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Users.first.mockResolvedValue(null)

    await expect(updatePassword(buildPasswords())).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    )
    expect(prismaMock.Users.updateFirst).not.toHaveBeenCalled()
  })

  it('rejects with a 400 invalid-credentials HttpError when the old password does not match', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    const hashedOldPassword = await hashString(user.password)
    prismaMock.Users.first.mockResolvedValue({ ...user, password: hashedOldPassword })

    await expect(updatePassword(buildPasswords({ oldPassword: 'wrong-password' }))).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.PASSWORD_MISMATCH)
    )
    expect(prismaMock.Users.updateFirst).not.toHaveBeenCalled()
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Users.first.mockRejectedValue(new Error('connection refused'))

    await expect(updatePassword(buildPasswords())).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('updateUser', () => {
  it('persists a null name as-is, and resolves true', async () => {
    const [user] = userMocks
    prismaMock.Users.first.mockResolvedValue(null)
    prismaMock.Users.updateFirst.mockResolvedValue(user)

    const result = await updateUser({
      loggedUserId: user.id,
      name: null,
      username: 'newUsername'
    })

    expect(prismaMock.Users.updateFirst).toHaveBeenCalledWith({
      data: { name: null, username: 'newUsername' },
      where: { id: user.id }
    })
    expect(result).toBe(true)
  })

  it('persists a provided name unchanged', async () => {
    const [user] = userMocks
    prismaMock.Users.first.mockResolvedValue(null)
    prismaMock.Users.updateFirst.mockResolvedValue(user)

    await updateUser({ loggedUserId: user.id, name: 'New Name', username: 'newUsername' })

    expect(prismaMock.Users.updateFirst).toHaveBeenCalledWith({
      data: { name: 'New Name', username: 'newUsername' },
      where: { id: user.id }
    })
  })

  it('returns the taken username error on a unique violation (23505)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    prismaMock.Users.first.mockResolvedValue(null)
    prismaMock.Users.updateFirst.mockRejectedValue({ sqlState: '23505' })

    await expect(
      updateUser({ loggedUserId: user.id, name: user.name, username: 'newUsername' })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.CONFLICT, buildUsernameTakenMessage('newUsername')))
  })

  it('rejects with a 409 HttpError and never updates when the new username is already taken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user, otherUser] = userMocks
    prismaMock.Users.first.mockResolvedValue(otherUser)

    await expect(
      updateUser({ loggedUserId: user.id, name: user.name, username: otherUser.username })
    ).rejects.toEqual(
      new HttpError(HTTP_STATUS.CONFLICT, buildUsernameTakenMessage(otherUser.username))
    )
    expect(prismaMock.Users.updateFirst).not.toHaveBeenCalled()
  })

  it('wraps any rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    prismaMock.Users.first.mockResolvedValue(null)
    prismaMock.Users.updateFirst.mockRejectedValue(new Error('connection refused'))

    await expect(
      updateUser({ loggedUserId: user.id, name: user.name, username: user.username })
    ).rejects.toEqual(new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused'))
  })

  it('rethrows an HttpError from the data layer as-is instead of wrapping it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    const originalError = new HttpError(HTTP_STATUS.CONFLICT, USER_ERROR_MESSAGES.DUPLICATE_EMAIL)
    prismaMock.Users.first.mockResolvedValue(null)
    prismaMock.Users.updateFirst.mockRejectedValue(originalError)

    await expect(
      updateUser({ loggedUserId: user.id, name: user.name, username: user.username })
    ).rejects.toBe(originalError)
  })
})

describe('findUserByUsername', () => {
  it('resolves true when a user with the given username exists, and false when none matches', async () => {
    const [user] = userMocks
    prismaMock.Users.first.mockResolvedValue(user)

    await expect(findUserByUsername({ username: user.username })).resolves.toBe(true)
    expect(prismaMock.Users.first).toHaveBeenCalledWith({
      where: { username: user.username }
    })

    prismaMock.Users.first.mockResolvedValue(null)

    await expect(findUserByUsername({ username: 'ghost' })).resolves.toBe(false)
  })

  it('wraps any rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Users.first.mockRejectedValue(new Error('connection refused'))

    await expect(findUserByUsername({ username: 'neo' })).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })

  it('rethrows an HttpError from the data layer as-is instead of wrapping it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const originalError = new HttpError(
      HTTP_STATUS.BAD_REQUEST,
      USER_ERROR_MESSAGES.INVALID_CREDENTIALS
    )
    prismaMock.Users.first.mockRejectedValue(originalError)

    await expect(findUserByUsername({ username: 'neo' })).rejects.toBe(originalError)
  })
})

describe('findUserBySession', () => {
  it('returns the owning userId for a session matching the hashed token', async () => {
    const [session] = sessionMocks
    prismaMock.Sessions.first.mockResolvedValue(session)

    const result = await findUserBySession('some-raw-token')

    expect(prismaMock.Sessions.first).toHaveBeenCalledWith({
      where: { token: expect.any(String) }
    })
    expect(result).toBe(session.userId)
  })

  it('rejects with a 400 invalid-credentials HttpError when no session matches the token', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Sessions.first.mockResolvedValue(null)

    await expect(findUserBySession('bad-token')).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    )
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Sessions.first.mockRejectedValue(new Error('connection refused'))

    await expect(findUserBySession('some-raw-token')).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})
