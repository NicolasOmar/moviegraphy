import { HttpError } from '@ts-types/api'
import { HTTP_STATUS } from '@ts/constants'
import { countryMocks } from '@ts/mocks'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getCountryList } from '../countries'
import { prismaMock, resetPrismaMock } from '../mocks/prisma'

vi.mock('../../prisma', () => import('../mocks/prisma'))

beforeEach(() => {
  resetPrismaMock()
})

describe('getCountryList', () => {
  it('resolves every registered country', async () => {
    prismaMock.Countries.all.mockResolvedValue(countryMocks)

    const result = await getCountryList(null)

    expect(prismaMock.Countries.all).toHaveBeenCalledWith({})
    expect(result).toEqual(countryMocks)
  })

  it('wraps a rejection into a 500 HttpError carrying the original message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    prismaMock.Countries.all.mockRejectedValue(new Error('connection refused'))

    await expect(getCountryList(null)).rejects.toEqual(
      new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'connection refused')
    )
  })
})
