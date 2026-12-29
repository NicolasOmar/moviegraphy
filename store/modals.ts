import type { ReactFormProps } from '@base-components/ReactForm'

import { atom } from 'nanostores'

export interface FormModalModel<UserDefinedEntity, AlternativeEntity = object> extends Omit<
  ConfirmModalModel,
  'content'
> {
  cancelText?: string
  dataToEdit?: UserDefinedEntity
  form: FormModalFormProps<UserDefinedEntity>
  handleDelete?: (_deleteOption: AlternativeEntity) => Promise<void>
  okText?: string
}

export interface ViewModalModel {
  /** Rows to show, in order */
  content: ViewModalRow[]
  /** Opens the entity's update form. The `Update` button is only shown when provided */
  onUpdate?: () => void
  title: string
}

/** `value` is `unknown` as any entity field can be shown; the modal turns it into text */
export interface ViewModalRow {
  label: string
  value: unknown
}

interface ConfirmModalModel {
  content: string
  onCancel?: () => void
  onOk?: () => void
  title?: string
}

/** - `onSubmit` resolves to `true` when the save succeeded; the modal stays open on `false`
 * - `formTitle` is left out: it renders a page-sized heading, so modals use their own `title`
 */
type FormModalFormProps<UserDefinedEntity> = Omit<
  ReactFormProps<UserDefinedEntity>,
  'formButtons' | 'formTitle' | 'onSubmit'
> & {
  onSubmit: (submittedFormData: UserDefinedEntity) => Promise<boolean>
}

export const $globalConfirmModal = atom<ConfirmModalModel | null>(null)

export const callConfirmModal = (_newModalObj: ConfirmModalModel) => {
  $globalConfirmModal.set(_newModalObj)
}

export const closeConfirmModal = () => {
  $globalConfirmModal.set(null)
}

export const $globalFormModal = atom<FormModalModel<unknown> | null>(null)

export const callFormModal = <UserDefinedEntity>(
  _newFormObj: FormModalModel<UserDefinedEntity>
) => {
  $globalFormModal.set(_newFormObj as FormModalModel<unknown>)
}

export const clearFormModal = () => {
  $globalFormModal.set(null)
}

export const $globalViewModal = atom<null | ViewModalModel>(null)

export const callViewModal = (_newViewObj: ViewModalModel) => {
  $globalViewModal.set(_newViewObj)
}

export const clearViewModal = () => {
  $globalViewModal.set(null)
}
