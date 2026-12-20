import { useStore } from '@nanostores/react'
import { $globalViewModal, clearViewModal } from '@store/modals'
import { Modal, Space } from 'antd'

const parseViewValue = (_value: unknown): string => {
  if (_value instanceof Date) {
    return _value.toLocaleDateString()
  }

  if (Array.isArray(_value)) {
    return _value
      .map(_item =>
        typeof _item === 'object' && _item !== null && 'name' in _item
          ? String(_item.name)
          : String(_item)
      )
      .join(', ')
  }

  return String(_value)
}

export const ReactModalView = () => {
  const globalViewModalStatus = useStore($globalViewModal)

  if (globalViewModalStatus === null) {
    return null
  }

  return (
    <Modal
      closable={{ 'aria-label': 'Custom Close Button' }}
      footer={[]}
      onCancel={clearViewModal}
      open
      title={globalViewModalStatus.title}
    >
      <Space orientation="vertical">
        {Object.entries(globalViewModalStatus.content).map(([key, value]) => {
          const displayValue = parseViewValue(value)

          return (
            <Space key={key}>
              <p>{key}:</p>
              <p>{displayValue}</p>
            </Space>
          )
        })}
      </Space>
    </Modal>
  )
}
