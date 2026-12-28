export interface PhoneCalendar { id: string; name: string; account: string; canWrite: boolean }
export const hasCalendars = false;
export const allow = async () => false;
export const allowed = async () => false;
export const chooseCalendar = (_c: PhoneCalendar, _on: boolean) => {};
export const list = async (): Promise<PhoneCalendar[]> => [];
export const syncCalendar = async () => {};
export const readBusy = async () => {};
