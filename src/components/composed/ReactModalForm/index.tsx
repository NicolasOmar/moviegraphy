import { ReactForm } from '@base-components/ReactForm'
import { useStore } from '@nanostores/react'
import { $globalLoading } from '@store/loading'
import { $globalFormModal, clearFormModal } from '@store/modals'
import { COMMON_LABELS } from '@ts/constants'
import { Modal } from 'antd'

export const ReactModalForm = () => {
  const globalFormModalStatus = useStore($globalFormModal)
  const isSystemLoading = useStore($globalLoading)

  if (globalFormModalStatus === null) {
    return null
  }

  const handleOk = async (_formData: unknown) => {
    // A pending submit must not start a second one
    if (isSystemLoading) {
      return
    }

    if (globalFormModalStatus.onOk) {
      globalFormModalStatus.onOk()
    }

    // Stay open (values intact) when the submit fails so the user can fix the input
    if (await globalFormModalStatus.form.onSubmit(_formData)) {
      clearFormModal()
    }
  }

  const handleCancel = () => {
    if (globalFormModalStatus.onCancel) {
      globalFormModalStatus.onCancel()
    }

    globalFormModalStatus.form.formInstance.resetFields()

    clearFormModal()
  }

  const handleFail = () => {
    if (globalFormModalStatus.form.onSubmitFailed) {
      globalFormModalStatus.form.onSubmitFailed()
    } else {
      console.error('onSubmitFailed')
    }
  }

  return (
    <Modal
      closable={{ 'aria-label': 'Custom Close Button' }}
      footer={[]}
      onCancel={handleCancel}
      onOk={handleOk}
      open
      title={globalFormModalStatus.title}
    >
      <ReactForm
        {...{
          ...globalFormModalStatus.form,
          formButtons: [
            {
              htmlType: 'submit',
              title: globalFormModalStatus.okText ?? COMMON_LABELS.CONFIRM,
              type: 'primary'
            },
            {
              htmlType: 'button',
              onClick: handleCancel,
              title: globalFormModalStatus.cancelText ?? COMMON_LABELS.CANCEL,
              type: 'text'
            }
          ],
          isLoading: isSystemLoading,
          onSubmit: handleOk,
          onSubmitFailed: handleFail
        }}
      />
    </Modal>
  )
}
