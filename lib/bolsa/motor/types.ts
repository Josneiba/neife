export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number } // t = open time, UTC ms
export type Dir = 'long' | 'short';
export type Trend = 'bull' | 'bear' | 'range';
export interface Swing { kind: 'high' | 'low'; i: number; t: number; price: number; confirmedAt: number; label?: 'HH' | 'LH' | 'HL' | 'LL' | 'EQ' }
export interface StructureEvent { type: 'BOS' | 'CHoCH' | 'MSS'; dir: Dir; i: number; t: number; level: number; swingI: number }
export type PoolSource = 'swing' | 'equal' | 'day' | 'week' | 'session';
export interface Pool { id: string; side: 'buy' | 'sell'; price: number; source: PoolSource; label: string; createdAt: number }
export interface Sweep { dir: Dir; i: number; t: number; pool: Pool; extreme: number }
export interface Zone {
  id: string; kind: 'fvg' | 'ob'; dir: Dir; top: number; bottom: number; i: number; t: number; createdAt: number;
  mitigatedAt?: number; invalidatedAt?: number;
}
export type SignalState = 'confirmed' | 'triggered' | 'target' | 'stopped' | 'closed' | 'invalidated' | 'expired';
export interface Condition { name: string; met: boolean; mandatory: boolean; detail: string }
/** Immutable record written once, on the candle that confirms it. */
export interface Signal {
  readonly id: string; readonly dir: Dir; readonly i: number; readonly t: number;
  readonly entryType: 'market' | 'limit'; readonly entry: number; readonly stop: number;
  readonly targets: ReadonlyArray<{ price: number; r: number; fraction: number; source: string }>;
  readonly score: number; readonly conditions: ReadonlyArray<Condition>; readonly trigger: string; readonly invalidation: string;
}
export interface Setup { dir: Dir; status: 'forming' | 'awaiting'; trigger: string; startedAt: number; conditions: Condition[] }
export interface Exit { i: number; t: number; price: number; fraction: number; reason: 'target' | 'stop' | 'breakeven' | 'trail' }
export interface Trade {
  signal: Signal; state: SignalState; fillI?: number; fillT?: number; fillPrice?: number; stop: number; remaining: number;
  exits: Exit[]; nextTarget: number; closedI?: number; closedT?: number; note?: string;
  history: Array<{ t: number; state: SignalState; note: string }>;
}
