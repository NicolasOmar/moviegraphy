import type {
  ActorsModel,
  CountriesModel,
  DirectorsModel,
  GenresModel,
  MoviesModel,
  UsersModel
} from '@models'
import type { Dayjs } from 'dayjs'

import * as z from 'zod'

/** Used at Astro handling to obtain and handle logged user's id */
export type CustomAstroLocals = {
  loggedUserId: string
}

// ---------- USERS / INTERFACES ----------
/** Used at `/components` and `/pages/api` for data handling */
export type PasswordUpdateFormModel = {
  new: string
  old: string
  repeatNew: string
}

/** Used at `/backend/api` for [UPDATE] API method */
export type PasswordUpdateModel = CustomAstroLocals & {
  newPassword: string
  oldPassword: string
}

/** Used at `/components` and `/pages/api` for data handling */
export type UserFormModel = Omit<UsersModel, 'id'> & {
  repeatPassword: string
}

/** Used at `/components` and `/pages/api` for data handling */
export type UserLoginFormModel = Pick<UsersModel, 'password' | 'username'>

/** Used at `/components` and `/pages/api` for data handling */
export type UserUpdateFormModel = CustomAstroLocals & Omit<UsersModel, 'email' | 'id' | 'password'>

// ---------- USERS / SCHEMAS ----------
/** Used at `/pages/api` for data validation */
export const UserCreateSchema = z.strictObject({
  email: z.email().max(50),
  name: z.string().max(25).optional(),
  password: z.string().min(4).max(25),
  repeatPassword: z.string().min(4).max(25),
  username: z.string().max(50)
})

/** Used at `/pages/api` for data validation */
export const UserUpdateSchema = z.strictObject({
  name: z.string().max(25).optional(),
  username: z.string().max(50)
})

/** Used at `/pages/api` for data validation */
export const PasswordUpdateSchema = z.strictObject({
  new: z.string(),
  old: z.string(),
  repeatNew: z.string()
})

// ---------- GENRES / INTERFACES ----------
/** Used at `/backend/api` for [CREATE] and [UPDATE] API methods */
export type GenreApiModel = CustomAstroLocals & GenreFormModel

/** Used at `/components` and `/pages/api` for data handling */
export type GenreFormModel = Omit<GenresModel, 'userId'>

/** Used at `/backend/api` and `/components` to list genres with the amount of movies linked to each one */
export type GenreWithMovieAmount = GenresModel & {
  moviesAmount?: number
}

// ---------- GENRES / SCHEMAS ----------
/** Used at `/pages/api` for data validation */
export const GenreCreateSchema = z.strictObject({
  name: z.string().max(300)
})

/** Used at `/pages/api` for data validation */
export const GenreUpdateSchema = z.strictObject({
  ...GenreCreateSchema.shape,
  id: z.uuid()
})

/** Used at `/pages/api` for data validation */
export const GenreDeleteSchema = z.strictObject({
  id: z.uuid()
})

// ---------- MOVIES / INTERFACES ----------
/** Used at `/backend/api` for [CREATE] and [UPDATE] API methods */
export type MovieApiModel = CustomAstroLocals & MovieFormModel

/** Used at `/components` and `/pages/api` for data handling */
export type MovieFormModel = Omit<MoviesModel, 'userId'> & {
  countries: string | string[]
  genres: string | string[]
}

/** Used at `/pages/api/movies` and `/pages/api/movies/[id]` calls to return the movie model
 * with its related `CountriesModel` and/or `GenresModel` (each one only when requested)
 */
export type MovieWithRelationsModel = MoviesModel & {
  countries?: CountriesModel[]
  genres?: GenresModel[]
}

// ---------- MOVIES / SCHEMAS ----------
/** Used at `/pages/api` for data validation */
export const MovieCreateSchema = z.strictObject({
  // Ids arrive comma-joined, so "," or "" must not count as a selected country
  countries: z
    .string()
    .refine(_countries => _countries.split(',').some(Boolean), 'At least one country is required'),
  description: z.string().max(300).nullish(),
  genres: z.string().optional(),
  name: z.string().max(150),
  releaseYear: z.coerce.number().min(1850).max(3000)
})

/** Used at `/pages/api` for data validation */
export const MovieUpdateSchema = z.strictObject({
  ...MovieCreateSchema.shape,
  id: z.uuid()
})

/** Used at `/pages/api` for data validation */
export const MovieDeleteSchema = z.strictObject({
  id: z.uuid()
})

// ---------- ACTORS / INTERFACES ----------
/** Used at `/backend/api` for [CREATE] and [UPDATE] API methods */
export type ActorApiModel = ActorFormModel & CustomAstroLocals

/** Used at `/components` and `/pages/api` for data handling */
export type ActorFormModel = Omit<ActorsModel, 'userId'> & {
  countries: string | string[]
}

/** Used at `/components` as the actor form's field values (antd DatePicker works with `Dayjs`) */
export type ActorFormValues = Omit<ActorFormModel, 'bornDate' | 'countries' | 'deadDate' | 'id'> & {
  bornDate: Dayjs
  countries: string[]
  deadDate?: Dayjs | null
}

/** Used at `/pages/api/actors/[id]` GET call to return the actor model
 * with its related `CountriesModel`
 */
export type ActorWithCountriesModel = ActorsModel & {
  countries?: CountriesModel[]
}

// ---------- ACTORS / SCHEMAS ----------
/** Used at `/pages/api` for data validation */
export const ActorCreateSchema = z.strictObject({
  bornDate: z.string(),
  countries: z.string(),
  deadDate: z.string().nullable(),
  genderId: z.string(),
  lastName: z.string().min(2).max(100),
  name: z.string().min(2).max(100)
})

/** Used at `/pages/api` for data validation */
export const ActorUpdateSchema = z.strictObject({
  ...ActorCreateSchema.shape,
  id: z.uuid()
})

/** Used at `/pages/api` for data validation */
export const ActorDeleteSchema = z.strictObject({
  id: z.uuid()
})

// ---------- DIRECTORS / INTERFACES ----------
/** Used at `/backend/api` for [CREATE] and [UPDATE] API methods */
export type DirectorApiModel = CustomAstroLocals & DirectorFormModel

/** Used at `/components` and `/pages/api` for data handling */
export type DirectorFormModel = Omit<DirectorsModel, 'userId'> & {
  countries: string | string[]
}

/** Used at `/components` as the director form's field values (antd DatePicker works with `Dayjs`) */
export type DirectorFormValues = Omit<
  DirectorFormModel,
  'bornDate' | 'countries' | 'deadDate' | 'id'
> & {
  bornDate: Dayjs
  countries: string[]
  deadDate?: Dayjs | null
}

/** Used at `/pages/api/directors` calls to return the director model
 * with its related `CountriesModel`
 */
export type DirectorWithCountriesModel = DirectorsModel & {
  countries?: CountriesModel[]
}

// ---------- DIRECTORS / SCHEMAS ----------
/** Used at `/pages/api` for data validation */
export const DirectorCreateSchema = z.strictObject({
  bornDate: z.string(),
  countries: z.string(),
  deadDate: z.string().nullable(),
  genderId: z.string(),
  lastName: z.string().min(2).max(100),
  name: z.string().min(2).max(100)
})

/** Used at `/pages/api` for data validation */
export const DirectorUpdateSchema = z.strictObject({
  ...DirectorCreateSchema.shape,
  id: z.uuid()
})

/** Used at `/pages/api` for data validation */
export const DirectorDeleteSchema = z.strictObject({
  id: z.uuid()
})
