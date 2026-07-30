export type EntityType = 'Actor' | 'Item' | 'Scene' | 'ActiveEffect';

export interface BaseEntity {
  id: string;
  type: EntityType;
  name: string;
  createdAt: number;
  updatedAt: number;
}
