export type ASTNode = RollNode | MathNode | LiteralNode;

export interface RollNode {
  type: 'Roll';
  count: number;
  faces: number;
  modifiers: RollModifier[];
}

export type RollModifier = KeepDropModifier;

export interface KeepDropModifier {
  type: 'KeepDrop';
  action: 'Keep' | 'Drop';
  target: 'Highest' | 'Lowest';
  amount: number;
}

export interface MathNode {
  type: 'Math';
  operator: '+' | '-' | '*' | '/';
  left: ASTNode;
  right: ASTNode;
}

export interface LiteralNode {
  type: 'Literal';
  value: number;
}
