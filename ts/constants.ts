export enum ACTOR_ERROR_MESSAGES {
  INVALID_RELATIONS = 'One or more selected countries or the gender do not exist',
  NAME_ALREADY_USED = 'Name already used',
  NOT_FOUND = 'Actor not found'
}

export enum API_METHODS {
  DELETE = 'DELETE',
  GET = 'GET',
  PATCH = 'PATCH',
  POST = 'POST'
}

export enum API_URLS {
  ACTORS = '/api/actors',
  DIRECTORS = '/api/directors',
  GENRES = '/api/genres',
  MOVIES = '/api/movies',
  PASSWORDS = '/api/passwords',
  SESSIONS = '/api/sessions',
  USERS = '/api/users'
}

export enum DIRECTOR_ERROR_MESSAGES {
  INVALID_RELATIONS = 'One or more selected countries or the gender do not exist',
  NAME_ALREADY_USED = 'Name already used',
  NOT_FOUND = 'Director not found'
}

export enum GENRE_ERROR_MESSAGES {
  NAME_ALREADY_USED = 'Name already used',
  NOT_FOUND = 'Genre not found'
}

export enum HTTP_STATUS {
  OK = 200,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  NOT_FOUND = 404,
  CONFLICT = 409,
  INTERNAL_SERVER_ERROR = 500
}

export enum MOVIE_ERROR_MESSAGES {
  INVALID_GENRES = 'One or more selected genres do not exist',
  INVALID_RELATIONS = 'One or more selected countries or genres do not exist',
  NOT_FOUND = 'Movie not found'
}

/** Prisma error codes handled by the API layer */
export enum PRISMA_ERROR_CODES {
  FOREIGN_KEY_VIOLATION = 'P2003',
  RECORD_NOT_FOUND = 'P2025',
  UNIQUE_VIOLATION = 'P2002'
}

/** Messages used for a Prisma error when the caller does not provide its own */
export enum PRISMA_ERROR_MESSAGES {
  DUPLICATE_RECORD = 'A record with these values already exists',
  INVALID_RELATIONS = 'One or more related records do not exist',
  RECORD_NOT_FOUND = 'Record not found'
}

/** Builds the confirmation message shown before deleting an entity
 *
 * @param _entityType - Type of the entity about to be deleted, as shown to the user
 * @param _entityName - Name of the entity about to be deleted
 * @returns The confirmation message to display on the deletion modal
 */
export const buildDeleteConfirmationMessage = (
  _entityType: 'actor' | 'genre' | 'movie',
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

/** Builds the error message returned when a username belongs to another user
 *
 * @param _username - Username that is already registered
 * @returns The error message to display to the user
 */
export const buildUsernameTakenMessage = (_username: string): string =>
  `Username '${_username}' is already taken`

export enum PAGE_URL {
  ACTORS = '/actors',
  DIRECTORS = '/directors',
  GENRES = '/genres',
  HOME = '/',
  LOGIN = '/login',
  MOVIES = '/movies',
  USERS_CREATE = '/users/create',
  USERS_UPDATE = '/users/update'
}

export enum USER_ERROR_MESSAGES {
  DUPLICATE_EMAIL = 'A user with this email already exists',
  INVALID_CREDENTIALS = 'Username or password is incorrect',
  MISSING_FIELDS = 'Username, email and password are required',
  PASSWORD_MISMATCH = 'Both passwords do not match',
  SESSION_EXPIRED = 'Session expired, please log in again',
  UNEXPECTED = 'Something went wrong while creating the user'
}

export const SESSION_COOKIE_NAME = 'session'

export enum ACTOR_LABELS {
  NEW_BTN = '+ New Actor',
  NO_DATA = 'There are not registered Actors',
  NO_SEARCH_DATA = 'There are no registered actors based on your search',
  TITLE = 'List of Actors'
}

export enum ACTOR_SUCCESS_MESSAGES {
  CREATE = 'Actor created',
  DELETE = 'Actor deleted',
  UPDATE = 'Actor updated'
}

/** Prisma `include` used to fetch a record with its related countries */
export const INCLUDE_COUNTRIES = { countries: { include: { country: true } } } as const

export enum COMMON_ERROR_MESSAGES {
  FORM_ERRORS = 'Check the form messages',
  UNEXPECTED = 'Something went wrong, please try again'
}

export enum COMMON_LABELS {
  CANCEL = 'Cancel',
  CONFIRM = 'Confirm',
  DELETE = 'Delete',
  EDIT = 'Edit',
  NEW_BTN = 'Create a new one',
  OPTIONS = 'Options',
  SEARCH_BY_NAME = 'Search by name',
  VIEW = 'View'
}

export enum DIRECTOR_LABELS {
  NEW_BTN = '+ New Director',
  NO_DATA = 'There are not registered Directors',
  NO_SEARCH_DATA = 'There are no registered directors based on your search',
  TITLE = 'List of Directors'
}

export enum DIRECTOR_SUCCESS_MESSAGES {
  CREATE = 'Director created'
}

export enum GENRE_LABELS {
  NEW_BTN = '+ New Genre',
  NO_DATA = 'There are not registered Genres',
  NO_SEARCH_DATA = 'There are no registered genres based on your search',
  TITLE = 'List of Genres'
}

export enum GENRE_SUCCESS_MESSAGES {
  CREATE = 'Genre created',
  DELETE = 'Genre deleted'
}

export enum MOVIE_LABELS {
  NEW_BTN = '+ New Movie',
  NO_DATA = 'There are not registered Movies',
  NO_SEARCH_DATA = 'There are no registered movies based on your search',
  TITLE = 'List of Movies'
}

export enum MOVIE_SUCCESS_MESSAGES {
  CREATE = 'Movie created',
  DELETE = 'Movie deleted',
  UPDATE = 'Movie updated'
}
