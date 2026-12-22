import type { ActorWithCountriesModel } from '@ts-types/entities'

import { atom } from 'nanostores'

export const $contextActorList = atom<ActorWithCountriesModel[]>([])
export const $contextSelectedActor = atom<ActorWithCountriesModel | null>(null)

export const setActorListOnContext = (_actorList: ActorWithCountriesModel[]) =>
  $contextActorList.set(_actorList)

export const addActorToListContext = (_updatedActor: ActorWithCountriesModel) => {
  $contextActorList.set([...$contextActorList.get(), _updatedActor])
}

export const updateActorOnListContext = (_updatedActor: ActorWithCountriesModel) => {
  $contextActorList.set(
    $contextActorList.get().map(_actor => (_actor.id === _updatedActor.id ? _updatedActor : _actor))
  )
}

export const deleteActorOnListContext = (_actorId: string) => {
  $contextActorList.set($contextActorList.get().filter(({ id }) => id !== _actorId))
}

export const updateSelectedActorOnContext = (_updatedActor: ActorWithCountriesModel | null) => {
  $contextSelectedActor.set(_updatedActor)
}
