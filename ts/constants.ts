/** Error messages returned by the actors API (used at `/backend/api/actors`) */
export enum ACTOR_ERROR_MESSAGES {
  INVALID_RELATIONS = 'One or more selected countries or the gender do not exist',
  NAME_ALREADY_USED = 'Name already used',
  NOT_FOUND = 'Actor not found'
}

/** HTTP methods used by the front-end when calling the `/pages/api` endpoints */
export enum API_METHODS {
  DELETE = 'DELETE',
  GET = 'GET',
  PATCH = 'PATCH',
  POST = 'POST'
}

/** Base URLs of the `/pages/api` endpoints. Append `/[id]` to get a single record, where the entity supports it */
export enum API_URLS {
  ACTORS = '/api/actors',
  DIRECTORS = '/api/directors',
  GENRES = '/api/genres',
  MOVIES = '/api/movies',
  PASSWORDS = '/api/passwords',
  SESSIONS = '/api/sessions',
  USERS = '/api/users'
}

/** Error messages returned by the directors API (used at `/backend/api/directors`) */
export enum DIRECTOR_ERROR_MESSAGES {
  INVALID_RELATIONS = 'One or more selected countries or the gender do not exist',
  NAME_ALREADY_USED = 'Name already used',
  NOT_FOUND = 'Director not found'
}

/** Error messages returned by the genres API (used at `/backend/api/genres`) */
export enum GENRE_ERROR_MESSAGES {
  NAME_ALREADY_USED = 'Name already used',
  NOT_FOUND = 'Genre not found'
}

/** HTTP status codes returned by the API and checked by the front-end */
export enum HTTP_STATUS {
  OK = 200,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  NOT_FOUND = 404,
  CONFLICT = 409,
  INTERNAL_SERVER_ERROR = 500
}

/** Error messages returned by the movies API (used at `/backend/api/movies`) */
export enum MOVIE_ERROR_MESSAGES {
  INVALID_GENRES = 'One or more selected genres do not exist',
  INVALID_RELATIONS = 'One or more selected countries or genres do not exist',
  NOT_FOUND = 'Movie not found'
}

/** URLs of the site's pages, used for navigation links and redirects */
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

/** PostgreSQL error codes (carried in the `sqlState` of the errors thrown by Prisma) handled by the API layer */
export enum PRISMA_ERROR_CODES {
  FOREIGN_KEY_VIOLATION = '23503',
  UNIQUE_VIOLATION = '23505'
}

/** Messages used for a Prisma error when the caller does not provide its own */
export enum PRISMA_ERROR_MESSAGES {
  DUPLICATE_RECORD = 'A record with these values already exists',
  INVALID_RELATIONS = 'One or more related records do not exist',
  RECORD_NOT_FOUND = 'Record not found'
}

/** Error messages related to users, passwords and sessions
 *
 * - `UNEXPECTED` is also the fallback of `parseHttpErrorToResponse` for any error that is not an `HttpError`
 */
export enum USER_ERROR_MESSAGES {
  DUPLICATE_EMAIL = 'A user with this email already exists',
  INVALID_CREDENTIALS = 'Username or password is incorrect',
  MISSING_FIELDS = 'Username, email and password are required',
  PASSWORD_MISMATCH = 'Both passwords do not match',
  SESSION_EXPIRED = 'Session expired, please log in again',
  UNEXPECTED = 'Something went wrong while creating the user'
}

/** Name of the cookie that stores the logged user's session token */
export const SESSION_COOKIE_NAME = 'session'

/** Texts displayed on the actors page (title, create button and empty states) */
export enum ACTOR_LABELS {
  NEW_BTN = '+ New Actor',
  NO_DATA = 'There are not registered Actors',
  NO_SEARCH_DATA = 'There are no registered actors based on your search',
  TITLE = 'List of Actors'
}

/** Notifications displayed after an actor is created, updated or deleted */
export enum ACTOR_SUCCESS_MESSAGES {
  CREATE = 'Actor created',
  DELETE = 'Actor deleted',
  UPDATE = 'Actor updated'
}

/** Error notifications shared by all the forms, not related to a specific entity */
export enum COMMON_ERROR_MESSAGES {
  FORM_ERRORS = 'Check the form messages',
  UNEXPECTED = 'Something went wrong, please try again'
}

/** Texts shared by the pages, tables and modals, not related to a specific entity */
export enum COMMON_LABELS {
  CANCEL = 'Cancel',
  CONFIRM = 'Confirm',
  DELETE = 'Delete',
  EDIT = 'Edit',
  NEW_BTN = 'Create a new one',
  OPTIONS = 'Options',
  SEARCH_BY_NAME = 'Search by name',
  UPDATE = 'Update',
  VIEW = 'View'
}

/** Texts displayed on the directors page (title, create button and empty states) */
export enum DIRECTOR_LABELS {
  NEW_BTN = '+ New Director',
  NO_DATA = 'There are not registered Directors',
  NO_SEARCH_DATA = 'There are no registered directors based on your search',
  TITLE = 'List of Directors'
}

/** Notifications displayed after a director is created, updated or deleted */
export enum DIRECTOR_SUCCESS_MESSAGES {
  CREATE = 'Director created',
  DELETE = 'Director deleted',
  UPDATE = 'Director updated'
}

/** Row labels of the view modals, worded as the tables' columns */
export enum FIELD_LABELS {
  BORN_DATE = 'Born date',
  COUNTRIES = 'Countries',
  DEAD_DATE = 'Passed date',
  DESCRIPTION = 'Description',
  GENDER = 'Gender',
  GENRES = 'Genres',
  MOVIES_AMOUNT = 'N of movies',
  RELEASE_YEAR = 'Year of release'
}

/** Texts displayed on the genres page (title, create button and empty states) */
export enum GENRE_LABELS {
  NEW_BTN = '+ New Genre',
  NO_DATA = 'There are not registered Genres',
  NO_SEARCH_DATA = 'There are no registered genres based on your search',
  TITLE = 'List of Genres'
}

/** Notifications displayed after a genre is created or deleted */
export enum GENRE_SUCCESS_MESSAGES {
  CREATE = 'Genre created',
  DELETE = 'Genre deleted'
}

/** Texts displayed on the movies page (title, create button and empty states) */
export enum MOVIE_LABELS {
  NEW_BTN = '+ New Movie',
  NO_DATA = 'There are not registered Movies',
  NO_SEARCH_DATA = 'There are no registered movies based on your search',
  TITLE = 'List of Movies'
}

/** Notifications displayed after a movie is created, updated or deleted */
export enum MOVIE_SUCCESS_MESSAGES {
  CREATE = 'Movie created',
  DELETE = 'Movie deleted',
  UPDATE = 'Movie updated'
}
