import { HttpError } from '@ts-types/api'
import { HTTP_STATUS, PRISMA_ERROR_MESSAGES, USER_ERROR_MESSAGES } from '@ts/constants'
import { sessionMocks, userMocks } from '@ts/mocks'
import { hashString } from '@ts/tokens'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { prismaMock, resetPrismaMock } from '../mocks/prisma'
import { isSessionValid, loginUser, logoutUser } from '../sessions'

vi.mock('../../prisma', () => import('../mocks/prisma'))
vi.mock('@prisma/orm-postgres/orm-client', () => ({
  or: (..._conditions: unknown[]) => ({ OR: _conditions })
}))

beforeEach(() => {
  resetPrismaMock()
  vi.stubEnv('JWT_SECRET', 'test-jwt-secret')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('isSessionValid', () => {
  it('returns false without querying the database when no token is given', async () => {
    expect(await isSessionValid(undefined)).toBe(false)
    expect(await isSessionValid(null)).toBe(false)
    expect(prismaMock.Sessions.first).not.toHaveBeenCalled()
  })

  it('returns true when a non-expired session matches the given raw token', async () => {
    const [session] = sessionMocks
    prismaMock.Sessions.first.mockResolvedValue(session)

    const result = await isSessionValid('some-raw-token')

    expect(prismaMock.Sessions.first).toHaveBeenCalledWith({
      where: { expiresAt: { gt: expect.any(Date) }, token: expect.any(String) }
    })
    expect(result).toBe(true)
  })

  it('returns false when no session matches the given token', async () => {
    prismaMock.Sessions.first.mockResolvedValue(null)

    expect(await isSessionValid('some-raw-token')).toBe(false)
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Sessions.first.mockRejectedValue(new Error('connection refused'))

    await expect(isSessionValid('some-raw-token')).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('loginUser', () => {
  it('returns the email and a raw token, persisting a hashed session for the matched user', async () => {
    const [user] = userMocks
    const hashedPassword = await hashString(user.password)
    prismaMock.Users.first.mockResolvedValue({ ...user, password: hashedPassword })

    const result = await loginUser({ password: user.password, username: user.username })

    expect(prismaMock.Users.first).toHaveBeenCalledWith({
      where: { OR: [{ username: { eq: user.username } }, { email: { eq: user.username } }] }
    })
    expect(prismaMock.Sessions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        expiresAt: expect.any(Date),
        token: expect.any(String),
        userId: user.id
      })
    })
    expect(result).toEqual(expect.any(String))
  })

  it.each([
    ['username', { password: 'whatever' }],
    ['password', { username: 'neo' }]
  ])('rejects with a 400 and never queries when the %s is missing', async (_field, credentials) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await expect(loginUser(credentials as Parameters<typeof loginUser>[0])).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    )
    expect(prismaMock.Users.first).not.toHaveBeenCalled()
  })

  it('rejects with a 400 invalid-credentials HttpError when no user matches', async () => {
    prismaMock.Users.first.mockResolvedValue(null)

    await expect(loginUser({ password: 'whatever', username: 'ghost' })).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    )
    expect(prismaMock.Sessions.create).not.toHaveBeenCalled()
  })

  it('rejects with a 400 invalid-credentials HttpError when the password does not match', async () => {
    const [user] = userMocks
    const hashedPassword = await hashString(user.password)
    prismaMock.Users.first.mockResolvedValue({ ...user, password: hashedPassword })

    await expect(
      loginUser({ password: 'wrong-password', username: user.username })
    ).rejects.toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    )
    expect(prismaMock.Sessions.create).not.toHaveBeenCalled()
  })

  it('wraps any other rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [user] = userMocks
    prismaMock.Users.first.mockRejectedValue(new Error('connection refused'))

    await expect(loginUser({ password: user.password, username: user.username })).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})

describe('logoutUser', () => {
  it('deletes the session matching the hashed token and resolves true', async () => {
    prismaMock.Sessions.deleteFirst.mockResolvedValue(sessionMocks[0])

    const result = await logoutUser('some-raw-token')

    expect(prismaMock.Sessions.deleteFirst).toHaveBeenCalledWith({
      where: { token: expect.any(String) }
    })
    expect(result).toBe(true)
  })

  it('rejects with a 404 HttpError when the session does not exist', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Sessions.deleteFirst.mockResolvedValue(null)

    await expect(logoutUser('some-raw-token')).rejects.toEqual(
      new HttpError(HTTP_STATUS.NOT_FOUND, PRISMA_ERROR_MESSAGES.RECORD_NOT_FOUND)
    )
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Sessions.deleteFirst.mockRejectedValue(new Error('record not found'))

    await expect(logoutUser('some-raw-token')).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'record not found')
    )
  })
})
