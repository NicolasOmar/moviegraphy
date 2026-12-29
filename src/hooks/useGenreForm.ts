import type { GenresModel } from '@models'
import type { GenreFormModel, GenreWithMovieAmount } from '@ts-types/entities'
import type { FormHookProps } from '@ts/types/forms'

import {
  genreFormInputs,
  genreFormTitle,
  genreUpdateFormTitle
} from '@feature-components/genres/ReactGenrePage/configs'
import { useStore } from '@nanostores/react'
import {
  $contextSelectedGenre,
  addGenreToListContext,
  deleteGenreOnListContext,
  updateGenresOnListContext,
  updateSelectedGenreOnContext
} from '@store/genres'
import { $globalLoading, setGlobalLoadingState } from '@store/loading'
import { callConfirmModal, callFormModal, callViewModal } from '@store/modals'
import { publishNotification } from '@store/notifications'
import {
  API_METHODS,
  API_URLS,
  COMMON_ERROR_MESSAGES,
  GENRE_SUCCESS_MESSAGES,
  HTTP_STATUS
} from '@ts/constants'
import {
  buildDeleteConfirmationMessage,
  buildGenreDeleteConfirmationMessage,
  buildViewTitle,
  fetchWithAuth,
  publishFormError
} from '@ts/helpers'
import {
  parseGenreToViewContent,
  parseModelToFormData,
  parseResponseErrorToMessage
} from '@ts/parsers'
import { Form } from 'antd'
import { useCallback, useEffect, useState } from 'react'

export const useGenreForm = (): FormHookProps<GenreWithMovieAmount> => {
  const selectedGenreInContext = useStore($contextSelectedGenre)
  const isSystemLoading = useStore($globalLoading)
  const [genreForm] = Form.useForm<GenreFormModel>()
  const [searchValue, setSearchValue] = useState<null | string>(null)

  useEffect(() => {
    if (selectedGenreInContext) {
      genreForm.setFieldsValue(selectedGenreInContext)
    } else {
      genreForm.resetFields()
    }
  }, [selectedGenreInContext, genreForm])

  const handleCancel = useCallback(() => {
    genreForm.resetFields()
    updateSelectedGenreOnContext(null)
  }, [genreForm])

  const handleGenreSubmit = async (_genreToSubmit: GenreFormModel): Promise<boolean> => {
    setGlobalLoadingState(true)

    try {
      const selectedGenre = $contextSelectedGenre.get()
      const isInCreateMode = selectedGenre === null

      const genreToSend: GenreFormModel = isInCreateMode
        ? _genreToSubmit
        : { ..._genreToSubmit, id: selectedGenre.id }
      const genreSubmitResponse = await fetchWithAuth(API_URLS.GENRES, {
        body: parseModelToFormData(genreToSend),
        method: isInCreateMode ? API_METHODS.POST : API_METHODS.PATCH
      })

      if (genreSubmitResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(genreSubmitResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return false
      }

      genreForm.resetFields()

      if (isInCreateMode) {
        const newGenre = (await genreSubmitResponse.json()).message as GenresModel

        addGenreToListContext(newGenre)
        publishNotification({ content: GENRE_SUCCESS_MESSAGES.CREATE, type: 'success' })
      } else {
        updateSelectedGenreOnContext(null)
        updateGenresOnListContext({
          ...selectedGenre,
          ..._genreToSubmit
        })

        publishNotification({
          content: `Genre '${_genreToSubmit.name}' updated`,
          type: 'success'
        })
      }

      return true
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
      return false
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDeleteAction = async (_genreId: string) => {
    const genreIdToDelete = parseModelToFormData({ id: _genreId })

    const genreDeleteResponse = await fetchWithAuth(API_URLS.GENRES, {
      body: genreIdToDelete,
      method: API_METHODS.DELETE
    })

    if (genreDeleteResponse.status !== HTTP_STATUS.OK) {
      const errorMessage = await parseResponseErrorToMessage(genreDeleteResponse)
      publishNotification({ content: errorMessage, type: 'error' })
    } else {
      deleteGenreOnListContext(_genreId)
      updateSelectedGenreOnContext(null)
      publishNotification({ content: GENRE_SUCCESS_MESSAGES.DELETE, type: 'success' })
    }
  }

  const handleDelete = ({ id, moviesAmount, name }: GenreWithMovieAmount) => {
    setGlobalLoadingState(true)

    callConfirmModal({
      content: moviesAmount
        ? buildGenreDeleteConfirmationMessage(name, moviesAmount)
        : buildDeleteConfirmationMessage('genre', name),
      onCancel: () => setGlobalLoadingState(false),
      onOk: async () => {
        await handleDeleteAction(id)
        setGlobalLoadingState(false)
      }
    })
  }

  const invokeGenreForm = (_formTitle: string = genreFormTitle) => {
    callFormModal({
      form: {
        formInputs: genreFormInputs,
        formInstance: genreForm,
        formTitle: _formTitle,
        isLoading: isSystemLoading,
        onSubmit: handleGenreSubmit,
        onSubmitFailed: publishFormError
      },
      onCancel: handleCancel
    })
  }

  const handleCreate = () => {
    // A leftover selection would turn this submit into an update; clear it so it creates
    if ($contextSelectedGenre.get() !== null) {
      handleCancel()
    }

    invokeGenreForm()
  }

  const handleUpdate = (_genreToEdit: GenreWithMovieAmount) => {
    updateSelectedGenreOnContext(_genreToEdit)
    invokeGenreForm(genreUpdateFormTitle)
  }

  const handleSearch = (searchValue: string) =>
    setSearchValue(searchValue.length ? searchValue : null)

  const handleView = (_genreToView: GenreWithMovieAmount) => {
    callViewModal({
      content: parseGenreToViewContent(_genreToView),
      onUpdate: () => handleUpdate(_genreToView),
      title: buildViewTitle('Genre', _genreToView.name)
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
