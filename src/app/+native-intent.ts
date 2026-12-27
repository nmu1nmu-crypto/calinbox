/** Things shared from other apps arrive here first. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try { if (new URL(path, 'calinbox://app').hostname === 'expo-sharing') return '/share'; return path; } catch { return '/'; }
}
