import { ASTNode, RollNode, KeepDropModifier, LiteralNode, MathNode } from './ast.js';

/**
 * A basic recursive descent parser for Dice Notation (e.g. 2d20kh1 + 5).
 * Supports +, -, *, /, dX, khX, klX, dhX, dlX.
 */
export class DiceParser {
  static parse(expression: string): ASTNode {
    // Remove whitespace
    const expr = expression.replace(/\s+/g, '').toLowerCase();
    return this.parseExpression(expr);
  }

  private static parseExpression(expr: string): ASTNode {
    // Check for + or -
    // We search from right to left to ensure left-associativity
    let depth = 0;
    for (let i = expr.length - 1; i >= 0; i--) {
      const char = expr[i];
      if (char === ')') depth++;
      else if (char === '(') depth--;
      else if (depth === 0 && (char === '+' || char === '-')) {
        return {
          type: 'Math',
          operator: char,
          left: this.parseExpression(expr.slice(0, i)),
          right: this.parseExpression(expr.slice(i + 1))
        };
      }
    }

    // Check for * or /
    depth = 0;
    for (let i = expr.length - 1; i >= 0; i--) {
      const char = expr[i];
      if (char === ')') depth++;
      else if (char === '(') depth--;
      else if (depth === 0 && (char === '*' || char === '/')) {
        return {
          type: 'Math',
          operator: char,
          left: this.parseExpression(expr.slice(0, i)),
          right: this.parseExpression(expr.slice(i + 1))
        };
      }
    }

    // Check for parentheses
    if (expr.startsWith('(') && expr.endsWith(')')) {
      return this.parseExpression(expr.slice(1, -1));
    }

    // Check for Roll (e.g. 2d20kh1)
    // Matches: [count]d[faces][modifiers...]
    const rollRegex = /^(\d*)d(\d+)([k|d][h|l]\d+)*$/;
    const rollMatch = expr.match(rollRegex);
    if (rollMatch) {
      const count = rollMatch[1] ? parseInt(rollMatch[1], 10) : 1;
      const faces = parseInt(rollMatch[2], 10);
      
      const modifiers: KeepDropModifier[] = [];
      const modRegex = /([k|d])([h|l])(\d+)/g;
      let modMatch;
      while ((modMatch = modRegex.exec(expr)) !== null) {
        modifiers.push({
          type: 'KeepDrop',
          action: modMatch[1] === 'k' ? 'Keep' : 'Drop',
          target: modMatch[2] === 'h' ? 'Highest' : 'Lowest',
          amount: parseInt(modMatch[3], 10)
        });
      }

      return { type: 'Roll', count, faces, modifiers };
    }

    // Check for literal
    const num = parseFloat(expr);
    if (!isNaN(num)) {
      return { type: 'Literal', value: num };
    }

    throw new Error(`Invalid dice expression: ${expr}`);
  }
}
