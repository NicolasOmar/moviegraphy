import type { Scalars } from '@prisma/orm-postgres/components/runtime'

import type { Models } from './contract/contract'

/** Record of the `Actors` table, without its relations */
export type ActorsModel = ModelRecord<Models.public_Actors>

/** Record of the `Countries` table, without its relations */
export type CountriesModel = ModelRecord<Models.public_Countries>

/** Record of the `Directors` table, without its relations */
export type DirectorsModel = ModelRecord<Models.public_Directors>

/** Record of the `Genders` table, without its relations */
export type GendersModel = ModelRecord<Models.public_Genders>

/** Record of the `Genres` table, without its relations */
export type GenresModel = ModelRecord<Models.public_Genres>

/** Record of the `Movies` table, without its relations */
export type MoviesModel = ModelRecord<Models.public_Movies>

/** Record of the `Sessions` table, without its relations */
export type SessionsModel = ModelRecord<Models.public_Sessions>

/** Record of the `Users` table, without its relations */
export type UsersModel = ModelRecord<Models.public_Users>

/** Scalar fields of a model. Prisma brands the text columns that have a max length (`Varchar<50>`),
 * those are widened to `string` so form values and fixtures can be used as records
 */
type ModelRecord<Model> = {
  [Field in keyof Scalars<Model>]: WidenString<Scalars<Model>[Field]>
}

type WidenString<Value> = Value extends string ? string : Value
