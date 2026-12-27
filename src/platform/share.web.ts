export const shareText = async (message: string) => { try { if (navigator.share) { await navigator.share({ text: message }); return true; } await navigator.clipboard.writeText(message); return true; } catch { return false; } };
export const shareFile = async (_uri: string) => {};
