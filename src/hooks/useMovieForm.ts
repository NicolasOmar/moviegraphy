import type { CountriesModel, GenresModel } from '@models'
import type { MovieFormModel, MovieWithRelationsModel } from '@ts/types/entities'
import type { FormConfig, FormHookProps } from '@ts/types/forms'

import {
  movieFormInputs,
  movieFormTitle,
  movieUpdateFormTitle
} from '@feature-components/movies/ReactMoviePage/configs'
import { useStore } from '@nanostores/react'
import { $globalLoading, setGlobalLoadingState } from '@store/loading'
import { callConfirmModal, callFormModal, callViewModal } from '@store/modals'
import {
  $contextSelectedMovie,
  addMovieToListContext,
  deleteMovieOnListContext,
  updateMovieOnListContext,
  updateSelectedMovieOnContext
} from '@store/movies'
import { publishNotification } from '@store/notifications'
import {
  API_METHODS,
  API_URLS,
  COMMON_ERROR_MESSAGES,
  HTTP_STATUS,
  MOVIE_SUCCESS_MESSAGES
} from '@ts/constants'
import {
  buildDeleteConfirmationMessage,
  buildViewTitle,
  fetchWithAuth,
  publishFormError
} from '@ts/helpers'
import {
  parseModelToFormData,
  parseMovieToViewContent,
  parseRecordsToOptions,
  parseResponseErrorToMessage,
  parseResponseMessageToEntity
} from '@ts/parsers'
import { Form } from 'antd'
import { useCallback, useMemo, useState } from 'react'

interface ReactMovieFormProps {
  countryList: CountriesModel[]
  genreList: GenresModel[]
}

export const useMovieForm = ({
  countryList,
  genreList
}: ReactMovieFormProps): FormHookProps<MovieWithRelationsModel> => {
  const isSystemLoading = useStore($globalLoading)
  const [movieForm] = Form.useForm<MovieFormModel>()
  const [searchValue, setSearchValue] = useState<null | string>(null)

  const memoizedFormInputs = useMemo(() => {
    const parsedMovieInputs = movieFormInputs.map(_inputConfig =>
      _inputConfig.config.name === 'countries'
        ? {
            ..._inputConfig,
            config: {
              ..._inputConfig.config,
              options: parseRecordsToOptions(countryList)
            }
          }
        : _inputConfig
    )

    return [
      ...parsedMovieInputs,
      {
        config: {
          initialValue: [],
          label: 'Genres',
          name: 'genres',
          options: parseRecordsToOptions(genreList)
        },
        type: 'select'
      }
    ] as FormConfig<MovieFormModel>
  }, [countryList, genreList])

  const handleCancel = useCallback(() => {
    movieForm.resetFields()
    updateSelectedMovieOnContext(null)
  }, [movieForm])

  const handleMovieSubmit = async (_movieToSubmit: MovieFormModel): Promise<boolean> => {
    setGlobalLoadingState(true)

    try {
      const movieInContext = $contextSelectedMovie.get()
      const isInCreateMode = movieInContext === null
      const movieFormData = parseModelToFormData(
        isInCreateMode ? _movieToSubmit : { ..._movieToSubmit, id: movieInContext.id }
      )
      const movieSubmitResponse = await fetchWithAuth(API_URLS.MOVIES, {
        body: movieFormData,
        method: isInCreateMode ? API_METHODS.POST : API_METHODS.PATCH
      })

      if (movieSubmitResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(movieSubmitResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return false
      }

      const submittedMovie =
        await parseResponseMessageToEntity<MovieWithRelationsModel>(movieSubmitResponse)

      handleCancel()

      if (isInCreateMode) {
        addMovieToListContext(submittedMovie)
        publishNotification({ content: MOVIE_SUCCESS_MESSAGES.CREATE, type: 'success' })
      } else {
        updateMovieOnListContext(submittedMovie)
        publishNotification({ content: MOVIE_SUCCESS_MESSAGES.UPDATE, type: 'success' })
      }

      return true
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
      return false
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const invokeMovieForm = (_formTitle: string = movieFormTitle) => {
    callFormModal({
      form: {
        formInputs: memoizedFormInputs,
        formInstance: movieForm,
        formTitle: _formTitle,
        isLoading: isSystemLoading,
        onSubmit: handleMovieSubmit,
        onSubmitFailed: publishFormError
      },
      onCancel: handleCancel
    })
  }

  const handleCreate = () => {
    // A failed update leaves its movie selected; clear it so this submit creates
    if ($contextSelectedMovie.get() !== null) {
      handleCancel()
    }

    invokeMovieForm()
  }

  const handleUpdate = async (_movieToEdit: MovieWithRelationsModel) => {
    setGlobalLoadingState(true)

    try {
      const movieToUpdateResponse = await fetchWithAuth(`${API_URLS.MOVIES}/${_movieToEdit.id}`, {
        method: API_METHODS.GET
      })

      if (movieToUpdateResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(movieToUpdateResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      const movieToUpdate =
        await parseResponseMessageToEntity<MovieWithRelationsModel>(movieToUpdateResponse)

      updateSelectedMovieOnContext(movieToUpdate)
      movieForm.setFieldsValue({
        ...movieToUpdate,
        countries: movieToUpdate.countries?.map(({ id }) => id) ?? [],
        genres: movieToUpdate.genres?.map(({ id }) => id) ?? []
      })
      invokeMovieForm(movieUpdateFormTitle)
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDeleteAction = async (_movieId: string) => {
    setGlobalLoadingState(true)

    try {
      const movieDeleteResponse = await fetchWithAuth(API_URLS.MOVIES, {
        body: parseModelToFormData({ id: _movieId }),
        method: API_METHODS.DELETE
      })

      if (movieDeleteResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(movieDeleteResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      deleteMovieOnListContext(_movieId)

      // Only a failed update leaves values to clear; a create draft must survive the deletion
      if ($contextSelectedMovie.get() !== null) {
        handleCancel()
      }

      publishNotification({ content: MOVIE_SUCCESS_MESSAGES.DELETE, type: 'success' })
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDelete = ({ id, name }: MovieWithRelationsModel) => {
    callConfirmModal({
      content: buildDeleteConfirmationMessage('movie', name),
      onOk: () => handleDeleteAction(id)
    })
  }

  const handleSearch = (searchValue: string) =>
    setSearchValue(searchValue.length ? searchValue : null)

  const handleView = (_movieToView: MovieWithRelationsModel) => {
    callViewModal({
      content: parseMovieToViewContent(_movieToView),
      onUpdate: () => handleUpdate(_movieToView),
      title: buildViewTitle('Movie', _movieToView.name)
    })
  }

  return {
    handleCreate,
    handleDelete,
    handleSearch,
    handleUpdate,
    handleView,
    isLoading: isSystemLoading,
    searchTerm: searchValue
  }
}
