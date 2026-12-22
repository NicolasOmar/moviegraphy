import type { CountriesModel, GendersModel } from '@models'
import type { ActorFormValues, ActorWithCountriesModel } from '@ts/types/entities'
import type { FormHookProps } from '@ts/types/forms'

import {
  actorFormInputs,
  actorFormTitle,
  actorUpdateFormTitle
} from '@feature-components/actors/ReactActorsPage/configs'
import { useStore } from '@nanostores/react'
import {
  $contextSelectedActor,
  addActorToListContext,
  deleteActorOnListContext,
  updateActorOnListContext,
  updateSelectedActorOnContext
} from '@store/actors'
import { $globalLoading, setGlobalLoadingState } from '@store/loading'
import { callConfirmModal, callFormModal, callViewModal } from '@store/modals'
import { publishNotification } from '@store/notifications'
import {
  ACTOR_SUCCESS_MESSAGES,
  API_METHODS,
  API_URLS,
  buildDeleteConfirmationMessage,
  COMMON_ERROR_MESSAGES,
  HTTP_STATUS
} from '@ts/constants'
import { fetchWithAuth, publishFormError } from '@ts/helpers'
import {
  parseModelToFormData,
  parseResponseErrorToMessage,
  parseResponseMessageToEntity
} from '@ts/parsers'
import { Form } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useMemo, useState } from 'react'

/** API responses carry dates as ISO strings; the list keeps `Date` objects (as the page's
 * server-rendered rows do), so the table and view modal show them in the user's local time
 *
 * @param _actor - An actor (with its countries) parsed from an API response
 * @returns The same actor with `bornDate` and `deadDate` as `Date` objects
 */
const parseActorDates = (_actor: ActorWithCountriesModel): ActorWithCountriesModel => ({
  ..._actor,
  bornDate: new Date(_actor.bornDate),
  deadDate: _actor.deadDate ? new Date(_actor.deadDate) : null
})

interface ReactActorFormProps {
  countryList: CountriesModel[]
  genderList: GendersModel[]
}

export const useActorForm = ({
  countryList,
  genderList
}: ReactActorFormProps): FormHookProps<ActorWithCountriesModel> => {
  const isSystemLoading = useStore($globalLoading)
  const [actorForm] = Form.useForm<ActorFormValues>()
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

  const handleCancel = useCallback(() => {
    actorForm.resetFields()
    updateSelectedActorOnContext(null)
  }, [actorForm])

  const handleActorSubmit = async (_actorToSubmit: ActorFormValues): Promise<boolean> => {
    setGlobalLoadingState(true)

    try {
      const actorInContext = $contextSelectedActor.get()
      const isInCreateMode = actorInContext === null

      const actorFormData = parseModelToFormData({
        ..._actorToSubmit,
        // Dates are stored in UTC: the picked local day is sent as its local midnight instant
        bornDate: _actorToSubmit.bornDate.startOf('day').toISOString(),
        deadDate: _actorToSubmit.deadDate?.startOf('day').toISOString() ?? null,
        ...(isInCreateMode ? {} : { id: actorInContext.id })
      })
      const actorSubmitResponse = await fetchWithAuth(API_URLS.ACTORS, {
        body: actorFormData,
        method: isInCreateMode ? API_METHODS.POST : API_METHODS.PATCH
      })

      if (actorSubmitResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(actorSubmitResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return false
      }

      const submittedActor = parseActorDates(
        await parseResponseMessageToEntity<ActorWithCountriesModel>(actorSubmitResponse)
      )

      handleCancel()

      if (isInCreateMode) {
        addActorToListContext(submittedActor)
        publishNotification({ content: ACTOR_SUCCESS_MESSAGES.CREATE, type: 'success' })
      } else {
        updateActorOnListContext(submittedActor)
        publishNotification({ content: ACTOR_SUCCESS_MESSAGES.UPDATE, type: 'success' })
      }

      return true
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
      return false
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const invokeActorForm = (_formTitle: string = actorFormTitle) => {
    callFormModal({
      form: {
        formInputs: memoizedFormInputs,
        formInstance: actorForm,
        formTitle: _formTitle,
        isLoading: isSystemLoading,
        onSubmit: handleActorSubmit,
        onSubmitFailed: publishFormError
      },
      onCancel: handleCancel
    })
  }

  const handleCreate = () => {
    // A failed update leaves its actor selected; clear it so this submit creates
    if ($contextSelectedActor.get() !== null) {
      handleCancel()
    }

    invokeActorForm()
  }

  const handleUpdate = async (_actorToUpdate: ActorWithCountriesModel) => {
    setGlobalLoadingState(true)

    try {
      const actorToUpdateResponse = await fetchWithAuth(`${API_URLS.ACTORS}/${_actorToUpdate.id}`, {
        method: API_METHODS.GET
      })

      if (actorToUpdateResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(actorToUpdateResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      const actorToUpdate =
        await parseResponseMessageToEntity<ActorWithCountriesModel>(actorToUpdateResponse)

      updateSelectedActorOnContext(actorToUpdate)
      actorForm.setFieldsValue({
        bornDate: dayjs(actorToUpdate.bornDate),
        countries: actorToUpdate.countries?.map(({ id }) => id) ?? [],
        deadDate: actorToUpdate.deadDate ? dayjs(actorToUpdate.deadDate) : null,
        genderId: actorToUpdate.genderId,
        lastName: actorToUpdate.lastName,
        name: actorToUpdate.name
      })
      invokeActorForm(actorUpdateFormTitle)
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDeleteAction = async (_actorId: string) => {
    setGlobalLoadingState(true)

    try {
      const actorDeleteResponse = await fetchWithAuth(API_URLS.ACTORS, {
        body: parseModelToFormData({ id: _actorId }),
        method: API_METHODS.DELETE
      })

      if (actorDeleteResponse.status !== HTTP_STATUS.OK) {
        const errorMessage = await parseResponseErrorToMessage(actorDeleteResponse)
        publishNotification({ content: errorMessage, type: 'error' })
        return
      }

      deleteActorOnListContext(_actorId)

      // Only a failed update leaves values to clear; a create draft must survive the deletion
      if ($contextSelectedActor.get() !== null) {
        handleCancel()
      }

      publishNotification({ content: ACTOR_SUCCESS_MESSAGES.DELETE, type: 'success' })
    } catch {
      publishNotification({ content: COMMON_ERROR_MESSAGES.UNEXPECTED, type: 'error' })
    } finally {
      setGlobalLoadingState(false)
    }
  }

  const handleDelete = ({ id, lastName, name }: ActorWithCountriesModel) => {
    callConfirmModal({
      content: buildDeleteConfirmationMessage('actor', `${name} ${lastName}`),
      onOk: () => handleDeleteAction(id)
    })
  }

  const handleSearch = (searchValue: string) =>
    setSearchValue(searchValue.length ? searchValue : null)

  const handleView = (_actorToView: ActorWithCountriesModel) => {
    callViewModal({ content: _actorToView })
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
