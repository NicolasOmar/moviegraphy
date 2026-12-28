import type { UsersModel } from '@models'
import type { CreateOrUpdateOne, GetOne } from '@ts-types/api'
import type { PasswordUpdateModel, UserUpdateFormModel } from '@ts-types/entities'

import { HttpError } from '@ts-types/api'
import { HTTP_STATUS, PRISMA_ERROR_CODES, USER_ERROR_MESSAGES } from '@ts/constants'
import { buildUsernameTakenMessage, getISODateWithDaysOffset } from '@ts/helpers'
import { assertRecordFound, parseApiErrorToHttpError } from '@ts/parsers'
import { compareHashed, createToken, hashString, hashToken } from '@ts/tokens'
import { v6 } from 'uuid'

import prismaInstance from '../prisma'

/** `[CREATE]` function for users
 *
 * - Hashes the _newUser password
 * - Creates the user with the hashed password
 * - Creates a raw session token based on the newly created user
 * - Creates a hashed version of the raw session token
 * - Creates a session registry using the hashed session token and user id
 *
 * @param _newUser - A `UsersModel` object to be inserted into the database
 * @returns Newly created user's session token (that it will be added as a cookie)
 */
export const createUser: CreateOrUpdateOne<UsersModel, string> = async _newUser => {
  try {
    const hashedPassword = await hashString(_newUser.password)
    const createdUser = await prismaInstance.orm.public.Users.create({
      ..._newUser,
      password: hashedPassword
    })
    const rawToken = createToken(createdUser.id)
    const hashedToken = hashToken(rawToken)

    await prismaInstance.orm.public.Sessions.create({
      expiresAt: getISODateWithDaysOffset(7),
      id: v6(),
      token: hashedToken,
      userId: createdUser.id
    })

    return rawToken
  } catch (_createUserError) {
    throw parseApiErrorToHttpError(_createUserError, '[POST /api/users]', {
      [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: USER_ERROR_MESSAGES.DUPLICATE_EMAIL
    })
  }
}

/** `[UPDATE]` function for users
 *
 * @returns A true value when the creted user has been updated in the database
 * @param _updatedUser - A `UserUpdateFormModel` object to update an already created one
 */
export const updateUser: CreateOrUpdateOne<UserUpdateFormModel> = async ({
  loggedUserId,
  name,
  username
}) => {
  try {
    const isUserNameAlreadyUser = await findUserByUsername({
      username
    })

    if (isUserNameAlreadyUser) {
      throw new HttpError(HTTP_STATUS.CONFLICT, buildUsernameTakenMessage(username))
    }

    assertRecordFound(
      await prismaInstance.orm.public.Users.where({ id: loggedUserId }).updateFirst({
        name: name ?? null,
        username
      })
    )

    return true
  } catch (_updateUserError) {
    throw parseApiErrorToHttpError(_updateUserError, '[PATCH /api/users]', {
      [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: buildUsernameTakenMessage(username)
    })
  }
}

/** `[UPDATE]` function for a created user's password
 *
 * - Looks for the logged user from the `loggedUserId`
 *    - If does not exists, it returns an `INVALID_CREDENTIALS` error
 * - Look the `oldPassword` is the same as the previous/hashed one form the logged user
 *    - If does not exists, it returns an `PASSWORD_MISMATCH` error
 * - Hashes the new password and updates the user with it
 *
 * @param _modifiedPassword - A `PasswordUpdateModel` object to update an already created one
 * @returns A boolean `true` when the password has been updated in the database
 */
export const updatePassword: CreateOrUpdateOne<PasswordUpdateModel, boolean> = async ({
  loggedUserId,
  newPassword,
  oldPassword
}) => {
  try {
    const loggedUser = await prismaInstance.orm.public.Users.where({ id: loggedUserId }).first()

    if (!loggedUser) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    }

    const areSamePasswords = await compareHashed(oldPassword, loggedUser.password)

    if (!areSamePasswords) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.PASSWORD_MISMATCH)
    }

    const hashedNewPassword = await hashString(newPassword)

    assertRecordFound(
      await prismaInstance.orm.public.Users.where({ id: loggedUser.id }).updateFirst({
        password: hashedNewPassword
      })
    )

    return true
  } catch (_updatePasswordError) {
    throw parseApiErrorToHttpError(_updatePasswordError, '[POST /api/passwords]')
  }
}
/** `[GET]` function for registered users by its `username`
 *
 * @returns A boolean to corroborate if the user with the provided username exists or not
 */
export const findUserByUsername: GetOne<{ username: string }> = async ({ username }) => {
  try {
    const findedUser = await prismaInstance.orm.public.Users.where({ username }).first()

    return findedUser !== null
  } catch (_findUserByUsernameError) {
    throw parseApiErrorToHttpError(_findUserByUsernameError, '[GET /api/users]')
  }
}

/** `[GET]` function for registered users by its `sessionToken`
 *
 * @param _sessionToken - A string for the raw session token from the logged user
 * @returns Logged user's id
 */
export const findUserBySession: GetOne<string, string> = async _sessionToken => {
  const hashedToken = hashToken(_sessionToken)

  try {
    const loggedSession = await prismaInstance.orm.public.Sessions.where({
      token: hashedToken
    }).first()

    if (!loggedSession?.userId) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, USER_ERROR_MESSAGES.INVALID_CREDENTIALS)
    }

    return loggedSession.userId
  } catch (_findUserBySessionError) {
    throw parseApiErrorToHttpError(_findUserBySessionError, '[GET /api/users]')
  }
}
