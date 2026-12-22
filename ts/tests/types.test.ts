import { describe, expect, it } from 'vitest'

import { HttpError } from '../types/api'
import {
  ActorUpdateSchema,
  GenreDeleteSchema,
  MovieCreateSchema,
  MovieDeleteSchema,
  MovieUpdateSchema
} from '../types/entities'

describe('HttpError', () => {
  it('carries the given status and message, and identifies itself as an HttpError', () => {
    const error = new HttpError(409, 'A user with this email already exists')

    expect(error.status).toBe(409)
    expect(error.message).toBe('A user with this email already exists')
    expect(error.name).toBe('HttpError')
    expect(error).toBeInstanceOf(Error)
  })
})

describe('ActorUpdateSchema', () => {
  const validActor = {
    bornDate: '1964-09-02T00:00:00.000Z',
    countries: 'country-1',
    deadDate: '',
    genderId: 'gender-1',
    id: '7c3c1a2e-6666-4a1a-9a1a-000000000001',
    lastName: 'Reeves',
    name: 'Keanu'
  }

  it('accepts a payload with a uuid id', () => {
    expect(ActorUpdateSchema.safeParse(validActor).success).toBe(true)
  })

  it('rejects a missing or non-uuid id', () => {
    const withoutId: Partial<typeof validActor> = { ...validActor }
    delete withoutId.id

    expect(ActorUpdateSchema.safeParse(withoutId).success).toBe(false)
    expect(ActorUpdateSchema.safeParse({ ...validActor, id: 'abc' }).success).toBe(false)
  })

  it('keeps the create rules: short names and unknown keys are rejected', () => {
    expect(ActorUpdateSchema.safeParse({ ...validActor, name: 'a' }).success).toBe(false)
    expect(ActorUpdateSchema.safeParse({ ...validActor, extra: 'x' }).success).toBe(false)
  })
})

describe('MovieCreateSchema / MovieUpdateSchema', () => {
  const validMovie = {
    countries: 'country-1,country-2',
    name: 'The Matrix',
    releaseYear: '1999'
  }

  it('accepts a movie with at least one country', () => {
    expect(MovieCreateSchema.safeParse(validMovie).success).toBe(true)
    expect(
      MovieUpdateSchema.safeParse({ ...validMovie, id: '8f3c1a2e-1111-4a1a-9a1a-000000000001' })
        .success
    ).toBe(true)
  })

  it('accepts a null or omitted description', () => {
    expect(MovieCreateSchema.safeParse({ ...validMovie, description: null }).success).toBe(true)
    expect(MovieCreateSchema.safeParse(validMovie).success).toBe(true)
    expect(
      MovieCreateSchema.safeParse({ ...validMovie, description: 'x'.repeat(301) }).success
    ).toBe(false)
  })

  it('rejects an empty countries string with the required-country message', () => {
    const result = MovieCreateSchema.safeParse({ ...validMovie, countries: '' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('At least one country is required')
  })

  it('rejects a countries string made only of commas', () => {
    const result = MovieCreateSchema.safeParse({ ...validMovie, countries: ',' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('At least one country is required')
  })

  it('rejects a missing countries field', () => {
    const withoutCountries = { name: validMovie.name, releaseYear: validMovie.releaseYear }

    expect(MovieCreateSchema.safeParse(withoutCountries).success).toBe(false)
  })

  it('rejects the removed countryMade field as an unknown key', () => {
    expect(MovieCreateSchema.safeParse({ ...validMovie, countryMade: 'USA' }).success).toBe(false)
  })
})

describe('MovieDeleteSchema', () => {
  it('accepts a uuid id only', () => {
    expect(
      MovieDeleteSchema.safeParse({ id: '8f3c1a2e-1111-4a1a-9a1a-000000000001' }).success
    ).toBe(true)
    expect(MovieDeleteSchema.safeParse({ id: 'abc' }).success).toBe(false)
    expect(MovieDeleteSchema.safeParse({}).success).toBe(false)
    expect(
      MovieDeleteSchema.safeParse({ extra: 'x', id: '8f3c1a2e-1111-4a1a-9a1a-000000000001' })
        .success
    ).toBe(false)
  })
})

describe('GenreDeleteSchema', () => {
  it('accepts a uuid id only', () => {
    const id = '8f3c1a2e-1111-4a1a-9a1a-000000000001'

    expect(GenreDeleteSchema.safeParse({ id }).success).toBe(true)
    expect(GenreDeleteSchema.safeParse({ id: 'abc' }).success).toBe(false)
    expect(GenreDeleteSchema.safeParse({}).success).toBe(false)
    expect(GenreDeleteSchema.safeParse({ extra: 'x', id }).success).toBe(false)
  })
})
