/*
 * The rules written as one unit each (lib/rule.mjs). The registries read
 * this list: findings.mjs (severity, sentence, opt-in), rule-docs.mjs (the
 * category, beside the card), fix.mjs (the fixable list), abap-rules.mjs
 * (the run). The cards - each rule's <id>.card.mjs - are NOT imported here:
 * they are listed in cards.mjs, which only rule-docs.mjs reads, so what
 * judges a view carries none of their prose (#188).
 *
 * Imported statically, one line per rule, so a bundler sees every module and
 * nothing here walks a directory. Adding a rule is two files and a line in
 * each list.
 */
import multipleGlobalClasses from './multiple-global-classes.mjs';
import contractMissingControl from './contract-missing-control.mjs';
import contractControlType from './contract-control-type.mjs';
import contractMissingAction from './contract-missing-action.mjs';
import missingActionTrigger from './missing-action-trigger.mjs';
import nonInteractiveClickTarget from './non-interactive-click-target.mjs';
import contractMissingOutput from './contract-missing-output.mjs';
import duplicateCellBinding from './duplicate-cell-binding.mjs';
import scaffoldResidue from './scaffold-residue.mjs';
import incompleteUndo from './incomplete-undo.mjs';
import staleCalculatedDisplay from './stale-calculated-display.mjs';
import embeddedFilename from './embedded-filename.mjs';
import foreignSource from './foreign-source.mjs';
import invalidInlineDeclaration from './invalid-inline-declaration.mjs';
import missingBuilderArgument from './missing-builder-argument.mjs';
import transpilerIdentifierCase from './transpiler-identifier-case.mjs';
import unstableRowAction from './unstable-row-action.mjs';
import ambiguousRowDelete from './ambiguous-row-delete.mjs';
import navigationStateReset from './navigation-state-reset.mjs';
import popupStateNotCleared from './popup-state-not-cleared.mjs';
import abap2ui5ApiTooNew from './abap2ui5-api-too-new.mjs';
import abapDateFormatterMismatch from './abap-date-formatter-mismatch.mjs';
import abapdocHtmlTag from './abapdoc-html-tag.mjs';
import aggregationAsAttribute from './aggregation-as-attribute.mjs';
import absentBooleanOverridesDefault from './absent-boolean-overrides-default.mjs';
import aggregationInAggregation from './aggregation-in-aggregation.mjs';
import aggregationTooNew from './aggregation-too-new.mjs';
import appConstructorMandatoryParameter from './app-constructor-mandatory-parameter.mjs';
import associationUnknownId from './association-unknown-id.mjs';
import attributeWithoutElement from './attribute-without-element.mjs';
import bindPathAsValue from './bind-path-as-value.mjs';
import bindPathFlag from './bind-path-flag.mjs';
import bindingForEvent from './binding-for-event.mjs';
import bindingOnAssociation from './binding-on-association.mjs';
import bindingToExpression from './binding-to-expression.mjs';
import bindingToLocal from './binding-to-local.mjs';
import bindingToNonpublic from './binding-to-nonpublic.mjs';
import bindingToReadOnly from './binding-to-read-only.mjs';
import bindingToReference from './binding-to-reference.mjs';
import bindingToStatic from './binding-to-static.mjs';
import bindingTypeMismatch from './binding-type-mismatch.mjs';
import bindingTypeTooNew from './binding-type-too-new.mjs';
import boolcInsteadOfXsdbool from './boolc-instead-of-xsdbool.mjs';
import boundAggregationOverSizeLimit from './bound-aggregation-over-size-limit.mjs';
import boundAggregationWithoutTemplate from './bound-aggregation-without-template.mjs';
import builderCallRaises from './builder-call-raises.mjs';
import dynproStatementInApp from './dynpro-statement-in-app.mjs';
import hashModeConflict from './hash-mode-conflict.mjs';
import hashWriteWithoutListener from './hash-write-without-listener.mjs';
import rttiAttributeInAppState from './rtti-attribute-in-app-state.mjs';
import selectedKeyWithoutItemKey from './selected-key-without-item-key.mjs';
import serverActionWiredInView from './server-action-wired-in-view.mjs';
import byteOrderMark from './byte-order-mark.mjs';
import chainElementPerLine from './chain-element-per-line.mjs';
import chainHouseLayout from './chain-house-layout.mjs';
import chainIndentation from './chain-indentation.mjs';
import chainUnbalancedParens from './chain-unbalanced-parens.mjs';
import classConstructorVisibility from './class-constructor-visibility.mjs';
import clientHandleCapture from './client-handle-capture.mjs';
import closeOnlyRoundtrip from './close-only-roundtrip.mjs';
import collapsedBraceInStyle from './collapsed-brace-in-style.mjs';
import collectionBoundToProperty from './collection-bound-to-property.mjs';
import nonTableBoundToAggregation from './non-table-bound-to-aggregation.mjs';
import columnCellCountMismatch from './column-cell-count-mismatch.mjs';
import commercialUi5Host from './commercial-ui5-host.mjs';
import controlCallArgCount from './control-call-arg-count.mjs';
import controlCallArgKind from './control-call-arg-kind.mjs';
import controlDeprecated from './control-deprecated.mjs';
import controlStateLostOnRebuild from './control-state-lost-on-rebuild.mjs';
import controlTooNew from './control-too-new.mjs';
import crlfLineEnding from './crlf-line-ending.mjs';
import dataReferenceBelowAppAttribute from './data-reference-below-app-attribute.mjs';
import dataReferenceToLocal from './data-reference-to-local.mjs';
import dateTypeWithoutSource from './date-type-without-source.mjs';
import defaultKeyTable from './default-key-table.mjs';
import deleteIndexInLoop from './delete-index-in-loop.mjs';
import deniedControlMethod from './denied-control-method.mjs';
import deprecatedAfterTarget from './deprecated-after-target.mjs';
import deprecatedLibrary from './deprecated-library.mjs';
import dialogWithoutInitialFocus from './dialog-without-initial-focus.mjs';
import displayAfterNavAppCall from './display-after-nav-app-call.mjs';
import displayRootMismatch from './display-root-mismatch.mjs';
import doubleDisplayInBranch from './double-display-in-branch.mjs';
import duplicateAggregation from './duplicate-aggregation.mjs';
import duplicateForIterator from './duplicate-for-iterator.mjs';
import duplicateId from './duplicate-id.mjs';
import duplicateProperty from './duplicate-property.mjs';
import editableControlWithoutBinding from './editable-control-without-binding.mjs';
import oneWayBindingOnInput from './one-way-binding-on-input.mjs';
import emptyCatchBlock from './empty-catch-block.mjs';
import enumBindingNoFallback from './enum-binding-no-fallback.mjs';
import enumBoundToConditionalField from './enum-bound-to-conditional-field.mjs';
import enumBoundToInitialField from './enum-bound-to-initial-field.mjs';
import enumCondWithoutElse from './enum-cond-without-else.mjs';
import escapeHandlerAsString from './escape-handler-as-string.mjs';
import enumFieldInvalidValue from './enum-field-invalid-value.mjs';
import enumFieldUnsetOnInsert from './enum-field-unset-on-insert.mjs';
import enumValueTooNew from './enum-value-too-new.mjs';
import escapeSequenceInBacktick from './escape-sequence-in-backtick.mjs';
import escapedBraceInBacktick from './escaped-brace-in-backtick.mjs';
import eventArgBooleanAsText from './event-arg-boolean-as-text.mjs';
import eventArgDefaultIndex from './event-arg-default-index.mjs';
import eventArgInvalidExpression from './event-arg-invalid-expression.mjs';
import eventArgJsCallback from './event-arg-js-callback.mjs';
import eventArgOutOfRange from './event-arg-out-of-range.mjs';
import eventArgSingleRowTable from './event-arg-single-row-table.mjs';
import eventArgUnresolved from './event-arg-unresolved.mjs';
import eventForProperty from './event-for-property.mjs';
import eventNameCaseMismatch from './event-name-case-mismatch.mjs';
import eventOnDisabledControl from './event-on-disabled-control.mjs';
import eventWithoutEnablingProperty from './event-without-enabling-property.mjs';
import eventParameterTooNew from './event-parameter-too-new.mjs';
import eventReadByStruct from './event-read-by-struct.mjs';
import eventWithoutHandler from './event-without-handler.mjs';
import expressionComparesBooleanToString from './expression-compares-boolean-to-string.mjs';
import excessShut from './excess-shut.mjs';
import externalLinkWithoutTarget from './external-link-without-target.mjs';
import filterGroupsNotArrays from './filter-groups-not-arrays.mjs';
import frameworkTableAccess from './framework-table-access.mjs';
import frontendActionAsBackendEvent from './frontend-action-as-backend-event.mjs';
import frontendActionTooNew from './frontend-action-too-new.mjs';
import frontendActionUnknownId from './frontend-action-unknown-id.mjs';
import frozenViewBuilder from './frozen-view-builder.mjs';
import getViewnameRemoved from './get-viewname-removed.mjs';
import handlerWithoutEvent from './handler-without-event.mjs';
import hardcodedBindingPath from './hardcoded-binding-path.mjs';
import htmlContentNotMarkup from './html-content-not-markup.mjs';
import iconRemoved from './icon-removed.mjs';
import iconTooNew from './icon-too-new.mjs';
import insecureAssetUrl from './insecure-asset-url.mjs';
import intoCorrespondingInlineDecl from './into-corresponding-inline-decl.mjs';
import invalidActionPayload from './invalid-action-payload.mjs';
import invalidAggregationChild from './invalid-aggregation-child.mjs';
import invalidAggregationItem from './invalid-aggregation-item.mjs';
import invalidCssValue from './invalid-css-value.mjs';
import invalidBindingSyntax from './invalid-binding-syntax.mjs';
import invalidExpressionBinding from './invalid-expression-binding.mjs';
import invalidId from './invalid-id.mjs';
import invalidFrontendAction from './invalid-frontend-action.mjs';
import invalidKeyboardShortcut from './invalid-keyboard-shortcut.mjs';
import invalidPropertyValue from './invalid-property-value.mjs';
import jsonBindOnScalarProperty from './json-bind-on-scalar-property.mjs';
import jsonLiteralInAttribute from './json-literal-in-attribute.mjs';
import lifecycleIsInitial from './lifecycle-is-initial.mjs';
import literalViewSlot from './literal-view-slot.mjs';
import liveEventRoundtrip from './live-event-roundtrip.mjs';
import loopWorkAreaBound from './loop-work-area-bound.mjs';
import malformedXml from './malformed-xml.mjs';
import manualInitFlag from './manual-init-flag.mjs';
import memberDeprecated from './member-deprecated.mjs';
import memberTooNew from './member-too-new.mjs';
import messageBeforeNavigation from './message-before-navigation.mjs';
import messageBoxRemovedParameter from './message-box-removed-parameter.mjs';
import missingAccessibility from './missing-accessibility.mjs';
import missingFinalNewline from './missing-final-newline.mjs';
import missingOnNavigatedBranch from './missing-on-navigated-branch.mjs';
import missingRequiredAggregation from './missing-required-aggregation.mjs';
import missingViewDisplayOnNavigated from './missing-view-display-on-navigated.mjs';
import nativeHtmlInView from './native-html-in-view.mjs';
import navigationLostOnRebuild from './navigation-lost-on-rebuild.mjs';
import navTargetNeverDisplays from './nav-target-never-displays.mjs';
import namespacedRowBinding from './namespaced-row-binding.mjs';
import nestViewTarget from './nest-view-target.mjs';
import nestViewWithoutDestroy from './nest-view-without-destroy.mjs';
import nonReleasedApi from './non-released-api.mjs';
import obsoleteBindArgument from './obsolete-bind-argument.mjs';
import obsoleteBinder from './obsolete-binder.mjs';
import obsoleteCustomControl from './obsolete-custom-control.mjs';
import obsoleteFrontendEvent from './obsolete-frontend-event.mjs';
import obsoleteModelUpdate from './obsolete-model-update.mjs';
import omitInitialDropsFalse from './omit-initial-drops-false.mjs';
import pickerValueWithoutFormat from './picker-value-without-format.mjs';
import popoverAnchorUnknownId from './popover-anchor-unknown-id.mjs';
import popoverDisplayVal from './popover-display-val.mjs';
import popupDisplayXml from './popup-display-xml.mjs';
import popupWithoutCloseWire from './popup-without-close-wire.mjs';
import portableApp from './portable-app.mjs';
import nonpublicDataReference from './nonpublic-data-reference.mjs';
import nonserializableAttribute from './nonserializable-attribute.mjs';
import draftIdAsLink from './draft-id-as-link.mjs';
import privateAppAttribute from './private-app-attribute.mjs';
import queueLastWithoutNoBusy from './queue-last-without-no-busy.mjs';
import rawJavascriptToFrontend from './raw-javascript-to-frontend.mjs';
import argumentTypeNotCompatible from './argument-type-not-compatible.mjs';
import redundantConvI from './redundant-conv-i.mjs';
import redundantInitDisplay from './redundant-init-display.mjs';
import redundantSerializable from './redundant-serializable.mjs';
import removedApi from './removed-api.mjs';
import relativeAggregationWithoutContext from './relative-aggregation-without-context.mjs';
import relativeAssetUrl from './relative-asset-url.mjs';
import relativeBindingWithoutContext from './relative-binding-without-context.mjs';
import rowsHiddenByVisible from './rows-hidden-by-visible.mjs';
import sapui5OnlyControl from './sapui5-only-control.mjs';
import secondRoot from './second-root.mjs';
import separateLifecycleIfs from './separate-lifecycle-ifs.mjs';
import sessionStateLost from './session-state-lost.mjs';
import settablePropertyViaAction from './settable-property-via-action.mjs';
import settingWithoutEnablingProperty from './setting-without-enabling-property.mjs';
import statefulWithoutRelease from './stateful-without-release.mjs';
import smartVariantWithoutInit from './smart-variant-without-init.mjs';
import sourceLineTooLong from './source-line-too-long.mjs';
import startParamByHand from './start-param-by-hand.mjs';
import tooManyChildren from './too-many-children.mjs';
import toolbarControlInBar from './toolbar-control-in-bar.mjs';
import trailingEmptyEventArg from './trailing-empty-event-arg.mjs';
import trailingWhitespace from './trailing-whitespace.mjs';
import ui5InternalAccess from './ui5-internal-access.mjs';
import unboundPublicAttribute from './unbound-public-attribute.mjs';
import unconditionalPopupDisplay from './unconditional-popup-display.mjs';
import unconvertedAbapBoolean from './unconverted-abap-boolean.mjs';
import uncuratedFormatter from './uncurated-formatter.mjs';
import undeclaredNamespace from './undeclared-namespace.mjs';
import misspeltSpacingClass from './misspelt-spacing-class.mjs';
import undefinedCssClass from './undefined-css-class.mjs';
import unescapedBraceInStyle from './unescaped-brace-in-style.mjs';
import styleBlockPerView from './style-block-per-view.mjs';
import timerTickChangesState from './timer-tick-changes-state.mjs';
import unescapedTextInAttribute from './unescaped-text-in-attribute.mjs';
import unknownAggregation from './unknown-aggregation.mjs';
import unknownBuilderMethod from './unknown-builder-method.mjs';
import unknownBindingPath from './unknown-binding-path.mjs';
import unknownSorterOrFilterPath from './unknown-sorter-or-filter-path.mjs';
import unknownFilterOperator from './unknown-filter-operator.mjs';
import ignoredBindingOption from './ignored-binding-option.mjs';
import unknownBindingType from './unknown-binding-type.mjs';
import unknownControl from './unknown-control.mjs';
import unknownDirectiveRule from './unknown-directive-rule.mjs';
import unknownEventParameter from './unknown-event-parameter.mjs';
import unknownFrontendAction from './unknown-frontend-action.mjs';
import unknownIcon from './unknown-icon.mjs';
import unknownMessageBoxType from './unknown-message-box-type.mjs';
import unknownModel from './unknown-model.mjs';
import unknownProperty from './unknown-property.mjs';
import unknownSourceProperty from './unknown-source-property.mjs';
import unknownViewSlot from './unknown-view-slot.mjs';
import unreachableLifecycleBranch from './unreachable-lifecycle-branch.mjs';
import unresolvedAttributeValue from './unresolved-attribute-value.mjs';
import unusedDirective from './unused-directive.mjs';
import unusedNamespaceDeclaration from './unused-namespace-declaration.mjs';
import unusedPublicAttribute from './unused-public-attribute.mjs';
import validatingSetterOutOfRange from './validating-setter-out-of-range.mjs';
import valueHeaderDefaultReassigned from './value-header-default-reassigned.mjs';
import viewNeverDisplayed from './view-never-displayed.mjs';
import xmlIndentation from './xml-indentation.mjs';

export const UNIT_RULES = Object.freeze([
  multipleGlobalClasses,
  contractMissingControl,
  contractControlType,
  contractMissingAction,
  missingActionTrigger,
  nonInteractiveClickTarget,
  contractMissingOutput,
  duplicateCellBinding,
  scaffoldResidue,
  incompleteUndo,
  staleCalculatedDisplay,
  embeddedFilename,
  foreignSource,
  invalidInlineDeclaration,
  missingBuilderArgument,
  transpilerIdentifierCase,
  unstableRowAction,
  ambiguousRowDelete,
  navigationStateReset,
  popupStateNotCleared,
  abap2ui5ApiTooNew,
  abapDateFormatterMismatch,
  abapdocHtmlTag,
  absentBooleanOverridesDefault,
  aggregationAsAttribute,
  aggregationInAggregation,
  aggregationTooNew,
  appConstructorMandatoryParameter,
  associationUnknownId,
  attributeWithoutElement,
  bindPathAsValue,
  bindPathFlag,
  bindingForEvent,
  bindingOnAssociation,
  bindingToExpression,
  bindingToLocal,
  bindingToNonpublic,
  bindingToReadOnly,
  bindingToReference,
  bindingToStatic,
  bindingTypeMismatch,
  bindingTypeTooNew,
  boolcInsteadOfXsdbool,
  boundAggregationOverSizeLimit,
  boundAggregationWithoutTemplate,
  builderCallRaises,
  dynproStatementInApp,
  hashModeConflict,
  hashWriteWithoutListener,
  rttiAttributeInAppState,
  selectedKeyWithoutItemKey,
  serverActionWiredInView,
  byteOrderMark,
  chainElementPerLine,
  chainHouseLayout,
  chainIndentation,
  chainUnbalancedParens,
  classConstructorVisibility,
  clientHandleCapture,
  closeOnlyRoundtrip,
  collapsedBraceInStyle,
  collectionBoundToProperty,
  nonTableBoundToAggregation,
  columnCellCountMismatch,
  commercialUi5Host,
  controlCallArgCount,
  controlCallArgKind,
  controlDeprecated,
  controlStateLostOnRebuild,
  controlTooNew,
  crlfLineEnding,
  dataReferenceBelowAppAttribute,
  dataReferenceToLocal,
  dateTypeWithoutSource,
  defaultKeyTable,
  deleteIndexInLoop,
  deniedControlMethod,
  deprecatedAfterTarget,
  deprecatedLibrary,
  dialogWithoutInitialFocus,
  displayAfterNavAppCall,
  displayRootMismatch,
  doubleDisplayInBranch,
  duplicateAggregation,
  duplicateForIterator,
  duplicateId,
  duplicateProperty,
  editableControlWithoutBinding,
  oneWayBindingOnInput,
  emptyCatchBlock,
  enumBindingNoFallback,
  enumBoundToConditionalField,
  enumBoundToInitialField,
  enumCondWithoutElse,
  escapeHandlerAsString,
  enumFieldInvalidValue,
  enumFieldUnsetOnInsert,
  enumValueTooNew,
  escapeSequenceInBacktick,
  escapedBraceInBacktick,
  eventArgBooleanAsText,
  eventArgDefaultIndex,
  eventArgInvalidExpression,
  eventArgJsCallback,
  eventArgOutOfRange,
  eventArgSingleRowTable,
  eventArgUnresolved,
  eventForProperty,
  eventNameCaseMismatch,
  eventOnDisabledControl,
  eventWithoutEnablingProperty,
  eventParameterTooNew,
  eventReadByStruct,
  eventWithoutHandler,
  expressionComparesBooleanToString,
  excessShut,
  externalLinkWithoutTarget,
  filterGroupsNotArrays,
  frameworkTableAccess,
  frontendActionAsBackendEvent,
  frontendActionTooNew,
  frontendActionUnknownId,
  frozenViewBuilder,
  getViewnameRemoved,
  handlerWithoutEvent,
  hardcodedBindingPath,
  htmlContentNotMarkup,
  iconRemoved,
  iconTooNew,
  insecureAssetUrl,
  intoCorrespondingInlineDecl,
  invalidActionPayload,
  invalidAggregationChild,
  invalidAggregationItem,
  invalidCssValue,
  invalidBindingSyntax,
  invalidExpressionBinding,
  invalidId,
  invalidFrontendAction,
  invalidKeyboardShortcut,
  invalidPropertyValue,
  jsonBindOnScalarProperty,
  jsonLiteralInAttribute,
  lifecycleIsInitial,
  literalViewSlot,
  liveEventRoundtrip,
  loopWorkAreaBound,
  malformedXml,
  manualInitFlag,
  memberDeprecated,
  memberTooNew,
  messageBeforeNavigation,
  messageBoxRemovedParameter,
  missingAccessibility,
  missingFinalNewline,
  missingOnNavigatedBranch,
  missingRequiredAggregation,
  missingViewDisplayOnNavigated,
  nativeHtmlInView,
  navigationLostOnRebuild,
  navTargetNeverDisplays,
  namespacedRowBinding,
  nestViewTarget,
  nestViewWithoutDestroy,
  nonReleasedApi,
  obsoleteBindArgument,
  obsoleteBinder,
  obsoleteCustomControl,
  obsoleteFrontendEvent,
  obsoleteModelUpdate,
  omitInitialDropsFalse,
  pickerValueWithoutFormat,
  popoverAnchorUnknownId,
  popoverDisplayVal,
  popupDisplayXml,
  popupWithoutCloseWire,
  portableApp,
  nonpublicDataReference,
  nonserializableAttribute,
  draftIdAsLink,
  privateAppAttribute,
  queueLastWithoutNoBusy,
  rawJavascriptToFrontend,
  argumentTypeNotCompatible,
  redundantConvI,
  redundantInitDisplay,
  redundantSerializable,
  removedApi,
  relativeAggregationWithoutContext,
  relativeAssetUrl,
  relativeBindingWithoutContext,
  rowsHiddenByVisible,
  sapui5OnlyControl,
  secondRoot,
  separateLifecycleIfs,
  sessionStateLost,
  settablePropertyViaAction,
  settingWithoutEnablingProperty,
  statefulWithoutRelease,
  smartVariantWithoutInit,
  sourceLineTooLong,
  startParamByHand,
  tooManyChildren,
  toolbarControlInBar,
  trailingEmptyEventArg,
  trailingWhitespace,
  ui5InternalAccess,
  unboundPublicAttribute,
  unconditionalPopupDisplay,
  unconvertedAbapBoolean,
  uncuratedFormatter,
  undeclaredNamespace,
  misspeltSpacingClass,
  undefinedCssClass,
  unescapedBraceInStyle,
  styleBlockPerView,
  timerTickChangesState,
  unescapedTextInAttribute,
  unknownAggregation,
  unknownBindingPath,
  unknownSorterOrFilterPath,
  unknownFilterOperator,
  ignoredBindingOption,
  unknownBuilderMethod,
  unknownBindingType,
  unknownControl,
  unknownDirectiveRule,
  unknownEventParameter,
  unknownFrontendAction,
  unknownIcon,
  unknownMessageBoxType,
  unknownModel,
  unknownProperty,
  unknownSourceProperty,
  unknownViewSlot,
  unreachableLifecycleBranch,
  unresolvedAttributeValue,
  unusedDirective,
  unusedNamespaceDeclaration,
  unusedPublicAttribute,
  validatingSetterOutOfRange,
  valueHeaderDefaultReassigned,
  viewNeverDisplayed,
  xmlIndentation,
]);

const BY_ID = new Map(UNIT_RULES.map((r) => [r.id, r]));
if (BY_ID.size !== UNIT_RULES.length) throw new Error('lib/rules/index.mjs: two rules share an id');

/** The rule defined as a unit under `id`, or undefined. */
export const unitRule = (id) => BY_ID.get(id);
