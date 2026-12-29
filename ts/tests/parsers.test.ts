import { HttpError } from '@ts-types/api'
import {
  HTTP_STATUS,
  PRISMA_ERROR_CODES,
  PRISMA_ERROR_MESSAGES,
  USER_ERROR_MESSAGES
} from '@ts/constants'
import dayjs from 'dayjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { actorMocks, countryMocks, genderMocks, genreMocks, movieMocks } from '../mocks'
import {
  assertRecordFound,
  parseApiErrorToHttpError,
  parseCountriesToRelations,
  parseFormDataToModel,
  parseGenreToViewContent,
  parseHttpErrorToResponse,
  parseIdStringToArray,
  parseIdToName,
  parseMessageToResponse,
  parseModelToFormData,
  parseMovieToViewContent,
  parseNamesToText,
  parsePersonColumns,
  parsePersonToViewContent,
  parsePickedDates,
  parseRawDateToIsoDate,
  parseRecordCountries,
  parseRecordDates,
  parseRecordsToOptions,
  parseRequestToModel,
  parseResponseErrorToMessage,
  parseRowsToNestedCreate
} from '../parsers'

describe('parseModelToFormData', () => {
  it('serializes every field of the given model into string-coerced FormData entries', () => {
    const [movie] = movieMocks

    const formData = parseModelToFormData(movie)

    expect(formData.get('id')).toBe(movie.id)
    expect(formData.get('name')).toBe(movie.name)
    expect(formData.get('description')).toBe(movie.description)
    expect(formData.get('releaseYear')).toBe(String(movie.releaseYear))
  })
})

describe('parseFormDataToModel', () => {
  it('round-trips a model through FormData back into a plain object with string values', () => {
    const [movie] = movieMocks
    const formData = parseModelToFormData(movie)

    const parsedModel = parseFormDataToModel<Record<string, string>>(formData)

    expect(parsedModel).toEqual({
      description: movie.description,
      id: movie.id,
      name: movie.name,
      releaseYear: String(movie.releaseYear),
      userId: movie.userId
    })
  })

  it('keeps only the last value when a key appears more than once in the FormData', () => {
    const formData = new FormData()
    formData.append('name', 'The Matrix')
    formData.append('name', 'The Matrix Reloaded')

    const parsedModel = parseFormDataToModel<{ name: string }>(formData)

    expect(parsedModel).toEqual({ name: 'The Matrix Reloaded' })
  })
})

describe('parseRequestToModel', () => {
  it('extracts the request formData body into a plain model object', async () => {
    const [movie] = movieMocks
    const formData = parseModelToFormData(movie)
    const request = new Request('http://localhost/api/movies', { body: formData, method: 'POST' })

    const parsedModel = await parseRequestToModel<Record<string, string>>(request)

    expect(parsedModel).toEqual({
      description: movie.description,
      id: movie.id,
      name: movie.name,
      releaseYear: String(movie.releaseYear),
      userId: movie.userId
    })
  })
})

describe('parseIdStringToArray dedupe', () => {
  it('removes repeated ids from strings and arrays, keeping first-seen order', () => {
    expect(parseIdStringToArray('a,b,a')).toEqual(['a', 'b'])
    expect(parseIdStringToArray(['a', 'a', 'b'])).toEqual(['a', 'b'])
  })
})

describe('parseNamesToText', () => {
  it('joins the country names with a comma and a space', () => {
    expect(parseNamesToText(countryMocks)).toBe(countryMocks.map(({ name }) => name).join(', '))
  })

  it('joins genre names the same way', () => {
    expect(parseNamesToText(genreMocks)).toBe(genreMocks.map(({ name }) => name).join(', '))
  })

  it('joins the names with a custom separator', () => {
    expect(parseNamesToText([{ name: 'Drama' }, { name: 'Action' }], ' / ')).toBe('Drama / Action')
  })

  it('returns an empty string for undefined or empty lists', () => {
    expect(parseNamesToText(undefined)).toBe('')
    expect(parseNamesToText([])).toBe('')
  })
})

describe('parseIdStringToArray', () => {
  it('splits a comma-separated string into its individual ids', () => {
    expect(parseIdStringToArray('genre-1,genre-2')).toEqual(['genre-1', 'genre-2'])
  })

  it('returns an array unchanged, aside from dropping empty entries', () => {
    expect(parseIdStringToArray(['genre-1', '', 'genre-2'])).toEqual(['genre-1', 'genre-2'])
  })

  it('returns an empty array for an empty string instead of a bogus single id', () => {
    expect(parseIdStringToArray('')).toEqual([])
  })

  it('splits using a custom separator when one is provided', () => {
    expect(parseIdStringToArray('country-1|country-2', '|')).toEqual(['country-1', 'country-2'])
  })
})

describe('parseResponseErrorToMessage', () => {
  it('returns the message as-is when the response body carries a single string', async () => {
    const response = new Response(JSON.stringify({ message: 'Name is required' }))

    expect(await parseResponseErrorToMessage(response)).toBe('Name is required')
  })

  it('joins the messages with ". " when the response body carries an array', async () => {
    const response = new Response(
      JSON.stringify({ message: ['Name is required', 'Email is invalid'] })
    )

    expect(await parseResponseErrorToMessage(response)).toBe('Name is required. Email is invalid')
  })
})

describe('parseMessageToResponse', () => {
  it('wraps the given message and status into a Response with a JSON body', async () => {
    const response = parseMessageToResponse('Movie created', HTTP_STATUS.OK)

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(await response.json()).toEqual({ message: 'Movie created' })
  })
})

describe('assertRecordFound', () => {
  it('returns the found record', () => {
    expect(assertRecordFound(movieMocks[0])).toBe(movieMocks[0])
  })

  it.each([
    [undefined, PRISMA_ERROR_MESSAGES.RECORD_NOT_FOUND],
    ['custom', 'custom']
  ])('throws a 404 HttpError when there is no record (message: %s)', (message, expected) => {
    expect(() => assertRecordFound(null, message)).toThrow(
      new HttpError(HTTP_STATUS.NOT_FOUND, expected)
    )
  })
})

describe('parseRowsToNestedCreate', () => {
  const relation = { create: (_rows: string[]) => ({ created: _rows }) }

  it('builds a single create write with all the rows', () => {
    expect(parseRowsToNestedCreate(relation, ['a', 'b'])).toEqual([{ created: ['a', 'b'] }])
  })

  it('builds no writes when there are no rows, as Prisma rejects empty creates', () => {
    expect(parseRowsToNestedCreate(relation, [])).toEqual([])
  })
})

describe('parseApiErrorToHttpError', () => {
  const apiPath = '[POST /api/test]'

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  const defaults = [
    [
      PRISMA_ERROR_CODES.UNIQUE_VIOLATION,
      HTTP_STATUS.CONFLICT,
      PRISMA_ERROR_MESSAGES.DUPLICATE_RECORD
    ],
    [
      PRISMA_ERROR_CODES.FOREIGN_KEY_VIOLATION,
      HTTP_STATUS.BAD_REQUEST,
      PRISMA_ERROR_MESSAGES.INVALID_RELATIONS
    ]
  ] as const

  it.each(defaults)('maps %s to its default status and message', (sqlState, status, message) => {
    expect(parseApiErrorToHttpError({ sqlState }, apiPath)).toEqual(new HttpError(status, message))
  })

  it.each(defaults)('keeps the default status of %s with a string override', (sqlState, status) => {
    expect(parseApiErrorToHttpError({ sqlState }, apiPath, { [sqlState]: 'custom' })).toEqual(
      new HttpError(status, 'custom')
    )
  })

  it('replaces status and message with an object override', () => {
    const result = parseApiErrorToHttpError({ sqlState: '23505' }, apiPath, {
      [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: {
        message: 'custom',
        status: HTTP_STATUS.BAD_REQUEST
      }
    })

    expect(result).toEqual(new HttpError(HTTP_STATUS.BAD_REQUEST, 'custom'))
  })

  it('ignores the overrides of other codes', () => {
    const result = parseApiErrorToHttpError({ sqlState: '23503' }, apiPath, {
      [PRISMA_ERROR_CODES.UNIQUE_VIOLATION]: 'custom'
    })

    expect(result).toEqual(
      new HttpError(HTTP_STATUS.BAD_REQUEST, PRISMA_ERROR_MESSAGES.INVALID_RELATIONS)
    )
  })

  it('returns an HttpError unchanged', () => {
    const originalError = new HttpError(HTTP_STATUS.CONFLICT, USER_ERROR_MESSAGES.DUPLICATE_EMAIL)

    expect(parseApiErrorToHttpError(originalError, apiPath)).toBe(originalError)
  })

  it.each([
    ['an unknown Error', new Error('db down'), 'db down'],
    [
      'an unhandled PostgreSQL code',
      Object.assign(new Error('timeout'), { sqlState: '57014' }),
      'timeout'
    ],
    ['a non-Error value', 'connection refused', 'connection refused'],
    ['null', null, 'null']
  ])('turns %s into a 500 carrying its message', (_case, error, message) => {
    expect(parseApiErrorToHttpError(error, apiPath)).toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, message)
    )
  })

  it('consoles the error with its api path', () => {
    const error = new Error('db down')

    parseApiErrorToHttpError(error, apiPath)

    expect(console.error).toHaveBeenCalledWith(apiPath, { error })
  })
})

describe('parseHttpErrorToResponse', () => {
  it('carries the status and message of an HttpError over to the Response', async () => {
    const response = parseHttpErrorToResponse(
      new HttpError(HTTP_STATUS.CONFLICT, USER_ERROR_MESSAGES.DUPLICATE_EMAIL)
    )

    expect(response.status).toBe(HTTP_STATUS.CONFLICT)
    expect(await response.json()).toEqual({ message: USER_ERROR_MESSAGES.DUPLICATE_EMAIL })
  })

  it('masks any non-HttpError value behind a generic 500 response', async () => {
    const response = parseHttpErrorToResponse(new Error('unexpected failure'))

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    expect(await response.json()).toEqual({ message: USER_ERROR_MESSAGES.UNEXPECTED })
  })
})

describe('parseRawDateToIsoDate', () => {
  it('rebuilds a Date instance through an ISO round-trip', () => {
    const original = new Date('2024-01-15T10:30:00.000Z')

    const result = parseRawDateToIsoDate(original)

    expect(result.toISOString()).toBe(original.toISOString())
  })

  it('parses a date string into a Date matching its ISO representation', () => {
    const result = parseRawDateToIsoDate('2024-01-15')

    expect(result.toISOString()).toBe(new Date('2024-01-15').toISOString())
  })

  it('parses a timestamp number into a Date matching its ISO representation', () => {
    const timestamp = 1705315800000

    const result = parseRawDateToIsoDate(timestamp)

    expect(result.toISOString()).toBe(new Date(timestamp).toISOString())
  })
})

describe('parseCountriesToRelations', () => {
  it('builds one record per unique, non-empty country id', () => {
    expect(parseCountriesToRelations('country-1,,country-2,country-1')).toEqual([
      { countryId: 'country-1' },
      { countryId: 'country-2' }
    ])
  })

  it('returns an empty list when no country was selected', () => {
    expect(parseCountriesToRelations('')).toEqual([])
  })
})

describe('parseRecordCountries', () => {
  it('replaces the join records with their countries and keeps the other fields', () => {
    const [country] = countryMocks

    expect(parseRecordCountries({ countries: [{ country }], id: 'record-1' })).toEqual({
      countries: [country],
      id: 'record-1'
    })
  })
})

describe('parseRecordsToOptions', () => {
  it('maps each record into a label/value option', () => {
    expect(parseRecordsToOptions([{ id: 'id-1', name: 'First' }])).toEqual([
      { label: 'First', value: 'id-1' }
    ])
  })

  it('returns no options for an empty list', () => {
    expect(parseRecordsToOptions([])).toEqual([])
  })
})

describe('parsePickedDates', () => {
  it('returns the local midnight of each picked day as an ISO string', () => {
    expect(parsePickedDates(dayjs('1961-07-30T15:30'), dayjs('2020-01-15T23:00'))).toEqual({
      bornDate: new Date(1961, 6, 30).toISOString(),
      deadDate: new Date(2020, 0, 15).toISOString()
    })
  })

  it.each([undefined, null])('returns a null passed date when it is %s', _deadDate => {
    expect(parsePickedDates(dayjs('1961-07-30'), _deadDate).deadDate).toBeNull()
  })
})

describe('parseRecordDates', () => {
  it('turns both dates into Date objects, keeping the rest of the record', () => {
    const record = {
      bornDate: '1961-07-30T03:00:00.000Z',
      deadDate: '2020-01-15T03:00:00.000Z',
      name: 'Laurence'
    }

    expect(parseRecordDates(record)).toEqual({
      bornDate: new Date(record.bornDate),
      deadDate: new Date(record.deadDate),
      name: record.name
    })
  })

  it('returns a null passed date when the record has none', () => {
    expect(
      parseRecordDates({ bornDate: '1961-07-30T03:00:00.000Z', deadDate: null }).deadDate
    ).toBeNull()
  })
})

describe('parsePersonColumns', () => {
  const genderList = [{ id: 'gender-id', name: 'Female' }]
  const renderCell = (_dataIndex: string, _value: unknown) => {
    const [column] = parsePersonColumns([{ dataIndex: _dataIndex }], genderList)

    return 'render' in column ? (column.render as (_cell: unknown) => string)(_value) : undefined
  }

  it.each(['bornDate', 'deadDate'])('renders %s as a local date, empty when missing', _column => {
    const date = '1961-07-30T03:00:00.000Z'

    expect(renderCell(_column, date)).toBe(new Date(date).toLocaleDateString())
    expect(renderCell(_column, null)).toBe('')
  })

  it('renders countries as comma-joined names', () => {
    expect(renderCell('countries', [{ name: 'Chile' }, { name: 'Peru' }])).toBe('Chile, Peru')
  })

  it('renders the gender name, falling back to the raw id when unknown', () => {
    expect(renderCell('genderId', 'gender-id')).toBe('Female')
    expect(renderCell('genderId', 'unknown-id')).toBe('unknown-id')
  })

  it('returns any other column as received', () => {
    const column = { dataIndex: 'name' }

    expect(parsePersonColumns([column], genderList)[0]).toBe(column)
  })
})

describe('parseIdToName', () => {
  it('returns the name of the matching record, or the raw id when unknown', () => {
    expect(parseIdToName(genderMocks, genderMocks[1].id)).toBe(genderMocks[1].name)
    expect(parseIdToName(genderMocks, 'unknown-id')).toBe('unknown-id')
  })
})

describe('parseGenreToViewContent', () => {
  it('shows the amount of movies, being 0 when missing', () => {
    expect(parseGenreToViewContent({ ...genreMocks[0], moviesAmount: 3 })).toEqual([
      { label: 'N of movies', value: 3 }
    ])
    expect(parseGenreToViewContent(genreMocks[0])).toEqual([{ label: 'N of movies', value: 0 }])
  })
})

describe('parseMovieToViewContent', () => {
  it('returns the labelled rows in order, with its relations as names', () => {
    const [movie] = movieMocks

    expect(
      parseMovieToViewContent({ ...movie, countries: countryMocks, genres: genreMocks })
    ).toEqual([
      { label: 'Description', value: movie.description },
      { label: 'Year of release', value: movie.releaseYear },
      { label: 'Countries', value: countryMocks.map(({ name }) => name).join(', ') },
      { label: 'Genres', value: 'Sci-Fi, Comedy' }
    ])
  })

  it('returns empty relations when they were not loaded', () => {
    expect(parseMovieToViewContent(movieMocks[0]).slice(2)).toEqual([
      { label: 'Countries', value: '' },
      { label: 'Genres', value: '' }
    ])
  })
})

describe('parsePersonToViewContent', () => {
  it('returns the labelled rows in order, with the gender and countries as names', () => {
    const person = { ...actorMocks[0], countries: [countryMocks[0]], genderId: genderMocks[1].id }

    expect(parsePersonToViewContent(person, genderMocks)).toEqual([
      { label: 'Born date', value: person.bornDate },
      { label: 'Passed date', value: null },
      { label: 'Gender', value: genderMocks[1].name },
      { label: 'Countries', value: countryMocks[0].name }
    ])
  })
})
