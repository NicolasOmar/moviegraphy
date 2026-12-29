import { $globalViewModal, callViewModal } from '@store/modals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { COMMON_LABELS } from '@ts/constants'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ReactModalView } from './index'

beforeEach(() => {
  $globalViewModal.set(null)
})

describe('ReactModalView', () => {
  it('renders nothing when the view modal atom is null', () => {
    render(<ReactModalView />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the modal title and one row per content item, in the given order', () => {
    callViewModal({
      content: [
        { label: 'Year of release', value: 1999 },
        { label: 'Countries', value: 'France' }
      ],
      title: 'Movie: The Matrix'
    })
    render(<ReactModalView />)

    expect(screen.getByRole('dialog', { name: 'Movie: The Matrix' })).toBeInTheDocument()
    expect(screen.getAllByText(/:$/).map(({ textContent }) => textContent)).toEqual([
      'Year of release:',
      'Countries:'
    ])
    expect(screen.getByText('1999')).toBeInTheDocument()
    expect(screen.getByText('France')).toBeInTheDocument()
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty string', '']
  ])('renders %s as a dash', (_case, value) => {
    callViewModal({ content: [{ label: 'Passed date', value }], title: 'Actor: Keanu Reeves' })
    render(<ReactModalView />)

    expect(screen.getByText('-')).toBeInTheDocument()
  })

  it('renders a zero as a value, not as empty', () => {
    callViewModal({ content: [{ label: 'N of movies', value: 0 }], title: 'Genre: Sci-Fi' })
    render(<ReactModalView />)

    expect(screen.getByText('0')).toBeInTheDocument()
  })

  it('renders a Date as a locale date string', () => {
    const date = new Date('1999-03-31T12:00:00Z')
    callViewModal({ content: [{ label: 'Born date', value: date }], title: 'Dates' })
    render(<ReactModalView />)

    expect(screen.getByText(date.toLocaleDateString())).toBeInTheDocument()
  })

  it('clears the view modal atom when the close button is clicked', async () => {
    const user = userEvent.setup()
    callViewModal({ content: [], title: 'Genre: Sci-Fi' })
    render(<ReactModalView />)

    await user.click(screen.getByRole('button', { name: 'Custom Close Button' }))

    expect($globalViewModal.get()).toBeNull()
  })
  it('hides the Update button when there is no update action', () => {
    callViewModal({ content: [], title: 'Genre: Sci-Fi' })
    render(<ReactModalView />)

    expect(screen.queryByRole('button', { name: COMMON_LABELS.UPDATE })).not.toBeInTheDocument()
  })

  it('aligns the footer to the start', () => {
    callViewModal({ content: [], onUpdate: vi.fn(), title: 'Genre: Sci-Fi' })
    render(<ReactModalView />)

    const updateButton = screen.getByRole('button', { name: COMMON_LABELS.UPDATE })
    expect(updateButton.parentElement).toHaveStyle({ textAlign: 'start' })
  })

  it('closes itself and runs the update action when the Update button is clicked', async () => {
    const user = userEvent.setup()
    const onUpdate = vi.fn()
    callViewModal({ content: [], onUpdate, title: 'Genre: Sci-Fi' })
    render(<ReactModalView />)

    await user.click(screen.getByRole('button', { name: COMMON_LABELS.UPDATE }))

    expect(onUpdate).toHaveBeenCalledOnce()
    expect($globalViewModal.get()).toBeNull()
  })
})
