import type { ReactTableProps } from '@base-components/ReactTable'
import type { CountriesModel, GendersModel } from '@models'
import type { DirectorWithCountriesModel } from '@ts/types/entities'

import { DeleteOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons'
import { ReactComposedTable } from '@composed-components/ReactComposedTable'
import { ReactIconButton } from '@composed-components/ReactIconButton'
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
  const {
    handleCreate,
    handleDelete,
    handleSearch,
    handleUpdate,
    handleView,
    isLoading,
    searchTerm
  } = useDirectorForm({
    countryList,
    genderList
  })

  useEffect(() => setDirectorListOnContext(dataSource ?? []), [dataSource])

  const isSearching = useMemo(() => searchTerm !== null, [searchTerm])

  const memoizedDirectorTableConfig = useMemo(() => {
    const optionsColumn = {
      key: 'options',
      render: (_singleDirector: DirectorWithCountriesModel) => (
        <>
          <ReactIconButton
            disabled={isLoading}
            icon={<EyeOutlined />}
            label={COMMON_LABELS.VIEW}
            onClick={() => handleView(_singleDirector)}
          />
          <ReactIconButton
            disabled={isLoading}
            icon={<EditOutlined />}
            label={COMMON_LABELS.EDIT}
            onClick={() => handleUpdate(_singleDirector)}
          />
          <ReactIconButton
            danger
            disabled={isLoading}
            icon={<DeleteOutlined />}
            label={COMMON_LABELS.DELETE}
            onClick={() => handleDelete(_singleDirector)}
          />
        </>
      ),
      title: COMMON_LABELS.OPTIONS
    }
    const filteredDataSource =
      searchTerm === null
        ? directorListInContext
        : directorListInContext.filter(({ name }) =>
            name.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())
          )

    return {
      columns: [...parsePersonColumns(columns, genderList), optionsColumn],
      dataSource: filteredDataSource
    }
  }, [
    columns,
    directorListInContext,
    genderList,
    handleDelete,
    handleUpdate,
    handleView,
    isLoading,
    searchTerm
  ])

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
