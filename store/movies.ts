import type { MovieWithRelationsModel } from '@ts-types/entities'

import { atom } from 'nanostores'

export const $contextMovieList = atom<MovieWithRelationsModel[]>([])
export const $contextSelectedMovie = atom<MovieWithRelationsModel | null>(null)

export const setMovieListOnContext = (_movieList: MovieWithRelationsModel[]) =>
  $contextMovieList.set(_movieList)

export const addMovieToListContext = (_newMovie: MovieWithRelationsModel) => {
  $contextMovieList.set([...$contextMovieList.get(), _newMovie])
}

export const updateMovieOnListContext = (_updatedMovie: MovieWithRelationsModel) => {
  $contextMovieList.set(
    $contextMovieList.get().map(_movie => (_movie.id === _updatedMovie.id ? _updatedMovie : _movie))
  )
}

export const deleteMovieOnListContext = (_movieId: string) => {
  $contextMovieList.set($contextMovieList.get().filter(({ id }) => id !== _movieId))
}

export const updateSelectedMovieOnContext = (_updatedMovie: MovieWithRelationsModel | null) => {
  $contextSelectedMovie.set(_updatedMovie)
}
