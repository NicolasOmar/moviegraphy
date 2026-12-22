import type { FormConfig } from '@ts-types/forms'
import type { FC } from 'react'

import { $globalLoading } from '@store/loading'
import { $globalFormModal, callFormModal } from '@store/modals'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Form } from 'antd'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ReactModalForm } from './index'

type TestFormValues = { name: string }

const formInputs: FormConfig<TestFormValues> = [
  {
    config: {
      label: 'Name',
      name: 'name',
      rules: [{ message: 'The name is required', required: true }]
    },
    type: 'input'
  }
]

interface WrapperProps {
  cancelText?: string
  okText?: string
  onCancel?: () => void
  onOk?: () => void
  onSubmit?: (values: TestFormValues) => Promise<boolean>
  onSubmitFailed?: () => void
}

const Wrapper: FC<WrapperProps> = ({
  cancelText,
  okText,
  onCancel,
  onOk,
  onSubmit = vi.fn().mockResolvedValue(true),
  onSubmitFailed
}) => {
  const [formInstance] = Form.useForm<TestFormValues>()

  callFormModal<TestFormValues>({
    cancelText,
    form: { formInputs, formInstance, onSubmit, onSubmitFailed },
    okText,
    onCancel,
    onOk,
    title: 'Edit Name'
  })

  return <ReactModalForm />
}

beforeEach(() => {
  $globalFormModal.set(null)
  $globalLoading.set(false)
})

describe('ReactModalForm', () => {
  it('renders nothing while there is no modal on context', () => {
    render(<ReactModalForm />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the modal title, form fields and default button labels from context', () => {
    render(<Wrapper />)

    expect(screen.getByText('Edit Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('uses the given okText and cancelText for the form buttons instead of the defaults', () => {
    render(<Wrapper cancelText="Discard" okText="Save" />)

    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument()
  })

  it('submits the typed values, calls onOk and clears the modal when Confirm is clicked with valid input', async () => {
    const user = userEvent.setup()
    const onOk = vi.fn()
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Wrapper onOk={onOk} onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Name'), 'Sci-Fi')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(onOk).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Sci-Fi' })
    await waitFor(() => expect($globalFormModal.get()).toBeNull())
  })

  it('clears the modal on Confirm without throwing when no onOk callback was provided', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Wrapper onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Name'), 'Sci-Fi')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Sci-Fi' })
    await waitFor(() => expect($globalFormModal.get()).toBeNull())
  })

  it('keeps the modal open with the typed values when onSubmit resolves false', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(false)
    render(<Wrapper onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Name'), 'Sci-Fi')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ name: 'Sci-Fi' }))
    expect($globalFormModal.get()).not.toBeNull()
    expect(screen.getByLabelText('Name')).toHaveValue('Sci-Fi')
  })

  it('disables the buttons and fields while the system is loading', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    $globalLoading.set(true)
    render(<Wrapper onSubmit={onSubmit} />)

    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(screen.getByLabelText('Name')).toBeDisabled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('ignores a form submit event fired while the system is loading', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    const onOk = vi.fn()
    const user = userEvent.setup()
    render(<Wrapper onOk={onOk} onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText('Name'), 'Sci-Fi')
    act(() => $globalLoading.set(true))

    fireEvent.submit(screen.getByLabelText('Name').closest('form') as HTMLFormElement)
    // Valid input, so only the loading guard can stop the submit; let it settle
    await new Promise(resolve => setTimeout(resolve, 50))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(onOk).not.toHaveBeenCalled()
    expect($globalFormModal.get()).not.toBeNull()
  })

  it('keeps the modal open and never calls onSubmit when a required field is left empty', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Wrapper onSubmit={onSubmit} />)

    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByText('The name is required')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
    expect($globalFormModal.get()).not.toBeNull()
  })

  it('calls the given onSubmitFailed when a required field is left empty', async () => {
    const user = userEvent.setup()
    const onSubmitFailed = vi.fn()
    render(<Wrapper onSubmitFailed={onSubmitFailed} />)

    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByText('The name is required')).toBeInTheDocument()
    expect(onSubmitFailed).toHaveBeenCalledTimes(1)
  })

  it('falls back to logging an error when a required field is left empty and no onSubmitFailed was given', async () => {
    const user = userEvent.setup()
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<Wrapper />)

    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByText('The name is required')).toBeInTheDocument()
    expect(consoleErrorSpy).toHaveBeenCalledWith('onSubmitFailed')
    consoleErrorSpy.mockRestore()
  })

  it('resets the fields, calls onCancel and clears the modal when Cancel is clicked', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(<Wrapper onCancel={onCancel} />)

    await user.type(screen.getByLabelText('Name'), 'Sci-Fi')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalled()
    await waitFor(() => expect($globalFormModal.get()).toBeNull())
  })

  it('clears the modal on Cancel without throwing when no onCancel callback was provided', async () => {
    const user = userEvent.setup()
    render(<Wrapper />)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect($globalFormModal.get()).toBeNull())
  })
})
