export const keep = async (uri: string, _ext?: string) => uri;
export const drop = (_uri: string) => {};
export const saveText = async (name: string, text: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); return ''; };
export const saveBytes = async (_ext: string, _b: Uint8Array) => '';
export const wipe = () => {};
