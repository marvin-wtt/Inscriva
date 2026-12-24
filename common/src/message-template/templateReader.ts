import Handlebars from 'handlebars';
import {
  TEMPLATE_BLOCK_HELPERS,
  TEMPLATE_COMPARISONS,
} from '../entities/index.js';
import { joinPath } from '../form/answerPaths.js';

/** A path a template prints or tests, from the context's root. */
export interface TemplateReference {
  path: string;
  /** The value it is compared with by `eq` or `ne`. */
  comparedWith?: string;
}

const BLOCK_HELPERS = new Set<string>(TEMPLATE_BLOCK_HELPERS);
const COMPARISONS = new Set<string>(TEMPLATE_COMPARISONS);
// `gt` and `lt` compare sizes, not one of the choices.
const EQUALITY = new Set(['eq', 'ne']);

class InvalidTemplateError extends Error {}

type Call = Pick<hbs.AST.MustacheStatement, 'path' | 'params'> & {
  // Typed as always set, but left out when a call has none.
  hash?: hbs.AST.Hash;
};

/**
 * What a template refers to, or undefined when it can't be rendered. Read
 * with the parser that renders the mails, so both agree on what a template
 * says. Paths inside `each` and `with`, which are relative to their block,
 * are left out.
 */
export function readTemplate(source: string): TemplateReference[] | undefined {
  try {
    return readProgram(parse(source), true);
  } catch (error) {
    if (error instanceof InvalidTemplateError) {
      return undefined;
    }
    throw error;
  }
}

/** Whether a template can be rendered at all, whatever it refers to. */
export function isRenderableTemplate(source: string): boolean {
  return readTemplate(source) !== undefined;
}

function parse(source: string): hbs.AST.Program {
  try {
    return Handlebars.parse(source);
  } catch {
    // The parser throws plain `Error`s.
    throw new InvalidTemplateError();
  }
}

function readProgram(
  program: hbs.AST.Program | undefined,
  atRoot: boolean,
): TemplateReference[] {
  return (program?.body ?? []).flatMap((statement) => {
    switch (statement.type) {
      case 'MustacheStatement':
        return readCall(statement as hbs.AST.MustacheStatement, atRoot);
      case 'BlockStatement':
        return readBlock(statement as hbs.AST.BlockStatement, atRoot);
      case 'ContentStatement':
      case 'CommentStatement':
        return [];
      default:
        // Partials and decorators.
        throw new InvalidTemplateError();
    }
  });
}

function readBlock(
  block: hbs.AST.BlockStatement,
  atRoot: boolean,
): TemplateReference[] {
  const name = nameOf(block);
  const keepsContext = name === 'if' || name === 'unless';

  return [
    ...readOpener(block, name, atRoot),
    ...readProgram(block.program, atRoot && keepsContext),
    ...readProgram(block.inverse, atRoot),
  ];
}

function readOpener(
  block: hbs.AST.BlockStatement,
  name: string,
  atRoot: boolean,
): TemplateReference[] {
  if (BLOCK_HELPERS.has(name)) {
    const [param, ...others] = block.params as (
      hbs.AST.Expression | undefined
    )[];
    if (!param || others.length > 0) {
      throw new InvalidTemplateError();
    }
    return readExpression(param, atRoot);
  }
  // A comparison opening a block prints "true" in place of its content.
  if (isCall(block)) {
    throw new InvalidTemplateError();
  }

  // A section (`{{#kids}}`), which reads its path.
  return readExpression(block.path, atRoot);
}

function readCall(call: Call, atRoot: boolean): TemplateReference[] {
  const name = nameOf(call);
  // They only work as blocks: `{{if}}` throws when rendered.
  if (BLOCK_HELPERS.has(name)) {
    throw new InvalidTemplateError();
  }
  if (!isCall(call)) {
    return readExpression(call.path, atRoot);
  }
  if (!COMPARISONS.has(name)) {
    throw new InvalidTemplateError();
  }

  const value = EQUALITY.has(name)
    ? call.params.map(literalOf).find((literal) => literal !== undefined)
    : undefined;
  return call.params
    .flatMap((param) => readExpression(param, atRoot))
    .map((reference) =>
      value === undefined ? reference : { comparedWith: value, ...reference },
    );
}

function readExpression(
  node: hbs.AST.Node,
  atRoot: boolean,
): TemplateReference[] {
  if (node.type === 'SubExpression') {
    return readCall(node as hbs.AST.SubExpression, atRoot);
  }

  const path = isPath(node) ? rootPath(node, atRoot) : undefined;
  return path ? [{ path }] : [];
}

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
