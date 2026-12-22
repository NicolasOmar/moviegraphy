import type { DirectorWithCountriesModel } from '@ts-types/entities'

import { ReactModal } from '@base-components/ReactModal'
import { ReactModalForm } from '@composed-components/ReactModalForm'
import { $contextDirectorList } from '@store/directors'
import { $globalLoading } from '@store/loading'
import { $globalFormModal } from '@store/modals'
import { $globalNotifications } from '@store/notifications'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { API_URLS, COMMON_ERROR_MESSAGES } from '@ts/constants'
import { countryMocks, directorMocks, genderMocks } from '@ts/mocks'
import dayjs from 'dayjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReactDirectorsPage } from './index'

const columns = [
  { dataIndex: 'name', title: 'Name' },
  { dataIndex: 'bornDate', title: 'Born date' },
  { dataIndex: 'deadDate', title: 'Passed date' },
  { dataIndex: 'countries', title: 'Countries' },
  { dataIndex: 'genderId', title: 'Gender' }
]

const renderDirectorsPage = (dataSource?: typeof directorMocks) =>
  render(
    <>
      <ReactDirectorsPage
        columns={columns}
        countryList={countryMocks}
        dataSource={dataSource}
        genderList={genderMocks}
      />
      <ReactModal />
      <ReactModalForm />
    </>
  )

beforeEach(() => {
  $contextDirectorList.set([])
  $globalLoading.set(false)
  $globalFormModal.set(null)
  $globalNotifications.set(null)
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ message: 'Success!' }), { status: 200 }))
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ReactDirectorsPage', () => {
  it('renders no rows when dataSource is omitted, defaulting the context list to an empty array', () => {
    render(
      <ReactDirectorsPage columns={columns} countryList={countryMocks} genderList={genderMocks} />
    )

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect($contextDirectorList.get()).toEqual([])
  })

  it('renders one row per director in dataSource and stores it on context', async () => {
    renderDirectorsPage(directorMocks)

    for (const director of directorMocks) {
      expect(await screen.findByText(director.name)).toBeInTheDocument()
    }
    expect($contextDirectorList.get()).toEqual(directorMocks)
  })

  it('renders the countries column as comma-joined names, empty when none', async () => {
    renderDirectorsPage([
      { ...directorMocks[0], countries: countryMocks },
      { ...directorMocks[1], countries: [] }
    ] as DirectorWithCountriesModel[])

    expect(
      await screen.findByText(countryMocks.map(({ name }) => name).join(', '))
    ).toBeInTheDocument()
  })

  it('renders the gender column with the gender name, falling back to the raw id when unknown', async () => {
    renderDirectorsPage([
      { ...directorMocks[0], genderId: genderMocks[0].id },
      { ...directorMocks[1], genderId: 'unknown-gender-id' }
    ])

    expect(await screen.findByText(genderMocks[0].name)).toBeInTheDocument()
    expect(screen.getByText('unknown-gender-id')).toBeInTheDocument()
    expect(screen.queryByText(genderMocks[0].id)).not.toBeInTheDocument()
  })

  it('filters the list by the search input and shows the no-search-results message when nothing matches', async () => {
    const user = userEvent.setup()
    renderDirectorsPage(directorMocks)
    expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

    await user.type(screen.getByRole('textbox'), directorMocks[0].name)

    expect(screen.getByText(directorMocks[0].name)).toBeInTheDocument()
    expect(screen.queryByText(directorMocks[1].name)).not.toBeInTheDocument()

    await user.clear(screen.getByRole('textbox'))
    await user.type(screen.getByRole('textbox'), 'nonexistent director')

    expect(
      screen.getByText('There are no registered directors based on your search')
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('creates a director via a POST request, adds it to the list and resets the form', async () => {
    const user = userEvent.setup()
    const newDirector = {
      ...directorMocks[0],
      id: 'new-director-id',
      lastName: 'Fishburne',
      name: 'Laurence'
    }
    let resolveCreate: (_response: Response) => void = () => undefined
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise<Response>(_resolve => {
        resolveCreate = _resolve
      })
    )
    renderDirectorsPage(directorMocks)
    expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    await user.type(await screen.findByLabelText('Name'), 'Laurence')
    await user.type(screen.getByLabelText('Lastname'), 'Fishburne')
    await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
    await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        API_URLS.DIRECTORS,
        expect.objectContaining({ body: expect.any(FormData), method: 'POST' })
      )
    )
    expect($globalLoading.get()).toBe(true)
    const createBody = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
    expect(createBody.get('bornDate')).toBe(dayjs('1961-07-30').toISOString())
    expect(createBody.get('deadDate')).toBe('null')

    resolveCreate(new Response(JSON.stringify({ message: newDirector }), { status: 200 }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({ content: 'Director created', type: 'success' })
    )
    await waitFor(() => expect(screen.queryByLabelText('Lastname')).not.toBeInTheDocument())
    expect($globalLoading.get()).toBe(false)
    expect($contextDirectorList.get().map(({ id }) => id)).toEqual([
      ...directorMocks.map(({ id }) => id),
      newDirector.id
    ])
    expect(await screen.findByText('Laurence')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    expect(await screen.findByLabelText('Name')).toHaveValue('')
  })

  it('shows an error notification and does not close the form when director creation fails', async () => {
    const user = userEvent.setup()
    let resolveCreate: (_response: Response) => void = () => undefined
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise<Response>(_resolve => {
        resolveCreate = _resolve
      })
    )
    renderDirectorsPage(directorMocks)
    expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    await user.type(await screen.findByLabelText('Name'), 'Laurence')
    await user.type(screen.getByLabelText('Lastname'), 'Fishburne')
    await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
    await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect($globalLoading.get()).toBe(true)

    resolveCreate(
      new Response(JSON.stringify({ message: 'Name already used' }), {
        status: 500
      })
    )

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: 'Name already used',
        type: 'error'
      })
    )
    expect($globalLoading.get()).toBe(false)
    expect(screen.getByLabelText('Name')).toHaveValue('Laurence')
    expect(screen.getByLabelText('Lastname')).toHaveValue('Fishburne')
    expect($contextDirectorList.get()).toEqual(directorMocks)
  })

  it('shows a form-error notification when the create form is submitted with an empty name', async () => {
    const user = userEvent.setup()
    renderDirectorsPage(directorMocks)
    expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    await screen.findByLabelText('Name')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: 'Check the form messages',
        type: 'error'
      })
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it('sends the passed date, and clears the draft when the create form is cancelled', async () => {
    const user = userEvent.setup()
    renderDirectorsPage(directorMocks)
    expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    await user.type(await screen.findByLabelText('Name'), 'Laurence')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    expect(await screen.findByLabelText('Name')).toHaveValue('')

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ message: { ...directorMocks[0], deadDate: '2020-01-15T12:00:00.000Z' } })
      )
    )
    await user.type(screen.getByLabelText('Name'), 'Laurence')
    await user.type(screen.getByLabelText('Lastname'), 'Fishburne')
    await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
    await user.type(screen.getByLabelText('Passed date'), '2020-01-15{enter}')
    await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect($contextDirectorList.get()).toHaveLength(3))
    const createBody = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
    expect(createBody.get('deadDate')).toBe(dayjs('2020-01-15').toISOString())
    expect($contextDirectorList.get()[2].deadDate).toEqual(new Date('2020-01-15T12:00:00.000Z'))
  })

  it('notifies and resets the loading state when the create request rejects', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
    renderDirectorsPage(directorMocks)
    expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Director' }))
    await user.type(await screen.findByLabelText('Name'), 'Laurence')
    await user.type(screen.getByLabelText('Lastname'), 'Fishburne')
    await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
    await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: COMMON_ERROR_MESSAGES.UNEXPECTED,
        type: 'error'
      })
    )
    expect($contextDirectorList.get()).toEqual(directorMocks)
    expect($globalLoading.get()).toBe(false)
  })
})
