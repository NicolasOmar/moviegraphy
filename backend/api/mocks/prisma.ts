import { vi } from 'vitest'

import type { Contract } from '../../prisma/contract/contract'

type Filter = ((_fields: never) => Values) | Values
type ModelName = keyof Contract['domain']['namespaces']['public']['models']
type Plan = { aggregate?: Values; data?: Values; include?: Values; where?: Values }
type Query = {
  aggregate: (_select: (_functions: { count: () => 'count' }) => Values) => unknown
  all: () => unknown
  count: () => 'count'
  create: (_data: Values) => unknown
  deleteFirst: () => unknown
  first: () => unknown
  include: (_relation: string, _refine?: (_query: Query) => 'count' | Query) => Query
  plan: Plan
  updateFirst: (_data: Values) => unknown
  where: (_filter: Filter) => Query
}
type Terminals = ReturnType<typeof buildTerminals>
type Values = Record<string, unknown>

const MODEL_NAMES = [
  'Actors',
  'Countries',
  'CountriesOnActors',
  'CountriesOnDirectors',
  'CountriesOnMovies',
  'Directors',
  'Genders',
  'Genres',
  'GenresOnMovies',
  'Movies',
  'Sessions',
  'Users'
] as const satisfies ModelName[]

const buildTerminals = () => ({
  aggregate: vi.fn(),
  all: vi.fn(),
  create: vi.fn(),
  deleteFirst: vi.fn(),
  first: vi.fn(),
  updateFirst: vi.fn()
})

/** Resolves a filter into plain values: `_user => _user.id.in(ids)` becomes `{ id: { in: ids } }` */
const readFilter = (_filter: Filter): Values => {
  if (typeof _filter !== 'function') {
    return _filter
  }

  const fields = new Proxy(
    {},
    {
      get: (_target, _field) =>
        new Proxy(
          {},
          {
            get: (_operators, _operator) => (_value: unknown) => ({
              [_field]: { [_operator]: _value }
            })
          }
        )
    }
  )

  return _filter(fields as never)
}

/** Resolves the relation callbacks of a write into the list of nested writes they return */
const readData = (_data: Values): Values =>
  Object.fromEntries(
    Object.entries(_data).map(([_field, _value]) => [
      _field,
      typeof _value === 'function'
        ? [
            _value({
              create: (_rows: unknown) => ({ create: _rows }),
              where: (_filter: Values) => ({ deleteAll: () => ({ deleteAll: _filter }) })
            })
          ].flat()
        : _value
    ])
  )

/** Mimics Prisma's chained queries, collecting every step into a single plan.
 * The plan is what the terminal mocks (`first`, `create`...) are called with, so a test can
 * check the whole query at once: `{ aggregate, data, include, where }`
 */
const buildQuery = (_terminals: Terminals, _plan: Plan = {}): Query => ({
  aggregate: _select =>
    _terminals.aggregate({ ..._plan, aggregate: _select({ count: () => 'count' }) }),
  all: () => _terminals.all(_plan),
  count: () => 'count',
  create: _data => _terminals.create({ ..._plan, data: readData(_data) }),
  deleteFirst: () => _terminals.deleteFirst(_plan),
  first: () => _terminals.first(_plan),
  include: (_relation, _refine) => {
    const refined = _refine?.(buildQuery(buildTerminals())) ?? true
    const relation = typeof refined === 'object' ? refined.plan : refined

    return buildQuery(_terminals, {
      ..._plan,
      include: { ..._plan.include, [_relation]: relation }
    })
  },
  plan: _plan,
  updateFirst: _data => _terminals.updateFirst({ ..._plan, data: readData(_data) }),
  where: _filter =>
    buildQuery(_terminals, { ..._plan, where: { ..._plan.where, ...readFilter(_filter) } })
})

/** Terminal mocks by model, used by the tests to set results and check the executed queries */
export const prismaMock = Object.fromEntries(
  MODEL_NAMES.map(_model => [_model, buildTerminals()])
) as Record<ModelName, Terminals>

/** Clears the results and calls of every model, to be used before each test */
export const resetPrismaMock = () =>
  Object.values(prismaMock)
    .flatMap(_terminals => Object.values(_terminals))
    .forEach(_terminal => _terminal.mockReset())

export default {
  orm: {
    public: Object.fromEntries(MODEL_NAMES.map(_model => [_model, buildQuery(prismaMock[_model])]))
  }
}
