import { publishNotification } from '@store/notifications'

import { COMMON_ERROR_MESSAGES, HTTP_STATUS, PAGE_URL } from './constants'

/**
 * `fetch` wrapper for API calls that require an authenticated session. A plain `fetch` would
 * silently follow a 401-turned-redirect and resolve with the login page's HTML, leaving the
 * browser on the current page. This checks the status itself and navigates to the login page
 * when the session is invalid or expired, instead of relying on the fetch redirect chain.
 */
export const fetchWithAuth = async (
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> => {
  const response = await fetch(input, init)

  if (response.status === HTTP_STATUS.UNAUTHORIZED) {
    window.location.assign(PAGE_URL.LOGIN)
  }

  return response
}

/** Compares two passwords if are equal
 *
 * - If both exists, it compare its values
 * - If one of boths are null, it will return true
 *
 * @param _firstPassword - Password to compare, it could be null
 * @param _secondPassword - Password to compare, it could be null
 */
export const arePassworsEqual = (_firstPassword?: string, _secondPassword?: string): boolean => {
  if (_firstPassword && _secondPassword) {
    return _firstPassword === _secondPassword
  }

  return true
}

/**
 * Current moment rebuilt from its ISO 8601 UTC string representation, so dates
 * persisted to the database stay independent of the server's local timezone.
 */
export const getCurrentISODate = (): Date => new Date(new Date().toISOString())

/**
 * `Date` offset by the given number of days from an ISO 8601 UTC baseline,
 * used to derive dates (e.g. session expiry) without server-timezone drift.
 */
export const getISODateWithDaysOffset = (days: number): Date => {
  const isoNow = getCurrentISODate()
  return new Date(isoNow.getTime() + days * 24 * 60 * 60 * 1000)
}

/** Publishes the generic error notification shown when a form is submitted with invalid fields */
export const publishFormError = () =>
  publishNotification({ content: COMMON_ERROR_MESSAGES.FORM_ERRORS, type: 'error' })

/** Builds the confirmation message shown before deleting an entity
 *
 * @param _entityType - Type of the entity about to be deleted, as shown to the user
 * @param _entityName - Name of the entity about to be deleted
 * @returns The confirmation message to display on the deletion modal
 */
export const buildDeleteConfirmationMessage = (
  _entityType: 'actor' | 'director' | 'genre' | 'movie',
  _entityName: string
): string => `Are you sure you want to delete the ${_entityType} '${_entityName}'?`

/** Builds the confirmation message shown before deleting a genre that still has movies linked to it
 *
 * @param _genreName - Name of the genre about to be deleted
 * @param _moviesAmount - Amount of movies currently linked to that genre
 * @returns The confirmation message to display on the deletion modal
 */
export const buildGenreDeleteConfirmationMessage = (
  _genreName: string,
  _moviesAmount: number
): string =>
  `The genre '${_genreName}' has ${_moviesAmount} movies registered, are you sure you want to delete the genre anyways?`

/** Builds the title of an entity's view modal
 *
 * @param _entityType - Type of the entity being viewed, as shown to the user
 * @param _entityName - Name of the entity being viewed
 * @returns The title to display on the view modal
 */
export const buildViewTitle = (
  _entityType: 'Actor' | 'Director' | 'Genre' | 'Movie',
  _entityName: string
): string => `${_entityType}: ${_entityName}`

/** Builds the error message returned when a username belongs to another user
 *
 * @param _username - Username that is already registered
 * @returns The error message to display to the user
 */
export const buildUsernameTakenMessage = (_username: string): string =>
  `Username '${_username}' is already taken`
