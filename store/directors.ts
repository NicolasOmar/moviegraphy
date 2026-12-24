import type { DirectorWithCountriesModel } from '@ts-types/entities'

import { atom } from 'nanostores'

export const $contextDirectorList = atom<DirectorWithCountriesModel[]>([])

export const setDirectorListOnContext = (_directorList: DirectorWithCountriesModel[]) =>
  $contextDirectorList.set(_directorList)

export const addDirectorToListContext = (_newDirector: DirectorWithCountriesModel) => {
  $contextDirectorList.set([...$contextDirectorList.get(), _newDirector])
}
