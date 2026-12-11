import type { FC, ReactNode } from 'react'

import { Button, Tooltip } from 'antd'

export interface ReactIconButtonProps {
  danger?: boolean
  disabled?: boolean
  icon: ReactNode
  label: string
  onClick: () => void
}

/**
 * Icon-only button wrapped in a tooltip. `label` is used as both the tooltip text and the
 * button's accessible name, so the action stays discoverable without visible text.
 */
export const ReactIconButton: FC<ReactIconButtonProps> = ({
  danger = false,
  disabled = false,
  icon,
  label,
  onClick
}) => (
  <Tooltip title={label}>
    <Button aria-label={label} danger={danger} disabled={disabled} icon={icon} onClick={onClick} />
  </Tooltip>
)
