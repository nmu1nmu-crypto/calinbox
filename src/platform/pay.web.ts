export interface Offer { id: string; name: string; price: string; per: string; trial: string }
export const offers = async (): Promise<Offer[]> => [];
export const buy = async (_o: Offer) => false;
export const restore = async () => false;
