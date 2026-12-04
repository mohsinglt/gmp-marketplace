import React, { useState, useEffect } from 'react';
import { Field, Form as FinalForm } from 'react-final-form';
import arrayMutators from 'final-form-arrays';
import classNames from 'classnames';

// Import util modules
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import { displayDescription } from '../../../../util/configHelpers.js';
import { useConfiguration } from '../../../../context/configurationContext.js';
import { EXTENDED_DATA_SCHEMA_TYPES, propTypes } from '../../../../util/types';
import {
  isFieldForCategory,
  isFieldForListingType,
  isValidCurrencyForTransactionProcess,
} from '../../../../util/fieldHelpers';
import { maxLength, required, composeValidators } from '../../../../util/validators';

// Import shared components
import {
  Form,
  Button,
  FieldSelect,
  FieldTextInput,
  Heading,
  CustomExtendedDataField,
} from '../../../../components';
// Import modules from this directory
import css from './EditListingDetailsForm.module.css';

const TITLE_MAX_LENGTH = 60;

// Show various error messages
const ErrorMessage = props => {
  const { fetchErrors } = props;
  const { updateListingError, createListingDraftError, showListingsError } = fetchErrors || {};
  const errorMessage = updateListingError ? (
    <FormattedMessage id="EditListingDetailsForm.updateFailed" />
  ) : createListingDraftError ? (
    <FormattedMessage id="EditListingDetailsForm.createListingDraftError" />
  ) : showListingsError ? (
    <FormattedMessage id="EditListingDetailsForm.showListingFailed" />
  ) : null;

  if (errorMessage) {
    return <p className={css.error}>{errorMessage}</p>;
  }
  return null;
};

// Hidden input field
const FieldHidden = props => {
  const { name } = props;
  return (
    <Field id={name} name={name} type="hidden" className={css.unitTypeHidden}>
      {fieldRenderProps => <input {...fieldRenderProps?.input} />}
    </Field>
  );
};

// Field component that either allows selecting listing type (if multiple types are available)
// or just renders hidden fields:
// - listingType              Set of predefined configurations for each listing type
// - transactionProcessAlias  Initiate correct transaction against Marketplace API
// - unitType                 Main use case: pricing unit
const FieldSelectListingType = props => {
  const {
    name,
    listingTypes,
    hasPredefinedListingType,
    onListingTypeChange,
    formApi,
    formId,
    intl,
  } = props;
  const hasMultipleListingTypes = listingTypes?.length > 1;

  const handleOnChange = value => {
    const selectedListingType = listingTypes.find(config => config.listingType === value);
    formApi.change('transactionProcessAlias', selectedListingType.transactionProcessAlias);
    formApi.change('unitType', selectedListingType.unitType);

    if (onListingTypeChange) {
      onListingTypeChange(selectedListingType);
    }
  };
  const getListingTypeLabel = listingType => {
    const listingTypeConfig = listingTypes.find(config => config.listingType === listingType);
    return listingTypeConfig ? listingTypeConfig.label : listingType;
  };

  return hasMultipleListingTypes && !hasPredefinedListingType ? (
    <>
      <FieldSelect
        id={formId ? `${formId}.${name}` : name}
        name={name}
        className={css.listingTypeSelect}
        label={intl.formatMessage({ id: 'EditListingDetailsForm.listingTypeLabel' })}
        validate={required(
          intl.formatMessage({ id: 'EditListingDetailsForm.listingTypeRequired' })
        )}
        onChange={handleOnChange}
      >
        <option disabled value="">
          {intl.formatMessage({ id: 'EditListingDetailsForm.listingTypePlaceholder' })}
        </option>
        {listingTypes.map(config => {
          const type = config.listingType;
          return (
            <option key={type} value={type}>
              {config.label}
            </option>
          );
        })}
      </FieldSelect>
      <FieldHidden name="transactionProcessAlias" />
      <FieldHidden name="unitType" />
    </>
  ) : hasMultipleListingTypes && hasPredefinedListingType ? (
    <div className={css.listingTypeSelect}>
      <Heading as="h5" rootClassName={css.selectedLabel}>
        {intl.formatMessage({ id: 'EditListingDetailsForm.listingTypeLabel' })}
      </Heading>
      <p className={css.selectedValue}>{getListingTypeLabel(formApi.getFieldState(name)?.value)}</p>
      <FieldHidden name={name} />
      <FieldHidden name="transactionProcessAlias" />
      <FieldHidden name="unitType" />
    </div>
  ) : (
    <>
      <FieldHidden name={name} />
      <FieldHidden name="transactionProcessAlias" />
      <FieldHidden name="unitType" />
    </>
  );
};

// Finds the correct subcategory within the given categories array based on the provided categoryIdToFind.
const findCategoryConfig = (categories, categoryIdToFind) => {
  return categories?.find(category => category.id === categoryIdToFind);
};

/**
 * Recursively render subcategory field inputs if there are subcategories available.
 * This function calls itself with updated props to render nested category fields.
 * The select field is used for choosing a category or subcategory.
 */
const CategoryField = props => {
  const { currentCategoryOptions, level, values, prefix, handleCategoryChange, intl } = props;

  const currentCategoryKey = `${prefix}${level}`;

  const categoryConfig = findCategoryConfig(currentCategoryOptions, values[`${prefix}${level}`]);

  return (
    <>
      {currentCategoryOptions ? (
        <FieldSelect
          key={currentCategoryKey}
          id={currentCategoryKey}
          name={currentCategoryKey}
          className={css.listingTypeSelect}
          onChange={event => handleCategoryChange(event, level, currentCategoryOptions)}
          label={intl.formatMessage(
            { id: 'EditListingDetailsForm.categoryLabel' },
            { categoryLevel: currentCategoryKey }
          )}
          validate={required(
            intl.formatMessage(
              { id: 'EditListingDetailsForm.categoryRequired' },
              { categoryLevel: currentCategoryKey }
            )
          )}
        >
          <option disabled value="">
            {intl.formatMessage(
              { id: 'EditListingDetailsForm.categoryPlaceholder' },
              { categoryLevel: currentCategoryKey }
            )}
          </option>

          {currentCategoryOptions.map(option => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </FieldSelect>
      ) : null}

      {categoryConfig?.subcategories?.length > 0 ? (
        <CategoryField
          currentCategoryOptions={categoryConfig.subcategories}
          level={level + 1}
          values={values}
          prefix={prefix}
          handleCategoryChange={handleCategoryChange}
          intl={intl}
        />
      ) : null}
    </>
  );
};

const FieldSelectCategory = props => {
  useEffect(() => {
    checkIfInitialValuesExist();
  }, []);

  const { prefix, listingCategories, formApi, intl, setAllCategoriesChosen, values } = props;

  // Counts the number of selected categories in the form values based on the given prefix.
  const countSelectedCategories = () => {
    return Object.keys(values).filter(key => key.startsWith(prefix)).length;
  };

  // Checks if initial values exist for categories and sets the state accordingly.
  // If initial values exist, it sets `allCategoriesChosen` state to true; otherwise, it sets it to false
  const checkIfInitialValuesExist = () => {
    const count = countSelectedCategories(values, prefix);
    setAllCategoriesChosen(count > 0);
  };

  // If a parent category changes, clear all child category values
  const handleCategoryChange = (category, level, currentCategoryOptions) => {
    const selectedCatLenght = countSelectedCategories();
    if (level < selectedCatLenght) {
      for (let i = selectedCatLenght; i > level; i--) {
        formApi.change(`${prefix}${i}`, null);
      }
    }
    const categoryConfig = findCategoryConfig(currentCategoryOptions, category).subcategories;
    setAllCategoriesChosen(!categoryConfig || categoryConfig.length === 0);
  };

  return (
    <CategoryField
      currentCategoryOptions={listingCategories}
      level={1}
      values={values}
      prefix={prefix}
      handleCategoryChange={handleCategoryChange}
      intl={intl}
    />
  );
};

// Add collect data for listing fields (both publicData and privateData) based on configuration
const AddListingFields = props => {
  const {
    listingType,
    listingFieldsConfig,
    selectedCategories,
    formId,
    intl,
    wrapField = (key, node) => node,
  } = props;
  const targetCategoryIds = Object.values(selectedCategories);

  const fields = listingFieldsConfig.reduce((pickedFields, fieldConfig) => {
    const { key, schemaType, scope } = fieldConfig || {};
    const namespacedKey = scope === 'public' ? `pub_${key}` : `priv_${key}`;

    const isKnownSchemaType = EXTENDED_DATA_SCHEMA_TYPES.includes(schemaType);
    const isProviderScope = ['public', 'private'].includes(scope);
    const isTargetListingType = isFieldForListingType(listingType, fieldConfig);
    const isTargetCategory = isFieldForCategory(targetCategoryIds, fieldConfig);

    return isKnownSchemaType && isProviderScope && isTargetListingType && isTargetCategory
      ? [
          ...pickedFields,
          wrapField(
            key,
            <CustomExtendedDataField
              key={namespacedKey}
              name={namespacedKey}
              fieldConfig={fieldConfig}
              defaultRequiredMessage={intl.formatMessage({
                id: 'EditListingDetailsForm.defaultRequiredMessage',
              })}
              formId={formId}
            />
          ),
        ]
      : pickedFields;
  }, []);

  return <>{fields}</>;
};

// Global Marketplace: some listing types are filled in step by step. Each step lists the
// listing field keys it shows (title and description included); fields not listed go on the
// fallback step. Projects end with a review step; agency and freelancer profiles continue to
// the next wizard tab (location, photos) after their last step.
const GMP_FORMS = {
  'project-request': {
    steps: [
      ['title', 'description'],
      ['engagement_type', 'budget', 'duration'],
      ['skills_required'],
      [],
    ],
    fallbackStep: 2,
    review: true,
    text: 'GmpPost',
  },
  'agency-services': {
    steps: [
      ['title', 'description'],
      ['services', 'engagement_models', 'tech_stack'],
      ['team_size', 'years_operating', 'languages'],
      ['past_work', 'portfolio_url'],
    ],
    fallbackStep: 1,
    review: false,
    text: 'GmpProfileForm',
  },
};
const gmpStepOf = (gmpForm, key) => {
  const i = gmpForm.steps.findIndex(keys => keys.includes(key));
  return i >= 0 ? i : gmpForm.fallbackStep;
};

const AgencyPreview = ({ values, listingFieldsConfig, intl }) => {
  const field = key => listingFieldsConfig.find(f => f.key === key);
  const labels = (key, list) =>
    (list || []).map(v => (field(key)?.enumOptions || []).find(o => o.option === v)?.label || v);
  const services = labels('services', values.pub_services).slice(0, 3);
  const facts = [
    values.pub_years_operating
      ? intl.formatMessage({ id: 'GmpHome.agencyYears' }, { years: values.pub_years_operating })
      : null,
    values.pub_team_size
      ? intl.formatMessage({ id: 'GmpHome.agencyTeam' }, { team: values.pub_team_size })
      : null,
  ].filter(Boolean);
  const name = values.title || intl.formatMessage({ id: 'GmpProfileForm.previewName' });
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
  return (
    <aside
      className={css.gmpPreview}
      aria-label={intl.formatMessage({ id: 'GmpProfileForm.previewLabel' })}
    >
      <span className={css.gmpLabel}>
        <FormattedMessage id="GmpProfileForm.previewLabel" />
      </span>
      <article className={css.gmpPreviewCard}>
        <div className={css.gmpAgencyHead}>
          <span className={css.gmpInitials}>{initials}</span>
          <span className={css.gmpAgencyName}>
            <strong>{name}</strong>
            <span className={css.gmpBadge}>
              <FormattedMessage id="GmpFindTalent.vetted" />
            </span>
          </span>
        </div>
        <p className={css.gmpPreviewText}>
          {values.description || intl.formatMessage({ id: 'GmpProfileForm.previewText' })}
        </p>
        {services.length > 0 ? (
          <div className={css.gmpChips}>
            {services.map(k => (
              <span key={k} className={css.gmpChip}>
                {k}
              </span>
            ))}
          </div>
        ) : null}
        {facts.length > 0 ? <div className={css.gmpFacts}>{facts.join(' · ')}</div> : null}
      </article>
    </aside>
  );
};

const ProjectPreview = ({ values, listingFieldsConfig, intl }) => {
  const labelOf = (key, value) => {
    const field = listingFieldsConfig.find(f => f.key === key);
    return (field?.enumOptions || []).find(o => `${o.option}` === `${value}`)?.label || value;
  };
  const type = values.pub_engagement_type;
  const skills = String(values.pub_skills_required || '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean)
    .slice(0, 4);
  return (
    <aside
      className={css.gmpPreview}
      aria-label={intl.formatMessage({ id: 'GmpPost.previewLabel' })}
    >
      <span className={css.gmpLabel}>
        <FormattedMessage id="GmpPost.previewLabel" />
      </span>
      <article className={css.gmpPreviewCard}>
        {type ? <span className={css.gmpBadge}>{labelOf('engagement_type', type)}</span> : null}
        <strong className={css.gmpPreviewTitle}>
          {values.title || intl.formatMessage({ id: 'GmpPost.previewTitle' })}
        </strong>
        <p className={css.gmpPreviewText}>
          {values.description || intl.formatMessage({ id: 'GmpPost.previewText' })}
        </p>
        {skills.length > 0 ? (
          <div className={css.gmpChips}>
            {skills.map(k => (
              <span key={k} className={css.gmpChip}>
                {k}
              </span>
            ))}
          </div>
        ) : null}
        <div className={css.gmpPreviewFacts}>
          <span>
            <small>
              <FormattedMessage id="GmpProjects.budget" />
            </small>
            <strong>{values.pub_budget || '—'}</strong>
          </span>
          <span>
            <small>
              <FormattedMessage id="GmpProjects.duration" />
            </small>
            <strong>{values.pub_duration ? labelOf('duration', values.pub_duration) : '—'}</strong>
          </span>
        </div>
      </article>
    </aside>
  );
};

const ProjectReview = ({ values, listingFieldsConfig, onEdit }) => {
  const labelOf = (key, value) => {
    const field = listingFieldsConfig.find(f => f.key === key);
    return (field?.enumOptions || []).find(o => `${o.option}` === `${value}`)?.label || value;
  };
  const rows = [
    ['title', values.title, 0],
    ['description', values.description, 0],
    [
      'engagement_type',
      values.pub_engagement_type && labelOf('engagement_type', values.pub_engagement_type),
      1,
    ],
    ['budget', values.pub_budget, 1],
    ['duration', values.pub_duration && labelOf('duration', values.pub_duration), 1],
    ['skills_required', values.pub_skills_required, 2],
  ];
  return (
    <dl className={css.gmpReview}>
      {rows.map(([key, value, step]) => (
        <div key={key} className={css.gmpReviewRow}>
          <dt>
            <FormattedMessage id={`GmpPost.review.${key}`} />
          </dt>
          <dd>{value || '—'}</dd>
          <button type="button" className={css.gmpLinkButton} onClick={() => onEdit(step)}>
            <FormattedMessage id="GmpPost.edit" />
          </button>
        </div>
      ))}
    </dl>
  );
};

// Return configuration for given listingType
const getListingTypeConfig = (config, listingType) => {
  return config.listing.listingTypes?.find(config => config.listingType === listingType);
};

/**
 * Form that asks title, description, transaction process and unit type for pricing
 * In addition, it asks about custom fields according to marketplace-custom-config.js
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} [props.formId] - The form id
 * @param {boolean} props.disabled - Whether the form is disabled
 * @param {boolean} props.ready - Whether the form is ready
 * @param {boolean} props.updated - Whether the form is updated
 * @param {boolean} props.updateInProgress - Whether the update is in progress
 * @param {Object} props.fetchErrors - The fetch errors object
 * @param {propTypes.error} [props.fetchErrors.createListingDraftError] - The create listing draft error
 * @param {propTypes.error} [props.fetchErrors.showListingsError] - The show listings error
 * @param {propTypes.error} [props.fetchErrors.updateListingError] - The update listing error
 * @param {Function} props.pickSelectedCategories - The pick selected categories function
 * @param {Array<Object>} props.selectableListingTypes - The selectable listing types
 * @param {boolean} props.hasPredefinedListingType - Whether the listing type is already saved or predefined through URL
 * @param {propTypes.listingFields} props.listingFieldsConfig - The listing fields config
 * @param {string} props.listingCurrency - The listing currency
 * @param {string} props.saveActionMsg - The save action message
 * @param {boolean} [props.autoFocus] - Whether the form should autofocus
 * @param {Function} props.onListingTypeChange - The listing type change function
 * @param {Function} props.onSubmit - The submit function
 * @returns {JSX.Element}
 */
const EditListingDetailsForm = props => (
  <FinalForm
    {...props}
    mutators={{ ...arrayMutators }}
    render={formRenderProps => {
      const {
        autoFocus,
        className,
        disabled,
        ready,
        formId = 'EditListingDetailsForm',
        form: formApi,
        handleSubmit,
        onListingTypeChange,
        invalid,
        pristine,
        marketplaceCurrency,
        marketplaceName,
        selectableListingTypes,
        selectableCategories,
        hasPredefinedListingType = false,
        pickSelectedCategories,
        categoryPrefix,
        saveActionMsg,
        updated,
        updateInProgress,
        fetchErrors,
        listingFieldsConfig = [],
        listingCurrency,
        values,
      } = formRenderProps;

      const intl = useIntl();
      const { listingType, transactionProcessAlias, unitType } = values;
      const [allCategoriesChosen, setAllCategoriesChosen] = useState(false);
      // Global Marketplace: stepped forms (projects, agency and freelancer profiles)
      const gmpForm = GMP_FORMS[listingType];
      const isProject = !!gmpForm;
      const isProjectRequest = listingType === 'project-request';
      const PROJECT_STEPS = gmpForm?.steps || [];
      const [projectStep, setProjectStep] = useState(0);
      const stepHidden = i => (isProject && projectStep !== i ? css.gmpHidden : null);
      const goToStep = i => {
        setProjectStep(i);
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
      };
      const goNext = () => {
        const errors = formApi.getState().errors || {};
        const names = PROJECT_STEPS[projectStep]
          .map(k => (['title', 'description'].includes(k) ? k : `pub_${k}`))
          .concat(
            projectStep === gmpForm?.fallbackStep
              ? listingFieldsConfig
                  .filter(f => gmpStepOf(gmpForm, f.key) === projectStep)
                  .filter(f => !PROJECT_STEPS[projectStep].includes(f.key))
                  .map(f => `pub_${f.key}`)
              : []
          );
        const invalidNames = names.filter(n => errors[n]);
        if (invalidNames.length) {
          invalidNames.forEach(n => {
            formApi.focus(n);
            formApi.blur(n);
          });
          return;
        }
        goToStep(projectStep + 1);
      };

      const titleRequiredMessage = intl.formatMessage({
        id: 'EditListingDetailsForm.titleRequired',
      });
      const maxLengthMessage = intl.formatMessage(
        { id: 'EditListingDetailsForm.maxLength' },
        {
          maxLength: TITLE_MAX_LENGTH,
        }
      );

      // Determine the currency to validate:
      // - If editing an existing listing, use the listing's currency.
      // - If creating a new listing, fall back to the default marketplace currency.
      const currencyToCheck = listingCurrency || marketplaceCurrency;

      // Verify if the selected listing type's transaction process supports the chosen currency.
      // This checks compatibility between the transaction process
      // and the marketplace or listing currency.
      const isCompatibleCurrency = isValidCurrencyForTransactionProcess(
        transactionProcessAlias,
        currencyToCheck
      );

      const maxLength60Message = maxLength(maxLengthMessage, TITLE_MAX_LENGTH);

      const hasCategories = selectableCategories && selectableCategories.length > 0;
      const showCategories = listingType && hasCategories;

      const showTitle = hasCategories ? allCategoriesChosen : listingType;

      const config = useConfiguration();
      const listingTypeConfig = getListingTypeConfig(config, listingType);
      const showDescriptionMaybe = displayDescription(listingTypeConfig);
      const showDescription = hasCategories
        ? allCategoriesChosen && showDescriptionMaybe
        : showDescriptionMaybe;

      const showListingFields = hasCategories ? allCategoriesChosen : listingType;

      const classes = classNames(css.root, className);
      const submitReady = (updated && pristine) || ready;
      const submitInProgress = updateInProgress;
      const hasMandatoryListingTypeData = listingType && transactionProcessAlias && unitType;
      const submitDisabled =
        invalid ||
        disabled ||
        submitInProgress ||
        !hasMandatoryListingTypeData ||
        !isCompatibleCurrency;

      return (
        <Form
          className={classNames(classes, { [css.gmpProjectForm]: isProject })}
          onSubmit={e => {
            if (isProject && projectStep < PROJECT_STEPS.length - 1) {
              e.preventDefault();
              goNext();
              return;
            }
            return handleSubmit(e);
          }}
        >
          <ErrorMessage fetchErrors={fetchErrors} />

          {isProject ? (
            <div className={css.gmpStepHead}>
              <span className={css.gmpStepCount}>
                <FormattedMessage
                  id="GmpPost.stepCount"
                  values={{ step: projectStep + 1, total: PROJECT_STEPS.length }}
                />
              </span>
              <div
                className={css.gmpProgress}
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={PROJECT_STEPS.length}
                aria-valuenow={projectStep + 1}
              >
                <div
                  className={css.gmpProgressBar}
                  style={{ width: `${((projectStep + 1) / PROJECT_STEPS.length) * 100}%` }}
                />
              </div>
              <h2 className={css.gmpStepTitle}>
                <FormattedMessage id={`${gmpForm.text}.step${projectStep + 1}Title`} />
              </h2>
              <p className={css.gmpStepText}>
                <FormattedMessage id={`${gmpForm.text}.step${projectStep + 1}Text`} />
              </p>
            </div>
          ) : null}

          <FieldSelectListingType
            name="listingType"
            listingTypes={selectableListingTypes}
            hasPredefinedListingType={hasPredefinedListingType}
            onListingTypeChange={onListingTypeChange}
            formApi={formApi}
            formId={formId}
            intl={intl}
          />

          {showCategories && isCompatibleCurrency && (
            <FieldSelectCategory
              values={values}
              prefix={categoryPrefix}
              listingCategories={selectableCategories}
              formApi={formApi}
              intl={intl}
              allCategoriesChosen={allCategoriesChosen}
              setAllCategoriesChosen={setAllCategoriesChosen}
            />
          )}

          {showTitle && isCompatibleCurrency && (
            <div className={stepHidden(0)}>
              <FieldTextInput
                id={`${formId}title`}
                name="title"
                className={css.title}
                type="text"
                label={intl.formatMessage({ id: 'EditListingDetailsForm.title' })}
                placeholder={intl.formatMessage({
                  id: 'EditListingDetailsForm.titlePlaceholder',
                })}
                maxLength={TITLE_MAX_LENGTH}
                validate={composeValidators(required(titleRequiredMessage), maxLength60Message)}
                autoFocus={autoFocus}
              />
            </div>
          )}

          {showDescription && isCompatibleCurrency && (
            <div className={stepHidden(0)}>
              <FieldTextInput
                id={`${formId}description`}
                name="description"
                className={css.description}
                type="textarea"
                label={intl.formatMessage({ id: 'EditListingDetailsForm.description' })}
                placeholder={intl.formatMessage({
                  id: 'EditListingDetailsForm.descriptionPlaceholder',
                })}
                validate={required(
                  intl.formatMessage({
                    id: 'EditListingDetailsForm.descriptionRequired',
                  })
                )}
              />
            </div>
          )}

          {showListingFields && isCompatibleCurrency && (
            <AddListingFields
              listingType={listingType}
              listingFieldsConfig={listingFieldsConfig}
              selectedCategories={pickSelectedCategories(values)}
              formId={formId}
              intl={intl}
              wrapField={
                isProject
                  ? (key, node) => (
                      <div key={key} className={stepHidden(gmpStepOf(gmpForm, key))}>
                        {node}
                      </div>
                    )
                  : undefined
              }
            />
          )}

          {isProjectRequest && projectStep === PROJECT_STEPS.length - 1 ? (
            <ProjectReview
              values={values}
              listingFieldsConfig={listingFieldsConfig}
              onEdit={goToStep}
            />
          ) : null}

          {!isCompatibleCurrency && listingType && (
            <p className={css.error}>
              <FormattedMessage
                id="EditListingDetailsForm.incompatibleCurrency"
                values={{ marketplaceName, marketplaceCurrency }}
              />
            </p>
          )}

          {isProject ? (
            <div className={css.gmpButtons}>
              {projectStep > 0 ? (
                <button
                  type="button"
                  className={css.gmpBackButton}
                  onClick={() => goToStep(projectStep - 1)}
                >
                  <FormattedMessage id="GmpSignup.back" />
                </button>
              ) : null}
              {projectStep < PROJECT_STEPS.length - 1 ? (
                <Button type="button" className={css.gmpNextButton} onClick={goNext}>
                  <FormattedMessage id="GmpSignup.continue" />
                </Button>
              ) : (
                <Button
                  className={css.gmpNextButton}
                  type="submit"
                  inProgress={submitInProgress}
                  disabled={submitDisabled}
                  ready={submitReady}
                >
                  {isProjectRequest ? <FormattedMessage id="GmpPost.submit" /> : saveActionMsg}
                </Button>
              )}
            </div>
          ) : (
            <Button
              className={css.submitButton}
              type="submit"
              inProgress={submitInProgress}
              disabled={submitDisabled}
              ready={submitReady}
            >
              {saveActionMsg}
            </Button>
          )}
          {isProjectRequest ? (
            <ProjectPreview values={values} listingFieldsConfig={listingFieldsConfig} intl={intl} />
          ) : isProject ? (
            <AgencyPreview values={values} listingFieldsConfig={listingFieldsConfig} intl={intl} />
          ) : null}
        </Form>
      );
    }}
  />
);

export default EditListingDetailsForm;
