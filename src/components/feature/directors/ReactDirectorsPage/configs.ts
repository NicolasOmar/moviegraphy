import type { DirectorFormValues } from '@ts-types/entities'
import type { FormConfig } from '@ts-types/forms'

export const directorFormTitle = 'Create a new director'
export const directorUpdateFormTitle = 'Update director'
export const directorFormInputs: FormConfig<DirectorFormValues> = [
  {
    config: {
      label: 'Name',
      name: 'name',
      rules: [
        { message: 'Name is required', required: true },
        { max: 100, message: 'Name must be between 2 and 100 characters', min: 2 }
      ]
    },
    type: 'input'
  },
  {
    config: {
      label: 'Last Name',
      name: 'lastName',
      rules: [
        { message: 'Last Name is required', required: true },
        { max: 100, message: 'Last Name must be between 2 and 100 characters', min: 2 }
      ]
    },
    type: 'input'
  },
  {
    config: {
      label: 'Born date',
      name: 'bornDate',
      rules: [{ message: 'Born date is required', required: true }]
    },
    type: 'date'
  },
  {
    config: {
      label: 'Passed date',
      name: 'deadDate'
    },
    type: 'date'
  },
  {
    config: {
      label: 'Gender',
      name: 'genderId',
      rules: [{ message: 'Gender is required', required: true }]
    },
    type: 'radio'
  },
  {
    config: {
      label: 'Countries',
      name: 'countries',
      rules: [{ message: 'Countries are required', required: true }]
    },
    type: 'select'
  }
]
