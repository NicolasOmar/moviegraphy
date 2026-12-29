import type { CountriesModel, GendersModel } from '@models'
import type { DirectorFormValues, DirectorWithCountriesModel } from '@ts/types/entities'
import type { FormHookProps } from '@ts/types/forms'

import {
  directorFormInputs,
  directorFormTitle,
  directorUpdateFormTitle
} from '@feature-components/directors/ReactDirectorsPage/configs'
import { useStore } from '@nanostores/react'
import {
  $contextSelectedDirector,
  addDirectorToListContext,
  deleteDirectorOnListContext,
  updateDirectorOnListContext,
  updateSelectedDirectorOnContext
} from '@store/directors'
import { $globalLoading, setGlobalLoadingState } from '@store/loading'
import { callConfirmModal, callFormModal, callViewModal } from '@store/modals'
import { publishNotification } from '@store/notifications'
import {
  API_METHODS,
  API_URLS,
  COMMON_ERROR_MESSAGES,
  DIRECTOR_SUCCESS_MESSAGES,
  HTTP_STATUS
} from '@ts/constants'
import {
  buildDeleteConfirmationMessage,
  buildViewTitle,
  fetchWithAuth,
  publishFormError
} from '@ts/helpers'
import {
  parseModelToFormData,
  parsePersonToViewContent,
  parsePickedDates,
  parseRecordDates,
  parseRecordsToOptions,
  parseResponseErrorToMessage,
  parseResponseMessageToEntity
} from '@ts/parsers'
import { Form } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useMemo, useState } from 'react'

interface ReactDirectorFormProps {
  countryList: CountriesModel[]
  genderList: GendersModel[]
}

export const useDirectorForm = ({
  countryList,
  genderList
}: ReactDirectorFormProps): FormHookProps<DirectorWithCountriesModel> => {
  const isSystemLoading = useStore($globalLoading)
  const [directorForm] = Form.useForm<DirectorFormValues>()
  const [searchValue, setSearchValue] = useState<null | string>(null)

  const memoizedFormInputs = useMemo(() => {
    const parsedInputConfig = directorFormInputs.map(_inputConfig => {
      switch (_inputConfig.config.name) {
        case 'countries':
          return {
            ..._inputConfig,
            config: {
              ..._inputConfig.config,
              options: parseRecordsToOptions(countryList)
            }
          }
        case 'genderId':
          return {
            ..._inputConfig,
            config: {
              ..._inputConfig.config,
              options: parseRecordsToOptions(genderList)
            }
          }
        default:
          return _inputConfig
      }
    })

    return parsedInputConfig
  }, [genderList, countryList])

  const handleCancel = useCallback(() => {
    directorForm.resetFields()
    updateSelectedDirectorOnContext(null)
  }, [directorForm])

  const handleDirectorSubmit = async (_directorToSubmit: DirectorFormValues): Promise<boolean> => {
    setGlobalLoadingState(true)

    try {
      const directorInContext = $contextSelectedDirector.get()
      const isInCreateMode = directorInContext === null

      const directorFormData = parseModelToFormData({
        ..._directorToSubmit,
        ...parsePickedDates(_directorToSubmit.bornDate, _directorToSubmit.deadDate),
        ...(isInCreateMode ? {} : { id: directorInContext.id })
      })
      const directorSubmitResponse = await fetchWithAuth(API_URLS.DIRECTORS, {
        body: directorFormData,
        method: isInCreateMode ? API_METHODS.POST : API_METHODS.PATCH
      })

      if (directorSubmitResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(directorSubmitResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return false
      }

      const submittedDirector = parseRecordDates(
        await parseResponseMessageToEntity<DirectorWithCountriesModel>(directorSubmitResponse)
      )

      handleCancel()

      if (isInCreateMode) {
        addDirectorToListContext(submittedDirector)
        publishNotification({ content: DIRECTOR_SUCCESS_MESSAGES.CREATE, type: 'success' })
      } else {
        updateDirectorOnListContext(submittedDirector)
        publishNotification({ content: DIRECTOR_SUCCESS_MESSAGES.UPDATE, type: 'success' })
      }

      return true
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
      return false
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const invokeDirectorForm = (_formTitle: string = directorFormTitle) => {
    callFormModal({
      form: {
        formInputs: memoizedFormInputs,
        formInstance: directorForm,
        formTitle: _formTitle,
        isLoading: isSystemLoading,
        onSubmit: handleDirectorSubmit,
        onSubmitFailed: publishFormError
      },
      onCancel: handleCancel
    })
  }

  const handleCreate = () => {
    // A failed update leaves its director selected; clear it so this submit creates
    if ($contextSelectedDirector.get() !== null) {
      handleCancel()
    }

    invokeDirectorForm()
  }

  /** Fetches the director by id so the form is prefilled with its stored data, not the row's */
  const handleUpdate = async ({ id }: DirectorWithCountriesModel) => {
    setGlobalLoadingState(true)

    try {
      const directorToUpdateResponse = await fetchWithAuth(`${API_URLS.DIRECTORS}/${id}`, {
        method: API_METHODS.GET
      })

      if (directorToUpdateResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(directorToUpdateResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      const directorToUpdate =
        await parseResponseMessageToEntity<DirectorWithCountriesModel>(directorToUpdateResponse)

      updateSelectedDirectorOnContext(directorToUpdate)
      directorForm.setFieldsValue({
        bornDate: dayjs(directorToUpdate.bornDate),
        countries: directorToUpdate.countries?.map(({ id }) => id) ?? [],
        deadDate: directorToUpdate.deadDate ? dayjs(directorToUpdate.deadDate) : null,
        genderId: directorToUpdate.genderId,
        lastName: directorToUpdate.lastName,
        name: directorToUpdate.name
      })
      invokeDirectorForm(directorUpdateFormTitle)
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDeleteAction = async (_directorId: string) => {
    setGlobalLoadingState(true)

    try {
      const directorDeleteResponse = await fetchWithAuth(API_URLS.DIRECTORS, {
        body: parseModelToFormData({ id: _directorId }),
        method: API_METHODS.DELETE
      })

      if (directorDeleteResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(directorDeleteResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      deleteDirectorOnListContext(_directorId)

      // Only a failed update leaves values to clear; a create draft must survive the deletion
      if ($contextSelectedDirector.get() !== null) {
        handleCancel()
      }

      publishNotification({ content: DIRECTOR_SUCCESS_MESSAGES.DELETE, type: 'success' })
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDelete = ({ id, lastName, name }: DirectorWithCountriesModel) => {
    callConfirmModal({
      content: buildDeleteConfirmationMessage('director', `${name} ${lastName}`),
      onOk: () => handleDeleteAction(id)
    })
  }

  const handleSearch = (searchValue: string) =>
    setSearchValue(searchValue.length ? searchValue : null)

  /** Fetches the director by id so the modal shows its stored data, not the row's */
  const handleView = async ({ id }: DirectorWithCountriesModel) => {
    setGlobalLoadingState(true)

    try {
      const directorToViewResponse = await fetchWithAuth(`${API_URLS.DIRECTORS}/${id}`, {
        method: API_METHODS.GET
      })

      if (directorToViewResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(directorToViewResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      const directorToView = parseRecordDates(
        await parseResponseMessageToEntity<DirectorWithCountriesModel>(directorToViewResponse)
      )

      callViewModal({
        content: parsePersonToViewContent(directorToView, genderList),
        onUpdate: () => handleUpdate(directorToView),
        title: buildViewTitle('Director', `${directorToView.name} ${directorToView.lastName}`)
      })
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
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
