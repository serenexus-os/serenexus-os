import type { RNG } from '@serenexus/core-rng';
import type { ASTNode, RollNode } from './ast.js';

export interface RollResult {
  total: number;
  faces: Array<{ rollId: string; faces: number; result: number; kept: boolean }>;
}

export class DiceEvaluator {
  private rng: RNG;
  private rollCounter: number = 0;
  private facesLog: RollResult['faces'] = [];

  constructor(rng: RNG) {
    this.rng = rng;
  }

  evaluate(node: ASTNode): RollResult {
    this.rollCounter = 0;
    this.facesLog = [];
    const total = this.visit(node);
    return { total, faces: this.facesLog };
  }

  private visit(node: ASTNode): number {
    switch (node.type) {
      case 'Literal':
        return node.value;

      case 'Math': {
        const left = this.visit(node.left);
        const right = this.visit(node.right);
        switch (node.operator) {
          case '+': return left + right;
          case '-': return left - right;
          case '*': return left * right;
          case '/': return Math.floor(left / right); // Integer division
        }
      }

      case 'Roll': {
        return this.evaluateRoll(node);
      }
    }
  }

  private evaluateRoll(node: RollNode): number {
    const rolls = [];
    for (let i = 0; i < node.count; i++) {
      this.rollCounter++;
      const rollId = `die-${this.rollCounter}`;
      const result = this.rng.nextDie(node.faces);
      
      const faceObj = { rollId, faces: node.faces, result, kept: true };
      this.facesLog.push(faceObj);
      rolls.push(faceObj);
    }

    // Apply modifiers (keep/drop)
    for (const mod of node.modifiers) {
      if (mod.type === 'KeepDrop') {
        const activeRolls = rolls.filter(r => r.kept);
        // Sort ascending
        const sorted = [...activeRolls].sort((a, b) => a.result - b.result);
        
        let toDrop: any[] = [];
        if (mod.action === 'Keep') {
          const keepCount = mod.amount;
          if (mod.target === 'Highest') {
            toDrop = sorted.slice(0, Math.max(0, sorted.length - keepCount));
          } else {
            toDrop = sorted.slice(keepCount);
          }
        } else if (mod.action === 'Drop') {
          const dropCount = mod.amount;
          if (mod.target === 'Highest') {
            toDrop = sorted.slice(Math.max(0, sorted.length - dropCount));
          } else {
            toDrop = sorted.slice(0, dropCount);
          }
        }

        for (const dropTarget of toDrop) {
          dropTarget.kept = false;
        }
      }
    }

    return rolls.filter(r => r.kept).reduce((sum, r) => sum + r.result, 0);
  }
}
