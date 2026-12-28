#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/37851ab961d82745de7b7f97396ea00a0b6789ced0b235ece67804f688aefb89/contract';
import endContract from '../../snapshots/37851ab961d82745de7b7f97396ea00a0b6789ced0b235ece67804f688aefb89/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Actors',
        columns: [
          col('bornDate', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('deadDate', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('genderId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('lastName', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('name', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Countries',
        columns: [
          col('alpha2', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('alpha3', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('officialName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CountriesOnActors',
        columns: [
          col('actorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('assignedAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('countryId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['actorId', 'countryId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CountriesOnDirectors',
        columns: [
          col('assignedAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('countryId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('directorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['directorId', 'countryId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CountriesOnMovies',
        columns: [
          col('assignedAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('countryId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('movieId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['movieId', 'countryId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Directors',
        columns: [
          col('bornDate', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('deadDate', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('genderId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('lastName', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('name', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Genders',
        columns: [
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Genres',
        columns: [
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'GenresOnMovies',
        columns: [
          col('assignedAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('genreId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('movieId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['movieId', 'genreId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Movies',
        columns: [
          col('description', 'character varying(300)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 300 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'character varying(150)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 150 } },
          }),
          col('releaseYear', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Sessions',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('expiresAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('token', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Users',
        columns: [
          col('email', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'character varying(25)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 25 } },
          }),
          col('password', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('username', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Actors',
        index: 'Actors_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Actors',
        index: 'Actors_name_lastName_userId_key',
        columns: ['name', 'lastName', 'userId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Countries',
        index: 'Countries_alpha2_key',
        columns: ['alpha2'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Countries',
        index: 'Countries_alpha3_key',
        columns: ['alpha3'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Countries',
        index: 'Countries_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Countries',
        index: 'Countries_name_key',
        columns: ['name'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Countries',
        index: 'Countries_officialName_key',
        columns: ['officialName'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Directors',
        index: 'Directors_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Directors',
        index: 'Directors_name_lastName_userId_key',
        columns: ['name', 'lastName', 'userId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Genders',
        index: 'Genders_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Genders',
        index: 'Genders_name_key',
        columns: ['name'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Genres',
        index: 'Genres_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Genres',
        index: 'Genres_name_key',
        columns: ['name'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Movies',
        index: 'Movies_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Sessions',
        index: 'Sessions_token_key',
        columns: ['token'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Sessions',
        index: 'Sessions_userId_idx',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Users',
        index: 'Users_email_key',
        columns: ['email'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Users',
        index: 'Users_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Users',
        index: 'Users_username_key',
        columns: ['username'],
        extras: { unique: true },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Actors',
        foreignKey: {
          name: 'Actors_genderId_fkey',
          columns: ['genderId'],
          references: { schema: 'public', table: 'Genders', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Actors',
        foreignKey: {
          name: 'Actors_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CountriesOnActors',
        foreignKey: {
          name: 'CountriesOnActors_actorId_fkey',
          columns: ['actorId'],
          references: { schema: 'public', table: 'Actors', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CountriesOnActors',
        foreignKey: {
          name: 'CountriesOnActors_countryId_fkey',
          columns: ['countryId'],
          references: { schema: 'public', table: 'Countries', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CountriesOnDirectors',
        foreignKey: {
          name: 'CountriesOnDirectors_countryId_fkey',
          columns: ['countryId'],
          references: { schema: 'public', table: 'Countries', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CountriesOnDirectors',
        foreignKey: {
          name: 'CountriesOnDirectors_directorId_fkey',
          columns: ['directorId'],
          references: { schema: 'public', table: 'Directors', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CountriesOnMovies',
        foreignKey: {
          name: 'CountriesOnMovies_countryId_fkey',
          columns: ['countryId'],
          references: { schema: 'public', table: 'Countries', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CountriesOnMovies',
        foreignKey: {
          name: 'CountriesOnMovies_movieId_fkey',
          columns: ['movieId'],
          references: { schema: 'public', table: 'Movies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Directors',
        foreignKey: {
          name: 'Directors_genderId_fkey',
          columns: ['genderId'],
          references: { schema: 'public', table: 'Genders', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Directors',
        foreignKey: {
          name: 'Directors_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Genres',
        foreignKey: {
          name: 'Genres_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'GenresOnMovies',
        foreignKey: {
          name: 'GenresOnMovies_genreId_fkey',
          columns: ['genreId'],
          references: { schema: 'public', table: 'Genres', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'GenresOnMovies',
        foreignKey: {
          name: 'GenresOnMovies_movieId_fkey',
          columns: ['movieId'],
          references: { schema: 'public', table: 'Movies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Movies',
        foreignKey: {
          name: 'Movies_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Sessions',
        foreignKey: {
          name: 'Sessions_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
