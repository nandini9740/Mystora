export type PlayerLevel = {
  level: number;
  title: string;
  minXP: number;
  nextXP: number | null;
};

export const PLAYER_LEVELS: PlayerLevel[] = [
  {level: 1, title: 'Beginner', minXP: 0, nextXP: 100},
  {level: 2, title: 'Explorer', minXP: 100, nextXP: 250},
  {level: 3, title: 'Detective', minXP: 250, nextXP: 500},
  {level: 4, title: 'Mystery Master', minXP: 500, nextXP: 1000},
  {level: 5, title: 'Legend', minXP: 1000, nextXP: null},
];

export const ACHIEVEMENTS = [
  {
    id: 'first_step',
    name: 'First Step',
    description: 'Complete your first challenge.',
    icon: '🌟',
  },
  {
    id: 'curious_explorer',
    name: 'Curious Explorer',
    description: 'Complete 5 challenges.',
    icon: '🧭',
  },
  {
    id: 'xp_hunter',
    name: 'XP Hunter',
    description: 'Earn 100 XP.',
    icon: '✨',
  },
  {
    id: 'rising_star',
    name: 'Rising Star',
    description: 'Earn 250 XP.',
    icon: '⭐',
  },
  {
    id: 'mystery_master',
    name: 'Mystery Master',
    description: 'Complete all 5 mystery box challenge types.',
    icon: '🔮',
  },
  {
    id: 'daily_explorer',
    name: 'Daily Explorer',
    description: 'Maintain a 3-day login streak.',
    icon: '🌙',
  },
  {
    id: 'dedicated_player',
    name: 'Dedicated Player',
    description: 'Maintain a 7-day login streak.',
    icon: '🔥',
  },
  {
    id: 'treasure_collector',
    name: 'Treasure Collector',
    description: 'Complete the Treasure Hunt.',
    icon: '💛',
  },
] as const;

export type AchievementId = (typeof ACHIEVEMENTS)[number]['id'];

export type StreakHistoryItem = {
  date: string;
  streak: number;
  reward: number;
};

export type SavedStreakProgress = {
  streak: number;
  longestStreak: number;
  lastLoginDate: string;
  streakStartDate: string;
  streakBonusClaimedFor: string;
  streakReward: number;
  streakHistory: StreakHistoryItem[];
  rewardEarned: number;
};

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;

export const getLocalDateKey = (date = new Date()) => dateKey(date);

const shiftDateKey = (key: string, days: number) => {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return dateKey(date);
};

const isValidDateKey = (key: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(key) && shiftDateKey(key, 0) === key;

const positiveInteger = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;

export function recordDailyLogin(
  saved: Partial<SavedStreakProgress> | null,
  now = new Date(),
): SavedStreakProgress {
  const today = getLocalDateKey(now);
  const previousDate = shiftDateKey(today, -1);
  const alreadyLoggedInToday = saved?.lastLoginDate === today;
  const savedStreak = positiveInteger(saved?.streak);
  const continuesStreak = saved?.lastLoginDate === previousDate;
  const streak = alreadyLoggedInToday
    ? Math.max(1, savedStreak)
    : continuesStreak
      ? savedStreak + 1
      : 1;
  const savedStartDate = saved?.streakStartDate;
  const streakStartDate =
    (alreadyLoggedInToday || continuesStreak) &&
    typeof savedStartDate === 'string' &&
    isValidDateKey(savedStartDate)
      ? savedStartDate
      : shiftDateKey(today, -(streak - 1));
  let streakBonusClaimedFor =
    typeof saved?.streakBonusClaimedFor === 'string'
      ? saved.streakBonusClaimedFor
      : '';
  let rewardEarned = 0;

  if (!alreadyLoggedInToday) {
    if (saved !== null) {
      const dayInCycle = ((streak - 1) % 7) + 1;
      const dailyRewards = [0, 10, 20, 30, 40, 50, 75];
      rewardEarned = dayInCycle === 7 ? 0 : dailyRewards[dayInCycle];

      if (streak === 7 && streakBonusClaimedFor !== streakStartDate) {
        rewardEarned += 100;
        streakBonusClaimedFor = streakStartDate;
      } else if (streak > 7 && streakBonusClaimedFor !== streakStartDate) {
        streakBonusClaimedFor = streakStartDate;
      }
    }
  } else if (streak >= 7 && streakBonusClaimedFor !== streakStartDate) {
    streakBonusClaimedFor = streakStartDate;
  }

  const previousHistory = Array.isArray(saved?.streakHistory)
    ? saved.streakHistory
    : [];
  const streakHistory =
    rewardEarned > 0
      ? [
          ...previousHistory.filter(item => item.date !== today),
          {date: today, streak, reward: rewardEarned},
        ]
      : previousHistory;

  return {
    streak,
    longestStreak: Math.max(
      positiveInteger(saved?.longestStreak),
      alreadyLoggedInToday || continuesStreak ? savedStreak : 0,
      streak,
    ),
    lastLoginDate: today,
    streakStartDate,
    streakBonusClaimedFor,
    streakReward: alreadyLoggedInToday
      ? positiveInteger(saved?.streakReward)
      : rewardEarned,
    streakHistory,
    rewardEarned,
  };
}

export function getPlayerLevel(totalXP: number): PlayerLevel {
  const xp = positiveInteger(totalXP);
  return (
    [...PLAYER_LEVELS].reverse().find(level => xp >= level.minXP) ??
    PLAYER_LEVELS[0]
  );
}

export function getLevelUps(previousXP: number, nextXP: number) {
  const previous = positiveInteger(previousXP);
  const next = positiveInteger(nextXP);
  return PLAYER_LEVELS.filter(
    level => level.level > 1 && previous < level.minXP && next >= level.minXP,
  );
}

export function getEligibleAchievements(
  totalXP: number,
  completed: readonly string[],
  completedChallengeCount: number,
  streak: number,
): AchievementId[] {
  const coreChallenges = ['Purple', 'Red', 'Gold', 'Blue', 'Green'];
  const conditions: Record<AchievementId, boolean> = {
    first_step: completedChallengeCount >= 1,
    curious_explorer: completedChallengeCount >= 5,
    xp_hunter: totalXP >= 100,
    rising_star: totalXP >= 250,
    mystery_master: coreChallenges.every(challenge =>
      completed.includes(challenge),
    ),
    daily_explorer: streak >= 3,
    dedicated_player: streak >= 7,
    treasure_collector: completed.includes('Gold'),
  };

  return ACHIEVEMENTS.filter(achievement => conditions[achievement.id]).map(
    achievement => achievement.id,
  );
}

export function isReplayCompletion(
  activity: string,
  completed: readonly string[],
  dailyCompletedDate: string,
  today: string,
): boolean {
  if (activity === 'Daily') {
    return dailyCompletedDate === today;
  }
  return completed.includes(activity);
}
