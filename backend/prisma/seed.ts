import 'dotenv/config'
import type { CountriesModel, GendersModel } from '@models'

import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import { v6 } from 'uuid'

import type { Contract } from './contract/contract'

import contractJson from './contract/contract.json'
import rawData from './rawData.json'

const prisma = postgres({
  contract: contractFromJson<Contract>(contractJson),
  url: process.env.DATABASE_URL
})

async function main() {
  const parsedCountryList = rawData.countries.map(_rawCountry => {
    return {
      alpha2: _rawCountry.alpha2,
      alpha3: _rawCountry.alpha3,
      id: _rawCountry.alpha2,
      name: _rawCountry.name,
      officialName: _rawCountry.official_name
    } as CountriesModel
  })
  const parsedGenderList = rawData.genders.map(
    _rawGender =>
      ({
        id: v6(),
        name: _rawGender
      }) as GendersModel
  )

  const seededCountries = await prisma.orm.public.Countries.createAndCount(parsedCountryList)
  const seededGenders = await prisma.orm.public.Genders.createAndCount(parsedGenderList)

  console.log({ seededCountries, seededGenders })
}
try {
  await main()
} catch (_seedError) {
  console.error(_seedError)
  process.exitCode = 1
} finally {
  await prisma.close()
}
