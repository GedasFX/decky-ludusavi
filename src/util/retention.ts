// Tells whether lowering the limits costs a game backups. Being at a limit is fine: the oldest one always makes room for a new one.
export const exceedsRetention = (backups: LudusaviBackupItem[], { full, differential }: LudusaviRetention) => {
  const fullBackups: { locked: boolean; differentials: number }[] = [];
  for (const { name, locked } of backups) {
    const latest = fullBackups[fullBackups.length - 1];

    if (latest && /-diff(\.zip)?$/.test(name)) {
      latest.differentials++;
    } else {
      fullBackups.push({ locked, differentials: 0 });
    }
  }

  // Locked backups don't count towards the limit.
  const counted = fullBackups.filter((b) => !b.locked).length;

  return counted > full || fullBackups.some((b) => b.differentials > differential);
};
