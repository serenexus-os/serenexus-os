import { describe, it, expect } from 'vitest';
import { DiceParser } from './parser.js';
import { DiceEvaluator } from './evaluator.js';
import { RNG } from '@serenexus/core-rng';

/**
 * A DiceEvaluator only ever calls nextDie, so the mock only implements that.
 * State lives in a closure rather than on the object: the previous mock kept
 * `seq`/`idx` as own properties and referenced itself, which collided with
 * RNG's own private `seq` field.
 */
function mockRng(values: readonly number[]): RNG {
  let idx = 0;
  return {
    nextDie: (): number => values[idx++] ?? 1,
  } as unknown as RNG;
}


describe('DiceEngine (Parser & Evaluator)', () => {
  describe('Parser', () => {
    it('should parse simple rolls', () => {
      const ast = DiceParser.parse('2d20');
      expect(ast).toEqual({
        type: 'Roll',
        count: 2,
        faces: 20,
        modifiers: []
      });
    });

    it('should parse keep/drop modifiers', () => {
      const ast = DiceParser.parse('4d6kh3');
      expect(ast).toEqual({
        type: 'Roll',
        count: 4,
        faces: 6,
        modifiers: [
          { type: 'KeepDrop', action: 'Keep', target: 'Highest', amount: 3 }
        ]
      });
    });

    it('should parse complex math expressions', () => {
      const ast = DiceParser.parse('2d20kh1 + 5 - 1d4');
      
      expect(ast.type).toBe('Math');
      if (ast.type === 'Math') {
        expect(ast.operator).toBe('-');
        expect(ast.right).toEqual({ type: 'Roll', count: 1, faces: 4, modifiers: [] });
        
        expect(ast.left.type).toBe('Math');
        if (ast.left.type === 'Math') {
          expect(ast.left.operator).toBe('+');
          expect(ast.left.right).toEqual({ type: 'Literal', value: 5 });
          expect(ast.left.left).toMatchObject({ type: 'Roll', count: 2, faces: 20 });
        }
      }
    });

    it('should parse parenthesis', () => {
      const ast = DiceParser.parse('2 * (1d4 + 2)');
      expect(ast.type).toBe('Math');
      if (ast.type === 'Math') {
        expect(ast.operator).toBe('*');
        expect(ast.left).toEqual({ type: 'Literal', value: 2 });
        expect(ast.right.type).toBe('Math');
      }
    });
  });

  describe('Evaluator', () => {
    it('should evaluate deterministically using RNG', () => {
      const seed = 'dice-seed-1';
      const ast = DiceParser.parse('2d20kh1 + 5');
      
      const rng1 = new RNG(seed, 1, 'test');
      const eval1 = new DiceEvaluator(rng1).evaluate(ast);

      const rng2 = new RNG(seed, 1, 'test');
      const eval2 = new DiceEvaluator(rng2).evaluate(ast);

      expect(eval1.total).toBe(eval2.total);
      expect(eval1.faces).toEqual(eval2.faces);
    });

    it('should keep the highest correctly', () => {
      // Mock RNG that returns predictable sequence (3, 1, 6, 4)
      const mockRNG = mockRng([3, 1, 6, 4]);

      const ast = DiceParser.parse('4d6kh3');
      const evaluator = new DiceEvaluator(mockRNG);
      const result = evaluator.evaluate(ast);

      // Kept: 6, 4, 3 (dropped 1)
      expect(result.total).toBe(13);
      const dropped = result.faces.find(f => !f.kept);
      expect(dropped?.result).toBe(1);
    });

    it('should drop the lowest correctly', () => {
      // Sequence (3, 1, 6, 4)
      const mockRNG = mockRng([3, 1, 6, 4]);

      const ast = DiceParser.parse('4d6dl1'); // Drop lowest 1
      const evaluator = new DiceEvaluator(mockRNG);
      const result = evaluator.evaluate(ast);

      // Dropped 1, kept 6, 4, 3
      expect(result.total).toBe(13);
      const dropped = result.faces.find(f => !f.kept);
      expect(dropped?.result).toBe(1);
    });
  });
});
