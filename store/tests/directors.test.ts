import { beforeEach, describe, expect, it } from 'vitest'

import { directorMocks } from '../../ts/mocks'
import {
  $contextDirectorList,
  $contextSelectedDirector,
  addDirectorToListContext,
  deleteDirectorOnListContext,
  setDirectorListOnContext,
  updateDirectorOnListContext,
  updateSelectedDirectorOnContext
} from '../directors'

beforeEach(() => {
  $contextDirectorList.set([])
  $contextSelectedDirector.set(null)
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

describe('updateDirectorOnListContext', () => {
  it('replaces only the director with the same id, keeping the order', () => {
    setDirectorListOnContext(directorMocks)
    const updatedDirector = { ...directorMocks[0], name: 'Updated Director' }

    updateDirectorOnListContext(updatedDirector)

    expect($contextDirectorList.get()).toEqual([updatedDirector, ...directorMocks.slice(1)])
  })

  it('leaves the list unchanged when no director has that id', () => {
    setDirectorListOnContext(directorMocks)

    updateDirectorOnListContext({ ...directorMocks[0], id: 'unknown-director-id' })

    expect($contextDirectorList.get()).toEqual(directorMocks)
  })
})

describe('deleteDirectorOnListContext', () => {
  it('removes the director with the given id from the list', () => {
    setDirectorListOnContext(directorMocks)
    const [directorToDelete, ...restOfDirectors] = directorMocks

    deleteDirectorOnListContext(directorToDelete.id)

    expect($contextDirectorList.get()).toEqual(restOfDirectors)
  })
})

describe('updateSelectedDirectorOnContext', () => {
  it('sets and clears the selected director', () => {
    updateSelectedDirectorOnContext(directorMocks[0])
    expect($contextSelectedDirector.get()).toEqual(directorMocks[0])

    updateSelectedDirectorOnContext(null)
    expect($contextSelectedDirector.get()).toBeNull()
  })
})
