import { beforeEach, describe, expect, it } from 'vitest'

import { directorMocks } from '../../ts/mocks'
import {
  $contextDirectorList,
  addDirectorToListContext,
  setDirectorListOnContext
} from '../directors'

beforeEach(() => {
  $contextDirectorList.set([])
})

describe('setDirectorListOnContext', () => {
  it('replaces the director list atom with the given list', () => {
    setDirectorListOnContext(directorMocks)

    expect($contextDirectorList.get()).toEqual(directorMocks)
  })
})

describe('addDirectorToListContext', () => {
  it('appends the given director to the end of the list, keeping its id unchanged', () => {
    setDirectorListOnContext(directorMocks)
    const newDirector = { ...directorMocks[0], id: 'new-director-id', name: 'New Director' }

    addDirectorToListContext(newDirector)

    expect($contextDirectorList.get()).toEqual([...directorMocks, newDirector])
  })
})
