import type { ActorWithCountriesModel } from '@ts-types/entities'

import { ReactModal } from '@base-components/ReactModal'
import { ReactModalForm } from '@composed-components/ReactModalForm'
import { ReactModalView } from '@composed-components/ReactModalView'
import { useActorForm } from '@hooks/useActorForm'
import { $contextActorList, $contextSelectedActor } from '@store/actors'
import { $globalLoading } from '@store/loading'
import { $globalConfirmModal, $globalFormModal, $globalViewModal } from '@store/modals'
import { $globalNotifications } from '@store/notifications'
import { render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { API_URLS, COMMON_ERROR_MESSAGES, COMMON_LABELS } from '@ts/constants'
import { actorMocks, countryMocks, genderMocks } from '@ts/mocks'
import dayjs from 'dayjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReactActorsPage } from './index'

const columns = [
  { dataIndex: 'name', title: 'Name' },
  { dataIndex: 'bornDate', title: 'Born date' },
  { dataIndex: 'deadDate', title: 'Passed date' },
  { dataIndex: 'countries', title: 'Countries' },
  { dataIndex: 'genderId', title: 'Gender' }
]

const renderActorsPage = (dataSource?: typeof actorMocks) =>
  render(
    <>
      <ReactActorsPage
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

beforeEach(() => {
  $contextActorList.set([])
  $contextSelectedActor.set(null)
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

describe('ReactActorsPage', () => {
  it('renders no rows when dataSource is omitted, defaulting the context list to an empty array', () => {
    render(
      <ReactActorsPage columns={columns} countryList={countryMocks} genderList={genderMocks} />
    )

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect($contextActorList.get()).toEqual([])
  })

  it('renders one row per actor in dataSource and stores it on context', async () => {
    renderActorsPage(actorMocks)

    for (const actor of actorMocks) {
      expect(await screen.findByText(actor.name)).toBeInTheDocument()
    }
    expect($contextActorList.get()).toEqual(actorMocks)
  })

  it('renders the countries column as comma-joined names, empty when none', async () => {
    renderActorsPage([
      { ...actorMocks[0], countries: countryMocks },
      { ...actorMocks[1], countries: [] }
    ] as ActorWithCountriesModel[])

    expect(
      await screen.findByText(countryMocks.map(({ name }) => name).join(', '))
    ).toBeInTheDocument()
  })

  it('renders the gender column with the gender name, falling back to the raw id when unknown', async () => {
    renderActorsPage([
      { ...actorMocks[0], genderId: genderMocks[0].id },
      { ...actorMocks[1], genderId: 'unknown-gender-id' }
    ])

    expect(await screen.findByText(genderMocks[0].name)).toBeInTheDocument()
    expect(screen.getByText('unknown-gender-id')).toBeInTheDocument()
    expect(screen.queryByText(genderMocks[0].id)).not.toBeInTheDocument()
  })

  it('opens the view modal with the actor details when the view button is clicked', async () => {
    const user = userEvent.setup()
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    const viewButton = within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW })
    await user.click(viewButton)

    expect(screen.getByText('Actor: Keanu Reeves')).toBeInTheDocument()
    const modal = screen.getByRole('dialog')
    expect($globalViewModal.get()?.content).toEqual([
      { label: 'Born date', value: actorMocks[0].bornDate },
      { label: 'Passed date', value: null },
      { label: 'Gender', value: genderMocks[0].name },
      { label: 'Countries', value: '' }
    ])
    expect(within(modal).queryByText(actorMocks[0].id)).not.toBeInTheDocument()
    expect(within(modal).queryByText(actorMocks[0].userId)).not.toBeInTheDocument()
  })

  it('opens the prefilled update form from the view modal Update button', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockImplementation(async () => Response.json({ message: actorMocks[0] }))
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()
    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW }))

    expect(await screen.findByText('Actor: Keanu Reeves')).toBeInTheDocument()
    const viewModal = screen.getByRole('dialog')
    await user.click(within(viewModal).getByRole('button', { name: COMMON_LABELS.UPDATE }))

    expect(await screen.findByText('Update actor')).toBeInTheDocument()
    expect(screen.queryByText('Actor: Keanu Reeves')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue(actorMocks[0].name)
    expect($contextSelectedActor.get()?.id).toBe(actorMocks[0].id)
  })

  it('filters the list by the search input and shows the no-search-results message when nothing matches', async () => {
    const user = userEvent.setup()
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

    await user.type(screen.getByRole('textbox'), actorMocks[0].name)

    expect(screen.getByText(actorMocks[0].name)).toBeInTheDocument()
    expect(screen.queryByText(actorMocks[1].name)).not.toBeInTheDocument()

    await user.clear(screen.getByRole('textbox'))
    await user.type(screen.getByRole('textbox'), 'nonexistent actor')

    expect(
      screen.getByText('There are no registered actors based on your search')
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('creates an actor via a POST request, adds it to the list and resets the form', async () => {
    const user = userEvent.setup()
    const newActor = {
      ...actorMocks[0],
      id: 'new-actor-id',
      lastName: 'Fishburne',
      name: 'Laurence'
    }
    let resolveCreate: (_response: Response) => void = () => undefined
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise<Response>(_resolve => {
        resolveCreate = _resolve
      })
    )
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Actor' }))
    await user.type(await screen.findByLabelText('Name'), 'Laurence')
    await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
    await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
    await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        API_URLS.ACTORS,
        expect.objectContaining({ body: expect.any(FormData), method: 'POST' })
      )
    )
    expect($globalLoading.get()).toBe(true)
    const createBody = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
    expect(createBody.get('bornDate')).toBe(dayjs('1961-07-30').toISOString())
    expect(createBody.get('deadDate')).toBe('null')

    resolveCreate(new Response(JSON.stringify({ message: newActor }), { status: 200 }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({ content: 'Actor created', type: 'success' })
    )
    await waitFor(() => expect(screen.queryByLabelText('Last Name')).not.toBeInTheDocument())
    expect($globalLoading.get()).toBe(false)
    expect($contextActorList.get().map(({ id }) => id)).toEqual([
      ...actorMocks.map(({ id }) => id),
      newActor.id
    ])
    expect(await screen.findByText('Laurence')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Actor' }))
    expect(await screen.findByLabelText('Name')).toHaveValue('')
  })

  it('shows an error notification and does not close the form when actor creation fails', async () => {
    const user = userEvent.setup()
    let resolveCreate: (_response: Response) => void = () => undefined
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise<Response>(_resolve => {
        resolveCreate = _resolve
      })
    )
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Actor' }))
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
      new Response(JSON.stringify({ message: 'A actor with this name already exists' }), {
        status: 409
      })
    )

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: 'A actor with this name already exists',
        type: 'error'
      })
    )
    expect($globalLoading.get()).toBe(false)
    expect(screen.getByLabelText('Name')).toHaveValue('Laurence')
    expect(screen.getByLabelText('Last Name')).toHaveValue('Fishburne')
    expect($contextActorList.get()).toEqual(actorMocks)
  })

  it('shows a form-error notification when the create form is submitted with an empty name', async () => {
    const user = userEvent.setup()
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Actor' }))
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

  describe('update', () => {
    const actorToUpdate = { ...actorMocks[0], countries: [countryMocks[0]] }
    // Dates are stored in UTC and shown in local time (the frontend suite pins TZ west of UTC)
    const toLocalDay = (_isoDate: Date | string) => dayjs(_isoDate).format('YYYY-MM-DD')

    const clickEdit = async (user: ReturnType<typeof userEvent.setup>) => {
      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
    }

    it('fetches the actor on Edit and opens the modal prefilled with its data', async () => {
      const user = userEvent.setup()
      let resolveGet: (_response: Response) => void = () => undefined
      vi.mocked(fetch).mockReturnValueOnce(
        new Promise<Response>(_resolve => {
          resolveGet = _resolve
        })
      )
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          `${API_URLS.ACTORS}/${actorMocks[0].id}`,
          expect.objectContaining({ method: 'GET' })
        )
      )
      expect($globalLoading.get()).toBe(true)

      resolveGet(new Response(JSON.stringify({ message: actorToUpdate }), { status: 200 }))

      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue(actorMocks[0].name))
      expect(screen.getByLabelText('Last Name')).toHaveValue(actorMocks[0].lastName)
      expect(screen.getByLabelText('Born date')).toHaveValue(toLocalDay(actorMocks[0].bornDate))
      expect(screen.getByRole('radio', { name: genderMocks[0].name })).toBeChecked()
      expect(screen.getByTitle(countryMocks[0].name)).toBeInTheDocument()
      expect(screen.getByText('Update actor')).toBeInTheDocument()
      expect($contextSelectedActor.get()).toEqual(JSON.parse(JSON.stringify(actorToUpdate)))
      expect($globalLoading.get()).toBe(false)
    })

    it('prefills an empty country list when the fetched actor has no countries', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: actorMocks[0] }), { status: 200 })
      )
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)

      await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue(actorMocks[0].name))
      countryMocks.forEach(({ name }) => expect(screen.queryByTitle(name)).not.toBeInTheDocument())
    })

    it('prefills the dead date when the fetched actor has one', async () => {
      const user = userEvent.setup()
      const deceasedActor = { ...actorToUpdate, deadDate: '2020-01-15T00:00:00.000Z' }
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: deceasedActor }), { status: 200 })
      )
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)

      await waitFor(() =>
        expect(screen.getByLabelText('Passed date')).toHaveValue(toLocalDay(deceasedActor.deadDate))
      )
    })

    it('submits a PATCH with the actor id and replaces the actor in the list', async () => {
      const user = userEvent.setup()
      const updatedActor = { ...actorMocks[0], name: 'Keanu Charles' }
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: actorToUpdate }), { status: 200 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: updatedActor }), { status: 200 })
        )
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)
      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue(actorMocks[0].name))
      await user.clear(nameField)
      await user.type(nameField, 'Keanu Charles')
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          API_URLS.ACTORS,
          expect.objectContaining({ body: expect.any(FormData), method: 'PATCH' })
        )
      )
      const patchCall = vi.mocked(fetch).mock.calls[1]
      const patchBody = patchCall[1]?.body as FormData
      expect(patchBody.get('id')).toBe(actorMocks[0].id)
      expect(patchBody.get('countries')).toBe(countryMocks[0].id)
      expect(patchBody.get('bornDate')).toBe(
        dayjs(actorMocks[0].bornDate).startOf('day').toISOString()
      )
      expect(patchBody.get('deadDate')).toBe('null')
      expect(await screen.findByText('Keanu Charles')).toBeInTheDocument()
      expect($globalNotifications.get()).toEqual({ content: 'Actor updated', type: 'success' })
      expect($contextSelectedActor.get()).toBeNull()
      const localBornDate = new Date(actorMocks[0].bornDate).toLocaleDateString()
      const [updatedRow] = screen.getAllByRole('row').slice(1)
      expect(within(updatedRow).getByText(localBornDate)).toBeInTheDocument()
      await user.click(within(updatedRow).getByRole('button', { name: COMMON_LABELS.VIEW }))
      expect(await screen.findAllByText(localBornDate)).toHaveLength(2)
      expect($globalLoading.get()).toBe(false)
    })

    it('notifies and resets the loading state when the PATCH request rejects', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: actorToUpdate }), { status: 200 })
        )
        .mockRejectedValueOnce(new Error('network down'))
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)
      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue(actorMocks[0].name))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: COMMON_ERROR_MESSAGES.UNEXPECTED,
          type: 'error'
        })
      )
      expect($globalLoading.get()).toBe(false)
    })

    it('shows an error notification and no modal when fetching the actor fails', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Actor not found' }), { status: 404 })
      )
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Actor not found', type: 'error' })
      )
      expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
      expect($contextSelectedActor.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    })

    it('notifies and resets the loading state when the actor fetch rejects', async () => {
      vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
      const { result } = renderHook(() =>
        useActorForm({ countryList: countryMocks, genderList: genderMocks })
      )

      await result.current.handleUpdate(actorMocks[0])

      expect($globalNotifications.get()).toEqual({
        content: COMMON_ERROR_MESSAGES.UNEXPECTED,
        type: 'error'
      })
      expect($globalLoading.get()).toBe(false)
      expect($globalFormModal.get()).toBeNull()
    })

    it('clears the selected actor when the update modal is cancelled', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: actorToUpdate }), { status: 200 })
      )
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await clickEdit(user)
      await screen.findByLabelText('Name')
      expect($contextSelectedActor.get()).not.toBeNull()
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect($contextSelectedActor.get()).toBeNull())
    })

    it('creates with a POST after a failed update left an actor selected', async () => {
      const user = userEvent.setup()
      $contextSelectedActor.set(actorToUpdate)
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: '+ New Actor' }))
      expect($contextSelectedActor.get()).toBeNull()
      await user.type(await screen.findByLabelText('Name'), 'Laurence')
      await user.type(screen.getByLabelText('Last Name'), 'Fishburne')
      await user.type(screen.getByLabelText('Born date'), '1961-07-30{enter}')
      await user.click(screen.getByRole('radio', { name: genderMocks[0].name }))
      await user.click(screen.getByRole('combobox'))
      await user.click(await screen.findByTitle(countryMocks[0].name))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          API_URLS.ACTORS,
          expect.objectContaining({ method: 'POST' })
        )
      )
    })
  })

  describe('delete', () => {
    const clickDelete = async (user: ReturnType<typeof userEvent.setup>) => {
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()
      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.DELETE }))
    }

    const confirmDelete = async (user: ReturnType<typeof userEvent.setup>) => {
      await clickDelete(user)
      await user.click(await screen.findByRole('button', { name: 'OK' }))
    }

    it('asks for confirmation and deletes nothing when it is cancelled', async () => {
      const user = userEvent.setup()
      renderActorsPage(actorMocks)

      await clickDelete(user)

      const { lastName, name } = actorMocks[0]
      expect(
        await screen.findByText(`Are you sure you want to delete the actor '${name} ${lastName}'?`)
      ).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect($globalConfirmModal.get()).toBeNull()
      expect(fetch).not.toHaveBeenCalled()
      expect($contextActorList.get()).toEqual(actorMocks)
      expect($globalLoading.get()).toBe(false)
    })

    it('sends a DELETE with the actor id and removes only that actor from the list', async () => {
      const user = userEvent.setup()
      let resolveDelete: (_response: Response) => void = () => undefined
      vi.mocked(fetch).mockReturnValueOnce(
        new Promise<Response>(_resolve => {
          resolveDelete = _resolve
        })
      )
      $contextSelectedActor.set(actorMocks[0])
      renderActorsPage(actorMocks)

      await confirmDelete(user)

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          API_URLS.ACTORS,
          expect.objectContaining({ body: expect.any(FormData), method: 'DELETE' })
        )
      )
      const deleteBody = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
      expect([...deleteBody.entries()]).toEqual([['id', actorMocks[0].id]])
      expect($globalLoading.get()).toBe(true)

      resolveDelete(new Response(JSON.stringify({ message: true }), { status: 200 }))

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Actor deleted', type: 'success' })
      )
      expect($contextActorList.get()).toEqual(actorMocks.slice(1))
      await waitFor(() => expect(screen.queryByText(actorMocks[0].name)).not.toBeInTheDocument())
      expect($contextSelectedActor.get()).toBeNull()
      expect($globalLoading.get()).toBe(false)
    })

    it('opens an empty create form when a deletion follows a failed update', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ message: { ...actorMocks[0], countries: [countryMocks[0]] } })
          )
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: 'Name already used' }), { status: 409 })
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({ message: true }), { status: 200 }))
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
      const nameField = await screen.findByLabelText('Name')
      await waitFor(() => expect(nameField).toHaveValue(actorMocks[0].name))
      await user.click(screen.getByRole('button', { name: 'Confirm' }))
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Name already used', type: 'error' })
      )

      await confirmDelete(user)
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Actor deleted', type: 'success' })
      )

      await user.click(screen.getByRole('button', { name: '+ New Actor' }))
      expect(await screen.findByLabelText('Name')).toHaveValue('')
    })

    it('keeps the create form values when a deletion follows a failed creation', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: 'Name already used' }), { status: 409 })
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({ message: true }), { status: 200 }))
      renderActorsPage(actorMocks)
      expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: '+ New Actor' }))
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
        expect($globalNotifications.get()).toEqual({ content: 'Actor deleted', type: 'success' })
      )

      await user.click(screen.getByRole('button', { name: '+ New Actor' }))
      expect(await screen.findByLabelText('Name')).toHaveValue('Laurence')
    })

    it('shows the API error and keeps the actor when the deletion fails', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Actor not found' }), { status: 404 })
      )
      renderActorsPage(actorMocks)

      await confirmDelete(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Actor not found', type: 'error' })
      )
      expect($contextActorList.get()).toEqual(actorMocks)
      expect($globalLoading.get()).toBe(false)
    })

    it('notifies, keeps the actor and resets the loading state when the request rejects', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
      renderActorsPage(actorMocks)

      await confirmDelete(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: COMMON_ERROR_MESSAGES.UNEXPECTED,
          type: 'error'
        })
      )
      expect($contextActorList.get()).toEqual(actorMocks)
      expect($globalLoading.get()).toBe(false)
    })
  })
})
