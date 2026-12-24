import type { CountriesModel, GendersModel } from '@models'
import type { DirectorFormValues, DirectorWithCountriesModel } from '@ts/types/entities'
import type { FormHookProps } from '@ts/types/forms'

import {
  directorFormInputs,
  directorFormTitle
} from '@feature-components/directors/ReactDirectorsPage/configs'
import { useStore } from '@nanostores/react'
import { addDirectorToListContext } from '@store/directors'
import { $globalLoading, setGlobalLoadingState } from '@store/loading'
import { callFormModal, callViewModal } from '@store/modals'
import { publishNotification } from '@store/notifications'
import {
  API_METHODS,
  API_URLS,
  COMMON_ERROR_MESSAGES,
  DIRECTOR_SUCCESS_MESSAGES,
  HTTP_STATUS
} from '@ts/constants'
import { fetchWithAuth, publishFormError } from '@ts/helpers'
import {
  parseModelToFormData,
  parsePickedDates,
  parseRecordDates,
  parseRecordsToOptions,
  parseResponseErrorToMessage,
  parseResponseMessageToEntity
} from '@ts/parsers'
import { Form } from 'antd'
import { useCallback, useMemo, useState } from 'react'

type DirectorFormHook = Pick<
  FormHookProps<DirectorWithCountriesModel>,
  'handleCreate' | 'handleSearch' | 'handleView' | 'isLoading' | 'searchTerm'
>

interface ReactDirectorFormProps {
  countryList: CountriesModel[]
  genderList: GendersModel[]
}

export const useDirectorForm = ({
  countryList,
  genderList
}: ReactDirectorFormProps): DirectorFormHook => {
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
  }, [directorForm])

  const handleDirectorSubmit = async (_directorToSubmit: DirectorFormValues): Promise<boolean> => {
    setGlobalLoadingState(true)

    try {
      const directorFormData = parseModelToFormData({
        ..._directorToSubmit,
        ...parsePickedDates(_directorToSubmit.bornDate, _directorToSubmit.deadDate)
      })
      const directorSubmitResponse = await fetchWithAuth(API_URLS.DIRECTORS, {
        body: directorFormData,
        method: API_METHODS.POST
      })

      if (directorSubmitResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(directorSubmitResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return false
      }

      const createdDirector = parseRecordDates(
        await parseResponseMessageToEntity<DirectorWithCountriesModel>(directorSubmitResponse)
      )

      handleCancel()
      addDirectorToListContext(createdDirector)
      publishNotification({ content: DIRECTOR_SUCCESS_MESSAGES.CREATE, type: 'success' })

      return true
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
      return false
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleCreate = () => {
    callFormModal({
      form: {
        formInputs: memoizedFormInputs,
        formInstance: directorForm,
        formTitle: directorFormTitle,
        isLoading: isSystemLoading,
        onSubmit: handleDirectorSubmit,
        onSubmitFailed: publishFormError
      },
      onCancel: handleCancel
    })
  }

  const handleSearch = (searchValue: string) =>
    setSearchValue(searchValue.length ? searchValue : null)

  /** Fetches the director by id so the modal shows its stored data, not the row's */
  const handleView = useCallback(async ({ id }: DirectorWithCountriesModel) => {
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

      callViewModal({ content: directorToView })
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }, [])

  return {
    handleCreate,
    handleSearch,
    handleView,
    isLoading: isSystemLoading,
    searchTerm: searchValue
  }
}
