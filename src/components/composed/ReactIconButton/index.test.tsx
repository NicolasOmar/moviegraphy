import { EyeOutlined } from '@ant-design/icons'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ReactIconButton, type ReactIconButtonProps } from './index'

const renderIconButton = (overrides: Partial<ReactIconButtonProps> = {}) => {
  const onClick = vi.fn()
  render(<ReactIconButton icon={<EyeOutlined />} label="View" onClick={onClick} {...overrides} />)
  return { onClick }
}

describe('ReactIconButton', () => {
  it('renders an icon-only button whose accessible name is the label', () => {
    renderIconButton()

    const button = screen.getByRole('button', { name: 'View' })
    expect(button).toBeInTheDocument()
    expect(button).not.toHaveTextContent('View')
  })

  it('calls onClick when clicked', async () => {
    const { onClick } = renderIconButton()

    await userEvent.setup().click(screen.getByRole('button', { name: 'View' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not call onClick when disabled', async () => {
    const { onClick } = renderIconButton({ disabled: true })

    const button = screen.getByRole('button', { name: 'View' })
    expect(button).toBeDisabled()
    await userEvent.setup({ pointerEventsCheck: 0 }).click(button)

    expect(onClick).not.toHaveBeenCalled()
  })

  it('shows the label in a tooltip on hover', async () => {
    renderIconButton()

    await userEvent.setup().hover(screen.getByRole('button', { name: 'View' }))

    expect(await screen.findByRole('tooltip')).toHaveTextContent('View')
  })

  it('applies the danger style only when danger is set', () => {
    const { unmount } = render(
      <ReactIconButton danger icon={<EyeOutlined />} label="Delete" onClick={vi.fn()} />
    )
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('ant-btn-dangerous')
    unmount()

    renderIconButton()
    expect(screen.getByRole('button', { name: 'View' })).not.toHaveClass('ant-btn-dangerous')
  })
})
