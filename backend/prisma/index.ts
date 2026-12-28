import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'

import type { Contract } from './contract/contract'

import contractJson from './contract/contract.json'

const prismaInstance = postgres({
  contract: contractFromJson<Contract>(contractJson),
  url: import.meta.env.DATABASE_URL
})

export default prismaInstance
