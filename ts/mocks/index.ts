import type {
  ActorsModel,
  CountriesModel,
  DirectorsModel,
  GendersModel,
  GenresModel,
  MoviesModel,
  SessionsModel,
  UsersModel
} from '@models'

import actorsFixture from './actors.mocks.json'
import countriesFixture from './countries.mocks.json'
import directorsFixture from './directors.mocks.json'
import gendersFixture from './genders.mocks.json'
import genresFixture from './genres.mocks.json'
import moviesFixture from './movies.mocks.json'
import sessionsFixture from './sessions.mocks.json'
import usersFixture from './users.mocks.json'

/** Genre records used as test data */
export const genreMocks: GenresModel[] = genresFixture

/** Movie records used as test data */
export const movieMocks: MoviesModel[] = moviesFixture

/** User records used as test data */
export const userMocks: UsersModel[] = usersFixture

/** Country records used as test data */
export const countryMocks: CountriesModel[] = countriesFixture

/** Gender records used as test data */
export const genderMocks: GendersModel[] = gendersFixture

/** Shape of the session records in the JSON file, where dates are strings */
type SessionFixture = Omit<SessionsModel, 'createdAt' | 'expiresAt'> & {
  createdAt: string
  expiresAt: string
}

/** Session records used as test data, with their dates parsed into `Date` objects */
export const sessionMocks: SessionsModel[] = (sessionsFixture as SessionFixture[]).map(session => ({
  ...session,
  createdAt: new Date(session.createdAt),
  expiresAt: new Date(session.expiresAt)
}))

/** Shape of the actor records in the JSON file, where dates are strings */
type ActorFixture = Omit<ActorsModel, 'bornDate' | 'deadDate'> & {
  bornDate: string
  deadDate: null | string
}

/** Actor records used as test data, with their dates parsed into `Date` objects */
export const actorMocks: ActorsModel[] = (actorsFixture as ActorFixture[]).map(actor => ({
  ...actor,
  bornDate: new Date(actor.bornDate),
  deadDate: actor.deadDate ? new Date(actor.deadDate) : null
}))

/** Shape of the director records in the JSON file, where dates are strings */
type DirectorFixture = Omit<DirectorsModel, 'bornDate' | 'deadDate'> & {
  bornDate: string
  deadDate: null | string
}

/** Director records used as test data, with their dates parsed into `Date` objects */
export const directorMocks: DirectorsModel[] = (directorsFixture as DirectorFixture[]).map(
  director => ({
    ...director,
    bornDate: new Date(director.bornDate),
    deadDate: director.deadDate ? new Date(director.deadDate) : null
  })
)
