import type { ReactTableProps } from '@base-components/ReactTable'
import type { CountriesModel, GendersModel } from '@models'
import type { ActorWithCountriesModel } from '@ts/types/entities'

import { DeleteOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons'
import { ReactComposedTable } from '@composed-components/ReactComposedTable'
import { ReactIconButton } from '@composed-components/ReactIconButton'
import { useActorForm } from '@hooks/useActorForm'
import { useStore } from '@nanostores/react'
import { $contextActorList, setActorListOnContext } from '@store/actors'
import { ACTOR_LABELS, COMMON_LABELS } from '@ts/constants'
import { parsePersonColumns } from '@ts/parsers'
import { Button } from 'antd'
import { type FC, useEffect, useMemo } from 'react'

interface ReactActorsPageProps extends ReactTableProps<ActorWithCountriesModel> {
  countryList: CountriesModel[]
  genderList: GendersModel[]
}

export const ReactActorsPage: FC<ReactActorsPageProps> = ({
  columns,
  countryList,
  dataSource,
  genderList
}) => {
  const actorListInContext = useStore($contextActorList)
  const {
    handleCreate,
    handleDelete,
    handleSearch,
    handleUpdate,
    handleView,
    isLoading,
    searchTerm
  } = useActorForm({
    countryList,
    genderList
  })

  useEffect(() => setActorListOnContext(dataSource ?? []), [dataSource])

  const isSearching = useMemo(() => searchTerm !== null, [searchTerm])

  const memoizedActorTableConfig = useMemo(() => {
    const optionsColumn = {
      key: 'options',
      render: (_singleActor: ActorWithCountriesModel) => (
        <>
          <ReactIconButton
            disabled={isLoading}
            icon={<EyeOutlined />}
            label={COMMON_LABELS.VIEW}
            onClick={() => handleView(_singleActor)}
          />
          <ReactIconButton
            disabled={isLoading}
            icon={<EditOutlined />}
            label={COMMON_LABELS.EDIT}
            onClick={() => handleUpdate(_singleActor)}
          />
          <ReactIconButton
            danger
            disabled={isLoading}
            icon={<DeleteOutlined />}
            label={COMMON_LABELS.DELETE}
            onClick={() => handleDelete(_singleActor)}
          />
        </>
      ),
      title: COMMON_LABELS.OPTIONS
    }
    const filteredDataSoruce =
      searchTerm === null
        ? actorListInContext
        : actorListInContext.filter(({ name }) =>
            name.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())
          )

    return {
      columns: [...parsePersonColumns(columns, genderList), optionsColumn],
      dataSource: filteredDataSoruce
    }
  }, [
    columns,
    actorListInContext,
    genderList,
    isLoading,
    searchTerm,
    handleUpdate,
    handleDelete,
    handleView
  ])

  return (
    <ReactComposedTable
      createText={ACTOR_LABELS.NEW_BTN}
      handleCreate={handleCreate}
      isSearching={isSearching}
      noDataConfig={{
        extraContent: <Button onClick={handleCreate}>{COMMON_LABELS.NEW_BTN}</Button>,
        title: ACTOR_LABELS.NO_DATA
      }}
      noSearchConfig={{
        title: ACTOR_LABELS.NO_SEARCH_DATA
      }}
      searchConfig={{
        onChange: handleSearch,
        placeholder: COMMON_LABELS.SEARCH_BY_NAME
      }}
      tableConfig={memoizedActorTableConfig}
      title={ACTOR_LABELS.TITLE}
    />
  )
}
