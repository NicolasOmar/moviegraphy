import type { Dayjs } from 'dayjs'

import { HTTP_STATUS, USER_ERROR_MESSAGES } from './constants'
import { HttpError } from './types/api'

/** Converts a raw data object into a FormData for API consumption
 *
 * @param _rawFormData - A generic data object which shape is provided by the user
 * @returns A `FormData` object fo be sended from the React component to the `/pages/api` routes and be handled
 */
export const parseModelToFormData = <UserDefinedModel extends object>(
  _rawFormData: UserDefinedModel
): FormData => {
  const _formData = new FormData()

  ;(Object.keys(_rawFormData) as Array<keyof UserDefinedModel>).forEach(key =>
    _formData.append(String(key), String(_rawFormData[key]))
  )

  return _formData
}

/** Sort of inverted `parseModelToFormData` method. Used to parse a `FormData`
 * object into a user-defined data object
 *
 * @param _formData - A `FormData` object to be parsed
 * @returns A user-defined data object
 */
export const parseFormDataToModel = <UserDefinedModel extends object>(
  _formData: FormData
): UserDefinedModel => {
  return Array.from(_formData.entries()).reduce((_finalModel, [_formDataKey, _formDataValue]) => {
    const parsedFormDataValue =
      _formDataValue === 'null' || _formDataValue === 'undefined' ? null : _formDataValue

    return {
      ..._finalModel,
      [_formDataKey]: parsedFormDataValue
    }
  }, {} as UserDefinedModel)
}

/** Handles an API `Request` and obtains its `FormData` object to be parsed
 * into a user-defined data object using `parseFormDataToModel`
 *
 * @param _requestObject - A `Request` object obtained from a `APIRoute` request
 * @returns A user-defined data object inside a promise
 */
export const parseRequestToModel = async <UserDefinedModel extends object>(
  _requestObject: Request
): Promise<UserDefinedModel> => {
  const extractedFormData = await _requestObject.formData()

  return parseFormDataToModel<UserDefinedModel>(extractedFormData)
}

/** Normalizes a concatenated list of id strings into a clean list of individual ones
 *
 * - Accepts either a comma (or specific separator) separated string (as sent through `FormData`) or an array
 * - Filters out empty values, so an unselected/empty field never yields a bogus id
 * - Removes duplicated values, so a repeated id never breaks the relation's composite primary key
 *
 * @param _concatenatedString - Raw `genres` value coming from a form submission
 * @param _separator - `_concatenatedString` separator to return the individual ones. Is a comma (`,`) by default
 * @returns An array of unique, non-empty strings
 */
export const parseIdStringToArray = (
  _concatenatedString: string | string[],
  _separator: string = ','
): string[] => [
  ...new Set(
    (Array.isArray(_concatenatedString)
      ? _concatenatedString
      : _concatenatedString.split(_separator)
    ).filter(Boolean)
  )
]

/** Reads the Prisma error code (like `P2025`) from an unknown thrown value
 *
 * @param _error - The error to inspect
 * @returns The error's `code` if it has a string one, `undefined` otherwise
 */
export const getPrismaErrorCode = (_error: unknown): string | undefined => {
  const errorCode = (_error as null | { code?: unknown })?.code

  return typeof errorCode === 'string' ? errorCode : undefined
}

/** Extract Response's success message from the `/pages/api` request and
 * displays it as a user-defined entity (which is `object` by default)
 *
 * @param _response - An API `Response` (in this case, a success)
 * @returns An common `object` or an user-defined one to be displayed by the front-end
 */
export const parseResponseMessageToEntity = async <OutputEntity = object>(
  _response: Response
): Promise<OutputEntity> => {
  return (await _response.json()).message as OutputEntity
}

/** Extract Response's error message from the `/pages/api` request and
 * displays it (even if is an array of strings, it joins them)
 *
 * @param _response - An API `Response` (in this case, an error)
 * @returns A single string to be displayed by the front-end
 */
export const parseResponseErrorToMessage = async (_response: Response) => {
  const errorMessage = (await _response.json()).message as string | string[]
  return Array.isArray(errorMessage) ? errorMessage.join('. ') : errorMessage
}

/** Parses a message string or a specific type of error object into a Response
 * from the `/pages/api` response to the front-end
 *
 * - Mostly used for success messages or `zod` schema errors
 *
 * @param _message - A string, list of strings or user-defined object with the mentioned message
 * @param _status - A [standard HTTP code](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
 * @returns An API Response with standard `message` and `status`
 */
export const parseMessageToResponse = <T>(
  _message: string | string[] | T,
  _status: number
): Response => new Response(JSON.stringify({ message: _message }), { status: _status })

/** Parses an error (HTTP type or unknown) into a `Response` using
 * `parseMessageToResponse`
 *
 * - Mostly used for `/pages/api` error catching (it simplifies the
 * handling into a single return function)
 *
 * - If `_error` is an instance of `HttpError`, it will parse it into
 * a `Response` based on its data
 *    - Else, it will return an `UNEXPECTED` error message because as default
 *
 * @param _error - The error to be handled
 * @returns A `Response` object to ha handled to the front-end
 */
export const parseHttpErrorToResponse = (_error: unknown): Response => {
  if (_error instanceof HttpError) {
    return parseMessageToResponse(_error.message, _error.status)
  }

  return parseMessageToResponse(USER_ERROR_MESSAGES.UNEXPECTED, HTTP_STATUS.INTERNAL_SERVER_ERROR)
}

/** Parses an error related to `Prisma` handling into an `HttpError` to be handled by
 * the `/pages/api` handlers
 *
 * - Consoles the error at the `backend/api` level
 * - If the `_error` is an instance of `Error`. It return its `message` property
 * - Else, the `_error` is stringified and returned as the message
 * - Then, it returns the parsed message with a `INTERNAL_SERVER_ERROR` HTTP code
 *
 * @param _error - The error to be handled
 * @param _apiPath - A string path to trace, locate and debug the issue at the `backend/api` level
 * @returns An `HttpError` object to be handled by `/pages/api` responses
 */
export const parseApiErrorToHttpError = (_error: unknown, _apiPath: string): HttpError => {
  console.error(_apiPath, { error: _error })

  if (_error instanceof HttpError) {
    return _error
  }

  const errorMessage = _error instanceof Error ? _error.message : String(_error)

  return new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, errorMessage)
}

/** Handles a value into a date formatted into ISO format (as standar)
 *
 * - If the _rawDate is a date, it will parse into a ISO-format string
 * - If is a string or a number, it will create a new Date to parse into ISO-format
 *
 * @param _rawDate - Date to be parsed from a string, number or a Date
 * @returns An ISO-formatted Date object
 */
export const parseValueToIsoDate = (_rawDate: Date | number | string): Date => {
  const dateIsoString =
    _rawDate instanceof Date ? _rawDate.toISOString() : new Date(_rawDate).toISOString()

  return new Date(dateIsoString)
}

/** Joins the names of a record's related entities (countries, genres...) for a table cell
 *
 * @param _namedRecords - Related records that carry a `name`
 * @returns Comma-separated names, empty when there are none
 */
export const parseNamesToText = (_namedRecords?: Array<{ name: string }>): string =>
  _namedRecords?.map(({ name }) => name).join(', ') ?? ''

/** Builds the nested `create` records that link a new or updated entity to its countries
 *
 * @param _countries - Raw `countries` value coming from a form submission
 * @returns One `{ countryId }` object per unique, non-empty id
 */
export const parseCountriesToRelations = (
  _countries: string | string[]
): Array<{ countryId: string }> =>
  parseIdStringToArray(_countries).map(_countryId => ({ countryId: _countryId }))

/** Replaces a record's country join records with the countries themselves
 *
 * @param _record - A record fetched with `INCLUDE_COUNTRIES`
 * @returns The same record with `countries` as a plain list of countries
 */
export const parseRecordCountries = <Country, Entity extends { countries: { country: Country }[] }>(
  _record: Entity
) => ({
  ..._record,
  countries: _record.countries.map(({ country }): Entity['countries'][number]['country'] => country)
})

/** Maps records into the options of a select or radio form input
 *
 * @param _namedRecords - Records that carry an `id` and a `name`
 * @returns One `{ label, value }` option per record
 */
export const parseRecordsToOptions = (_namedRecords: Array<{ id: string; name: string }>) =>
  _namedRecords.map(({ id, name }) => ({ label: name, value: id }))

/** Turns the days picked for a person's born and passed dates into what the API expects
 *
 * - Dates are stored in UTC: the picked local day is sent as its local midnight instant
 *
 * @param _bornDate - Picked born date
 * @param _deadDate - Picked passed date, if any
 * @returns Both dates as ISO strings, `deadDate` being `null` when not picked
 */
export const parsePickedDates = (_bornDate: Dayjs, _deadDate?: Dayjs | null) => ({
  bornDate: _bornDate.startOf('day').toISOString(),
  deadDate: _deadDate?.startOf('day').toISOString() ?? null
})

/** API responses carry dates as ISO strings; the lists keep `Date` objects (as the pages'
 * server-rendered rows do), so the tables and view modals show them in the user's local time
 *
 * @param _record - A person (actor, director) parsed from an API response
 * @returns The same record with `bornDate` and `deadDate` as `Date` objects
 */
export const parseRecordDates = <
  Entity extends { bornDate: Date | string; deadDate?: Date | null | string }
>(
  _record: Entity
) => ({
  ..._record,
  bornDate: new Date(_record.bornDate),
  deadDate: _record.deadDate ? new Date(_record.deadDate) : null
})

/** Adds the cell renderers shared by the people (actors, directors) tables
 *
 * - `bornDate` and `deadDate` are stored in UTC and shown in the user's local time
 * - `countries` is shown as comma-joined names
 * - `genderId` is shown as the gender's name, or as the raw id when unknown
 *
 * @param _columns - Table columns, identified by their `dataIndex`
 * @param _genderList - Genders used to name the `genderId` column
 * @returns The columns with their `render` functions; other columns are returned as received
 */
export const parsePersonColumns = <Column extends { dataIndex?: unknown }>(
  _columns: Column[],
  _genderList: Array<{ id: string; name: string }>
) =>
  _columns.map(_column => {
    switch (_column.dataIndex) {
      case 'bornDate':
      case 'deadDate':
        return {
          ..._column,
          render: (_date: Date | null | string) =>
            _date ? new Date(_date).toLocaleDateString() : ''
        }
      case 'countries':
        return { ..._column, render: parseNamesToText }
      case 'genderId':
        return {
          ..._column,
          render: (_genderId: string) =>
            _genderList.find(({ id }) => id === _genderId)?.name ?? _genderId
        }
      default:
        return _column
    }
  })
