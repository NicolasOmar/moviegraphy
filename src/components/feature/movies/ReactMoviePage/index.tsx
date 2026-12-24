import type { ReactTableProps } from '@base-components/ReactTable'
import type { CountriesModel, GenresModel } from '@models'
import type { MovieWithRelationsModel } from '@ts-types/entities'

import { DeleteOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons'
import { ReactComposedTable } from '@composed-components/ReactComposedTable'
import { ReactIconButton } from '@composed-components/ReactIconButton'
import { useMovieForm } from '@hooks/useMovieForm'
import { useStore } from '@nanostores/react'
import { $contextMovieList, setMovieListOnContext } from '@store/movies'
import { COMMON_LABELS, MOVIE_LABELS } from '@ts/constants'
import { parseNamesToText } from '@ts/parsers'
import { Button } from 'antd'
import { type FC, useEffect, useMemo } from 'react'

/** Relation columns holding `{ name }` records, rendered as comma-joined names */
const NAMED_RELATION_COLUMNS = new Set(['countries', 'genres'])

interface ReactMoviePageProps extends ReactTableProps<MovieWithRelationsModel> {
  countryList: CountriesModel[]
  genreList: GenresModel[]
}

export const ReactMoviePage: FC<ReactMoviePageProps> = ({
  columns,
  countryList,
  dataSource,
  genreList
}) => {
  const movieListInContext = useStore($contextMovieList)
  const {
    handleCreate,
    handleDelete,
    handleSearch,
    handleUpdate,
    handleView,
    isLoading,
    searchTerm
  } = useMovieForm({ countryList, genreList })

  useEffect(() => setMovieListOnContext(dataSource ?? []), [dataSource])

  const isSearching = useMemo(() => searchTerm !== null, [searchTerm])

  const memoizedMovieTableConfig = useMemo(() => {
    const optionsColumn = {
      key: 'options',
      render: (_singleMovie: MovieWithRelationsModel) => (
        <>
          <ReactIconButton
            disabled={isLoading}
            icon={<EyeOutlined />}
            label={COMMON_LABELS.VIEW}
            onClick={() => handleView(_singleMovie)}
          />
          <ReactIconButton
            disabled={isLoading}
            icon={<EditOutlined />}
            label={COMMON_LABELS.EDIT}
            onClick={() => handleUpdate(_singleMovie)}
          />
          <ReactIconButton
            danger
            disabled={isLoading}
            icon={<DeleteOutlined />}
            label={COMMON_LABELS.DELETE}
            onClick={() => handleDelete(_singleMovie)}
          />
        </>
      ),
      title: COMMON_LABELS.OPTIONS
    }
    const filteredDataSoruce =
      searchTerm === null
        ? movieListInContext
        : movieListInContext.filter(({ name }) =>
            name.toLocaleLowerCase().includes(searchTerm.toLocaleLowerCase())
          )

    const parsedColumns = columns.map(_column =>
      'dataIndex' in _column && NAMED_RELATION_COLUMNS.has(String(_column.dataIndex))
        ? {
            ..._column,
            render: (_records?: Array<{ name: string }>) => parseNamesToText(_records)
          }
        : _column
    )

    return {
      columns: [...parsedColumns, optionsColumn],
      dataSource: filteredDataSoruce
    }
  }, [movieListInContext, searchTerm, columns, isLoading, handleUpdate, handleDelete, handleView])

  return (
    <ReactComposedTable
      createText={MOVIE_LABELS.NEW_BTN}
      handleCreate={handleCreate}
      isSearching={isSearching}
      noDataConfig={{
        extraContent: <Button onClick={handleCreate}>{COMMON_LABELS.NEW_BTN}</Button>,
        title: MOVIE_LABELS.NO_DATA
      }}
      noSearchConfig={{
        title: MOVIE_LABELS.NO_SEARCH_DATA
      }}
      searchConfig={{
        onChange: handleSearch,
        placeholder: COMMON_LABELS.SEARCH_BY_NAME
      }}
      tableConfig={memoizedMovieTableConfig}
      title={MOVIE_LABELS.TITLE}
    />
  )
}
