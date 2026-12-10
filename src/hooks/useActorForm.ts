import type { ActorsModel, CountriesModel, GendersModel } from '@models'
import type { ActorFormModel } from '@ts/types/entities'
import type { FormHookProps } from '@ts/types/forms'

import { actorFormInputs, actorFormTitle } from '@feature-components/actors/ReactActorsPage/configs'
import { useStore } from '@nanostores/react'
import { addActorToListContext } from '@store/actors'
import { $globalLoading, setGlobalLoadingState } from '@store/loading'
import { callFormModal, callViewModal } from '@store/modals'
import { publishNotification } from '@store/notifications'
import { ACTOR_SUCCESS_MESSAGES, API_METHODS, API_URLS, HTTP_STATUS } from '@ts/constants'
import { fetchWithAuth, publishFormError } from '@ts/helpers'
import {
  parseModelToFormData,
  parseResponseErrorToMessage,
  parseResponseMessageToEntity
} from '@ts/parsers'
import { Form } from 'antd'
import { useMemo, useState } from 'react'

interface ReactActorFormProps {
  countryList: CountriesModel[]
  genderList: GendersModel[]
}

export const useActorForm = ({
  countryList,
  genderList
}: ReactActorFormProps): FormHookProps<ActorsModel> => {
  const isSystemLoading = useStore($globalLoading)
  const [actorForm] = Form.useForm<ActorFormModel>()
  const [searchValue, setSearchValue] = useState<null | string>(null)

  const memoizedFormInputs = useMemo(() => {
    const parsedInputConfig = actorFormInputs.map(_inputConfig => {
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

  const handleActorCreate = async (_actorToSubmit: ActorFormModel) => {
    setGlobalLoadingState(true)

    const actorFormData = parseModelToFormData({
      ..._actorToSubmit,
      deadDate: _actorToSubmit.deadDate ?? null
    })
    const actorCreateResponse = await fetchWithAuth(API_URLS.ACTORS, {
      body: actorFormData,
      method: API_METHODS.POST
    })

    if (actorCreateResponse.status !== HTTP_STATUS.OK) {
      const errorMessage = await parseResponseErrorToMessage(actorCreateResponse)
      publishNotification({ content: errorMessage, type: 'error' })
    } else {
      const newActor = await parseResponseMessageToEntity<ActorsModel>(actorCreateResponse)

      actorForm.resetFields()
      addActorToListContext(newActor)
      publishNotification({ content: ACTOR_SUCCESS_MESSAGES.CREATE, type: 'success' })
    }

    setGlobalLoadingState(false)
  }

  const invokeActorForm = () => {
    callFormModal({
      form: {
        formInputs: memoizedFormInputs,
        formInstance: actorForm,
        formTitle: actorFormTitle,
        isLoading: isSystemLoading,
        onSubmit: handleActorCreate,
        onSubmitFailed: publishFormError
      }
    })
  }

  const handleDelete = (_actorToDelete: ActorsModel) => console.warn(_actorToDelete)

  const handleUpdate = (_actorToUpdate: ActorsModel) => console.error(_actorToUpdate)

  const handleSearch = (searchValue: string) =>
    setSearchValue(searchValue.length ? searchValue : null)

  const handleView = (_actorToView: ActorsModel) => {
    callViewModal({ content: _actorToView })
  }

  return {
    handleCreate: invokeActorForm,
    handleDelete,
    handleSearch,
    handleUpdate,
    handleView,
    isLoading: isSystemLoading,
    searchTerm: searchValue
  }
}
