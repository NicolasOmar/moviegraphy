import type { ReactTableProps } from '@base-components/ReactTable'
import type { CountriesModel, GendersModel } from '@models'
import type { DirectorWithCountriesModel } from '@ts/types/entities'

import { ReactComposedTable } from '@composed-components/ReactComposedTable'
import { useDirectorForm } from '@hooks/useDirectorForm'
import { useStore } from '@nanostores/react'
import { $contextDirectorList, setDirectorListOnContext } from '@store/directors'
import { COMMON_LABELS, DIRECTOR_LABELS } from '@ts/constants'
import { parsePersonColumns } from '@ts/parsers'
import { Button } from 'antd'
import { type FC, useEffect, useMemo } from 'react'

interface ReactDirectorsPageProps extends ReactTableProps<DirectorWithCountriesModel> {
  countryList: CountriesModel[]
  genderList: GendersModel[]
}

export const ReactDirectorsPage: FC<ReactDirectorsPageProps> = ({
  columns,
  countryList,
  dataSource,
  genderList
}) => {
  const directorListInContext = useStore($contextDirectorList)
  const { handleCreate, handleSearch, searchTerm } = useDirectorForm({
    countryList,
    genderList
  })

  useEffect(() => setDirectorListOnContext(dataSource ?? []), [dataSource])

  const isSearching = useMemo(() => searchTerm !== null, [searchTerm])

  const memoizedDirectorTableConfig = useMemo(() => {
    const filteredDataSource =
      searchTerm === null
        ? directorListInContext
        : directorListInContext.filter(({ name }) =>
            name.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())
          )

    return {
      columns: parsePersonColumns(columns, genderList),
      dataSource: filteredDataSource
    }
  }, [columns, directorListInContext, genderList, searchTerm])

  return (
    <ReactComposedTable
      createText={DIRECTOR_LABELS.NEW_BTN}
      handleCreate={handleCreate}
      isSearching={isSearching}
      noDataConfig={{
        extraContent: <Button onClick={handleCreate}>{COMMON_LABELS.NEW_BTN}</Button>,
        title: DIRECTOR_LABELS.NO_DATA
      }}
      noSearchConfig={{
        title: DIRECTOR_LABELS.NO_SEARCH_DATA
      }}
      searchConfig={{
        onChange: handleSearch,
        placeholder: COMMON_LABELS.SEARCH_BY_NAME
      }}
      tableConfig={memoizedDirectorTableConfig}
      title={DIRECTOR_LABELS.TITLE}
    />
  )
}
