import type { UserLoginFormModel } from '@ts-types/entities'

import { or } from '@prisma/orm-postgres/orm-client'
import { type CreateOrUpdateOne, type DeleteOne, HttpError } from '@ts-types/api'
import { HTTP_STATUS, USER_ERROR_MESSAGES } from '@ts/constants'
import { getCurrentISODate, getISODateWithDaysOffset } from '@ts/helpers'
import { assertRecordFound, parseApiErrorToHttpError } from '@ts/parsers'
import { compareHashed, createToken, hashToken } from '@ts/tokens'
import { v6 } from 'uuid'

import prismaInstance from '../prisma'

/**
 * Asks for a raw session token, it looks for it in the registered sessions for its existence.
 *
 * @param _rawToken - token without hashing (that could even not be sended)
 * @returns A boolean to corroborate if the `_rawToken` is valid or not.
 */
export const isSessionValid = async (_rawToken?: null | string): Promise<boolean> => {
  if (_rawToken === undefined || _rawToken === null) {
    return false
  }

  try {
    const hashedToken = hashToken(_rawToken)
    const registeredUserSession = await prismaInstance.orm.public.Sessions.where({
      token: hashedToken
    })
      .where(_session => _session.expiresAt.gt(getCurrentISODate()))
      .first()

    return registeredUserSession !== null
  } catch (_isSessionValidError) {
    throw parseApiErrorToHttpError(_isSessionValidError, '[isSessionValid]')
  }
}

/**
 * - Fails with INVALID_CREDENTIALS, without querying, when the username or password is missing
 * - Looks for the user in the database using its password or username
 *    - If it does not exists, it will return INVALID_CREDENTIALS error
 * - Looks that the provided password by the user is the same as its hashed countrapart
 *    - If it does not exists, it will return INVALID_CREDENTIALS error
 * - Creates a new session token from users's id and hashes it
 * - Creates a new session with the hashed session token and user's id
 *
 * @param _userToLogin - of type `UserLoginFormModel`
 * @returns a raw session token
 */
export const loginUser: CreateOrUpdateOne<UserLoginFormModel, string> = async ({
  password,
  username
}) => {
  try {
    // Prisma rejects `undefined` filters, so missing credentials must not reach the query
    if (!username || !password) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    }

    const user = await prismaInstance.orm.public.Users.where(_user =>
      or(_user.username.eq(username), _user.email.eq(username))
    ).first()

    if (!user) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    }

    const passwordsMatch = await compareHashed(password, user.password)

    if (!passwordsMatch) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    }

    const rawSessionToken = createToken(user.id)
    const hashedSessionToken = hashToken(rawSessionToken)

    await prismaInstance.orm.public.Sessions.create({
      expiresAt: getISODateWithDaysOffset(7),
      id: v6(),
      token: hashedSessionToken,
      userId: user.id
    })

    return rawSessionToken
  } catch (_loginUserError) {
    throw parseApiErrorToHttpError(_loginUserError, '[loginUser]')
  }
}

/**
 * - Hashes the provided token
 * - Deletes the saved session from the hashed token
 *
 * @param _token - A raw session token in string format
 * @returns A boolean `true`
 */
export const logoutUser: DeleteOne = async _token => {
  const hashedToken = hashToken(_token)

  try {
    assertRecordFound(
      await prismaInstance.orm.public.Sessions.where({ token: hashedToken }).deleteFirst()
    )

    return true
  } catch (_logOutUserError) {
    throw parseApiErrorToHttpError(_logOutUserError, '[logoutUser]')
  }
}
