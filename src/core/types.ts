export type ID = string;
/** A person id, or 'all' for the whole family, 'car' for a carpool, '' for nobody yet. */
export type Who = ID | 'all' | 'car' | '';

export type Hair = 'short' | 'long' | 'spiky' | 'buns' | 'bob' | 'curly';
/** Another pet, such as a rabbit, is drawn as a paw print. */
export type Pet = 'dog' | 'cat' | 'other';
export type IconName =
  | 'ball' | 'swim' | 'cake' | 'music' | 'bus' | 'school' | 'run' | 'eat' | 'tooth'
  | 'dance' | 'work' | 'bed' | 'bag' | 'cat' | 'paw' | 'book' | 'star';

/** Every row that is shared with the family carries these, so any table can be synced the same way. */
export interface Row { id: ID; updatedAt: string; deleted?: boolean }

export interface Person extends Row {
  /** First name or nickname only. Surnames and dates of birth are never asked for. */
  name: string;
  /** What the family calls them: Mum, Dad, Grandma. Empty for children and pets. */
  label: string;
  /** Someone has to take a child or a pet to their plans. Only children have chores. Adults can be invited, and so can children of 13 or over. */
  kind: 'adult' | 'child' | 'pet';
  pet?: Pet;
  color: string;
  hair: Hair;
  /** Skin tone, or the colour of a pet's fur. */
  skin: string;
  /** Local file on this phone, or a private storage path once shared. */
  photo?: string;
  userId?: string | null;
  goal?: string;
  goalStars?: number;
  starsSpent?: number;
  order: number;
}

export type Repeat = 'none' | 'weekly' | 'term' | 'fortnight' | 'quarter';
export interface Need { t: string; on: boolean }
export interface Override {
  skip?: boolean;
  who?: Who; back?: Who;
  kid?: Who; also?: ID[];
  title?: string; start?: string; end?: string; place?: string; date?: string;
  done?: string[];
}
export interface CalEvent extends Row {
  title: string;
  date: string;          // YYYY-MM-DD, family's local time
  endDate?: string;      // last day, for things that run over several days
  start: string;         // HH:MM, or '' for all day
  end: string;
  place: string;
  kid: Who;              // whose event it is
  also?: ID[];           // anyone else it is for, see who.ts
  who: Who;              // who takes them
  back: Who;             // who brings them back
  icon: IconName;
  needs: Need[];
  repeat: Repeat;
  until?: string;
  /** Changes to a single date of a repeating event, keyed by the original date. */
  overrides?: Record<string, Override>;
  /** School closed: term-time repeats skip these days. */
  closed?: boolean;
  src?: string;
}
/** One appearance of an event on one day. */
export interface Occ extends CalEvent { key: string; day: string }

export interface Message extends Row { eventId: ID; day: string; personId: ID; t: string; at: string }
export interface ShopItem extends Row { t: string; aisle: string; personId: ID; on: boolean; at: string }
export interface Meal extends Row { date: string; t: string; need: string[]; added?: boolean }
export interface Chore extends Row { personId: ID; t: string; icon: IconName; order: number }
export interface ChoreDone extends Row { choreId: ID; personId: ID; date: string }
export interface Activity extends Row { personId: ID; t: string; d: string; at: string }

/** "Can you take them?" One question to one grown-up about one way of one lift. */
export interface Ask extends Row { eventId: ID; day: string; leg: 'who' | 'back'; from: ID; to: ID; state: 'open' | 'yes' | 'no'; at: string }

/** A private message between two grown-ups. Kept apart from the shared tables, so it is never sent to anyone else. */
export interface Private { id: ID; /** The other person's account, or their id in the sample family. */ other: string; mine: boolean; t: string; at: string; sent: boolean; failed?: boolean; /** When its sender deleted it. It goes from the server once undo is no longer offered. */ del?: string }

export interface Tables {
  people: Person; events: CalEvent; messages: Message; shopping: ShopItem;
  meals: Meal; chores: Chore; chore_done: ChoreDone; activity: Activity; asks: Ask;
}
export type TableName = keyof Tables;
export const TABLES: TableName[] = ['people', 'events', 'messages', 'shopping', 'meals', 'chores', 'chore_done', 'activity', 'asks'];

/** What the reader found in one message. */
export interface Draft {
  title: string; date: string; endDate?: string; start: string; end: string; allDay: boolean;
  place: string; kid: Who; also?: ID[]; who: Who; icon: IconName; needs: Need[]; repeat: Repeat;
  /** The message says something is off. */
  cancelled: boolean;
  /** Things a parent should look at, in plain words. */
  notes: string[];
}
/** Something waiting to be checked. Stays on the phone that received it and is never uploaded. */
export interface InboxItem extends Draft {
  id: ID; src: string; text: string; image?: string; at: string;
  reader: 'ai' | 'basic' | 'typed';
}
