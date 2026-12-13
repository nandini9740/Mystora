import {
  getEligibleAchievements,
  getLevelUps,
  getLocalDateKey,
  getPlayerLevel,
  isReplayCompletion,
  recordDailyLogin,
} from '../src/utils/playerProgress';

describe('daily login streak', () => {
  it('starts on the first login and does not increase again that day', () => {
    const today = new Date(2026, 0, 1, 12);
    const firstLogin = recordDailyLogin(null, today);
    const secondLogin = recordDailyLogin(firstLogin, today);

    expect(firstLogin.streak).toBe(1);
    expect(firstLogin.rewardEarned).toBe(0);
    expect(secondLogin.streak).toBe(1);
    expect(secondLogin.rewardEarned).toBe(0);
    expect(secondLogin.lastLoginDate).toBe(getLocalDateKey(today));
  });

  it('handles month and year boundaries and resets after a missed day', () => {
    const dec31 = recordDailyLogin(null, new Date(2025, 11, 31, 12));
    const jan1 = recordDailyLogin(dec31, new Date(2026, 0, 1, 12));
    const jan3 = recordDailyLogin(jan1, new Date(2026, 0, 3, 12));

    expect(jan1.streak).toBe(2);
    expect(jan3.streak).toBe(1);
    expect(jan3.longestStreak).toBe(2);
  });

  it('awards the seven-day bonus once per streak and again only after a reset', () => {
    let progress = recordDailyLogin(null, new Date(2026, 5, 1, 12));

    for (let day = 2; day <= 7; day += 1) {
      progress = recordDailyLogin(
        progress,
        new Date(2026, 5, day, 12),
      );
    }
    expect(progress.streak).toBe(7);
    expect(progress.streakReward).toBe(100);

    progress = recordDailyLogin(progress, new Date(2026, 5, 8, 12));
    progress = recordDailyLogin(progress, new Date(2026, 5, 9, 12));
    progress = recordDailyLogin(progress, new Date(2026, 5, 10, 12));
    progress = recordDailyLogin(progress, new Date(2026, 5, 11, 12));
    progress = recordDailyLogin(progress, new Date(2026, 5, 12, 12));
    progress = recordDailyLogin(progress, new Date(2026, 5, 13, 12));
    progress = recordDailyLogin(progress, new Date(2026, 5, 14, 12));
    expect(progress.streak).toBe(14);
    expect(progress.streakReward).toBe(0);

    progress = recordDailyLogin(progress, new Date(2026, 5, 16, 12));
    for (let day = 17; day <= 22; day += 1) {
      progress = recordDailyLogin(
        progress,
        new Date(2026, 5, day, 12),
      );
    }
    expect(progress.streak).toBe(7);
    expect(progress.streakReward).toBe(100);
    expect(progress.longestStreak).toBe(14);
  });
});

describe('player progression', () => {
  it('uses the requested thresholds and reports every crossed level', () => {
    expect(getPlayerLevel(99)).toMatchObject({level: 1, title: 'Beginner'});
    expect(getPlayerLevel(250)).toMatchObject({level: 3, title: 'Detective'});
    expect(getPlayerLevel(1200)).toMatchObject({
      level: 5,
      title: 'Legend',
      nextXP: null,
    });
    expect(getLevelUps(50, 600).map(level => level.level)).toEqual([2, 3, 4]);
  });

  it('unlocks achievements from challenge count, XP, streak, and challenge types', () => {
    const eligible = getEligibleAchievements(
      250,
      ['Purple', 'Red', 'Gold', 'Blue', 'Green'],
      5,
      7,
    );

    expect(eligible).toEqual([
      'first_step',
      'curious_explorer',
      'xp_hunter',
      'rising_star',
      'mystery_master',
      'daily_explorer',
      'dedicated_player',
      'treasure_collector',
    ]);
  });

  it('prevents replay XP for completed worlds and daily repeats', () => {
    expect(isReplayCompletion('Red', ['Red'], '', '2026-01-01')).toBe(true);
    expect(isReplayCompletion('Purple', ['Red'], '', '2026-01-01')).toBe(
      false,
    );
    expect(
      isReplayCompletion('Daily', [], '2026-01-01', '2026-01-01'),
    ).toBe(true);
  });
});
