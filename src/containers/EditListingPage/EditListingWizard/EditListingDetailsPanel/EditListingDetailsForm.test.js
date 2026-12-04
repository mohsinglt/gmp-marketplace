import React from 'react';
import '@testing-library/jest-dom';

import { pickCategoryFields } from '../../../../util/fieldHelpers';
import { fakeIntl } from '../../../../util/testData';
import { renderWithProviders as render, testingLibrary } from '../../../../util/testHelpers';

import EditListingDetailsForm from './EditListingDetailsForm';

const { screen, userEvent } = testingLibrary;

const noop = () => null;

describe('EditListingDetailsForm', () => {
  it('Check that shipping fees can be given and submit button activates', async () => {
    const user = userEvent.setup();
    const saveActionMsg = 'Save details';

    const selectableListingTypes = [
      {
        listingType: 'sell-bicycles',
        transactionProcessAlias: 'default-purchase/release-1',
        unitType: 'item',
      },
    ];

    const listingFieldsConfig = [
      {
        key: 'clothing',
        label: 'Clothing',
        scope: 'public',
        listingTypeConfig: {
          limitToListingTypeIds: true,
          listingTypeIds: ['sell-bicycles'],
        },
        schemaType: 'enum',
        enumOptions: [
          { option: 'men', label: 'Men' },
          { option: 'women', label: 'Women' },
          { option: 'kids', label: 'Kids' },
        ],
        filterConfig: {
          showFilter: true,
          label: 'Clothing',
        },
        showConfig: {
          label: 'Clothing',
          isDetail: true,
        },
        saveConfig: {
          label: 'Clothing',
        },
      },
      {
        key: 'amenities',
        label: 'Amenities',
        scope: 'public',
        listingTypeConfig: {
          limitToListingTypeIds: true,
          listingTypeIds: ['rent-bicycles-daily', 'rent-bicycles-nightly', 'rent-bicycles-hourly'],
        },
        schemaType: 'multi-enum',
        enumOptions: [
          { option: 'towels', label: 'Towels' },
          { option: 'bathroom', label: 'Bathroom' },
          { option: 'swimming_pool', label: 'Swimming pool' },
          { option: 'barbeque', label: 'Barbeque' },
        ],
        filterConfig: {
          showFilter: true,
          label: 'Amenities',
        },
        showConfig: {
          label: 'Amenities',
        },
        saveConfig: {
          label: 'Amenities',
        },
      },
    ];

    render(
      <EditListingDetailsForm
        intl={fakeIntl}
        dispatch={noop}
        onListingTypeChange={noop}
        onSubmit={v => v}
        saveActionMsg={saveActionMsg}
        updated={false}
        updateInProgress={false}
        disabled={false}
        ready={false}
        listingFieldsConfig={listingFieldsConfig}
        categoryPrefix="categoryLevel"
        selectableCategories={[]}
        pickSelectedCategories={values => pickCategoryFields(values, 'categoryLevel', 1, [])}
        selectableListingTypes={selectableListingTypes}
        hasExistingListingType={true}
        initialValues={selectableListingTypes[0]}
        marketplaceCurrency="EUR"
      />
    );

    // Pickup fields
    const title = 'EditListingDetailsForm.title';
    expect(screen.getByText(title)).toBeInTheDocument();

    const description = 'EditListingDetailsForm.description';
    expect(screen.getByText(description)).toBeInTheDocument();

    // Test that save button is disabled at first
    expect(screen.getByRole('button', { name: saveActionMsg })).toBeDisabled();

    // Fill mandatory attributes
    await user.type(screen.getByRole('textbox', { name: title }), 'My Listing');
    await user.type(screen.getByRole('textbox', { name: description }), 'Lorem ipsum');

    // Fill custom listing field
    await user.selectOptions(screen.getByLabelText('Clothing'), 'kids');

    // Test that save button is enabled
    expect(screen.getByRole('button', { name: saveActionMsg })).toBeEnabled();
  });

  it('GMP: posts a project in steps and keeps the user on a step until it is valid', async () => {
    const user = userEvent.setup();
    const projectType = {
      listingType: 'project-request',
      transactionProcessAlias: 'default-inquiry/release-1',
      unitType: 'inquiry',
    };
    const listingFieldsConfig = [
      {
        key: 'budget',
        scope: 'public',
        schemaType: 'text',
        listingTypeConfig: { limitToListingTypeIds: true, listingTypeIds: ['project-request'] },
        showConfig: { label: 'Budget' },
        saveConfig: { label: 'Budget', required: false },
      },
    ];
    render(
      <EditListingDetailsForm
        intl={fakeIntl}
        dispatch={noop}
        onListingTypeChange={noop}
        onSubmit={v => v}
        saveActionMsg="Publish"
        updated={false}
        updateInProgress={false}
        disabled={false}
        ready={false}
        listingFieldsConfig={listingFieldsConfig}
        categoryPrefix="categoryLevel"
        selectableCategories={[]}
        pickSelectedCategories={values => pickCategoryFields(values, 'categoryLevel', 1, [])}
        selectableListingTypes={[projectType]}
        hasExistingListingType={true}
        initialValues={projectType}
        marketplaceCurrency="USD"
      />
    );
    expect(screen.getByText('GmpPost.step1Title')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    // Title and description are required, so the form stays on step 1
    expect(screen.getByText('GmpPost.step1Title')).toBeInTheDocument();

    await user.type(screen.getByLabelText('EditListingDetailsForm.title'), 'Bookkeeping on Xero');
    await user.type(screen.getByLabelText('EditListingDetailsForm.description'), 'Monthly work');
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    expect(screen.getByText('GmpPost.step2Title')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    expect(screen.getByText('GmpPost.step4Title')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GmpPost.submit' })).toBeEnabled();
  });

  it('GMP: agency profile form is split into steps with a Find talent preview', async () => {
    const user = userEvent.setup();
    const profileType = {
      listingType: 'agency-services',
      transactionProcessAlias: 'default-inquiry/release-1',
      unitType: 'inquiry',
    };
    render(
      <EditListingDetailsForm
        intl={fakeIntl}
        dispatch={noop}
        onListingTypeChange={noop}
        onSubmit={v => v}
        saveActionMsg="Next: Location"
        updated={false}
        updateInProgress={false}
        disabled={false}
        ready={false}
        listingFieldsConfig={[]}
        categoryPrefix="categoryLevel"
        selectableCategories={[]}
        pickSelectedCategories={values => pickCategoryFields(values, 'categoryLevel', 1, [])}
        selectableListingTypes={[profileType]}
        hasExistingListingType={true}
        initialValues={profileType}
        marketplaceCurrency="USD"
      />
    );
    expect(screen.getByText('GmpProfileForm.step1Title')).toBeInTheDocument();
    expect(screen.getAllByText('GmpProfileForm.previewLabel').length).toBeGreaterThan(0);
    await user.type(screen.getByLabelText('EditListingDetailsForm.title'), 'Ledgerline Associates');
    await user.type(screen.getByLabelText('EditListingDetailsForm.description'), 'Bookkeeping');
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    expect(screen.getByText('GmpProfileForm.step2Title')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    await user.click(screen.getByRole('button', { name: 'GmpSignup.continue' }));
    expect(screen.getByText('GmpProfileForm.step4Title')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next: Location' })).toBeEnabled();
  });
});
