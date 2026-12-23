import Handlebars from 'handlebars';
import { type Question, SurveyModel } from 'survey-core';
import {
  TEMPLATE_BLOCK_HELPERS,
  TEMPLATE_COMPARISONS,
  type MessageTemplate,
  type RegistrationMessagePath,
} from '../entities/index.js';
// Registers the platform's questions and properties; without them a form
// reads without its privacy and role tags.
import '../form/index.js';
import { joinPath, pathPatterns } from '../form/answerPaths.js';
import {
  buildFieldIndex,
  pathSet,
  questionAtPath,
  storedPaths,
  storedValues,
} from '../form/fields.js';
import { isSpecialCategory } from '../form/privacyTags.js';
import {
  eventDataTypeOf,
  privacyCategoryOf,
} from '../form/properties/accessors.js';

export type MessageTemplateIssue =
  /** Can't be rendered, so no email is sent. */
  | { code: 'syntax/invalid' }
  | { code: 'variable/unknown'; path: string }
  /** `field` as the form knows it, without the template's prefix. */
  | { code: 'field/unknown'; field: string }
  /** Tagged as a special category, so cleared before a mail is rendered. */
  | { code: 'field/sensitive'; field: string }
  | { code: 'value/unknown'; field: string; value: string };

const DATA_PREFIX = 'registration.data.';
const STORED_DATA_PREFIX = 'registration.values.data.';
const ROLE_VALUE = 'registration.values.role';
// Staff-entered: no form defines the fields.
const FREE_PREFIX = 'registration.customData.';

type FixedPath = Exclude<
  RegistrationMessagePath,
  | `${typeof DATA_PREFIX}${string}`
  | `${typeof STORED_DATA_PREFIX}${string}`
  | `${typeof FREE_PREFIX}${string}`
  | `${string}[${string}`
>;

// A record, so a value added to the context must be added here too.
const FIXED_PATHS: Record<FixedPath, true> = {
  'event.name': true,
  'event.organizer': true,
  'event.contactEmail': true,
  'event.countries': true,
  'event.startAt': true,
  'event.endAt': true,
  'event.minAge': true,
  'event.maxAge': true,
  'event.maxParticipants': true,
  'event.location': true,
  'event.price': true,
  'event.priceWithCurrency': true,
  'registration.id': true,
  'registration.computedData.firstName': true,
  'registration.computedData.lastName': true,
  'registration.computedData.dateOfBirth': true,
  'registration.computedData.gender': true,
  'registration.computedData.address.street': true,
  'registration.computedData.address.city': true,
  'registration.computedData.address.zipCode': true,
  'registration.computedData.address.country': true,
  'registration.computedData.role': true,
  'registration.computedData.emails': true,
  'registration.computedData.phoneNumbers': true,
  'registration.changes': true,
  'registration.status': true,
  'registration.price': true,
  'registration.priceWithCurrency': true,
  'registration.reference': true,
  'registration.locale': true,
  'registration.group': true,
  'registration.values.role': true,
  'registration.values.group': true,
  'registration.createdAt': true,
  'registration.updatedAt': true,
  'payment.amount': true,
  'payment.amountWithCurrency': true,
  'payment.paidOn': true,
  'payment.outstanding': true,
  'payment.outstandingWithCurrency': true,
};

const KNOWN_PATHS = pathSet([
  ...Object.keys(FIXED_PATHS),
  'registration.computedData.emails.*',
  'registration.computedData.phoneNumbers.*',
  'registration.data',
  'registration.values.data',
  'registration.customData',
]);

const BLOCK_HELPERS = new Set<string>(TEMPLATE_BLOCK_HELPERS);
const COMPARISONS = new Set<string>(TEMPLATE_COMPARISONS);
// `gt` and `lt` compare sizes, not one of the choices.
const EQUALITY = new Set(['eq', 'ne']);

const LENGTH_SUFFIX = '.length';

class InvalidTemplateError extends Error {}

type Call = Pick<hbs.AST.MustacheStatement, 'path' | 'params'> & {
  // Typed as always set, but left out when a call has none.
  hash?: hbs.AST.Hash;
};

function isPath(node: hbs.AST.Node): node is hbs.AST.PathExpression {
  return node.type === 'PathExpression';
}

function isCall(node: Call): boolean {
  return node.params.length > 0 || (node.hash?.pairs.length ?? 0) > 0;
}

function nameOf({ path }: Call): string {
  return isPath(path) ? path.original : '';
}

/** The path a node reads from the context's root, if it reads from there. */
function rootPath(
  node: hbs.AST.PathExpression,
  atRoot: boolean,
): string | undefined {
  const parts = node.parts;
  if (node.data) {
    // `@root.event.name`; the others (`@index`) belong to their block.
    return parts[0] === 'root' ? joinPath(...parts.slice(1)) : undefined;
  }

  return atRoot && node.depth === 0 ? joinPath(...parts) : undefined;
}

function literalOf(node: hbs.AST.Node): string | undefined {
  switch (node.type) {
    case 'StringLiteral':
    case 'NumberLiteral':
    case 'BooleanLiteral':
      return String(
        (node as hbs.AST.StringLiteral | hbs.AST.NumberLiteral).value,
      );
    default:
      return undefined;
  }
}

/**
 * Finds what a message template refers to that the event's form can't
 * satisfy: the email then goes out with a gap, or with the wrong branch of a
 * condition. Read with the parser that renders the mails, so both agree on
 * what a template says. Paths inside `each` and `with`, which are relative to
 * their block, aren't checked.
 */
export class MessageTemplateReferenceChecker {
  private readonly questions: Map<string, Question>;
  private readonly formFields: Set<string>;
  private readonly commentSuffix: string;
  private readonly roles: Set<string> | undefined;

  constructor(form: object) {
    const model = new SurveyModel(form);
    this.questions = buildFieldIndex(model);
    this.formFields = storedPaths(model, this.questions);
    this.commentSuffix = model.commentSuffix;
    this.roles = roleValues(model, this.questions);
  }

  check({
    subject,
    body,
  }: Pick<MessageTemplate, 'subject' | 'body'>): MessageTemplateIssue[] {
    return unique([...this.checkSource(subject), ...this.checkSource(body)]);
  }

  /** The issues of one text, or of a part that can be rendered on its own. */
  checkSource(source: string): MessageTemplateIssue[] {
    const issues: MessageTemplateIssue[] = [];
    try {
      this.visitProgram(this.parse(source), true, issues);
    } catch (error) {
      if (error instanceof InvalidTemplateError) {
        return [{ code: 'syntax/invalid' }];
      }
      throw error;
    }

    return unique(issues);
  }

  private parse(source: string): hbs.AST.Program {
    try {
      return Handlebars.parse(source);
    } catch {
      // The parser throws plain `Error`s.
      throw new InvalidTemplateError();
    }
  }

  private visitProgram(
    program: hbs.AST.Program | undefined,
    atRoot: boolean,
    issues: MessageTemplateIssue[],
  ) {
    for (const statement of program?.body ?? []) {
      switch (statement.type) {
        case 'MustacheStatement':
          this.visitCall(
            statement as hbs.AST.MustacheStatement,
            atRoot,
            issues,
          );
          break;
        case 'BlockStatement':
          this.visitBlock(statement as hbs.AST.BlockStatement, atRoot, issues);
          break;
        case 'ContentStatement':
        case 'CommentStatement':
          break;
        default:
          // Partials and decorators.
          throw new InvalidTemplateError();
      }
    }
  }

  private visitBlock(
    block: hbs.AST.BlockStatement,
    atRoot: boolean,
    issues: MessageTemplateIssue[],
  ) {
    const name = nameOf(block);
    if (BLOCK_HELPERS.has(name)) {
      const [param, ...others] = block.params as (
        hbs.AST.Expression | undefined
      )[];
      if (!param || others.length > 0) {
        throw new InvalidTemplateError();
      }
      this.visitExpression(param, atRoot, issues);
    } else {
      // Without parameters a section (`{{#kids}}`), which reads its path.
      this.visitCall(block, atRoot, issues);
    }

    const keepsContext = name === 'if' || name === 'unless';
    this.visitProgram(block.program, atRoot && keepsContext, issues);
    this.visitProgram(block.inverse, atRoot, issues);
  }

  private visitCall(
    call: Call,
    atRoot: boolean,
    issues: MessageTemplateIssue[],
  ) {
    if (!isCall(call)) {
      this.visitExpression(call.path, atRoot, issues);
      return;
    }

    const name = nameOf(call);
    if (!COMPARISONS.has(name)) {
      throw new InvalidTemplateError();
    }
    for (const param of call.params) {
      this.visitExpression(param, atRoot, issues);
    }
    if (EQUALITY.has(name)) {
      this.checkComparison(call.params, atRoot, issues);
    }
  }

  private visitExpression(
    node: hbs.AST.Node,
    atRoot: boolean,
    issues: MessageTemplateIssue[],
  ) {
    if (node.type === 'SubExpression') {
      this.visitCall(node as hbs.AST.SubExpression, atRoot, issues);
    } else if (isPath(node)) {
      const path = rootPath(node, atRoot);
      const issue = path ? this.checkPath(path) : undefined;
      if (issue) {
        issues.push(issue);
      }
    }
  }

  private checkPath(path: string): MessageTemplateIssue | undefined {
    if (path.startsWith(FREE_PREFIX)) {
      return undefined;
    }

    const field = formField(path);
    if (field === undefined) {
      return knows(KNOWN_PATHS, path)
        ? undefined
        : { code: 'variable/unknown', path };
    }
    if (!knows(this.formFields, field)) {
      return { code: 'field/unknown', field };
    }

    return this.isSensitive(field)
      ? { code: 'field/sensitive', field }
      : undefined;
  }

  // Only stored values: the printed ones are labels in the reader's language.
  private checkComparison(
    params: hbs.AST.Expression[],
    atRoot: boolean,
    issues: MessageTemplateIssue[],
  ) {
    const node = params.find(isPath);
    const path = node && rootPath(node, atRoot);
    const value = params
      .map(literalOf)
      .find((literal) => literal !== undefined);
    if (!path || value === undefined || this.checkPath(path)) {
      return;
    }

    const allowed = this.valuesOf(path);
    if (allowed && !allowed.has(value)) {
      const field = formField(path) ?? 'role';
      issues.push({ code: 'value/unknown', field, value });
    }
  }

  private valuesOf(path: string): Set<string> | undefined {
    if (path === ROLE_VALUE) {
      return this.roles;
    }
    if (!path.startsWith(STORED_DATA_PREFIX)) {
      return undefined;
    }

    const question = questionAtPath(
      this.questions,
      path.slice(STORED_DATA_PREFIX.length),
    );
    return question && storedValues(question);
  }

  // An answer goes with its container, and a comment with its question.
  private isSensitive(field: string): boolean {
    const plain = field.endsWith(this.commentSuffix)
      ? field.slice(0, -this.commentSuffix.length)
      : field;
    const keys = plain.split('.');

    return keys.some((_, i) => {
      const question = questionAtPath(
        this.questions,
        joinPath(...keys.slice(0, i + 1)),
      );
      return !!question && isSpecialCategory(privacyCategoryOf(question));
    });
  }
}

const syntaxChecker = new MessageTemplateReferenceChecker({});

/** Whether a template can be rendered at all, whatever it refers to. */
export function isRenderableTemplate(source: string): boolean {
  return !syntaxChecker
    .checkSource(source)
    .some(({ code }) => code === 'syntax/invalid');
}

function formField(path: string): string | undefined {
  const prefix = [DATA_PREFIX, STORED_DATA_PREFIX].find((p) =>
    path.startsWith(p),
  );

  return prefix && path.slice(prefix.length);
}

function knows(paths: ReadonlySet<string>, path: string): boolean {
  const has = (p: string) =>
    pathPatterns(p).some((pattern) => paths.has(pattern));

  return (
    has(path) ||
    (path.endsWith(LENGTH_SUFFIX) && has(path.slice(0, -LENGTH_SUFFIX.length)))
  );
}

/** The roles the form can store, or undefined when it doesn't limit them. */
function roleValues(
  model: SurveyModel,
  index: ReadonlyMap<string, Question>,
): Set<string> | undefined {
  const values = model
    .getAllQuestions(false, undefined, true)
    .filter((question) => eventDataTypeOf(question) === 'role')
    // By the index: a composite question's choices are its inner question's.
    .map((question) =>
      storedValues(index.get(question.getValueName()) ?? question),
    );

  return values.length > 0 && values.every((set) => set !== undefined)
    ? new Set(values.flatMap((set) => [...set]))
    : undefined;
}

function unique(issues: MessageTemplateIssue[]): MessageTemplateIssue[] {
  return [
    ...new Map(issues.map((issue) => [JSON.stringify(issue), issue])).values(),
  ];
}
