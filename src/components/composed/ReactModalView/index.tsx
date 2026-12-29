import { useStore } from '@nanostores/react'
import { $globalViewModal, clearViewModal } from '@store/modals'
import { COMMON_LABELS } from '@ts/constants'
import { Button, Modal, Space } from 'antd'

const EMPTY_VALUE = '-'

const parseViewValue = (_value: unknown): string => {
  if (_value === null || _value === undefined || _value === '') {
    return EMPTY_VALUE
  }

  if (_value instanceof Date) {
    return _value.toLocaleDateString()
  }

  return String(_value)
}

export const ReactModalView = () => {
  const globalViewModalStatus = useStore($globalViewModal)

  if (globalViewModalStatus === null) {
    return null
  }

  const { content, onUpdate, title } = globalViewModalStatus

  const handleUpdate = () => {
    clearViewModal()
    onUpdate?.()
  }

  return (
    <Modal
      closable={{ 'aria-label': 'Custom Close Button' }}
      footer={
        onUpdate ? (
          <Button onClick={handleUpdate} type="primary">
            {COMMON_LABELS.UPDATE}
          </Button>
        ) : null
      }
      onCancel={clearViewModal}
      open
      styles={{ footer: { textAlign: 'start' } }}
      title={title}
    >
      <Space orientation="vertical">
        {content.map(({ label, value }) => (
          <Space key={label}>
            <p>{label}:</p>
            <p>{parseViewValue(value)}</p>
          </Space>
        ))}
      </Space>
    </Modal>
  )
}
