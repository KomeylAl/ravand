export const AVATAR_COLORS = ["#0f766e", "#0e7490", "#7c3aed", "#b45309", "#be123c", "#4d7c0f", "#1d4ed8"] as const;

export function pickAvatarColor(): string {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}