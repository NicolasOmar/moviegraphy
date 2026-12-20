import type { FormSelect } from '@ts-types/forms'

import { Form, Select } from 'antd'

export const ReactFormSelect = <T,>({
  initialValue,
  isDisabled,
  label,
  name,
  options,
  placeholder,
  rules
}: FormSelect<T>) => (
  <Form.Item initialValue={initialValue} label={label} name={name as string} rules={rules}>
    <Select
      allowClear
      disabled={isDisabled}
      mode="multiple"
      options={options}
      placeholder={placeholder}
      showSearch={{ optionFilterProp: 'label' }}
    />
  </Form.Item>
)
