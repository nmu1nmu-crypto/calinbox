export const alertState = async (): Promise<'on' | 'ask' | 'off'> => 'on';
export const allowAlerts = async () => false;
export const planAlerts = async () => {};
export const pushToken = async () => '';
export const onOpenAlert = (_go: (url: string) => void) => () => {};
