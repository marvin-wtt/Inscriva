import { registerFormExtensions } from './register.js';
import {
  readsWaitingList,
  setVariables,
  VARIABLE_NAMES,
} from './variables/index.js';

// On import, so nothing that reads a form can run without them.
registerFormExtensions();

export { registerFormExtensions };
export { readsWaitingList, setVariables, VARIABLE_NAMES };
export { formLintOptions } from './lint.js';
export { extractEventData } from './eventData.js';
export {
  EVENT_DATA_TYPES,
  PAYMENT_AMOUNT_TAG,
  eventDataTagsFor,
  eventDataTagPrivacyCategory,
  isEventDataTag,
  type EventDataTag,
} from './eventDataTypes.js';
export { extractPaymentAmounts } from './paymentAmounts.js';
export {
  ESSENTIAL_DATA_TAGS,
  SUPPLEMENTARY_DATA,
  formDataCoverage,
  type DataQuestionIssue,
  type DataQuestionIssueKind,
  type DataElement,
  type DataCoverageContext,
  type DataIssueCause,
  type EssentialDataTag,
  type FormDataCoverage,
  type SupplementaryData,
} from './dataCoverage.js';
export {
  answeredSpecialCategoryQuestions,
  clearSpecialCategoryAnswers,
  consentAnswers,
  isSensitiveQuestion,
  isShown,
  isSpecialCategory,
  extractPrivacyTags,
  taggedSpecialCategories,
  uncoveredConsentCategories,
  unconsentedQuestions,
  type UnconsentedOptions,
  type ConsentQuestion,
  type FormPrivacyTags,
  type PrivacyTaggedQuestion,
} from './privacyTags.js';
export {
  consentBasedCategories,
  formPrivacyIssues,
  type FormPrivacyIssues,
} from './privacyCompliance.js';
export { specialCategoryFieldTest } from './purgedFields.js';
export {
  hasInternalValue,
  internalFieldAt,
  internalFieldPath,
  internalFieldsForm,
  isInternalFieldPath,
  sensitiveInternalFields,
  type InternalFieldDefinition,
} from './internalFields.js';
export { displayValueOf } from './displayValue.js';
export {
  proofRecords,
  proofShownTexts,
  withoutSensitiveProof,
} from './proofRecords.js';
export {
  reservedNameIssue,
  reservedNameUses,
  type ReservedNameIssue,
  type ReservedNameUse,
} from './reservedNames.js';
export {
  PATH_SEPARATOR,
  PATH_WILDCARD,
  answerPathOf,
  joinPath,
  valueAtPath,
  valuesAtPath,
  withoutWildcard,
} from './answerPaths.js';
export {
  buildFieldIndex,
  choiceListFields,
  extractFormFields,
  taggedField,
  extractEventDataTypes,
  getSelectOptions,
  selectOptionsOf,
} from './fields.js';
export {
  uncoveredQuestions,
  type UncoveredQuestion,
} from './templateCoverage.js';
export {
  TableTemplateReferenceChecker,
  type TableTemplateIssue,
} from './tableTemplateReferences.js';
export {
  selectFileByLocale,
  EVENT_LOGO_SLOT,
  EVENT_BANNER_SLOT,
  FILE_VARIABLE,
} from './files.js';
export {
  fileLinkLocale,
  fileSlotPath,
  formFileSlots,
  linkedFileSlots,
  type FileSlotOptions,
} from './fileSlots.js';
export {
  prepareEventSurvey,
  type EventSurvey,
  type EventSurveyData,
  type EventSurveyOptions,
} from './eventSurvey.js';
export type { GroupCountryMatch } from './questions/groupCountryMatch.js';
export {
  LANGUAGES_EDITOR,
  LANGUAGES_PROPERTY,
  LANGUAGE_SKILLS_TYPE,
  askedLanguagesOf,
} from './questions/languageSkills.question.js';
export {
  PAYMENT_TOTAL_MODES,
  type PaymentTotalMode,
} from './properties/showPaymentTotal.js';
export {
  EVENT_DATA_TYPE_PROPERTY,
  PRICE_PROPERTY,
  PRIVACY_CATEGORY_PROPERTY,
  PRIVACY_CONSENT_PROPERTY,
  PRIVACY_CONSENT_PURPOSE_PROPERTY,
  PRIVACY_CONSENT_FOR_PROPERTY,
  KEEP_AS_PROOF_PROPERTY,
  eventDataTypeOf,
  isPriced,
  priceOf,
  privacyCategoryOf,
  isConsent,
  isKeptAsProof,
  consentCategoriesOf,
  consentPurposesOf,
} from './properties/accessors.js';
export { EVENT_DATA_TYPE_EDITOR } from './properties/eventDataType.js';
export {
  REGISTRATION_PROPERTY_CATEGORY,
  REGISTRATION_PROPERTY_CATEGORY_INDEX,
} from './properties/category.js';
