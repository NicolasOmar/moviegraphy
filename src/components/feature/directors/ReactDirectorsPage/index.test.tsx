import type { DirectorWithCountriesModel } from '@ts-types/entities'

import { ReactModal } from '@base-components/ReactModal'
import { ReactModalForm } from '@composed-components/ReactModalForm'
import { ReactModalView } from '@composed-components/ReactModalView'
import { $contextDirectorList, $contextSelectedDirector } from '@store/directors'
import { $globalLoading } from '@store/loading'
import { $globalConfirmModal, $globalFormModal, $globalViewModal } from '@store/modals'
import { $globalNotifications } from '@store/notifications'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  API_URLS,
  COMMON_ERROR_MESSAGES,
  COMMON_LABELS,
  DIRECTOR_ERROR_MESSAGES,
  DIRECTOR_SUCCESS_MESSAGES
} from '@ts/constants'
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
      <ReactModalView />
    </>
  )

const clickFirstViewButton = async (user: ReturnType<typeof userEvent.setup>) => {
  expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

  const [firstRow] = screen.getAllByRole('row').slice(1)
  await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW }))
}

beforeEach(() => {
  $contextDirectorList.set([])
  $contextSelectedDirector.set(null)
  $globalLoading.set(false)
  $globalConfirmModal.set(null)
  $globalFormModal.set(null)
  $globalViewModal.set(null)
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
    await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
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
    await waitFor(() => expect(screen.queryByLabelText('Last Name')).not.toBeInTheDocument())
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
    await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
    await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
    await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect($globalLoading.get()).toBe(true)

    resolveCreate(
      new Response(JSON.stringify({ message: 'Name already used' }), {
        status: 409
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
    expect(screen.getByLabelText('Last Name')).toHaveValue('Fishburne')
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
    await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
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
    await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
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

  it('fetches the director by id and shows the stored data, not the row, in the view modal', async () => {
    const user = userEvent.setup()
    const storedDirector = {
      ...directorMocks[0],
      bornDate: '1965-06-21T12:00:00.000Z',
      countries: countryMocks,
      deadDate: '2020-01-15T12:00:00.000Z',
      genderId: genderMocks[1].id,
      lastName: 'Stored lastname',
      name: 'Stored name'
    }
    let resolveView: (_response: Response) => void = () => undefined
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise<Response>(_resolve => {
        resolveView = _resolve
      })
    )
    renderDirectorsPage(directorMocks)

    await clickFirstViewButton(user)

    expect(fetch).toHaveBeenCalledWith(
      `${API_URLS.DIRECTORS}/${directorMocks[0].id}`,
      expect.objectContaining({ method: 'GET' })
    )
    expect($globalLoading.get()).toBe(true)
    for (const button of screen.getAllByRole('button', { name: COMMON_LABELS.VIEW })) {
      expect(button).toBeDisabled()
    }

    resolveView(new Response(JSON.stringify({ message: storedDirector }), { status: 200 }))

    await screen.findByRole('dialog', { name: 'Director: Stored name Stored lastname' })
    expect($globalViewModal.get()?.content).toEqual([
      { label: 'Born date', value: new Date(storedDirector.bornDate) },
      { label: 'Passed date', value: new Date(storedDirector.deadDate) },
      { label: 'Gender', value: genderMocks[1].name },
      { label: 'Countries', value: countryMocks.map(({ name }) => name).join(', ') }
    ])
    expect($globalLoading.get()).toBe(false)
  })

  it('keeps a missing passed date as null in the view modal content', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: { ...directorMocks[0], deadDate: null } }))
    )
    renderDirectorsPage(directorMocks)

    await clickFirstViewButton(user)

    await screen.findByRole('dialog')
    expect($globalViewModal.get()?.content).toContainEqual({
      label: 'Passed date',
      value: null
    })
  })

  it('opens the prefilled update form from the view modal Update button', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockImplementation(async () => Response.json({ message: directorMocks[0] }))
    renderDirectorsPage(directorMocks)
    await clickFirstViewButton(user)

    const viewModal = await screen.findByRole('dialog', { name: 'Director: Lana Wachowski' })
    await user.click(within(viewModal).getByRole('button', { name: COMMON_LABELS.UPDATE }))

    expect(await screen.findByRole('heading', { name: 'Update director' })).toBeInTheDocument()
    expect(
      screen.queryByRole('dialog', { name: 'Director: Lana Wachowski' })
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue(directorMocks[0].name)
    expect($contextSelectedDirector.get()?.id).toBe(directorMocks[0].id)
  })

  it.each([
    ['a single message', DIRECTOR_ERROR_MESSAGES.NOT_FOUND, DIRECTOR_ERROR_MESSAGES.NOT_FOUND],
    ['a list of messages', ['First', 'Second'], 'First. Second']
  ])(
    'notifies %s and does not open the view modal when the request is not OK',
    async (_case, message, content) => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message }), { status: 404 })
      )
      renderDirectorsPage(directorMocks)

      await clickFirstViewButton(user)

      await waitFor(() => expect($globalNotifications.get()).toEqual({ content, type: 'error' }))
      expect($globalViewModal.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    }
  )

  it('notifies an unexpected error and resets the loading state when the view request rejects', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
    renderDirectorsPage(directorMocks)

    await clickFirstViewButton(user)

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: COMMON_ERROR_MESSAGES.UNEXPECTED,
        type: 'error'
      })
    )
    expect($globalViewModal.get()).toBeNull()
    expect($globalLoading.get()).toBe(false)
  })

  describe('update', () => {
    const directorToUpdate = { ...directorMocks[0], countries: [countryMocks[0]] }
    // Dates are stored in UTC and shown in local time (the frontend suite pins TZ west of UTC)
    const toLocalDay = (_isoDate: Date | string) => dayjs(_isoDate).format('YYYY-MM-DD')
    const okResponse = (_message: unknown) =>
      new Response(JSON.stringify({ message: _message }), { status: 200 })

    const clickEdit = async (user: ReturnType<typeof userEvent.setup>) => {
      expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
    }

    const openUpdateForm = async (user: ReturnType<typeof userEvent.setup>) => {
      await clickEdit(user)
      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue(directorMocks[0].name))
      return nameField
    }

    it('fetches the director on Edit and opens the modal prefilled with the stored data', async () => {
      const user = userEvent.setup()
      const storedDirector = {
        ...directorToUpdate,
        genderId: genderMocks[1].id,
        lastName: 'Stored lastname',
        name: 'Stored name'
      }
      let resolveGet: (_response: Response) => void = () => undefined
      vi.mocked(fetch).mockReturnValueOnce(
        new Promise<Response>(_resolve => {
          resolveGet = _resolve
        })
      )
      renderDirectorsPage(directorMocks)

      await clickEdit(user)

      expect(fetch).toHaveBeenCalledWith(
        `${API_URLS.DIRECTORS}/${directorMocks[0].id}`,
        expect.objectContaining({ method: 'GET' })
      )
      expect($globalLoading.get()).toBe(true)
      for (const button of screen.getAllByRole('button', { name: COMMON_LABELS.EDIT })) {
        expect(button).toBeDisabled()
      }

      resolveGet(okResponse(storedDirector))

      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue('Stored name'))
      expect(screen.getByLabelText('Last Name')).toHaveValue('Stored lastname')
      expect(screen.getByLabelText('Born date')).toHaveValue(toLocalDay(storedDirector.bornDate))
      expect(screen.getByLabelText('Passed date')).toHaveValue('')
      expect(screen.getByRole('radio', { name: genderMocks[1].name })).toBeChecked()
      expect(screen.getByTitle(countryMocks[0].name)).toBeInTheDocument()
      expect(screen.getByText('Update director')).toBeInTheDocument()
      expect($contextSelectedDirector.get()).toEqual(JSON.parse(JSON.stringify(storedDirector)))
      expect($globalLoading.get()).toBe(false)
    })

    it('prefills the passed date, and an empty country list when the director has none', async () => {
      const user = userEvent.setup()
      const deceasedDirector = {
        ...directorMocks[0],
        countries: undefined,
        deadDate: '2020-01-15T00:00:00.000Z'
      }
      vi.mocked(fetch).mockResolvedValueOnce(okResponse(deceasedDirector))
      renderDirectorsPage(directorMocks)

      await openUpdateForm(user)

      expect(screen.getByLabelText('Passed date')).toHaveValue(
        toLocalDay(deceasedDirector.deadDate)
      )
      countryMocks.forEach(({ name }) => expect(screen.queryByTitle(name)).not.toBeInTheDocument())
    })

    it('submits a PATCH with the director id and replaces the director in the list', async () => {
      const user = userEvent.setup()
      const updatedDirector = { ...directorToUpdate, name: 'Lana' }
      vi.mocked(fetch)
        .mockResolvedValueOnce(okResponse(directorToUpdate))
        .mockResolvedValueOnce(okResponse(updatedDirector))
      renderDirectorsPage(directorMocks)

      const nameField = await openUpdateForm(user)
      await user.clear(nameField)
      await user.type(nameField, 'Lana')
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_SUCCESS_MESSAGES.UPDATE,
          type: 'success'
        })
      )
      expect(fetch).toHaveBeenLastCalledWith(
        API_URLS.DIRECTORS,
        expect.objectContaining({ body: expect.any(FormData), method: 'PATCH' })
      )
      const patchBody = vi.mocked(fetch).mock.calls[1][1]?.body as FormData
      expect(patchBody.get('id')).toBe(directorMocks[0].id)
      expect(patchBody.get('name')).toBe('Lana')
      expect(patchBody.get('countries')).toBe(countryMocks[0].id)
      expect(patchBody.get('bornDate')).toBe(
        dayjs(directorMocks[0].bornDate).startOf('day').toISOString()
      )
      expect(patchBody.get('deadDate')).toBe('null')
      expect(await screen.findByText('Lana')).toBeInTheDocument()
      expect($contextDirectorList.get().map(({ id }) => id)).toEqual(
        directorMocks.map(({ id }) => id)
      )
      expect($contextDirectorList.get()[0].bornDate).toEqual(new Date(directorMocks[0].bornDate))
      expect($contextSelectedDirector.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    })

    it('shows the error and keeps the list and the form when the PATCH response is not OK', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(okResponse(directorToUpdate))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED }), {
            status: 409
          })
        )
      renderDirectorsPage(directorMocks)

      await openUpdateForm(user)
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_ERROR_MESSAGES.NAME_ALREADY_USED,
          type: 'error'
        })
      )
      expect(screen.getByLabelText('Name')).toHaveValue(directorMocks[0].name)
      expect($contextDirectorList.get()).toEqual(directorMocks)
      expect($globalLoading.get()).toBe(false)
      expect($contextSelectedDirector.get()?.id).toBe(directorMocks[0].id)

      vi.mocked(fetch).mockResolvedValueOnce(okResponse(directorToUpdate))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_SUCCESS_MESSAGES.UPDATE,
          type: 'success'
        })
      )
      expect(fetch).toHaveBeenLastCalledWith(
        API_URLS.DIRECTORS,
        expect.objectContaining({ method: 'PATCH' })
      )
      const retryBody = vi.mocked(fetch).mock.calls[2][1]?.body as FormData
      expect(retryBody.get('id')).toBe(directorMocks[0].id)
    })

    it('notifies and resets the loading state when the PATCH request rejects', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(okResponse(directorToUpdate))
        .mockRejectedValueOnce(new Error('network down'))
      renderDirectorsPage(directorMocks)

      await openUpdateForm(user)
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

    it('shows an error notification and no modal when fetching the director fails', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: DIRECTOR_ERROR_MESSAGES.NOT_FOUND }), {
          status: 404
        })
      )
      renderDirectorsPage(directorMocks)

      await clickEdit(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_ERROR_MESSAGES.NOT_FOUND,
          type: 'error'
        })
      )
      expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
      expect($contextSelectedDirector.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    })

    it('notifies and resets the loading state when the director fetch rejects', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
      renderDirectorsPage(directorMocks)

      await clickEdit(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: COMMON_ERROR_MESSAGES.UNEXPECTED,
          type: 'error'
        })
      )
      expect($globalFormModal.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    })

    it('clears the selected director and the form when the update modal is cancelled', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(okResponse(directorToUpdate))
      renderDirectorsPage(directorMocks)

      await openUpdateForm(user)
      expect($contextSelectedDirector.get()).not.toBeNull()
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect($contextSelectedDirector.get()).toBeNull())
      await user.click(screen.getByRole('button', { name: '+ New Director' }))
      expect(await screen.findByLabelText('Name')).toHaveValue('')
    })

    it('creates with a POST after a failed update left a director selected', async () => {
      const user = userEvent.setup()
      $contextSelectedDirector.set(directorToUpdate)
      renderDirectorsPage(directorMocks)
      expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: '+ New Director' }))
      expect($contextSelectedDirector.get()).toBeNull()
      await user.type(await screen.findByLabelText('Name'), 'Laurence')
      await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
      await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
      await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
      await user.click(screen.getByRole('combobox'))
      await user.click(await screen.findByTitle(countryMocks[0].name))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          API_URLS.DIRECTORS,
          expect.objectContaining({ method: 'POST' })
        )
      )
      const createBody = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
      expect(createBody.has('id')).toBe(false)
    })
  })

  describe('delete', () => {
    const clickDelete = async (user: ReturnType<typeof userEvent.setup>) => {
      expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()
      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.DELETE }))
    }

    const confirmDelete = async (user: ReturnType<typeof userEvent.setup>) => {
      await clickDelete(user)
      await user.click(await screen.findByRole('button', { name: 'OK' }))
    }

    it('asks for confirmation and deletes nothing when it is cancelled', async () => {
      const user = userEvent.setup()
      renderDirectorsPage(directorMocks)

      await clickDelete(user)

      const { lastName, name } = directorMocks[0]
      expect(
        await screen.findByText(
          `Are you sure you want to delete the director '${name} ${lastName}'?`
        )
      ).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect($globalConfirmModal.get()).toBeNull()
      expect(fetch).not.toHaveBeenCalled()
      expect($contextDirectorList.get()).toEqual(directorMocks)
      expect($globalLoading.get()).toBe(false)
    })

    it('sends a DELETE with the director id and removes only that director from the list', async () => {
      const user = userEvent.setup()
      let resolveDelete: (_response: Response) => void = () => undefined
      vi.mocked(fetch).mockReturnValueOnce(
        new Promise<Response>(_resolve => {
          resolveDelete = _resolve
        })
      )
      $contextSelectedDirector.set(directorMocks[0])
      renderDirectorsPage(directorMocks)

      await confirmDelete(user)

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          API_URLS.DIRECTORS,
          expect.objectContaining({ body: expect.any(FormData), method: 'DELETE' })
        )
      )
      const deleteBody = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
      expect([...deleteBody.entries()]).toEqual([['id', directorMocks[0].id]])
      expect($globalLoading.get()).toBe(true)

      resolveDelete(new Response(JSON.stringify({ message: true }), { status: 200 }))

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_SUCCESS_MESSAGES.DELETE,
          type: 'success'
        })
      )
      expect($contextDirectorList.get()).toEqual(directorMocks.slice(1))
      await waitFor(() => expect(screen.queryByText(directorMocks[0].name)).not.toBeInTheDocument())
      expect($contextSelectedDirector.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    })

    it('opens an empty create form when a deletion follows a failed update', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ message: { ...directorMocks[0], countries: [countryMocks[0]] } })
          )
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: 'Name already used' }), { status: 409 })
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({ message: true }), { status: 200 }))
      renderDirectorsPage(directorMocks)
      expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue(directorMocks[0].name))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Name already used', type: 'error' })
      )

      await confirmDelete(user)
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_SUCCESS_MESSAGES.DELETE,
          type: 'success'
        })
      )

      await user.click(screen.getByRole('button', { name: '+ New Director' }))
      expect(await screen.findByLabelText('Name')).toHaveValue('')
    })

    it('keeps the create form values when a deletion follows a failed creation', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: 'Name already used' }), { status: 409 })
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({ message: true }), { status: 200 }))
      renderDirectorsPage(directorMocks)
      expect(await screen.findByText(directorMocks[0].name)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: '+ New Director' }))
      await user.type(await screen.findByLabelText('Name'), 'Laurence')
      await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
      await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
      await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
      await user.click(screen.getByRole('combobox'))
      await user.click(await screen.findByTitle(countryMocks[0].name))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Name already used', type: 'error' })
      )

      await confirmDelete(user)
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: DIRECTOR_SUCCESS_MESSAGES.DELETE,
          type: 'success'
        })
      )

      await user.click(screen.getByRole('button', { name: '+ New Director' }))
      expect(await screen.findByLabelText('Name')).toHaveValue('Laurence')
    })

    it('shows the API error and keeps the director when the deletion fails', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Director not found' }), { status: 404 })
      )
      renderDirectorsPage(directorMocks)

      await confirmDelete(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Director not found', type: 'error' })
      )
      expect($contextDirectorList.get()).toEqual(directorMocks)
      expect($globalLoading.get()).toBe(false)
    })

    it('notifies, keeps the director and resets the loading state when the request rejects', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
      renderDirectorsPage(directorMocks)

      await confirmDelete(user)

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
})
