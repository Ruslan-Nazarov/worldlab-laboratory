/**
 * Безопасный парсер и интерпретатор математических и логических выражений.
 * Не использует eval, new Function или доступ к глобальным объектам JS.
 */

type TokenType =
  | 'number'
  | 'ident'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'question'
  | 'colon'
  | 'eof';

interface Token {
  type: TokenType;
  value: string;
}

export type ExprNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '-' | '!'; arg: ExprNode }
  | { kind: 'binary'; op: string; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: string; args: ExprNode[] }
  | { kind: 'ternary'; cond: ExprNode; thenExpr: ExprNode; elseExpr: ExprNode };

const SAFE_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  sqrt: (x) => (x < 0 ? Number.NaN : Math.sqrt(x)),
  abs: (x) => Math.abs(x),
  exp: (x) => Math.exp(x),
  log: (x) => (x <= 0 ? Number.NaN : Math.log(x)),
  pow: (a, b) => Math.pow(a, b),
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  clamp: (x, lo, hi) => Math.min(hi, Math.max(lo, x)),
};

const SAFE_CONSTANTS: Record<string, number> = {
  PI: Math.PI,
  E: Math.E,
  true: 1,
  false: 0,
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error(`Некорректное число около "${numStr}"`);
        numStr += input[i++];
      }
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        numStr += input[i++];
        if (i < input.length && (input[i] === '+' || input[i] === '-')) {
          numStr += input[i++];
        }
        while (i < input.length && /[0-9]/.test(input[i])) {
          numStr += input[i++];
        }
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) throw new Error(`Недопустимое число: ${numStr}`);
      tokens.push({ type: 'number', value: numStr });
      continue;
    }

    if (/[a-zA-Z_а-яА-ЯёЁ]/.test(ch)) {
      let ident = '';
      while (i < input.length && /[a-zA-Z0-9_а-яА-ЯёЁ]/.test(input[i])) {
        ident += input[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    const twoChar = input.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '&&', '||'].includes(twoChar)) {
      tokens.push({ type: 'op', value: twoChar });
      i += 2;
      continue;
    }

    if (['+', '-', '*', '/', '^', '%', '<', '>', '!'].includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (ch === '?') {
      tokens.push({ type: 'question', value: '?' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon', value: ':' });
      i++;
      continue;
    }

    throw new Error(`Недопустимый символ в формуле: "${ch}"`);
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

class Parser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  public parse(): ExprNode {
    const node = this.parseTernary();
    if (this.peek().type !== 'eof') {
      throw new Error(`Неожиданный токен "${this.peek().value}"`);
    }
    return node;
  }

  private parseTernary(): ExprNode {
    const cond = this.parseOr();
    if (this.peek().type === 'question') {
      this.consume();
      const thenExpr = this.parseTernary();
      if (this.peek().type !== 'colon') {
        throw new Error('Ожидался символ ":" в тернарном выражении.');
      }
      this.consume();
      const elseExpr = this.parseTernary();
      return { kind: 'ternary', cond, thenExpr, elseExpr };
    }
    return cond;
  }

  private parseOr(): ExprNode {
    let left = this.parseAnd();
    while (this.peek().type === 'op' && this.peek().value === '||') {
      const op = this.consume().value;
      const right = this.parseAnd();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAnd(): ExprNode {
    let left = this.parseEquality();
    while (this.peek().type === 'op' && this.peek().value === '&&') {
      const op = this.consume().value;
      const right = this.parseEquality();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseEquality(): ExprNode {
    let left = this.parseComparison();
    while (this.peek().type === 'op' && (this.peek().value === '==' || this.peek().value === '!=')) {
      const op = this.consume().value;
      const right = this.parseComparison();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseComparison(): ExprNode {
    let left = this.parseAdditive();
    while (
      this.peek().type === 'op' &&
      ['<', '<=', '>', '>='].includes(this.peek().value)
    ) {
      const op = this.consume().value;
      const right = this.parseAdditive();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAdditive(): ExprNode {
    let left = this.parseMultiplicative();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMultiplicative(): ExprNode {
    let left = this.parseUnary();
    while (this.peek().type === 'op' && ['*', '/', '%'].includes(this.peek().value)) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parsePower(): ExprNode {
    const left = this.parsePrimary();
    if (this.peek().value !== '^') return left;
    this.consume();
    return { kind: 'binary', op: '^', left, right: this.parseUnary() };
  }

  private parseUnary(): ExprNode {
    if (this.peek().type === 'op' && (this.peek().value === '-' || this.peek().value === '!')) {
      const op = this.consume().value as '-' | '!';
      return { kind: 'unary', op, arg: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePrimary(): ExprNode {
    const tok = this.peek();
    if (tok.type === 'number') {
      this.consume();
      return { kind: 'num', value: Number(tok.value) };
    }

    if (tok.type === 'ident') {
      this.consume();
      if (this.peek().type === 'lparen') {
        this.consume();
        const args: ExprNode[] = [];
        if (this.peek().type !== 'rparen') {
          args.push(this.parseTernary());
          while (this.peek().type === 'comma') {
            this.consume();
            args.push(this.parseTernary());
          }
        }
        if (this.peek().type !== 'rparen') {
          throw new Error(`Ожидалась ")" после аргументов функции ${tok.value}`);
        }
        this.consume();
        if (!Object.prototype.hasOwnProperty.call(SAFE_FUNCTIONS, tok.value)) {
          throw new Error(`Запрещённая или неизвестная функция: ${tok.value}`);
        }
        return { kind: 'call', fn: tok.value, args };
      }
      return { kind: 'var', name: tok.value };
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseTernary();
      if (this.peek().type !== 'rparen') {
        throw new Error('Незакрытая скобка "("');
      }
      this.consume();
      return inner;
    }

    throw new Error(`Неожиданный элемент выражения: "${tok.value || 'конец строки'}"`);
  }
}

export function compileExpression(source: string): ExprNode {
  if (source.trim().length === 0) {
    throw new Error('Формула не может быть пустой.');
  }
  const tokens = tokenize(source);
  return new Parser(tokens).parse();
}

export function evaluateAst(node: ExprNode, vars: Record<string, number>): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var':
      if (Object.prototype.hasOwnProperty.call(vars, node.name)) {
        return vars[node.name];
      }
      if (Object.prototype.hasOwnProperty.call(SAFE_CONSTANTS, node.name)) {
        return SAFE_CONSTANTS[node.name];
      }
      throw new Error(`Неизвестная переменная: "${node.name}"`);
    case 'unary': {
      const val = evaluateAst(node.arg, vars);
      return node.op === '-' ? -val : val === 0 ? 1 : 0;
    }
    case 'binary': {
      const l = evaluateAst(node.left, vars);
      const r = evaluateAst(node.right, vars);
      switch (node.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': return r === 0 ? Number.NaN : l / r;
        case '%': return r === 0 ? Number.NaN : l % r;
        case '^': return Math.pow(l, r);
        case '<': return l < r ? 1 : 0;
        case '<=': return l <= r ? 1 : 0;
        case '>': return l > r ? 1 : 0;
        case '>=': return l >= r ? 1 : 0;
        case '==': return Math.abs(l - r) < 1e-12 ? 1 : 0;
        case '!=': return Math.abs(l - r) >= 1e-12 ? 1 : 0;
        case '&&': return l !== 0 && r !== 0 ? 1 : 0;
        case '||': return l !== 0 || r !== 0 ? 1 : 0;
        default: throw new Error(`Неизвестный оператор ${node.op}`);
      }
    }
    case 'call': {
      const fn = SAFE_FUNCTIONS[node.fn];
      const args = node.args.map((a) => evaluateAst(a, vars));
      return fn(...args);
    }
    case 'ternary': {
      const c = evaluateAst(node.cond, vars);
      return c !== 0 ? evaluateAst(node.thenExpr, vars) : evaluateAst(node.elseExpr, vars);
    }
  }
}

export function evaluateExpression(source: string, vars: Record<string, number>): number {
  const ast = compileExpression(source);
  return evaluateAst(ast, vars);
}

export function validateExpressionSyntax(
  source: string,
  allowedVars: string[]
): { valid: boolean; error?: string; referencedVars: string[] } {
  try {
    const ast = compileExpression(source);
    const referenced = new Set<string>();
    const collect = (n: ExprNode): void => {
      if (n.kind === 'var') {
        if (!Object.prototype.hasOwnProperty.call(SAFE_CONSTANTS, n.name)) {
          referenced.add(n.name);
        }
      } else if (n.kind === 'unary') {
        collect(n.arg);
      } else if (n.kind === 'binary') {
        collect(n.left);
        collect(n.right);
      } else if (n.kind === 'call') {
        n.args.forEach(collect);
      } else if (n.kind === 'ternary') {
        collect(n.cond);
        collect(n.thenExpr);
        collect(n.elseExpr);
      }
    };
    collect(ast);
    const unknown = [...referenced].filter((v) => !allowedVars.includes(v));
    if (unknown.length > 0) {
      return {
        valid: false,
        error: `Неизвестные переменные: ${unknown.join(', ')}. Доступны: ${allowedVars.join(', ')}.`,
        referencedVars: [...referenced],
      };
    }
    return { valid: true, referencedVars: [...referenced] };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      referencedVars: [],
    };
  }
}
