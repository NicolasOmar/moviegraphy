import { $globalViewModal, callViewModal } from '@store/modals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { ReactModalView } from './index'

beforeEach(() => {
  $globalViewModal.set(null)
})

describe('ReactModalView', () => {
  it('renders nothing when the view modal atom is null', () => {
    render(<ReactModalView />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the modal title and one row per key/value pair in content', () => {
    callViewModal({ content: { lastName: 'Reeves', name: 'Keanu' }, title: 'Actor details' })
    render(<ReactModalView />)

    expect(screen.getByText('Actor details')).toBeInTheDocument()
    expect(screen.getByText('name:')).toBeInTheDocument()
    expect(screen.getByText('Keanu')).toBeInTheDocument()
    expect(screen.getByText('lastName:')).toBeInTheDocument()
    expect(screen.getByText('Reeves')).toBeInTheDocument()
  })

  it('renders an array of named objects as their comma-joined names', () => {
    callViewModal({
      content: { countries: [{ name: 'United States' }, { name: 'France' }] },
      title: 'Movie details'
    })
    render(<ReactModalView />)

    expect(screen.getByText('countries:')).toBeInTheDocument()
    expect(screen.getByText('United States, France')).toBeInTheDocument()
  })

  it('falls back to the string value of array items without a name', () => {
    callViewModal({ content: { tags: ['a', 3, { id: 1 }, null] }, title: 'Tags' })
    render(<ReactModalView />)

    expect(screen.getByText('a, 3, [object Object], null')).toBeInTheDocument()
  })

  it('renders an empty array as an empty value', () => {
    callViewModal({ content: { countries: [] }, title: 'Movie details' })
    render(<ReactModalView />)

    const label = screen.getByText('countries:')
    expect(label.closest('.ant-space')).toHaveTextContent(/^countries:$/)
    expect(screen.queryByText('undefined')).not.toBeInTheDocument()
    expect(screen.queryByText('[]')).not.toBeInTheDocument()
  })

  it('renders a Date as a locale date string', () => {
    const date = new Date('1999-03-31T12:00:00Z')
    callViewModal({ content: { releaseDate: date }, title: 'Dates' })
    render(<ReactModalView />)

    expect(screen.getByText(date.toLocaleDateString())).toBeInTheDocument()
  })

  it('clears the view modal atom when the close button is clicked', async () => {
    const user = userEvent.setup()
    callViewModal({ content: { name: 'Sci-Fi' } })
    render(<ReactModalView />)

    await user.click(screen.getByRole('button', { name: 'Custom Close Button' }))

    expect($globalViewModal.get()).toBeNull()
  })
})
