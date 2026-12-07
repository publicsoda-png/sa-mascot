export type RefuseReason =
  | 'not_hungry' | 'already_fresh' | 'too_hungry_to_sleep' | 'too_dirty_to_sleep' | 'too_upset_to_sleep'
  | 'sleeping' | 'egg' | 'gone' | 'too_tired' | 'not_sick' | 'no_coins' | 'already_chill' | 'already_bought' | 'order';

export type CoreEvent =
  | { type: 'hatched'; at: number }
  | { type: 'egg_tap'; at: number; taps: number }
  | { type: 'fed'; at: number; food: string }
  | { type: 'cleaned'; at: number }
  | { type: 'swept'; at: number }
  | { type: 'slept'; at: number; auto?: boolean }
  | { type: 'woke'; at: number; byUser?: boolean }
  | { type: 'sick'; at: number }
  | { type: 'cured'; at: number }
  | { type: 'poked'; at: number; variant: 'love' | 'lookup' }
  | { type: 'angry'; at: number }
  | { type: 'played'; at: number; game: string; score: number; coins: number }
  | { type: 'leveled'; at: number; bond: number }
  | { type: 'sticker_unlocked'; at: number; id: string; source: 'bond' | 'level' | 'order' | 'drop' | 'gift' }
  | { type: 'bought'; at: number; stop: string; cost: number }
  | { type: 'chill'; at: number; until: number }
  | { type: 'scrap'; at: number }
  | { type: 'died'; at: number }
  | { type: 'ran_away'; at: number }
  | { type: 'revived'; at: number }
  | { type: 'neglected_hours'; at: number; hours: number }
  | { type: 'milestone'; at: number; id: string }
  | { type: 'refused'; at: number; reason: RefuseReason };

export type CoreEventType = CoreEvent['type'];
