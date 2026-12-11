import { ReactModalForm } from '@composed-components/ReactModalForm'
import { ReactModalView } from '@composed-components/ReactModalView'
import { $contextActorList } from '@store/actors'
import { $globalLoading } from '@store/loading'
import { $globalFormModal, $globalViewModal } from '@store/modals'
import { $globalNotifications } from '@store/notifications'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { API_URLS, COMMON_LABELS } from '@ts/constants'
import { actorMocks, countryMocks, genderMocks } from '@ts/mocks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReactActorsPage } from './index'

const columns = [{ dataIndex: 'name', title: 'Name' }]

const renderActorsPage = (dataSource?: typeof actorMocks) =>
  render(
    <>
      <ReactActorsPage
        columns={columns}
        countryList={countryMocks}
        dataSource={dataSource}
        genderList={genderMocks}
      />
      <ReactModalForm />
      <ReactModalView />
    </>
  )

beforeEach(() => {
  $contextActorList.set([])
  $globalLoading.set(false)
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

  it('opens the view modal with the actor details when the view button is clicked', async () => {
    const user = userEvent.setup()
    renderActorsPage(actorMocks)
    expect(await screen.findByText(actorMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    const viewButton = within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW })
    await user.click(viewButton)

    expect($globalViewModal.get()?.content).toEqual(actorMocks[0])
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
    await user.type(screen.getByLabelText('Lastname'), 'Fishburne')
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

    resolveCreate(new Response(JSON.stringify({ message: newActor }), { status: 200 }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({ content: 'Actor created', type: 'success' })
    )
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
    await user.type(screen.getByLabelText('Lastname'), 'Fishburne')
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
})
