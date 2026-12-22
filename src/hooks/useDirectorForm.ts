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
import { callFormModal } from '@store/modals'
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
  parseResponseErrorToMessage,
  parseResponseMessageToEntity
} from '@ts/parsers'
import { Form } from 'antd'
import { useCallback, useMemo, useState } from 'react'

/** API responses carry dates as ISO strings; the list keeps `Date` objects (as the page's
 * server-rendered rows do), so the table shows them in the user's local time
 *
 * @param _director - A director (with its countries) parsed from an API response
 * @returns The same director with `bornDate` and `deadDate` as `Date` objects
 */
const parseDirectorDates = (_director: DirectorWithCountriesModel): DirectorWithCountriesModel => ({
  ..._director,
  bornDate: new Date(_director.bornDate),
  deadDate: _director.deadDate ? new Date(_director.deadDate) : null
})

type DirectorFormHook = Pick<
  FormHookProps<DirectorWithCountriesModel>,
  'handleCreate' | 'handleSearch' | 'isLoading' | 'searchTerm'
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
              options: countryList.map(_country => ({ label: _country.name, value: _country.id }))
            }
          }
        case 'genderId':
          return {
            ..._inputConfig,
            config: {
              ..._inputConfig.config,
              options: genderList.map(_gender => ({ label: _gender.name, value: _gender.id }))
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
        // Dates are stored in UTC: the picked local day is sent as its local midnight instant
        bornDate: _directorToSubmit.bornDate.startOf('day').toISOString(),
        deadDate: _directorToSubmit.deadDate?.startOf('day').toISOString() ?? null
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

      const createdDirector = parseDirectorDates(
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

  return {
    handleCreate,
    handleSearch,
    isLoading: isSystemLoading,
    searchTerm: searchValue
  }
}
