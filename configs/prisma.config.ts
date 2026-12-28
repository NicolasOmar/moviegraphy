import 'dotenv/config'
import { defineConfig, postgres15, postgresDriver, prisma7Schema } from '@prisma/orm-postgres/config'
import { definePrismaConfig } from 'prisma/config'

export default definePrismaConfig({
  parent: false,
  orm: defineConfig({
    // `postgres15` is the minimum PostgreSQL version required (newer ones are supported)
    contract: prisma7Schema('../backend/prisma/schema.prisma', {
      requiredCapabilities: [...postgres15, ...postgresDriver]
    }),
    db: {
      connection: process.env['DATABASE_URL']
    },
    migrations: {
      dir: '../backend/prisma/migrations'
    },
    output: '../backend/prisma/contract'
  })
})
