import { $globalNotifications } from '@store/notifications'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { API_URLS, PAGE_URL } from '@ts/constants'
import { userMocks } from '@ts/mocks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReactUserForm } from './index'

const originalLocation = window.location

beforeEach(() => {
  $globalNotifications.set(null)
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ message: 'Success!' }), { status: 200 }))
  )
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...originalLocation, href: '' },
    writable: true
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
    writable: true
  })
})

const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
  const [user1] = userMocks
  await user.type(screen.getByLabelText('Username'), user1.username)
  await user.type(screen.getByLabelText('Email'), user1.email)
  await user.type(screen.getByLabelText('Password'), user1.password)
  await user.type(screen.getByLabelText('Repeat Password'), user1.password)
}

describe('ReactUserForm', () => {
  it('creates a user: submits a POST request and redirects to the home page on success', async () => {
    const user = userEvent.setup()
    render(<ReactUserForm />)

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        API_URLS.USERS,
        expect.objectContaining({ body: expect.any(FormData), method: 'POST' })
      )
    )
    await waitFor(() => expect(window.location.href).toBe(PAGE_URL.HOME))
    expect($globalNotifications.get()).toBeNull()
  })

  it('shows an error message and keeps the form filled when creation fails', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'A user with this email already exists' }), {
        status: 409
      })
    )
    render(<ReactUserForm />)

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: 'A user with this email already exists',
        type: 'error'
      })
    )
    expect(screen.getByLabelText('Username')).toHaveValue(userMocks[0].username)
  })

  it('shows a generic invalidation message and never calls fetch when required fields are empty', async () => {
    const user = userEvent.setup()
    render(<ReactUserForm />)

    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: 'Check the form messages',
        type: 'error'
      })
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it('flags a mismatch between the password and repeat password fields and never calls fetch', async () => {
    const [user1] = userMocks
    const user = userEvent.setup()
    render(<ReactUserForm />)

    await user.type(screen.getByLabelText('Username'), user1.username)
    await user.type(screen.getByLabelText('Email'), user1.email)
    await user.type(screen.getByLabelText('Password'), user1.password)
    await user.type(screen.getByLabelText('Repeat Password'), 'somethingElse123')
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(screen.getAllByText('Both passwords do not match')).toHaveLength(2))
    expect(fetch).not.toHaveBeenCalled()
  })
})
