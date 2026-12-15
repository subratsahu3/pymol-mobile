import type { AtomLike } from '../types/molecular.ts';

const AMINO_ACIDS = new Set([
  'ALA', 'ARG', 'ASN', 'ASP', 'CYS', 'GLN', 'GLU', 'GLY', 'HIS', 'ILE',
  'LEU', 'LYS', 'MET', 'PHE', 'PRO', 'SER', 'THR', 'TRP', 'TYR', 'VAL',
  'MSE', 'HID', 'HIE', 'HIP', 'CYX', 'SEC', 'PYL'
]);

const NUCLEIC_ACIDS = new Set([
  'A', 'C', 'G', 'U', 'T', 'DA', 'DC', 'DG', 'DT', 'DU', 'ADE', 'CYT', 'GUA', 'THY', 'URA'
]);

const WATERS = new Set(['HOH', 'WAT', 'DOD', 'H2O', 'SOL', 'TIP3', 'TIP4']);

const METALS = new Set([
  'FE', 'ZN', 'MG', 'CA', 'MN', 'CU', 'CO', 'NI', 'NA', 'K', 'CL', 'MO', 'W', 'CD', 'HG'
]);

const BACKBONE_ATOMS = new Set(['N', 'CA', 'C', 'O', 'OXT', 'P', "O5'", "C5'", "C4'", "C3'", "O3'"]);

export function isWaterAtom(atom: AtomLike): boolean {
  const resn = (atom.resn ?? '').trim().toUpperCase();
  return WATERS.has(resn);
}

export function isProteinAtom(atom: AtomLike): boolean {
  const resn = (atom.resn ?? '').trim().toUpperCase();
  return !atom.hetflag && AMINO_ACIDS.has(resn);
}

export function isNucleicAtom(atom: AtomLike): boolean {
  const resn = (atom.resn ?? '').trim().toUpperCase();
  return NUCLEIC_ACIDS.has(resn);
}

export function isMetalAtom(atom: AtomLike): boolean {
  const elem = (atom.elem ?? '').trim().toUpperCase();
  return METALS.has(elem);
}

export function isOrganicLigandAtom(atom: AtomLike): boolean {
  return Boolean(atom.hetflag) && !isWaterAtom(atom) && !isMetalAtom(atom);
}

type Token =
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'op'; value: 'and' | 'or' | 'not' | 'byres' }
  | { kind: 'term'; value: string };

function tokenizeSelection(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }
    if (ch === '&') {
      tokens.push({ kind: 'op', value: 'and' });
      i++;
      continue;
    }
    if (ch === '|') {
      tokens.push({ kind: 'op', value: 'or' });
      i++;
      continue;
    }
    if (ch === '!') {
      tokens.push({ kind: 'op', value: 'not' });
      i++;
      continue;
    }

    let j = i;
    while (j < s.length && !/[\s()&|!]/.test(s[j])) {
      j++;
    }
    const word = s.slice(i, j);
    const lower = word.toLowerCase();
    if (lower === 'and' || lower === 'or' || lower === 'not' || lower === 'byres') {
      tokens.push({ kind: 'op', value: lower });
    } else {
      tokens.push({ kind: 'term', value: word });
    }
    i = j;
  }

  return tokens;
}

type AstNode =
  | { kind: 'all' }
  | { kind: 'none' }
  | { kind: 'keyword'; value: string }
  | { kind: 'kv'; field: string; values: string[] }
  | { kind: 'not'; child: AstNode }
  | { kind: 'byres'; child: AstNode }
  | { kind: 'binary'; op: 'and' | 'or'; left: AstNode; right: AstNode };

const VALID_KEYWORDS = new Set([
  'protein', 'polymer', 'nucleic', 'water', 'waters', 'solvent',
  'hetatm', 'het', 'ligand', 'organic', 'metals', 'metal', 'inorganic',
  'backbone', 'bb', 'sidechain', 'sc', 'ca', 'hydrophobic', 'polar', 'charged'
]);

const FIELD_ALIASES: Record<string, string> = {
  chain: 'chain',
  'c.': 'chain',
  resi: 'resi',
  'i.': 'resi',
  resn: 'resn',
  'r.': 'resn',
  name: 'name',
  'n.': 'name',
  elem: 'elem',
  'e.': 'elem',
  ss: 'ss',
  index: 'index',
  id: 'index'
};

function parseSelectionAst(
  expr: string,
  namedSelections: ReadonlyMap<string, string>,
  depth = 0
): AstNode {
  if (depth > 8) {
    throw new Error('Selection recursion depth exceeded (check circular named selections)');
  }
  const trimmed = expr.trim();
  if (!trimmed || trimmed === '*' || trimmed.toLowerCase() === 'all') {
    return { kind: 'all' };
  }
  if (trimmed.toLowerCase() === 'none') {
    return { kind: 'none' };
  }

  const tokens = tokenizeSelection(trimmed);
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    return tokens[pos++];
  }

  function parseOr(): AstNode {
    let left = parseAnd();
    while (true) {
      const t = peek();
      if (t?.kind === 'op' && t.value === 'or') {
        consume();
        const right = parseAnd();
        left = { kind: 'binary', op: 'or', left, right };
      } else {
        break;
      }
    }
    return left;
  }

  function parseAnd(): AstNode {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t?.kind === 'op' && t.value === 'and') {
        consume();
        const right = parseUnary();
        left = { kind: 'binary', op: 'and', left, right };
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): AstNode {
    const t = peek();
    if (t?.kind === 'op' && t.value === 'not') {
      consume();
      return { kind: 'not', child: parseUnary() };
    }
    if (t?.kind === 'op' && t.value === 'byres') {
      consume();
      return { kind: 'byres', child: parseUnary() };
    }
    return parsePrimary();
  }

  function parsePrimary(): AstNode {
    const t = peek();
    if (!t) {
      throw new Error('Unexpected end of selection expression');
    }
    if (t.kind === 'lparen') {
      consume();
      const inner = parseOr();
      const closing = peek();
      if (closing?.kind !== 'rparen') {
        throw new Error('Missing closing parenthesis in selection');
      }
      consume();
      return inner;
    }
    if (t.kind !== 'term') {
      const tokDesc = t.kind === 'op' ? t.value : ')';
      throw new Error(`Unexpected token "${tokDesc}" in selection`);
    }

    consume();
    const raw = t.value;
    const lower = raw.toLowerCase();

    if (lower === 'all' || raw === '*') return { kind: 'all' };
    if (lower === 'none') return { kind: 'none' };

    const canonicalField = FIELD_ALIASES[lower];
    if (canonicalField) {
      const valToken = peek();
      if (!valToken || valToken.kind !== 'term') {
        throw new Error(`Expected value after "${raw}"`);
      }
      consume();
      const values = valToken.value
        .split(/[+,]/)
        .map((v) => v.trim())
        .filter(Boolean);
      return { kind: 'kv', field: canonicalField, values };
    }

    const namedExpr = namedSelections.get(lower) ?? namedSelections.get(raw);
    if (namedExpr) {
      return parseSelectionAst(namedExpr, namedSelections, depth + 1);
    }

    if (!VALID_KEYWORDS.has(lower)) {
      throw new Error(`Unknown selection keyword "${raw}"`);
    }

    return { kind: 'keyword', value: lower };
  }

  const ast = parseOr();
  if (pos < tokens.length) {
    const trailing = tokens[pos];
    const desc =
      trailing.kind === 'term' || trailing.kind === 'op' ? trailing.value : trailing.kind;
    throw new Error(`Unexpected trailing selection token near "${desc}"`);
  }
  return ast;
}

function matchNumericRangeList(num: number | undefined, specs: string[]): boolean {
  if (num === undefined || Number.isNaN(num)) return false;
  for (const spec of specs) {
    if (spec.includes('-')) {
      const [aStr, bStr] = spec.split('-');
      const a = Number(aStr);
      const b = Number(bStr);
      if (!Number.isNaN(a) && !Number.isNaN(b) && num >= Math.min(a, b) && num <= Math.max(a, b)) {
        return true;
      }
    } else {
      const exact = Number(spec);
      if (!Number.isNaN(exact) && num === exact) {
        return true;
      }
    }
  }
  return false;
}

function evalNode(node: AstNode, atom: AtomLike, allAtoms?: AtomLike[]): boolean {
  switch (node.kind) {
    case 'all':
      return true;
    case 'none':
      return false;
    case 'not':
      return !evalNode(node.child, atom, allAtoms);
    case 'binary':
      return node.op === 'and'
        ? evalNode(node.left, atom, allAtoms) && evalNode(node.right, atom, allAtoms)
        : evalNode(node.left, atom, allAtoms) || evalNode(node.right, atom, allAtoms);
    case 'byres': {
      if (!allAtoms || allAtoms.length === 0) {
        return evalNode(node.child, atom, allAtoms);
      }
      const chain = (atom.chain ?? '').trim();
      const resi = atom.resi;
      return allAtoms.some(
        (candidate) =>
          (candidate.chain ?? '').trim() === chain &&
          candidate.resi === resi &&
          evalNode(node.child, candidate, allAtoms)
      );
    }
    case 'keyword': {
      switch (node.value) {
        case 'protein':
        case 'polymer':
          return isProteinAtom(atom);
        case 'nucleic':
          return isNucleicAtom(atom);
        case 'water':
        case 'waters':
        case 'solvent':
          return isWaterAtom(atom);
        case 'hetatm':
        case 'het':
          return Boolean(atom.hetflag);
        case 'ligand':
        case 'organic':
          return isOrganicLigandAtom(atom);
        case 'metals':
        case 'metal':
        case 'inorganic':
          return isMetalAtom(atom);
        case 'backbone':
        case 'bb':
          return BACKBONE_ATOMS.has((atom.atom ?? '').trim().toUpperCase());
        case 'sidechain':
        case 'sc':
          return isProteinAtom(atom) && !BACKBONE_ATOMS.has((atom.atom ?? '').trim().toUpperCase());
        case 'ca':
          return (atom.atom ?? '').trim().toUpperCase() === 'CA';
        case 'hydrophobic':
          return ['ALA', 'VAL', 'ILE', 'LEU', 'MET', 'PHE', 'TRP', 'PRO'].includes(
            (atom.resn ?? '').trim().toUpperCase()
          );
        case 'polar':
          return ['SER', 'THR', 'ASN', 'GLN', 'TYR', 'CYS'].includes(
            (atom.resn ?? '').trim().toUpperCase()
          );
        case 'charged':
          return ['ARG', 'LYS', 'HIS', 'ASP', 'GLU'].includes(
            (atom.resn ?? '').trim().toUpperCase()
          );
        default:
          throw new Error(`Unknown selection keyword "${node.value}"`);
      }
    }
    case 'kv': {
      const upperVals = node.values.map((v) => v.toUpperCase());
      switch (node.field) {
        case 'chain':
          return upperVals.includes((atom.chain ?? '').trim().toUpperCase());
        case 'resn':
          return upperVals.includes((atom.resn ?? '').trim().toUpperCase());
        case 'name':
          return upperVals.includes((atom.atom ?? '').trim().toUpperCase());
        case 'elem':
          return upperVals.includes((atom.elem ?? '').trim().toUpperCase());
        case 'ss': {
          const ss = (atom.ss ?? 'c').trim().toLowerCase();
          return node.values.some((v) => v.toLowerCase() === ss);
        }
        case 'resi':
          return matchNumericRangeList(atom.resi, node.values);
        case 'index':
          return matchNumericRangeList(atom.serial, node.values);
        default:
          return false;
      }
    }
  }
}

export function compileSelectionPredicate(
  expr: string,
  namedSelections: ReadonlyMap<string, string> = new Map(),
  allAtoms?: AtomLike[]
): (atom: AtomLike) => boolean {
  const ast = parseSelectionAst(expr, namedSelections);
  if (ast.kind === 'all') return () => true;
  if (ast.kind === 'none') return () => false;

  if (allAtoms && containsByres(ast)) {
    const matchedResidues = new Set<string>();
    for (const a of allAtoms) {
      if (evalNode(ast, a, allAtoms)) {
        matchedResidues.add(`${(a.chain ?? '').trim()}:${a.resi ?? ''}`);
      }
    }
    return (atom: AtomLike) => matchedResidues.has(`${(atom.chain ?? '').trim()}:${atom.resi ?? ''}`);
  }

  return (atom: AtomLike) => evalNode(ast, atom, allAtoms);
}

function containsByres(node: AstNode): boolean {
  switch (node.kind) {
    case 'byres':
      return true;
    case 'not':
      return containsByres(node.child);
    case 'binary':
      return containsByres(node.left) || containsByres(node.right);
    default:
      return false;
  }
}

export function filterAtoms<T extends AtomLike>(
  atoms: T[],
  expr: string,
  namedSelections: ReadonlyMap<string, string> = new Map()
): T[] {
  const pred = compileSelectionPredicate(expr, namedSelections, atoms);
  return atoms.filter(pred);
}
