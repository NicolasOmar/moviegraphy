import { describe, expect, it } from 'vitest'

import { HttpError } from '../types/api'
import { ActorUpdateSchema } from '../types/entities'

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
