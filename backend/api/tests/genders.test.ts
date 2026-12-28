import { HttpError } from '@ts-types/api'
import { HTTP_STATUS } from '@ts/constants'
import { genderMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getGenderList } from '../genders'
import { prismaMock, resetPrismaMock } from '../mocks/prisma'

vi.mock('../../prisma', () => import('../mocks/prisma'))

beforeEach(() => {
  resetPrismaMock()
})

describe('getGenderList', () => {
  it('resolves every registered gender', async () => {
    prismaMock.Genders.all.mockResolvedValue(genderMocks)

    const result = await getGenderList(null)

    expect(prismaMock.Genders.all).toHaveBeenCalledWith({})
    expect(result).toEqual(genderMocks)
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Genders.all.mockRejectedValue(new Error('connection refused'))

    await expect(getGenderList(null)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})
