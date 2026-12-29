import type { MovieWithRelationsModel } from '@ts-types/entities'

import { ReactModal } from '@base-components/ReactModal'
import { ReactModalForm } from '@composed-components/ReactModalForm'
import { ReactModalView } from '@composed-components/ReactModalView'
import { $globalLoading } from '@store/loading'
import { $globalConfirmModal, $globalFormModal, $globalViewModal } from '@store/modals'
import { $contextMovieList, $contextSelectedMovie } from '@store/movies'
import { $globalNotifications } from '@store/notifications'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { API_URLS, COMMON_ERROR_MESSAGES, COMMON_LABELS, MOVIE_LABELS } from '@ts/constants'
import { countryMocks, genreMocks, movieMocks } from '@ts/mocks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { movieFormTitle, movieUpdateFormTitle } from './configs'
import { ReactMoviePage } from './index'

const columns = [
  { dataIndex: 'name', title: 'Name' },
  { dataIndex: 'countries', title: 'Countries' },
  { dataIndex: 'genres', title: 'Genres' }
]

const moviesWithCountries = movieMocks.map((movie, index) => ({
  ...movie,
  countries: index === 0 ? countryMocks : [countryMocks[1]]
}))

const getSentFormData = (method: string): FormData => {
  const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === method)

  return call?.[1]?.body as FormData
}

const renderMoviePage = (dataSource?: MovieWithRelationsModel[]) =>
  render(
    <>
      <ReactMoviePage
        columns={columns}
        countryList={countryMocks}
        dataSource={dataSource}
        genreList={genreMocks}
      />
      <ReactModal />
      <ReactModalForm />
      <ReactModalView />
    </>
  )

beforeEach(() => {
  $contextMovieList.set([])
  $contextSelectedMovie.set(null)
  $globalConfirmModal.set(null)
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

describe('ReactMoviePage', () => {
  it('renders no rows when dataSource is omitted, defaulting the context list to an empty array', () => {
    render(<ReactMoviePage columns={columns} countryList={countryMocks} genreList={genreMocks} />)

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect($contextMovieList.get()).toEqual([])
  })

  it('renders one row per movie in dataSource and stores it on context', async () => {
    renderMoviePage(moviesWithCountries)

    for (const movie of movieMocks) {
      expect(await screen.findByText(movie.name)).toBeInTheDocument()
    }
    expect($contextMovieList.get()).toEqual(moviesWithCountries)
  })

  it('opens the view modal with the movie details when the view button is clicked', async () => {
    const user = userEvent.setup()
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    const viewButton = within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW })
    await user.click(viewButton)

    expect(screen.getByText('Movie: The Matrix')).toBeInTheDocument()
    const modal = screen.getByRole('dialog')
    expect($globalViewModal.get()?.content.map(({ label }) => label)).toEqual([
      'Description',
      'Year of release',
      'Countries',
      'Genres'
    ])
    expect(within(modal).queryByText(movieMocks[0].id)).not.toBeInTheDocument()
    expect(within(modal).queryByText(movieMocks[0].userId)).not.toBeInTheDocument()
  })

  it('opens the prefilled update form from the view modal Update button', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockImplementation(async () => Response.json({ message: movieMocks[0] }))
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()
    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW }))

    expect(await screen.findByText('Movie: The Matrix')).toBeInTheDocument()
    const viewModal = screen.getByRole('dialog')
    await user.click(within(viewModal).getByRole('button', { name: COMMON_LABELS.UPDATE }))

    expect(await screen.findByText('Update movie')).toBeInTheDocument()
    expect(screen.queryByText('Movie: The Matrix')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue(movieMocks[0].name)
    expect($contextSelectedMovie.get()).toEqual(movieMocks[0])
  })

  it('filters the list by the search input and shows the no-search-results message when nothing matches', async () => {
    const user = userEvent.setup()
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.type(screen.getByRole('textbox'), 'Amelie')

    expect(screen.getByText('Amelie')).toBeInTheDocument()
    expect(screen.queryByText('The Matrix')).not.toBeInTheDocument()

    await user.clear(screen.getByRole('textbox'))
    await user.type(screen.getByRole('textbox'), 'nonexistent movie')

    expect(
      screen.getByText('There are no registered movies based on your search')
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('opens the create form with the movie form title', async () => {
    const user = userEvent.setup()
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: MOVIE_LABELS.NEW_BTN }))

    expect(await screen.findByText(movieFormTitle)).toBeInTheDocument()
  })

  it('creates a movie via a POST request and adds it to the list', async () => {
    const user = userEvent.setup()
    const newMovie = {
      ...movieMocks[0],
      countries: [countryMocks[0]],
      id: 'new-movie-id',
      name: 'John Wick'
    }
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: newMovie }), { status: 200 })
    )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Movie' }))
    await user.type(await screen.findByLabelText('Name'), 'John Wick')
    await user.type(screen.getByLabelText('Year of release'), '2014')
    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        API_URLS.MOVIES,
        expect.objectContaining({ body: expect.any(FormData), method: 'POST' })
      )
    )
    expect(getSentFormData('POST').get('countries')).toBe(countryMocks[0].id)
    expect(await screen.findByText('John Wick')).toBeInTheDocument()
    expect($globalNotifications.get()).toEqual({ content: 'Movie created', type: 'success' })
    await waitFor(() => expect(screen.queryByLabelText('Name')).not.toBeInTheDocument())
  })

  it('shows an error notification and does not touch the list when movie creation fails', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'A movie with this name already exists' }), {
        status: 409
      })
    )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Movie' }))
    await user.type(await screen.findByLabelText('Name'), 'The Matrix')
    await user.type(screen.getByLabelText('Year of release'), '1999')
    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: 'A movie with this name already exists',
        type: 'error'
      })
    )
    expect($contextMovieList.get()).toEqual(moviesWithCountries)
    // The modal stays open with what the user typed so it can be fixed
    expect(screen.getByLabelText('Name')).toHaveValue('The Matrix')
    expect(screen.getByLabelText('Year of release')).toHaveValue(1999)
  })

  it('updates a movie via a GET-then-PATCH flow, pre-filling its countries and replacing it in the list with the API response', async () => {
    const user = userEvent.setup()
    const movieToUpdate = { ...moviesWithCountries[0], genres: [] }
    const updatedMovie = {
      ...movieToUpdate,
      countries: [countryMocks[1]],
      name: 'The Matrix Updated'
    }
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: movieToUpdate }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: updatedMovie }), { status: 200 })
      )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    const editButton = within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT })
    await user.click(editButton)

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        `${API_URLS.MOVIES}/${movieMocks[0].id}`,
        expect.objectContaining({ method: 'GET' })
      )
    )
    const nameField = await screen.findByLabelText('Name')
    await waitFor(() => expect(nameField).toHaveValue(movieMocks[0].name))
    expect(await screen.findByText(movieUpdateFormTitle)).toBeInTheDocument()
    const modal = screen.getByRole('dialog')
    for (const country of countryMocks) {
      expect(within(modal).getByTitle(country.name)).toBeInTheDocument()
    }
    await user.clear(nameField)
    await user.type(nameField, 'The Matrix Updated')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        API_URLS.MOVIES,
        expect.objectContaining({ body: expect.any(FormData), method: 'PATCH' })
      )
    )
    expect(getSentFormData('PATCH').get('countries')).toBe(
      countryMocks.map(({ id }) => id).join(',')
    )
    expect(await screen.findByText('The Matrix Updated')).toBeInTheDocument()
    expect($contextMovieList.get()[0]).toEqual(updatedMovie)
    expect($globalNotifications.get()).toEqual({
      content: 'Movie updated',
      type: 'success'
    })
  })

  it('pre-fills the genre ids of the fetched movie and sends them back on update', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: { ...moviesWithCountries[0], genres: [genreMocks[0]] } }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: moviesWithCountries[0] }), { status: 200 })
      )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue(movieMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(getSentFormData('PATCH')).toBeDefined())
    expect(getSentFormData('PATCH').get('genres')).toBe(genreMocks[0].id)
  })

  it('opens the edit form with no countries selected when the fetched movie carries none', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: movieMocks[0] }), { status: 200 })
    )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
    const nameField = await screen.findByLabelText('Name')
    await waitFor(() => expect(nameField).toHaveValue(movieMocks[0].name))

    const modal = screen.getByRole('dialog')
    expect(within(modal).queryByTitle(countryMocks[0].name)).not.toBeInTheDocument()
  })

  it('shows an error notification and keeps the list when updating a movie fails', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: { ...moviesWithCountries[0], genres: [] } }), {
          status: 200
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Update failed' }), { status: 500 })
      )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
    const nameField = await screen.findByLabelText('Name')
    await waitFor(() => expect(nameField).toHaveValue(movieMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({ content: 'Update failed', type: 'error' })
    )
    expect(screen.getByLabelText('Name')).toHaveValue(movieMocks[0].name)
    expect($contextSelectedMovie.get()).not.toBeNull()
    expect($contextMovieList.get()).toEqual(moviesWithCountries)
  })

  it('renders the countries column as comma-joined names, and shows them in the view modal', async () => {
    const user = userEvent.setup()
    renderMoviePage(moviesWithCountries)
    expect(
      await screen.findByText(countryMocks.map(({ name }) => name).join(', '))
    ).toBeInTheDocument()
    expect(screen.getAllByText(countryMocks[1].name)).toHaveLength(2)

    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW }))

    const modal = screen.getByRole('dialog')
    expect(
      within(modal).getByText(countryMocks.map(({ name }) => name).join(', '))
    ).toBeInTheDocument()
  })

  it('renders the genres column as comma-joined names, empty when none, and shows them in the view modal', async () => {
    const user = userEvent.setup()
    const moviesWithGenres = [
      { ...moviesWithCountries[0], genres: genreMocks },
      { ...moviesWithCountries[1], genres: [] }
    ]
    renderMoviePage(moviesWithGenres)
    const genreNames = genreMocks.map(({ name }) => name).join(', ')
    expect(await screen.findByText(genreNames)).toBeInTheDocument()

    const [firstRow, secondRow] = screen.getAllByRole('row').slice(1)
    expect(within(secondRow).queryByText(genreMocks[0].name)).not.toBeInTheDocument()
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.VIEW }))

    expect(within(screen.getByRole('dialog')).getByText(genreNames)).toBeInTheDocument()
  })

  it('renders an empty countries cell when the movie has no countries loaded', async () => {
    renderMoviePage(movieMocks)

    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()
    expect(screen.queryByText(countryMocks[0].name)).not.toBeInTheDocument()
  })

  it('requires at least one country: submitting without one shows the form error and sends nothing', async () => {
    const user = userEvent.setup()
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Movie' }))
    await user.type(await screen.findByLabelText('Name'), 'John Wick')
    await user.type(screen.getByLabelText('Year of release'), '2014')
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByText('At least one country is required')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows an error notification when fetching the movie to edit fails', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Movie not found' }), { status: 404 })
    )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    const editButton = within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT })
    await user.click(editButton)

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({ content: 'Movie not found', type: 'error' })
    )
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  })

  describe('delete', () => {
    const clickDelete = async (user: ReturnType<typeof userEvent.setup>) => {
      expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()
      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.DELETE }))
    }

    const confirmDelete = async (user: ReturnType<typeof userEvent.setup>) => {
      await clickDelete(user)
      await user.click(await screen.findByRole('button', { name: 'OK' }))
    }

    it('asks for confirmation and deletes nothing when it is cancelled', async () => {
      const user = userEvent.setup()
      renderMoviePage(moviesWithCountries)

      await clickDelete(user)

      expect(
        await screen.findByText(
          `Are you sure you want to delete the movie '${movieMocks[0].name}'?`
        )
      ).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect($globalConfirmModal.get()).toBeNull()
      expect(fetch).not.toHaveBeenCalled()
      expect($contextMovieList.get()).toEqual(moviesWithCountries)
    })

    it('sends a DELETE with the movie id once confirmed and removes it from the list', async () => {
      const user = userEvent.setup()
      renderMoviePage(moviesWithCountries)

      await confirmDelete(user)

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          API_URLS.MOVIES,
          expect.objectContaining({ body: expect.any(FormData), method: 'DELETE' })
        )
      )
      expect(getSentFormData('DELETE').get('id')).toBe(movieMocks[0].id)
      await waitFor(() => expect(screen.queryByText(movieMocks[0].name)).not.toBeInTheDocument())
      expect($globalNotifications.get()).toEqual({ content: 'Movie deleted', type: 'success' })
      expect($globalLoading.get()).toBe(false)
    })

    it('shows an error notification and keeps the movie in the list when deletion fails', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Movie is referenced elsewhere' }), { status: 409 })
      )
      renderMoviePage(moviesWithCountries)

      await confirmDelete(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: 'Movie is referenced elsewhere',
          type: 'error'
        })
      )
      expect(screen.getByText(movieMocks[0].name)).toBeInTheDocument()
      expect($globalLoading.get()).toBe(false)
    })

    it('shows the unexpected-error notification when the delete request throws', async () => {
      const user = userEvent.setup()
      vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
      renderMoviePage(moviesWithCountries)

      await confirmDelete(user)

      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({
          content: COMMON_ERROR_MESSAGES.UNEXPECTED,
          type: 'error'
        })
      )
      expect(screen.getByText(movieMocks[0].name)).toBeInTheDocument()
      expect($globalLoading.get()).toBe(false)
    })

    it('clears the selected movie after deleting while an update form is pending', async () => {
      const user = userEvent.setup()
      $contextSelectedMovie.set(moviesWithCountries[0])
      renderMoviePage(moviesWithCountries)

      await confirmDelete(user)

      await waitFor(() => expect($contextSelectedMovie.get()).toBeNull())
    })

    it('keeps a create draft alive after deleting a movie when no update is pending', async () => {
      const user = userEvent.setup()
      renderMoviePage(moviesWithCountries)
      expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: MOVIE_LABELS.NEW_BTN }))
      await user.type(await screen.findByLabelText('Name'), 'Draft title')

      // The create form stays open while the delete is confirmed from the table
      const [firstRow] = screen.getAllByRole('row').slice(1)
      await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.DELETE }))
      await user.click(await screen.findByRole('button', { name: 'OK' }))
      await waitFor(() =>
        expect($globalNotifications.get()).toEqual({ content: 'Movie deleted', type: 'success' })
      )

      expect(screen.getByLabelText('Name')).toHaveValue('Draft title')
    })
  })

  it('creates with a POST (not a PATCH) after a failed update left its movie selected', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: { ...moviesWithCountries[0], genres: [] } }), {
          status: 200
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Update failed' }), { status: 500 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: {
              ...movieMocks[0],
              countries: [countryMocks[0]],
              id: 'new-id',
              name: 'John Wick'
            }
          }),
          { status: 200 }
        )
      )
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue(movieMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({ content: 'Update failed', type: 'error' })
    )
    expect($contextSelectedMovie.get()).not.toBeNull()

    // Modal closed without running onCancel, so the failed update's movie stays selected
    act(() => $globalFormModal.set(null))
    await user.click(screen.getByRole('button', { name: MOVIE_LABELS.NEW_BTN }))
    expect($contextSelectedMovie.get()).toBeNull()
    await user.type(await screen.findByLabelText('Name'), 'John Wick')
    await user.type(screen.getByLabelText('Year of release'), '2014')
    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(getSentFormData('POST')).toBeDefined())
    expect(getSentFormData('PATCH')).toBeDefined()
    expect(getSentFormData('POST').get('id')).toBeNull()
    expect(await screen.findByText('John Wick')).toBeInTheDocument()
  })

  it('creates with a POST when the create button is used while a failed update is still selected', async () => {
    const user = userEvent.setup()
    $contextSelectedMovie.set(moviesWithCountries[0])
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: MOVIE_LABELS.NEW_BTN }))

    expect($contextSelectedMovie.get()).toBeNull()
    expect(await screen.findByText(movieFormTitle)).toBeInTheDocument()
  })

  it('shows the unexpected-error notification when the create request throws', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: MOVIE_LABELS.NEW_BTN }))
    await user.type(await screen.findByLabelText('Name'), 'John Wick')
    await user.type(screen.getByLabelText('Year of release'), '2014')
    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await screen.findByTitle(countryMocks[0].name))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: COMMON_ERROR_MESSAGES.UNEXPECTED,
        type: 'error'
      })
    )
    expect($globalLoading.get()).toBe(false)
  })

  it('shows the unexpected-error notification when fetching the movie to edit throws', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    const [firstRow] = screen.getAllByRole('row').slice(1)
    await user.click(within(firstRow).getByRole('button', { name: COMMON_LABELS.EDIT }))

    await waitFor(() =>
      expect($globalNotifications.get()).toEqual({
        content: COMMON_ERROR_MESSAGES.UNEXPECTED,
        type: 'error'
      })
    )
    expect($globalLoading.get()).toBe(false)
  })

  it('shows a form-error notification when the create form is submitted with an empty name', async () => {
    const user = userEvent.setup()
    renderMoviePage(moviesWithCountries)
    expect(await screen.findByText(movieMocks[0].name)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ New Movie' }))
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
