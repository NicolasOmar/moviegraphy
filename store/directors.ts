import type { DirectorWithCountriesModel } from '@ts-types/entities'

import { atom } from 'nanostores'

export const $contextDirectorList = atom<DirectorWithCountriesModel[]>([])
export const $contextSelectedDirector = atom<DirectorWithCountriesModel | null>(null)

export const setDirectorListOnContext = (_directorList: DirectorWithCountriesModel[]) =>
  $contextDirectorList.set(_directorList)

export const addDirectorToListContext = (_newDirector: DirectorWithCountriesModel) => {
  $contextDirectorList.set([...$contextDirectorList.get(), _newDirector])
}

export const updateDirectorOnListContext = (_updatedDirector: DirectorWithCountriesModel) => {
  $contextDirectorList.set(
    $contextDirectorList
      .get()
      .map(_director => (_director.id === _updatedDirector.id ? _updatedDirector : _director))
  )
}

export const deleteDirectorOnListContext = (_directorId: string) => {
  $contextDirectorList.set($contextDirectorList.get().filter(({ id }) => id !== _directorId))
}

export const updateSelectedDirectorOnContext = (
  _updatedDirector: DirectorWithCountriesModel | null
) => {
  $contextSelectedDirector.set(_updatedDirector)
}
