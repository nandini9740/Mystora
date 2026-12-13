
import React, {useCallback, useEffect, useRef, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  PermissionsAndroid,
  Platform,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
  StatusBar,
  Vibration,
  useWindowDimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {getAuth, getIdToken} from '@react-native-firebase/auth';
import {BrandMark} from '../components/BrandMark';
import {MysticBackdrop} from '../components/MysticBackdrop';
import {ArtworkBackground} from '../components/ArtworkBackground';
import {BackgroundMusicPlayer} from '../components/BackgroundMusicPlayer';
import {WORLD_ARTWORK} from '../assets/worldArtwork';
import {GameInstructionsScreen} from './GameInstructionsScreen';
import {LeaderboardScreen} from './LeaderboardScreen';
import {SettingsScreen} from './SettingsScreen';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import Video from 'react-native-video';
import {
  DARE_MAX_VIDEO_SECONDS,
  DARE_VERIFICATION_API_URL,
  getDareVerificationApiBaseUrl,
} from '../config/dareVerification';
import {
  createDareSubmissionId,
  getDareId,
  parseDareVerificationResponse,
  validateDareEvidence,
  type DareEvidence,
  type DareVerificationResult,
} from '../utils/dareVerification';
import {
  ACHIEVEMENTS,
  getEligibleAchievements,
  getLevelUps,
  getLocalDateKey,
  getPlayerLevel,
  isReplayCompletion,
  recordDailyLogin,
} from '../utils/playerProgress';
import {WORLDS} from '../config/worldAdventure';

export type Activity =
  | 'Purple'
  | 'Red'
  | 'Gold'
  | 'Blue'
  | 'Green'
  | 'Daily';
type Tab =
  | 'Home'
  | 'Games'
  | 'Instructions'
  | 'Gameplay'
  | 'Results'
  | 'Rewards'
  | 'Collection'
  | 'Leaderboard'
  | 'Profile'
  | 'Settings';
type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Expert';

type HomeScreenProps = {
  displayName: string | null;
  email: string;
  uid?: string;
  onSignOut: () => Promise<void>;
};

type QuizQuestion = {
  question: string;
  options: string[];
  answer: string;
};

type Clue = {
  question: string;
  answer: string;
};

type Word = {
  scrambled: string;
  answer: string;
};

type DailyRiddle = {
  question: string;
  answer: string;
  options: string[];
};

type DareVerificationState =
  | 'idle'
  | 'uploading'
  | 'analyzing'
  | 'result'
  | 'failed'
  | 'pending';

const questions: QuizQuestion[] = [
  {question: 'Which planet is known as the Red Planet?', options: ['Earth', 'Mars', 'Jupiter', 'Venus'], answer: 'Mars'},
  {question: 'How many sides does a hexagon have?', options: ['5', '6', '7', '8'], answer: '6'},
  {question: 'Which animal is called the King of the Jungle?', options: ['Tiger', 'Elephant', 'Lion', 'Bear'], answer: 'Lion'},
  {question: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], answer: 'Pacific'},
  {question: 'Which gas do plants absorb?', options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'], answer: 'Carbon dioxide'},
  {question: 'How many days are there in a leap year?', options: ['364', '365', '366', '367'], answer: '366'},
  {question: 'What is the capital of Japan?', options: ['Seoul', 'Tokyo', 'Beijing', 'Bangkok'], answer: 'Tokyo'},
  {question: 'Which is the fastest land animal?', options: ['Lion', 'Horse', 'Cheetah', 'Leopard'], answer: 'Cheetah'},
  {question: 'How many colours are in a rainbow?', options: ['5', '6', '7', '8'], answer: '7'},
  {question: 'Which part of a plant absorbs water?', options: ['Leaves', 'Flower', 'Roots', 'Stem'], answer: 'Roots'},
  {question: 'Which is the smallest prime number?', options: ['0', '1', '2', '3'], answer: '2'},
  {question: 'Which instrument has black and white keys?', options: ['Guitar', 'Piano', 'Drum', 'Flute'], answer: 'Piano'},
];

const clues: Clue[] = [
  {question: 'I have hands but cannot clap. What am I?', answer: 'clock'},
  {question: 'I get wetter the more I dry. What am I?', answer: 'towel'},
  {question: 'I have teeth but cannot bite. What am I?', answer: 'comb'},
  {question: 'I have a neck but no head. What am I?', answer: 'bottle'},
  {question: 'I go up but never come down. What am I?', answer: 'age'},
  {question: 'I have one eye but cannot see. What am I?', answer: 'needle'},
  {question: 'I have pages but I am not a tree. What am I?', answer: 'book'},
  {question: 'The more you take, the more you leave behind. What are they?', answer: 'footsteps'},
];

const words: Word[] = [
  {scrambled: 'PPALE', answer: 'APPLE'},
  {scrambled: 'NIDIA', answer: 'INDIA'},
  {scrambled: 'REWAT', answer: 'WATER'},
  {scrambled: 'NOMEL', answer: 'LEMON'},
  {scrambled: 'HTARE', answer: 'EARTH'},
  {scrambled: 'RACHI', answer: 'CHAIR'},
  {scrambled: 'HOCOLS', answer: 'SCHOOL'},
  {scrambled: 'GHTIN', answer: 'NIGHT'},
  {scrambled: 'WOLFER', answer: 'FLOWER'},
  {scrambled: 'NIPCEL', answer: 'PENCIL'},
  {scrambled: 'RTAES', answer: 'STARE'},
  {scrambled: 'RABIN', answer: 'BRAIN'},
];

const memoryPatterns = [
  ['⭐', '🌙', '🔥', '🍀'],
  ['🐱', '🎈', '🌻', '🚀'],
  ['🍎', '⚽', '🌈', '🎵'],
  ['🦋', '💎', '🌸', '🌟'],
  ['🐼', '🍕', '🎯', '🌙'],
  ['🚗', '🍉', '⭐', '🎁'],
];

const dares = [
  'Write a funny two-line advertisement for a talking potato!',
  'Imagine your shoes can talk. What would they complain about?',
  'Create a funny slogan for a lazy superhero.',
  'Write a two-line conversation between a cat and a robot.',
  'Describe how you would sell invisible sunglasses.',
  'Invent a funny name for a flying elephant.',
  'Write a short advertisement for a magical banana.',
  'Imagine your school bag is alive. What would it say?',
];

const dailyRiddles: DailyRiddle[] = [
  {question: 'I have keys but no locks. I have space but no room. What am I?', answer: 'keyboard', options: ['Keyboard', 'Door', 'House', 'Piano']},
  {question: 'What has many teeth but cannot eat?', answer: 'comb', options: ['Comb', 'Tiger', 'Dog', 'Bird']},
  {question: 'What has a head and a tail but no body?', answer: 'coin', options: ['Snake', 'Coin', 'Cat', 'Fish']},
  {question: 'What can travel around the world while staying in one corner?', answer: 'stamp', options: ['Stamp', 'Car', 'Plane', 'Train']},
  {question: 'What has legs but cannot walk?', answer: 'table', options: ['Dog', 'Table', 'Horse', 'Bird']},
  {question: 'What has one eye but cannot see?', answer: 'needle', options: ['Needle', 'Camera', 'Person', 'Owl']},
  {question: 'What gets bigger the more you take away?', answer: 'hole', options: ['Ball', 'Hole', 'Box', 'Tree']},
  {question: 'What has a ring but no finger?', answer: 'telephone', options: ['Telephone', 'Glove', 'Watch', 'Shoe']},
];

const colours: Record<Activity, string> = {
  Purple: '#8B5CF6',
  Red: '#EF4444',
  Gold: '#EABF24',
  Blue: '#3B82F6',
  Green: '#22C55E',
  Daily: '#F59E0B',
};

const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const difficultyMultipliers: Record<Difficulty, number> = {
  Easy: 0.8,
  Medium: 1,
  Hard: 1.25,
  Expert: 1.5,
};

const spinRewards = [10, 20, 30, 40, 50, 100];
const spinRewardColors = [
  '#6D28D9',
  '#2563EB',
  '#0891B2',
  '#15803D',
  '#D97706',
  '#BE185D',
];

const activityBackgrounds: Record<Activity, string> = {
  Purple: '#241747',
  Red: '#3D1D2A',
  Gold: '#3D3018',
  Blue: '#172B49',
  Green: '#17372F',
  Daily: '#362B18',
};

const profilePictureStorageKey = (owner: string) =>
  `mystora_profile_picture_${owner}`;
const progressStorageKey = (owner: string) =>
  `mystora_progress_${owner}`;
const verifiedDareAwardsStorageKey = (uid: string) =>
  `mystora_dare_xp_awards_${uid}`;

const getDareApiBaseUrl = () =>
  getDareVerificationApiBaseUrl(DARE_VERIFICATION_API_URL, __DEV__);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPendingReviewResponse(value: unknown) {
  return (
    isRecord(value) &&
    (value.status === 'pending_review' || value.status === 'pending')
  );
}

const drawFromDeck = <T,>(
  deck: React.MutableRefObject<T[]>,
  source: T[],
  count: number,
): T[] => {
  const result: T[] = [];

  while (result.length < count) {
    if (deck.current.length === 0) {
      deck.current = shuffle(source);
    }

    const item = deck.current.shift();

    if (item !== undefined) {
      result.push(item);
    }
  }

  return result;
};

export default function HomeScreen({
  displayName,
  email,
  uid,
  onSignOut,
}: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const {width: windowWidth} = useWindowDimensions();
  const storageOwner = uid || email;
  const wheelSize = Math.max(160, Math.min(windowWidth - 96, 230));
  const streakDotSize = Math.max(22, Math.min(38, (windowWidth - 88) / 7));

  const [tab, setTab] = useState<Tab>('Home');
  const [activity, setActivity] = useState<Activity | null>(null);
  const [instructionActivity, setInstructionActivity] =
    useState<Activity | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [profilePictureUri, setProfilePictureUri] = useState<string | null>(null);
  const [totalXP, setTotalXP] = useState(0);
  const [earnedXP, setEarnedXP] = useState(0);
  const [completed, setCompleted] = useState<Activity[]>([]);
  const [completedChallengeCount, setCompletedChallengeCount] = useState(0);
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [streak, setStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [lastLoginDate, setLastLoginDate] = useState('');
  const [streakStartDate, setStreakStartDate] = useState('');
  const [streakBonusClaimedFor, setStreakBonusClaimedFor] = useState('');
  const [streakReward, setStreakReward] = useState(0);
  const [streakHistory, setStreakHistory] = useState<
    Array<{date: string; streak: number; reward: number}>
  >([]);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [progressCanBeSaved, setProgressCanBeSaved] = useState(false);
  const [spinDate, setSpinDate] = useState('');
  const [spinReward, setSpinReward] = useState(0);
  const [spinHistory, setSpinHistory] = useState<
    Array<{date: string; reward: number}>
  >([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const wheelRotation = useRef(new Animated.Value(0)).current;
  const wheelRotationDegrees = useRef(0);
  const spinInProgressRef = useRef(false);
  const previousXPForLevel = useRef<number | null>(null);
  const celebrationQueue = useRef<Array<{title: string; message: string}>>([]);
  const isShowingCelebration = useRef(false);
  const hasShownSaveError = useRef(false);
  const [isVibrationEnabled, setIsVibrationEnabled] = useState(true);
  const [isMusicEnabled, setIsMusicEnabled] = useState(false);
  const [musicPlaybackStatus, setMusicPlaybackStatus] = useState<
    'off' | 'loading' | 'playing' | 'error'
  >('off');
  const [musicPlaybackError, setMusicPlaybackError] = useState<string | null>(
    null,
  );
  const [dailyCompletedDate, setDailyCompletedDate] = useState('');
  const [openingActivity, setOpeningActivity] = useState<Activity | null>(null);
  const openingScale = useRef(new Animated.Value(0.75)).current;
  const openingGlow = useRef(new Animated.Value(0)).current;
  const screenTransition = useRef(new Animated.Value(1)).current;
  const screenTransitionStyle = {opacity: screenTransition};

useEffect(() => {
  const loadProgress = async () => {
    try {
      let savedProgress = await AsyncStorage.getItem(progressStorageKey(storageOwner));
      if (!savedProgress) {
        const legacyProgress = await AsyncStorage.getItem(
          progressStorageKey(email),
        );
        if (legacyProgress) {
          savedProgress = legacyProgress;
          await AsyncStorage.setItem(progressStorageKey(storageOwner), legacyProgress);
        }
      }

      const progress = savedProgress
        ? (JSON.parse(savedProgress) as Partial<{
          totalXP: number;
          completed: Activity[];
          completedChallengeCount: number;
          streak: number;
          longestStreak: number;
          lastLoginDate: string;
          streakStartDate: string;
          streakBonusClaimedFor: string;
          streakReward: number;
          streakHistory: Array<{date: string; streak: number; reward: number}>;
          spinDate: string;
          spinReward: number;
          spinHistory: Array<{date: string; reward: number}>;
          isMuted: boolean;
          vibrationEnabled?: boolean;
          musicEnabled?: boolean;
          dailyCompletedDate: string;
          unlockedAchievements: string[];
        }>)
        : null;

      const savedCompleted = Array.isArray(progress?.completed)
        ? progress.completed
        : [];
      const now = new Date();
      const today = getLocalDateKey(now);
      const login = recordDailyLogin(progress, now);
      const savedXP =
        typeof progress?.totalXP === 'number' &&
        Number.isFinite(progress.totalXP)
          ? Math.max(0, progress.totalXP)
          : 0;

      previousXPForLevel.current = savedXP;
      setProgressCanBeSaved(true);
      setTotalXP(savedXP + login.rewardEarned);
      setCompleted(savedCompleted);
      setCompletedChallengeCount(
        Math.max(
          savedCompleted.length,
          typeof progress?.completedChallengeCount === 'number'
            ? progress.completedChallengeCount
            : 0,
        ),
      );
      setStreak(login.streak);
      setLongestStreak(login.longestStreak);
      setLastLoginDate(login.lastLoginDate);
      setStreakStartDate(login.streakStartDate);
      setStreakBonusClaimedFor(login.streakBonusClaimedFor);
      setStreakReward(login.streakReward);
      setStreakHistory(login.streakHistory);
      setSpinDate(progress?.spinDate ?? '');
      setSpinReward(progress?.spinReward ?? 0);
      setSpinHistory(progress?.spinHistory ?? []);
      setIsVibrationEnabled(
        progress?.vibrationEnabled ?? !(progress?.isMuted ?? false),
      );
      const savedMusicEnabled = progress?.musicEnabled ?? false;
      setIsMusicEnabled(savedMusicEnabled);
      setMusicPlaybackStatus(savedMusicEnabled ? 'loading' : 'off');
      setDailyCompletedDate(
        progress?.dailyCompletedDate ??
          (savedCompleted.includes('Daily') ? today : ''),
      );
      setUnlockedAchievements(
        Array.isArray(progress?.unlockedAchievements)
          ? progress.unlockedAchievements
          : [],
      );

      try {
        let savedProfilePicture = await AsyncStorage.getItem(
          profilePictureStorageKey(storageOwner),
        );
        if (!savedProfilePicture) {
          savedProfilePicture = await AsyncStorage.getItem(
            profilePictureStorageKey(email),
          );
        }
        setProfilePictureUri(savedProfilePicture);
      } catch (error) {
        console.error('Error loading profile picture:', error);
        Alert.alert(
          'Unable to load profile picture',
          'Your other saved progress is still available.',
        );
      }
    } catch (error) {
      console.error('Error loading player progress:', error);
      Alert.alert(
        'Unable to load progress',
        'Your saved progress could not be loaded. Changes will not be saved until storage is available.',
      );
    } finally {
      setProgressLoaded(true);
    }
  };

  loadProgress();
}, [email, storageOwner, uid]);

useEffect(() => {
  screenTransition.setValue(0.94);
  const transition = Animated.timing(screenTransition, {
    toValue: 1,
    duration: 220,
    useNativeDriver: true,
  });
  transition.start();
  return () => transition.stop();
}, [activity, screenTransition, tab]);

  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState('');
  const [activityRecordedAsComplete, setActivityRecordedAsComplete] =
    useState(true);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState('');
  const [quizWaiting, setQuizWaiting] = useState(false);

  const [answerInput, setAnswerInput] = useState('');
  const [memoryInput, setMemoryInput] = useState('');
  const [memoryVisible, setMemoryVisible] = useState(false);
  const [dareInput, setDareInput] = useState('');

  const [dareLevel, setDareLevel] =
    useState<'Complete' | 'Partial' | 'Skip' | null>(null);
  const [dareEvidence, setDareEvidence] = useState<DareEvidence | null>(null);
  const [dareVerificationState, setDareVerificationState] =
    useState<DareVerificationState>('idle');
  const [dareVerificationResult, setDareVerificationResult] =
    useState<DareVerificationResult | null>(null);
  const [dareVerificationMessage, setDareVerificationMessage] = useState('');
  const [dareAttemptCount, setDareAttemptCount] = useState(0);
  const [dareMaxAttempts, setDareMaxAttempts] = useState(3);
  const [dareRetryAllowed, setDareRetryAllowed] = useState(true);
  const [dareUploadProgress, setDareUploadProgress] = useState(0);
  const [isSelectingDareEvidence, setIsSelectingDareEvidence] = useState(false);
  const [dailyAttempts, setDailyAttempts] = useState(0);
  const [dailyFeedback, setDailyFeedback] = useState('');
  const [dailyWaiting, setDailyWaiting] = useState(false);

  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(questions.slice(0, 3));
  const [activeClue, setActiveClue] = useState<Clue>(clues[0]);
  const [activeWords, setActiveWords] = useState<Word[]>(words.slice(0, 3));
  const [activeMemorySymbols, setActiveMemorySymbols] = useState<string[]>(memoryPatterns[0]);
  const [activeDare, setActiveDare] = useState(dares[0]);
  const [activeDaily, setActiveDaily] = useState<DailyRiddle>(dailyRiddles[0]);

  const seenQuizQuestions = useRef<Set<string>>(new Set());
  const dareUploadRequest = useRef<XMLHttpRequest | null>(null);
  const retrySubmissionId = useRef<string | null>(null);
  const dareAwarded = useRef(false);
  const dareSessionActive = useRef(false);
  const dareUploadCancelled = useRef(false);
  const activityOpeningRef = useRef(false);
  const finishedActivityRef = useRef(false);
  const clueDeck = useRef<Clue[]>(shuffle(clues));
  const wordDeck = useRef<Word[]>(shuffle(words));
  const memoryDeck = useRef<string[][]>(shuffle(memoryPatterns));
  useEffect(() => {
  if (activity !== 'Blue' || finished || !memoryVisible) {
    return;
  }

  const timer = setTimeout(() => {
    setMemoryVisible(false);
  }, 5000);

  return () => clearTimeout(timer);
}, [activity, finished, memoryVisible]);
  const dareDeck = useRef<string[]>(shuffle(dares));
  const dailyDeck = useRef<DailyRiddle[]>(shuffle(dailyRiddles));

  const playerName = displayName || email.split('@')[0] || 'Player';
  const currentLevel = getPlayerLevel(totalXP);
  const replayingCompletedActivity =
    activity !== null &&
    activity !== 'Red' &&
    activity !== 'Daily' &&
    completed.includes(activity);
  const nextLevelXP = currentLevel.nextXP;
  const levelProgress =
    nextLevelXP === null
      ? 100
      : Math.min(
          100,
          ((totalXP - currentLevel.minXP) /
            (nextLevelXP - currentLevel.minXP)) *
            100,
        );

  const showCelebration = useCallback((title: string, body: string) => {
    celebrationQueue.current.push({title, message: body});
    if (!isShowingCelebration.current) {
      isShowingCelebration.current = true;
      const showNext = () => {
        const celebration = celebrationQueue.current.shift();
        if (!celebration) {
          isShowingCelebration.current = false;
          return;
        }

        Alert.alert(
          celebration.title,
          celebration.message,
          [{text: 'Continue', onPress: showNext}],
          {cancelable: false},
        );
      };
      showNext();
    }
  }, []);

  useEffect(() => {
    if (!progressLoaded) {
      return;
    }

    const previousXP = previousXPForLevel.current;
    previousXPForLevel.current = totalXP;
    if (previousXP === null) {
      return;
    }

    const newLevels = getLevelUps(previousXP, totalXP);
    if (newLevels.length > 0) {
      showCelebration(
        'Level Up!',
        newLevels
          .map(level => `Level ${level.level} · ${level.title}`)
          .join('\n'),
      );
    }
  }, [progressLoaded, showCelebration, totalXP]);

  useEffect(() => {
    if (!progressLoaded || !progressCanBeSaved) {
      return;
    }

    const eligible = getEligibleAchievements(
      totalXP,
      completed,
      completedChallengeCount,
      streak,
    );
    const newlyUnlocked = eligible.filter(
      achievement => !unlockedAchievements.includes(achievement),
    );

    if (newlyUnlocked.length === 0) {
      return;
    }

    setUnlockedAchievements(previous => [
      ...previous,
      ...newlyUnlocked.filter(achievement => !previous.includes(achievement)),
    ]);

    newlyUnlocked.forEach(id => {
      const achievement = ACHIEVEMENTS.find(item => item.id === id);
      if (achievement) {
        showCelebration(
          'Achievement unlocked!',
          `${achievement.icon} ${achievement.name}\n${achievement.description}`,
        );
      }
    });
  }, [
    completed,
    completedChallengeCount,
    progressLoaded,
    progressCanBeSaved,
    showCelebration,
    streak,
    totalXP,
    unlockedAchievements,
  ]);

  useEffect(() => {
  if (!progressLoaded || !progressCanBeSaved) {
    return;
  }

  const saveProgress = async () => {
    try {
      await AsyncStorage.setItem(
        progressStorageKey(storageOwner),
        JSON.stringify({
          totalXP,
          completed,
          completedChallengeCount,
          streak,
          longestStreak,
          lastLoginDate,
          streakStartDate,
          streakBonusClaimedFor,
          streakReward,
          streakHistory,
          spinDate,
          spinReward,
          spinHistory,
          isMuted: !isVibrationEnabled,
          vibrationEnabled: isVibrationEnabled,
          musicEnabled: isMusicEnabled,
          dailyCompletedDate,
          unlockedAchievements,
        }),
      );
      hasShownSaveError.current = false;
    } catch (error) {
      console.error('Error saving player progress:', error);
      setProgressCanBeSaved(false);
      if (!hasShownSaveError.current) {
        hasShownSaveError.current = true;
        Alert.alert(
          'Unable to save progress',
          'Your progress could not be saved. Please check your device storage.',
        );
      }
    }
  };

  saveProgress();
}, [
  totalXP,
  completed,
  completedChallengeCount,
  email,
  storageOwner,
  progressLoaded,
  progressCanBeSaved,
  streak,
  longestStreak,
  lastLoginDate,
  streakStartDate,
  streakBonusClaimedFor,
  streakReward,
  streakHistory,
  spinDate,
  spinReward,
  spinHistory,
  isVibrationEnabled,
  isMusicEnabled,
  dailyCompletedDate,
  unlockedAchievements,
]);

const renderStreakCard = () => (
  <View style={styles.streakCard}>
    <View style={styles.streakHeader}>
      <Text style={styles.streakEmoji}>🔥</Text>
      <View style={styles.flexContent}>
        <Text style={styles.infoTitle}>
          {progressLoaded ? `${streak}-Day Login Streak` : 'Loading streak...'}
        </Text>
        <Text style={styles.infoDescription}>
          {progressLoaded
            ? `Best: ${longestStreak} days${
                streakReward > 0
                  ? ` · Today's reward: +${streakReward} XP`
                  : ''
              }`
            : 'Checking your saved progress'}
        </Text>
      </View>
    </View>
    <View style={styles.streakRow}>
      {[1, 2, 3, 4, 5, 6, 7].map(day => (
        <View
          key={day}
          style={[
            styles.streakDot,
            day <= Math.min(((streak - 1) % 7) + 1, 7) &&
              styles.streakDotActive,
            day === 7 && styles.streakDotFinal,
            {
              width: streakDotSize,
              height: streakDotSize,
              borderRadius: streakDotSize / 2,
            },
          ]}>
          <Text style={styles.streakDotText}>{day}</Text>
        </View>
      ))}
    </View>
    <Text style={styles.streakBonusText}>
      {streakBonusClaimedFor === streakStartDate && streak >= 7
        ? '7-day bonus claimed for this streak!'
        : 'Complete day 7 for a special +100 XP bonus.'}
    </Text>
  </View>
);

const renderAchievements = () => {
  const unlockedCount = ACHIEVEMENTS.filter(achievement =>
    unlockedAchievements.includes(achievement.id),
  ).length;

  return (
    <View style={styles.achievementsSection}>
      <Text style={styles.sectionTitle}>Achievements</Text>
      <Text style={styles.sectionSubtitle}>
        {progressLoaded
          ? `${unlockedCount}/${ACHIEVEMENTS.length} unlocked`
          : 'Loading saved achievements...'}
      </Text>
      {progressLoaded && ACHIEVEMENTS.map(achievement => {
        const unlocked = unlockedAchievements.includes(achievement.id);
        return (
          <View
            key={achievement.id}
            accessibilityLabel={`${achievement.name}: ${
              unlocked ? 'unlocked' : 'locked'
            }`}
            style={[
              styles.achievementCard,
              unlocked && styles.unlockedAchievement,
            ]}>
            <Text style={styles.achievementIcon}>{achievement.icon}</Text>
            <View style={styles.achievementDetails}>
              <Text style={styles.infoTitle}>{achievement.name}</Text>
              <Text style={styles.infoDescription}>
                {achievement.description}
              </Text>
              <Text
                style={[
                  styles.achievementStatus,
                  unlocked && styles.achievementUnlockedStatus,
                ]}>
                {unlocked ? 'UNLOCKED ✓' : 'LOCKED'}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
};

  const handleSignOut = async () => {
    setIsSigningOut(true);

    try {
      await onSignOut();
    } catch {
      Alert.alert('Unable to sign out', 'Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const confirmSignOut = () => {
    Alert.alert('Log out?', 'Are you sure you want to log out of Mystora?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Logout',
        style: 'destructive',
        onPress: handleSignOut,
      },
    ]);
  };

  const requestCameraPermission = async (purpose = 'profile photo') => {
    if (Platform.OS !== 'android') {
      return true;
    }

    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Allow camera access',
        message: `Mystora uses the camera only when you take a ${purpose}.`,
        buttonPositive: 'Continue',
        buttonNegative: 'Cancel',
      },
    );

    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      return true;
    }

    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      Alert.alert(
        'Camera permission blocked',
        `Allow camera access in Android Settings to take a ${purpose}.`,
        [
          {text: 'Not now', style: 'cancel'},
          {
            text: 'Open Settings',
            onPress: () =>
              Linking.openSettings().catch(error => {
                console.error('Unable to open app settings:', error);
                Alert.alert('Unable to open Settings', 'Please open Mystora settings manually.');
              }),
          },
        ],
      );
    } else {
      Alert.alert(
        'Camera permission required',
        `Allow camera access to take a ${purpose}.`,
      );
    }

    return false;
  };

  const requestDareAudioPermission = async () => {
    if (Platform.OS !== 'android') {
      return true;
    }

    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Allow microphone access',
        message:
          'Mystora uses the microphone only to record audio with your dare video.',
        buttonPositive: 'Continue',
        buttonNegative: 'Cancel',
      },
    );

    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      return true;
    }

    Alert.alert(
      result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        ? 'Microphone permission blocked'
        : 'Microphone permission required',
      result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        ? 'Allow microphone access in Android Settings to record a video with audio.'
        : 'Allow microphone access to record a video with audio.',
      result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        ? [
            {text: 'Not now', style: 'cancel'},
            {
              text: 'Open Settings',
              onPress: () =>
                Linking.openSettings().catch(error => {
                  console.error('Unable to open app settings:', error);
                  Alert.alert(
                    'Unable to open Settings',
                    'Please open Mystora settings manually.',
                  );
                }),
            },
          ]
        : undefined,
    );
    return false;
  };

  const launchDareEvidencePicker = async (
    source: 'camera' | 'gallery',
    type: 'photo' | 'video',
  ) => {
    setIsSelectingDareEvidence(true);
    try {
      if (
        source === 'camera' &&
        !(await requestCameraPermission('dare evidence'))
      ) {
        return;
      }
      if (
        source === 'camera' &&
        type === 'video' &&
        !(await requestDareAudioPermission())
      ) {
        return;
      }

      const response =
        type === 'photo'
          ? source === 'camera'
            ? await launchCamera({
                mediaType: 'photo',
                maxWidth: 1600,
                maxHeight: 1600,
                quality: 0.8,
                saveToPhotos: false,
              })
            : await launchImageLibrary({
                mediaType: 'photo',
                selectionLimit: 1,
              })
          : source === 'camera'
            ? await launchCamera({
                mediaType: 'video',
                durationLimit: DARE_MAX_VIDEO_SECONDS,
                videoQuality: 'medium',
                saveToPhotos: false,
              })
            : await launchImageLibrary({
                mediaType: 'video',
                selectionLimit: 1,
              });

      if (response.didCancel) {
        return;
      }
      if (response.errorCode) {
        Alert.alert(
          response.errorCode === 'permission'
            ? 'Permission required'
            : 'Unable to select evidence',
          response.errorMessage ??
            'Check your camera or media permissions and try again.',
        );
        return;
      }

      const selection = validateDareEvidence(response.assets?.[0], type);
      if (!selection.evidence) {
        Alert.alert('Unsupported evidence', selection.error ?? 'Choose another file.');
        return;
      }

      setDareEvidence(selection.evidence);
      setDareVerificationState('idle');
      setDareVerificationResult(null);
      setDareVerificationMessage('');
      setDareUploadProgress(0);
      retrySubmissionId.current = null;
    } catch (error) {
      console.error('Unable to select dare evidence:', error);
      Alert.alert(
        'Unable to select evidence',
        'Please check the required permissions and try again.',
      );
    } finally {
      setIsSelectingDareEvidence(false);
    }
  };

  const chooseDareEvidence = (
    source: 'camera' | 'gallery',
    type: 'photo' | 'video',
  ) => {
    const title =
      type === 'photo'
        ? source === 'camera'
          ? 'Take a dare photo'
          : 'Choose a dare photo'
        : source === 'camera'
          ? 'Record a dare video'
          : 'Choose a dare video';
    const detail =
      type === 'video'
        ? 'Videos can be up to 30 seconds. The backend analyzes at most three still frames, not the full video or its audio.'
        : 'The selected photo is sent to the verification backend for analysis.';
    Alert.alert(
      title,
      `${detail} Evidence is processed temporarily and is not retained by Mystora. Continue?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Continue',
          onPress: async () => {
            await launchDareEvidencePicker(source, type);
          },
        },
      ],
    );
  };

  const chooseProfilePicture = async (source: 'camera' | 'gallery') => {
    try {
      if (source === 'camera' && !(await requestCameraPermission())) {
        return;
      }

      const options = {
        mediaType: 'photo' as const,
        includeBase64: true,
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.7 as const,
      };
      const response =
        source === 'camera'
          ? await launchCamera(options)
          : await launchImageLibrary(options);

      if (response.didCancel) {
        return;
      }

      if (response.errorCode) {
        Alert.alert(
          'Unable to select photo',
          response.errorMessage ?? 'Please try again.',
        );
        return;
      }

      const asset = response.assets?.[0];
      if (!asset?.base64 || (asset.type && !asset.type.startsWith('image/'))) {
        Alert.alert(
          'Photo unavailable',
          'Mystora could not read that image. Please choose another one.',
        );
        return;
      }

      const imageData = `data:${asset.type ?? 'image/jpeg'};base64,${asset.base64}`;
      await AsyncStorage.setItem(profilePictureStorageKey(storageOwner), imageData);
      setProfilePictureUri(imageData);
    } catch (error) {
      console.error('Unable to select or save profile picture:', error);
      Alert.alert(
        'Unable to update profile photo',
        'Please try selecting a photo again.',
      );
    }
  };

  const resetDareVerification = () => {
    dareSessionActive.current = false;
    dareUploadCancelled.current = true;
    const request = dareUploadRequest.current;
    dareUploadRequest.current = null;
    request?.abort();
    retrySubmissionId.current = null;
    dareAwarded.current = false;
    setDareEvidence(null);
    setDareVerificationState('idle');
    setDareVerificationResult(null);
    setDareVerificationMessage('');
    setDareAttemptCount(0);
    setDareMaxAttempts(3);
    setDareRetryAllowed(true);
    setDareUploadProgress(0);
  };

  const startActivity = (name: Activity) => {
    if (!progressLoaded || !progressCanBeSaved) {
      return;
    }

    if (name === 'Daily' && dailyCompletedDate === getLocalDateKey()) {
      Alert.alert(
        'Daily complete',
        'Your Daily Mystery has already been completed today.',
      );
      return;
    }

    setInstructionActivity(name);
    setTab('Instructions');
  };

  const launchActivity = (name: Activity) => {
    if (
      !progressLoaded ||
      !progressCanBeSaved ||
      activityOpeningRef.current
    ) {
      return;
    }

    if (name === 'Daily' && dailyCompletedDate === getLocalDateKey()) {
      Alert.alert('Daily complete', 'Your Daily Mystery has already been completed today.');
      return;
    }

    activityOpeningRef.current = true;
    if (name === 'Red') {
      resetDareVerification();
      dareSessionActive.current = true;
      setIsSelectingDareEvidence(false);
    }

    setOpeningActivity(name);
    openingScale.setValue(0.75);
    openingGlow.setValue(0);
    Animated.parallel([
      Animated.spring(openingScale, {
        toValue: 1.08,
        useNativeDriver: true,
        speed: 14,
        bounciness: 10,
      }),
      Animated.timing(openingGlow, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();

    setTimeout(() => {
      activityOpeningRef.current = false;
      setActivity(name);
      setInstructionActivity(null);
      setTab('Gameplay');
      finishedActivityRef.current = false;
      setFinished(false);
      setActivityRecordedAsComplete(true);
      setMessage('');
      setEarnedXP(0);

      if (name === 'Purple') {
        const startIndex =
        difficulty === 'Easy'
          ? 0
          : difficulty === 'Medium'
            ? 4
            : 8;
        const pool = shuffle(questions.slice(startIndex, startIndex + 4));
        let available = pool.filter(
          question => !seenQuizQuestions.current.has(question.question),
        );
        if (available.length < 3) {
          seenQuizQuestions.current.clear();
          available = pool;
        }
        const nextQuestions = shuffle(available).slice(0, 3);
        nextQuestions.forEach(question =>
          seenQuizQuestions.current.add(question.question),
        );
        setQuizQuestions(nextQuestions);
      }

      if (name === 'Gold') {
        setActiveClue(drawFromDeck(clueDeck, clues, 1)[0]);
      }

      if (name === 'Green') {
        setActiveWords(drawFromDeck(wordDeck, words, 3));
      }

      if (name === 'Blue') {
        setActiveMemorySymbols(drawFromDeck(memoryDeck, memoryPatterns, 1)[0]);
        setMemoryVisible(true);
      }

      if (name === 'Red') {
        setActiveDare(drawFromDeck(dareDeck, dares, 1)[0]);
      }

      if (name === 'Daily') {
        setActiveDaily(drawFromDeck(dailyDeck, dailyRiddles, 1)[0]);
      }

      setQuestionIndex(0);
      setAttempts(0);
      setQuizScore(0);
      setQuizFeedback('');
      setQuizWaiting(false);
      setAnswerInput('');
      setMemoryInput('');
      setDareInput('');
      setDareLevel(null);
      setDailyAttempts(0);
      setDailyFeedback('');
      setDailyWaiting(false);
      setOpeningActivity(null);
      if (isVibrationEnabled) {
        Vibration.vibrate(35);
      }
    }, 520);
  };

  const finishActivity = (
    xp: number,
    result: string,
    applyDifficultyMultiplier = true,
    countTowardAchievements = true,
    recordAsCompleted = true,
  ) => {
    if (!activity || finished || finishedActivityRef.current) {
      return;
    }

    finishedActivityRef.current = true;
    const today = getLocalDateKey();
    const replayWithoutReward = isReplayCompletion(
      activity,
      completed,
      dailyCompletedDate,
      today,
    );
    const scaledXP = applyDifficultyMultiplier
      ? Math.round(xp * difficultyMultipliers[difficulty])
      : xp;
    const awardedXP = replayWithoutReward ? 0 : scaledXP;
    const isNewDailyCompletion =
      activity === 'Daily' && dailyCompletedDate !== today;
    const isFirstBoxCompletion =
      activity !== 'Daily' &&
      activity !== 'Red' &&
      !completed.includes(activity);
    setEarnedXP(awardedXP);
    setTotalXP(previous => previous + awardedXP);
    if (
      countTowardAchievements &&
      ((activity === 'Red' && !completed.includes(activity)) ||
        isNewDailyCompletion ||
        isFirstBoxCompletion)
    ) {
      setCompletedChallengeCount(previous => previous + 1);
    }
    if (recordAsCompleted) {
      setCompleted(previous =>
        previous.includes(activity) ? previous : [...previous, activity],
      );
    }
    if (activity === 'Daily' && recordAsCompleted) {
      setDailyCompletedDate(today);
    }
    setActivityRecordedAsComplete(recordAsCompleted);
    setMessage(
      replayWithoutReward
        ? `${result} You already earned XP for this box, so replaying it gives no additional XP.`
        : result,
    );
    setFinished(true);
    setTab('Results');
    if (isVibrationEnabled) {
      Vibration.vibrate([40, 30, 70]);
    }
  };

  const exitActivity = () => {
    Alert.alert(
      'Exit challenge?',
      'Your current progress in this challenge will not be saved.',
      [
        {text: 'Continue Playing', style: 'cancel'},
        {
          text: 'Exit',
          onPress: () => {
            resetDareVerification();
            setActivity(null);
            setInstructionActivity(null);
            setFinished(false);
            setTab('Games');
            setAnswerInput('');
            setMemoryInput('');
            setDareInput('');
          },
        },
      ],
    );
  };

  const answerQuiz = (choice: string) => {
    if (quizWaiting || finished) {
      return;
    }

    const current = quizQuestions[questionIndex];
    const newAttempts = attempts + 1;

    setAttempts(newAttempts);

    if (choice === current.answer) {
      const points =
        newAttempts === 1 ? 30 :
        newAttempts === 2 ? 20 : 10;

      const awardedPoints = replayingCompletedActivity ? 0 : points;
      setQuizScore(previous => previous + awardedPoints);
      setQuizFeedback(
        replayingCompletedActivity
          ? 'Correct! Replays do not award additional XP.'
          : `Correct! You earned ${points} XP.`,
      );
      setQuizWaiting(true);
      if (isVibrationEnabled) {
        Vibration.vibrate(25);
      }
    } else if (newAttempts === 3) {
      setQuizFeedback(
        `The correct answer was ${current.answer}. You earned 0 XP.`,
      );
      setQuizWaiting(true);
    } else {
      setQuizFeedback(`Incorrect! ${3 - newAttempts} attempt(s) remaining.`);
    }
  };

  const nextQuizQuestion = () => {
    if (questionIndex === quizQuestions.length - 1) {
      finishActivity(quizScore, 'You completed the Brain Quiz!');
      return;
    }

    setQuestionIndex(previous => previous + 1);
    setAttempts(0);
    setQuizFeedback('');
    setQuizWaiting(false);
  };

  const answerClue = () => {
    const answer = answerInput.trim().toLowerCase();

    if (answer === activeClue.answer) {
      finishActivity(45, 'Amazing! You found the hidden treasure!');
    } else {
      Alert.alert('Not quite!', 'Try another answer.');
    }
  };

  const answerWord = () => {
    const current = activeWords[questionIndex];
    const answer = answerInput.trim().toUpperCase();

    if (answer === current.answer) {
      if (questionIndex === activeWords.length - 1) {
        finishActivity(30, 'Fantastic! You solved all three scrambled words.');
      } else {
        setQuestionIndex(previous => previous + 1);
        setAnswerInput('');
        Alert.alert('Correct word!', 'Here comes the next word.');
      }
    } else {
      Alert.alert('Incorrect!', 'Try arranging the letters again.');
    }
  };

  const answerMemory = () => {
  if (memoryVisible) {
    return;
  }

  const entered = Array.from(memoryInput.trim().replace(/\s+/g, ''));
  if (entered.length !== 4) {
    Alert.alert(
      'Enter four symbols',
      'Please enter all four symbols before checking.',
    );
    return;
  }

  const correctPositions = activeMemorySymbols.filter(
    (symbol, index) => entered[index] === symbol,
  ).length;

  const points = correctPositions * 10;

  finishActivity(
    points,
    `You remembered ${correctPositions} out of 4 symbols correctly.`,
  );
};
  const awardVerifiedDare = async (
    claimedCompletion: 'Complete' | 'Partial',
  ) => {
    const dareId = getDareId(activeDare);
    if (!dareSessionActive.current || !dareId || dareAwarded.current) {
      return;
    }

    dareAwarded.current = true;
    try {
      const user = getAuth().currentUser;
      if (!user) {
        throw new Error('Sign in again before saving this verified completion.');
      }

      const storageKey = verifiedDareAwardsStorageKey(user.uid);
      const savedAwards = await AsyncStorage.getItem(storageKey);
      const awards: unknown = savedAwards ? JSON.parse(savedAwards) : [];
      if (!Array.isArray(awards) || !awards.every(item => typeof item === 'string')) {
        throw new Error('The saved dare award record is invalid.');
      }

      if (awards.includes(dareId)) {
        finishActivity(
          0,
          'This verified dare was already credited. XP cannot be awarded again.',
          false,
          false,
        );
        return;
      }

      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify([...awards, dareId]),
      );
      const points = claimedCompletion === 'Complete' ? 30 : 15;
      finishActivity(
        points,
        `AI verification succeeded. You earned ${points} XP. The evidence only indicates that it appears to match; it cannot prove who performed the activity.`,
        false,
      );
    } catch (error) {
      dareAwarded.current = false;
      console.error('Unable to safely save verified dare XP:', error);
      setDareVerificationMessage(
        'Verification succeeded, but the XP record could not be saved. Please retry after checking device storage.',
      );
    }
  };

  const submitDareForVerification = async () => {
    if (
      !dareEvidence ||
      !dareLevel ||
      dareLevel === 'Skip' ||
      dareVerificationState === 'uploading' ||
      dareVerificationState === 'analyzing'
    ) {
      return;
    }

    const baseUrl = getDareApiBaseUrl();
    const dareId = getDareId(activeDare);
    if (!baseUrl) {
      setDareVerificationState('failed');
      setDareVerificationMessage(
        'AI verification is not configured in this app build. Your evidence has not been uploaded.',
      );
      return;
    }
    if (!dareId) {
      setDareVerificationState('failed');
      setDareVerificationMessage(
        'This dare is not supported by the verification service.',
      );
      return;
    }

    const user = getAuth().currentUser;
    if (!user) {
      setDareVerificationState('failed');
      setDareVerificationMessage('Sign in again to verify this dare.');
      return;
    }

    setDareVerificationResult(null);
    setDareVerificationState('uploading');
    setDareVerificationMessage('Preparing secure upload…');
    setDareUploadProgress(0);
    dareUploadCancelled.current = false;

    const submissionId = retrySubmissionId.current ?? createDareSubmissionId();
    retrySubmissionId.current = submissionId;

    try {
      const token = await getIdToken(user);
      if (dareUploadCancelled.current) {
        return;
      }
      const form = new FormData();
      form.append('dareId', dareId);
      form.append('description', activeDare);
      form.append('submissionType', dareEvidence.type);
      form.append('claimedCompletion', dareLevel);
      form.append('responseText', dareInput.trim());
      form.append('submissionId', submissionId);
      form.append('evidence', {
        uri: dareEvidence.uri,
        name: dareEvidence.fileName,
        type: dareEvidence.mimeType,
      });

      const xhr = new XMLHttpRequest();
      dareUploadRequest.current = xhr;
      const response = await new Promise<{
        status: number;
        body: string;
      }>((resolve, reject) => {
        xhr.open('POST', `${baseUrl}/api/dare/verify`);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.timeout = 150_000;
        xhr.upload.onprogress = event => {
          if (event.lengthComputable && event.total > 0) {
            setDareUploadProgress(
              Math.min(85, Math.round((event.loaded / event.total) * 85)),
            );
          }
        };
        xhr.upload.onload = () => {
          setDareVerificationState('analyzing');
          setDareVerificationMessage('Analyzing the submitted evidence…');
          setDareUploadProgress(100);
        };
        xhr.onload = () => resolve({status: xhr.status, body: xhr.responseText});
        xhr.onerror = () => reject(new Error('The upload failed. Check your connection and retry.'));
        xhr.ontimeout = () => reject(new Error('The verification request timed out. Please retry.'));
        xhr.onabort = () => reject(new Error('Dare evidence upload cancelled.'));
        xhr.send(form);
      });
      dareUploadRequest.current = null;

      let responseBody: unknown;
      try {
        responseBody = JSON.parse(response.body);
      } catch {
        throw new Error('The verification service returned an unreadable response.');
      }

      if (response.status === 202 && isPendingReviewResponse(responseBody)) {
        retrySubmissionId.current = null;
        setDareVerificationState('pending');
        setDareVerificationMessage(
          'Your request is pending. No human approval or XP award has occurred.',
        );
        return;
      }
      if (response.status < 200 || response.status >= 300) {
        const apiMessage =
          isRecord(responseBody) &&
          isRecord(responseBody.error) &&
          typeof responseBody.error.message === 'string'
            ? responseBody.error.message
            : 'The verification service could not process this request.';
        throw new Error(apiMessage);
      }

      const parsed = parseDareVerificationResponse(responseBody);
      if (!parsed) {
        throw new Error('The verification service returned an invalid result.');
      }
      retrySubmissionId.current = null;
      setDareAttemptCount(parsed.attemptCount);
      setDareMaxAttempts(parsed.maxAttempts);
      setDareRetryAllowed(parsed.retryAllowed);
      setDareVerificationResult(parsed.result);
      setDareVerificationState('result');
      setDareVerificationMessage('');

      if (
        parsed.result.status === 'completed' &&
        parsed.result.completed === true
      ) {
        await awardVerifiedDare(parsed.claimedCompletion);
      } else {
        dareAwarded.current = false;
      }
    } catch (error) {
      dareUploadRequest.current = null;
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'The verification request failed. Please retry.';
      if (errorMessage === 'Dare evidence upload cancelled.') {
        setDareVerificationState('idle');
        setDareVerificationMessage(
          'Connection cancelled. The server may already have received the evidence; retrying this request will safely check its status.',
        );
        return;
      }
      console.error('Dare verification request failed:', error);
      setDareVerificationState('failed');
      setDareVerificationMessage(errorMessage);
    }
  };

  const cancelDareVerificationUpload = () => {
    dareUploadCancelled.current = true;
    const request = dareUploadRequest.current;
    if (request) {
      request.abort();
      return;
    }
    setDareVerificationState('idle');
    setDareVerificationMessage('Submission cancelled before upload.');
  };

  const requestDareManualReview = async () => {
    const baseUrl = getDareApiBaseUrl();
    const dareId = getDareId(activeDare);
    const user = getAuth().currentUser;
    if (!baseUrl || !dareId || !user) {
      setDareVerificationMessage(
        'Manual review is unavailable until the verification service is configured and you are signed in.',
      );
      return;
    }

    setDareVerificationState('analyzing');
    setDareVerificationMessage('Saving your manual review request…');
    try {
      const token = await getIdToken(user);
      const response = await fetch(`${baseUrl}/api/dare/review`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({dareId}),
      });
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new Error('The review service returned an unreadable response.');
      }
      if (!response.ok || !isPendingReviewResponse(body)) {
        const errorMessage =
          isRecord(body) &&
          isRecord(body.error) &&
          typeof body.error.message === 'string'
            ? body.error.message
            : 'The manual review request could not be saved.';
        throw new Error(errorMessage);
      }

      setDareVerificationState('pending');
      setDareVerificationMessage(
        'Your request is pending. There is no administrator review screen yet, so no human approval or XP award is implied.',
      );
    } catch (error) {
      console.error('Unable to request manual dare review:', error);
      setDareVerificationState('failed');
      setDareVerificationMessage(
        error instanceof Error
          ? error.message
          : 'The manual review request could not be saved.',
      );
    }
  };

  const submitDare = async () => {
    if (!dareInput.trim()) {
      Alert.alert('Response required', 'Please type your funny dare response.');
      return;
    }

    if (!dareLevel) {
      Alert.alert('Select completion level', 'Choose your completion level.');
      return;
    }

    if (dareLevel === 'Skip') {
      finishActivity(
        0,
        'You skipped this dare. No XP was earned.',
        false,
        false,
        false,
      );
      return;
    }
    if (!dareEvidence) {
      Alert.alert(
        'Evidence required',
        'Add a photo or short video before submitting for AI verification.',
      );
      return;
    }
    await submitDareForVerification();
  };

  const answerDaily = (choice: string) => {
    if (dailyWaiting || finished) {
      return;
    }

    const newAttempts = dailyAttempts + 1;
    setDailyAttempts(newAttempts);

    if (choice === activeDaily.answer) {
      const points =
        newAttempts === 1 ? 20 :
        newAttempts === 2 ? 15 : 10;

      setDailyFeedback(`Correct! You earned ${points} XP.`);
      setEarnedXP(points);
      setDailyWaiting(true);
    } else if (newAttempts === 3) {
      setDailyFeedback(`The answer was ${activeDaily.answer}. Better luck next time!`);
      setEarnedXP(0);
      setDailyWaiting(true);
    } else {
      setDailyFeedback('Incorrect! Try again.');
    }
  };

  const finishDaily = () => {
    finishActivity(earnedXP, 'You completed the Daily Mystery challenge!');
  };

  const resetToHome = () => {
    if (activity === 'Red') {
      resetDareVerification();
    }
    setActivity(null);
    setInstructionActivity(null);
    setFinished(false);
    setTab('Home');
  };

  const replayActivity = () => {
    if (!activity || activity === 'Daily') {
      resetToHome();
      return;
    }

    const replay = activity;
    if (replay === 'Red') {
      resetDareVerification();
    }
    setActivity(null);
    setFinished(false);
    setInstructionActivity(replay);
    setTab('Instructions');
  };

  const spinWheel = () => {
    if (
      !progressLoaded ||
      !progressCanBeSaved ||
      isSpinning ||
      spinInProgressRef.current
    ) {
      return;
    }

    const today = getLocalDateKey();
    if (spinDate === today) {
      Alert.alert('Spin used', 'You have already used your free spin today.');
      return;
    }

    const rewardIndex = Math.floor(Math.random() * spinRewards.length);
    const reward = spinRewards[rewardIndex];
    const targetAngle = (360 - rewardIndex * 60) % 360;
    const currentAngle = wheelRotationDegrees.current % 360;
    const rotationDelta =
      5 * 360 + ((targetAngle - currentAngle + 360) % 360);
    const targetRotation = wheelRotationDegrees.current + rotationDelta;
    spinInProgressRef.current = true;
    setIsSpinning(true);
    Animated.timing(wheelRotation, {
      toValue: targetRotation,
      duration: 1800,
      useNativeDriver: true,
    }).start(async ({finished: animationFinished}) => {
      if (!animationFinished) {
        spinInProgressRef.current = false;
        setIsSpinning(false);
        return;
      }

      const nextTotalXP = totalXP + reward;
      const nextSpinHistory = [
        ...spinHistory.filter(item => item.date !== today),
        {date: today, reward},
      ];

      try {
        await AsyncStorage.setItem(
          progressStorageKey(storageOwner),
          JSON.stringify({
            totalXP: nextTotalXP,
            completed,
            completedChallengeCount,
            streak,
            longestStreak,
            lastLoginDate,
            streakStartDate,
            streakBonusClaimedFor,
            streakReward,
            streakHistory,
            spinDate: today,
            spinReward: reward,
            spinHistory: nextSpinHistory,
            isMuted: !isVibrationEnabled,
            vibrationEnabled: isVibrationEnabled,
            musicEnabled: isMusicEnabled,
            dailyCompletedDate,
            unlockedAchievements,
          }),
        );
      } catch (error) {
        console.error('Unable to save daily spin reward:', error);
        spinInProgressRef.current = false;
        setProgressCanBeSaved(false);
        setIsSpinning(false);
        Alert.alert(
          'Unable to save reward',
          'Your spin reward was not collected. Please try again.',
        );
        return;
      }

      wheelRotationDegrees.current = targetRotation;
      setSpinReward(reward);
      setSpinDate(today);
      setSpinHistory(nextSpinHistory);
      setTotalXP(nextTotalXP);
      spinInProgressRef.current = false;
      setIsSpinning(false);
      if (isVibrationEnabled) {
        Vibration.vibrate([30, 40, 80]);
      }
    });
  };

  const renderExitButton = () => (
    <TouchableOpacity style={styles.exitButton} onPress={exitActivity}>
      <Text style={styles.exitText}>← Exit Challenge</Text>
    </TouchableOpacity>
  );

  const renderResult = () => (
    <View style={styles.center}>
      <Text style={styles.bigEmoji}>🏆</Text>
      <Text style={styles.heading}>
        {activityRecordedAsComplete ? 'Challenge Completed!' : 'Dare Skipped'}
      </Text>
      <Text style={styles.description}>{message}</Text>

      <View style={styles.resultCard}>
        <Text style={styles.resultLabel}>XP EARNED</Text>
        <Text style={styles.points}>+{earnedXP} XP</Text>
        <Text style={styles.description}>Total XP: {totalXP}</Text>
      </View>

      <TouchableOpacity style={styles.mainButton} onPress={resetToHome}>
        <Text style={styles.buttonText}>Back to Home</Text>
      </TouchableOpacity>
      {activity !== 'Daily' && (
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.secondaryActionButton}
          onPress={replayActivity}>
          <Text style={styles.secondaryActionText}>Replay this world</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderActivity = () => {
    if (!activity) {
      return null;
    }

    if (finished) {
      return renderResult();
    }

    if (activity === 'Purple') {
      const current = quizQuestions[questionIndex];

      return (
        <View>
          {renderExitButton()}
          <Text style={styles.activityEmoji}>💜</Text>
          <Text style={styles.heading}>Brain Quiz</Text>
          <Text style={styles.description}>
            Question {questionIndex + 1} of {quizQuestions.length}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${((questionIndex + (quizWaiting ? 1 : 0)) / quizQuestions.length) * 100}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.question}>{current.question}</Text>

          {current.options.map(option => (
            <TouchableOpacity
              key={option}
              style={styles.option}
              disabled={quizWaiting}
              onPress={() => answerQuiz(option)}>
              <Text style={styles.optionText}>{option}</Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.description}>Attempts used: {attempts}/3</Text>

          {!!quizFeedback && (
            <Text style={styles.feedback}>{quizFeedback}</Text>
          )}

          {quizWaiting && (
            <TouchableOpacity style={styles.mainButton} onPress={nextQuizQuestion}>
              <Text style={styles.buttonText}>
                {questionIndex === quizQuestions.length - 1
                  ? 'See My Score'
                  : 'Next Question'}
              </Text>
            </TouchableOpacity>
          )}

          <Text style={styles.smallText}>
            {replayingCompletedActivity
              ? 'Replay for fun. XP for this box has already been claimed.'
              : 'First attempt: 30 XP · Second: 20 XP · Third: 10 XP'}
          </Text>
        </View>
      );
    }

    if (activity === 'Red') {
      const isDareBusy =
        dareVerificationState === 'uploading' ||
        dareVerificationState === 'analyzing';
      const canSubmitDare =
        dareLevel === 'Skip' ||
        (!!dareEvidence &&
          dareRetryAllowed &&
          dareVerificationState !== 'pending' &&
          dareVerificationResult?.status !== 'completed');

      return (
        <View>
          {renderExitButton()}
          <Text style={styles.activityEmoji}>❤️</Text>
          <Text style={styles.heading}>Dare Roulette</Text>
          <Text style={styles.question}>{activeDare}</Text>

          <TextInput
            style={styles.input}
            multiline
            value={dareInput}
            onChangeText={setDareInput}
            placeholder="Type your funny response..."
            placeholderTextColor="#777"
            maxLength={500}
            editable={!isDareBusy && !finished}
          />

          <Text style={styles.description}>
            How much of the dare did you complete?
          </Text>

          {(['Complete', 'Partial', 'Skip'] as const).map(level => (
            <TouchableOpacity
              key={level}
              style={[
                styles.option,
                dareLevel === level && styles.selectedOption,
                (isDareBusy || finished) && styles.disabledOption,
              ]}
              disabled={isDareBusy || finished}
              onPress={() => setDareLevel(level)}>
              <Text style={styles.optionText}>{level}</Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.smallText}>
            Complete: 30 XP · Partial: 15 XP · Skip: 0 XP
          </Text>

          {dareLevel !== 'Skip' && (
            <View style={styles.dareEvidenceCard}>
              <Text style={styles.dareEvidenceTitle}>PHOTO OR VIDEO EVIDENCE</Text>
              <Text style={styles.dareEvidenceDescription}>
                Add evidence for AI review. A photo is viewed as an image; a
                video is represented by up to three selected frames.
              </Text>
              <View style={styles.dareEvidenceButtons}>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isDareBusy || isSelectingDareEvidence || finished}
                  style={styles.dareEvidenceButton}
                  onPress={() => chooseDareEvidence('camera', 'photo')}>
                  <Text style={styles.dareEvidenceButtonText}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isDareBusy || isSelectingDareEvidence || finished}
                  style={styles.dareEvidenceButton}
                  onPress={() => chooseDareEvidence('gallery', 'photo')}>
                  <Text style={styles.dareEvidenceButtonText}>Choose Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isDareBusy || isSelectingDareEvidence || finished}
                  style={styles.dareEvidenceButton}
                  onPress={() => chooseDareEvidence('camera', 'video')}>
                  <Text style={styles.dareEvidenceButtonText}>Record Video</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isDareBusy || isSelectingDareEvidence || finished}
                  style={styles.dareEvidenceButton}
                  onPress={() => chooseDareEvidence('gallery', 'video')}>
                  <Text style={styles.dareEvidenceButtonText}>Choose Video</Text>
                </TouchableOpacity>
              </View>

              {isSelectingDareEvidence && (
                <View style={styles.dareBusyRow}>
                  <ActivityIndicator color="#FBBF24" />
                  <Text style={styles.dareBusyText}>Opening media picker…</Text>
                </View>
              )}

              {dareEvidence && (
                <View style={styles.darePreviewCard}>
                  {dareEvidence.type === 'photo' ? (
                    <Image
                      source={{uri: dareEvidence.uri}}
                      style={styles.darePhotoPreview}
                      resizeMode="cover"
                      accessibilityLabel="Selected dare photo preview"
                    />
                  ) : (
                    <Video
                      source={{uri: dareEvidence.uri}}
                      style={styles.dareVideoPreview}
                      resizeMode="contain"
                      paused
                      controls
                      onError={error =>
                        console.error('Dare video preview failed:', error)
                      }
                    />
                  )}
                  <Text style={styles.dareEvidenceMeta} numberOfLines={1}>
                    {dareEvidence.fileName} ·{' '}
                    {(dareEvidence.fileSize / (1024 * 1024)).toFixed(1)} MB
                    {dareEvidence.durationSeconds
                      ? ` · ${Math.round(dareEvidence.durationSeconds)} sec`
                      : ''}
                  </Text>
                  <TouchableOpacity
                    disabled={isDareBusy || finished}
                    style={styles.dareReplaceButton}
                    onPress={() => {
                      setDareEvidence(null);
                      setDareVerificationResult(null);
                      setDareVerificationState('idle');
                      setDareVerificationMessage('');
                      setDareUploadProgress(0);
                      retrySubmissionId.current = null;
                    }}>
                    <Text style={styles.dareReplaceText}>
                      Cancel / Replace Evidence
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.darePrivacyText}>
                Your response and evidence are sent securely to the configured
                AI provider for analysis. Mystora does not retain evidence
                after processing; provider retention depends on its terms. AI
                cannot prove who performed an activity.
              </Text>
              {!getDareApiBaseUrl() && (
                <Text style={styles.dareSetupWarning}>
                  AI verification is not configured in this app build. Your
                  evidence will not be uploaded until a secure backend URL is
                  configured.
                </Text>
              )}

              {(dareVerificationState === 'uploading' ||
                dareVerificationState === 'analyzing') && (
                <View style={styles.dareStatusCard}>
                  <View style={styles.dareBusyRow}>
                    <ActivityIndicator color="#FBBF24" />
                    <Text style={styles.dareBusyText}>
                      {dareVerificationMessage}
                    </Text>
                  </View>
                  {dareVerificationState === 'uploading' && (
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {width: `${dareUploadProgress}%`},
                        ]}
                      />
                    </View>
                  )}
                  <TouchableOpacity
                    style={styles.dareReplaceButton}
                    onPress={cancelDareVerificationUpload}>
                    <Text style={styles.dareReplaceText}>Cancel Submission</Text>
                  </TouchableOpacity>
                </View>
              )}

              {dareVerificationState === 'result' &&
                dareVerificationResult && (
                  <View style={styles.dareStatusCard}>
                    <Text style={styles.dareResultTitle}>
                      {dareVerificationResult.status === 'completed'
                        ? 'Verification successful'
                        : dareVerificationResult.status === 'unclear'
                          ? 'We could not tell yet'
                          : 'This evidence may not match'}
                    </Text>
                    <Text style={styles.dareEvidenceDescription}>
                      {dareVerificationResult.explanation}
                    </Text>
                    <Text style={styles.dareConfidenceText}>
                      Confidence estimate:{' '}
                      {Math.round(dareVerificationResult.confidence * 100)}%
                      {' · '}Attempt {dareAttemptCount} of {dareMaxAttempts}
                    </Text>
                    {!!dareVerificationResult.retry_suggestion && (
                      <Text style={styles.dareEvidenceDescription}>
                        Suggestion: {dareVerificationResult.retry_suggestion}
                      </Text>
                    )}
                  </View>
                )}

              {dareVerificationMessage !== '' &&
                dareVerificationState !== 'uploading' &&
                dareVerificationState !== 'analyzing' && (
                  <Text
                    style={
                      dareVerificationState === 'pending'
                        ? styles.darePendingText
                        : styles.dareErrorText
                    }>
                    {dareVerificationMessage}
                  </Text>
                )}

              {dareVerificationState === 'pending' && (
                <View style={styles.darePendingCard}>
                  <Text style={styles.darePendingTitle}>Review pending</Text>
                  <Text style={styles.dareEvidenceDescription}>
                    No administrator review interface is available yet. No
                    approval or XP award has occurred.
                  </Text>
                </View>
              )}
            </View>
          )}

          <TouchableOpacity
            disabled={
              !canSubmitDare ||
              isDareBusy ||
              isSelectingDareEvidence ||
              dareVerificationState === 'pending'
            }
            style={[
              styles.mainButton,
              (!canSubmitDare || isDareBusy) && styles.disabledMainButton,
            ]}
            onPress={submitDare}>
            <Text style={styles.buttonText}>
              {dareLevel === 'Skip'
                ? 'Skip Dare'
                : dareVerificationResult && dareRetryAllowed
                  ? 'Retry AI Verification'
                  : 'Submit for AI Verification'}
            </Text>
          </TouchableOpacity>

          {dareVerificationState === 'result' &&
            dareVerificationResult &&
            !dareRetryAllowed && (
              <TouchableOpacity
                style={styles.dareReviewButton}
                onPress={async () => {
                  await requestDareManualReview();
                }}>
                <Text style={styles.buttonText}>Request Manual Review</Text>
              </TouchableOpacity>
            )}
        </View>
      );
    }

    if (activity === 'Gold') {
      return (
        <View>
          {renderExitButton()}
          <Text style={styles.activityEmoji}>💛</Text>
          <Text style={styles.heading}>Treasure Hunt</Text>

          <View style={styles.clueCard}>
            <Text style={styles.clueLabel}>YOUR TREASURE CLUE</Text>
            <Text style={styles.question}>{activeClue.question}</Text>
          </View>

          <TextInput
            style={styles.input}
            value={answerInput}
            onChangeText={setAnswerInput}
            placeholder="Enter your answer..."
            placeholderTextColor="#777"
          />

          <TouchableOpacity style={styles.mainButton} onPress={answerClue}>
            <Text style={styles.buttonText}>Find Treasure</Text>
          </TouchableOpacity>

          <Text style={styles.smallText}>
            {replayingCompletedActivity
              ? 'Replay for fun. XP for this box has already been claimed.'
              : 'Solve the clue to earn 45 XP.'}
          </Text>
        </View>
      );
    }


if (activity === 'Blue') {
  return (
    <View>
      {renderExitButton()}

      <Text style={styles.activityEmoji}>💙</Text>
      <Text style={styles.heading}>Memory Challenge</Text>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            memoryVisible
              ? styles.memoryProgressVisible
              : styles.memoryProgressHidden,
          ]}
        />
      </View>

      {memoryVisible ? (
        <>
          <Text style={styles.description}>
            Memorize these four symbols! They will disappear in 5 seconds.
          </Text>

          <Text style={styles.memory}>
            {activeMemorySymbols.join(' ')}
          </Text>

          <Text style={styles.feedback}>Look carefully! 👀</Text>
        </>
      ) : (
        <>
          <Text style={styles.description}>
            The symbols have disappeared!
          </Text>

          <Text style={styles.memory}>❓ ❓ ❓ ❓</Text>

          <Text style={styles.description}>
            Enter the four symbols in the same order:
          </Text>

          <TextInput
            style={styles.input}
            value={memoryInput}
            onChangeText={setMemoryInput}
            placeholder="Enter the 4 symbols..."
            placeholderTextColor="#777"
          />

          <TouchableOpacity
            style={styles.mainButton}
            onPress={answerMemory}>
            <Text style={styles.buttonText}>Check Sequence</Text>
          </TouchableOpacity>
        </>
      )}

      <Text style={styles.smallText}>
        {replayingCompletedActivity
          ? 'Replay for fun. XP for this box has already been claimed.'
          : 'Each correctly remembered position earns 10 XP. Maximum: 40 XP.'}
      </Text>
    </View>
  );
}

    if (activity === 'Green') {
      const current = activeWords[questionIndex];

      return (
        <View>
          {renderExitButton()}
          <Text style={styles.activityEmoji}>💚</Text>
          <Text style={styles.heading}>Word Wizard</Text>

          <Text style={styles.description}>
            Word {questionIndex + 1} of {activeWords.length}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {width: `${((questionIndex + 1) / activeWords.length) * 100}%`},
              ]}
            />
          </View>

          <Text style={styles.memory}>{current.scrambled}</Text>
          <Text style={styles.question}>
            Unscramble the letters to find the word.
          </Text>

          <TextInput
            style={styles.input}
            value={answerInput}
            onChangeText={setAnswerInput}
            placeholder="Enter the correct word..."
            placeholderTextColor="#777"
            autoCapitalize="characters"
          />

          <TouchableOpacity style={styles.mainButton} onPress={answerWord}>
            <Text style={styles.buttonText}>Submit Word</Text>
          </TouchableOpacity>

          <Text style={styles.smallText}>
            {replayingCompletedActivity
              ? 'Replay for fun. XP for this box has already been claimed.'
              : 'Solve all three words to earn 30 XP.'}
          </Text>
        </View>
      );
    }

    return (
      <View>
        {renderExitButton()}
        <Text style={styles.activityEmoji}>🌟</Text>
        <Text style={styles.heading}>Daily Mystery</Text>

        <View style={styles.clueCard}>
          <Text style={styles.clueLabel}>TODAY'S RIDDLE</Text>
          <Text style={styles.question}>{activeDaily.question}</Text>
        </View>

        {activeDaily.options.map(option => (
          <TouchableOpacity
            key={option}
            style={styles.option}
            disabled={dailyWaiting}
            onPress={() => answerDaily(option.toLowerCase())}>
            <Text style={styles.optionText}>{option}</Text>
          </TouchableOpacity>
        ))}

        {!!dailyFeedback && (
          <Text style={styles.feedback}>{dailyFeedback}</Text>
        )}

        {dailyWaiting && (
          <TouchableOpacity style={styles.mainButton} onPress={finishDaily}>
            <Text style={styles.buttonText}>Collect XP</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.smallText}>
          First attempt: 20 XP · Second: 15 XP · Third: 10 XP
        </Text>
      </View>
    );
  };

  const renderTab = () => {
    if (tab === 'Instructions' && instructionActivity) {
      return (
        <GameInstructionsScreen
          activity={instructionActivity}
          completed={completed.includes(instructionActivity)}
          onBack={() =>
            setTab(instructionActivity === 'Daily' ? 'Home' : 'Games')
          }
          onStart={() => launchActivity(instructionActivity)}
        />
      );
    }

    if (tab === 'Leaderboard') {
      return (
        <LeaderboardScreen
          playerName={playerName}
          totalXP={totalXP}
          level={currentLevel.level}
          onExplore={() => setTab('Games')}
        />
      );
    }

    if (tab === 'Settings') {
      return (
        <SettingsScreen
          email={email}
          isSigningOut={isSigningOut}
          musicEnabled={isMusicEnabled}
          musicError={musicPlaybackError}
          musicStatus={musicPlaybackStatus}
          vibrationEnabled={isVibrationEnabled}
          onMusicChange={enabled => {
            setIsMusicEnabled(enabled);
            setMusicPlaybackStatus(enabled ? 'loading' : 'off');
            setMusicPlaybackError(null);
          }}
          onVibrationChange={() =>
            setIsVibrationEnabled(enabled => !enabled)
          }
          onSignOut={confirmSignOut}
        />
      );
    }

    if (tab === 'Games') {
      return (
        <View>
          <Text style={styles.pageEyebrow}>THE FIVE CRYSTAL WORLDS</Text>
          <Text style={styles.pageTitle}>Choose Your World</Text>
          <Text style={styles.pageDescription}>
            Each journey holds one challenge and a crystal waiting to be restored.
          </Text>

          <View style={styles.difficultyCard}>
            <Text style={styles.difficultyCardTitle}>CHALLENGE INTENSITY</Text>
            <View style={styles.difficultyRow}>
              {(['Easy', 'Medium', 'Hard', 'Expert'] as Difficulty[]).map(
                level => (
                  <TouchableOpacity
                    key={level}
                    accessibilityRole="button"
                    accessibilityLabel={`${level} difficulty`}
                    style={[
                      styles.difficultyButton,
                      difficulty === level && styles.selectedDifficulty,
                    ]}
                    onPress={() => setDifficulty(level)}>
                    <Text
                      style={[
                        styles.difficultyText,
                        difficulty === level && styles.selectedDifficultyText,
                      ]}>
                      {level}
                    </Text>
                  </TouchableOpacity>
                ),
              )}
            </View>
          </View>

          {WORLDS.map(world => {
            const completedWorld = completed.includes(world.id);
            const gameTitle =
              world.id === 'Purple'
                ? 'Brain Quiz'
                : world.id === 'Red'
                  ? 'Dare Roulette'
                  : world.id === 'Gold'
                    ? 'Treasure Hunt'
                    : world.id === 'Blue'
                      ? 'Memory Challenge'
                      : 'Word Wizard';

            return (
              <TouchableOpacity
                key={world.id}
                accessibilityRole="button"
                accessibilityLabel={`${completedWorld ? 'Replay' : 'Play'} ${gameTitle}`}
                activeOpacity={0.88}
                disabled={!progressLoaded || !progressCanBeSaved}
                onPress={() => startActivity(world.id)}
                style={[
                  styles.worldCard,
                  {borderColor: `${world.accent}88`},
                ]}>
                <ArtworkBackground
                  source={WORLD_ARTWORK[world.id]}
                  imageStyle={styles.worldCardArtwork}
                  style={styles.worldCardBackground}>
                  <View style={styles.worldCardShade} />
                  <View style={styles.worldCardContent}>
                    <Text style={styles.worldCardCrystal}>
                      {world.crystal.toUpperCase()}
                    </Text>
                    <Text style={styles.worldCardName}>{world.name}</Text>
                    <Text style={styles.worldCardStory} numberOfLines={2}>
                      {world.description}
                    </Text>
                    <View style={styles.worldCardFooter}>
                      <Text style={styles.worldCardGame}>{gameTitle}</Text>
                      <View
                        style={[
                          styles.worldCardAction,
                          {backgroundColor: world.accent},
                        ]}>
                        <Text style={styles.worldCardActionText}>
                          {completedWorld ? 'Replay' : 'Enter'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </ArtworkBackground>
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }

    if (tab === 'Gameplay' || tab === 'Results') {
      return activity ? (
        renderActivity()
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.infoTitle}>No active challenge</Text>
          <TouchableOpacity
            style={styles.mainButton}
            onPress={() => setTab('Games')}>
            <Text style={styles.buttonText}>Choose a world</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (tab === 'Rewards') {
      return (
        <View>
          <Text style={styles.pageTitle}>🎁 Rewards</Text>

          <View style={styles.xpCard}>
            <View style={styles.xpSummary}>
              <Text style={styles.xpLabel}>YOUR TOTAL XP</Text>
              <Text style={styles.xpNumber}>{totalXP}</Text>
              <Text style={styles.xpCaption}>Keep playing to earn more!</Text>
            </View>
          </View>

          {renderStreakCard()}

          <View style={styles.spinCard}>
            <Text style={styles.infoEmoji}>🎡</Text>
            <Text style={styles.infoTitle}>Daily Mystery Spin</Text>
            <Text style={styles.spinCaption}>
              One free spin each day · win up to 100 XP
            </Text>
            <View
              style={[
                styles.wheelContainer,
                {width: wheelSize, height: wheelSize},
              ]}>
              <View style={styles.wheelPointer} />
              <Animated.View
                style={[
                  styles.wheel,
                  {
                    width: wheelSize,
                    height: wheelSize,
                    borderRadius: wheelSize / 2,
                    transform: [
                      {
                        rotate: wheelRotation.interpolate({
                          inputRange: [0, 360],
                          outputRange: ['0deg', '360deg'],
                          extrapolate: 'extend',
                        }),
                      },
                    ],
                  },
                ]}>
                {spinRewards.map((value, index) => {
                  const angle = (index * Math.PI) / 3;
                  const labelSize = 42;
                  const radius = wheelSize * 0.32;
                  const center = wheelSize / 2;
                  const left =
                    center + Math.sin(angle) * radius - labelSize / 2;
                  const top =
                    center - Math.cos(angle) * radius - labelSize / 2;

                  return (
                    <View
                      key={value}
                      style={[
                        styles.wheelRewardLabel,
                        {left, top, backgroundColor: spinRewardColors[index]},
                      ]}>
                      <Text style={styles.wheelText}>+{value}</Text>
                    </View>
                  );
                })}
              </Animated.View>
              <View pointerEvents="none" style={styles.wheelHub}>
                <Text style={styles.wheelHubText}>XP</Text>
              </View>
            </View>
            {spinDate === getLocalDateKey() ? (
              <Text
                accessibilityLabel={`Spin reward received: ${spinReward} XP`}
                style={styles.infoDescription}>
                Reward received: +{spinReward} XP
              </Text>
            ) : (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Spin for free today"
                style={styles.mainButton}
                disabled={
                  !progressLoaded || !progressCanBeSaved || isSpinning
                }
                onPress={spinWheel}>
                <Text style={styles.buttonText}>
                  {!progressLoaded
                    ? 'Loading rewards...'
                    : !progressCanBeSaved
                      ? 'Progress unavailable'
                    : isSpinning
                      ? 'Spinning...'
                      : 'Spin for Free'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {(spinHistory.length > 0 || streakHistory.length > 0) && (
            <View style={styles.historyCard}>
              <Text style={styles.infoTitle}>Reward History</Text>
              {spinHistory.slice(-5).reverse().map(item => (
                <Text key={`spin-${item.date}`} style={styles.historyText}>
                  🎡 {item.date}: +{item.reward} XP spin reward
                </Text>
              ))}
              {streakHistory.slice(-5).reverse().map(item => (
                <Text key={`streak-${item.date}`} style={styles.historyText}>
                  🔥 {item.date}: Day {item.streak}, +{item.reward} XP
                </Text>
              ))}
            </View>
          )}

          {renderAchievements()}
        </View>
      );
    }

    if (tab === 'Collection') {
      const boxItems = completed.filter(item => item !== 'Daily');

      return (
        <View>
          <Text style={styles.pageTitle}>📦 Collection</Text>
          <Text style={styles.description}>
            Five crystals. Five worlds. Your legend is taking shape.
          </Text>
          <View style={styles.collectionSummary}>
            <Text style={styles.collectionSummaryValue}>
              {boxItems.length}/5
            </Text>
            <Text style={styles.collectionSummaryText}>
              crystals restored
            </Text>
          </View>

          {boxItems.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.bigEmoji}>◇</Text>
              <Text style={styles.infoTitle}>Your collection awaits</Text>
              <Text style={styles.infoDescription}>
                Restore your first world to awaken its crystal.
              </Text>
            </View>
          ) : null}
          <View style={styles.collectionGallery}>
            {WORLDS.map(world => {
              const restored = completed.includes(world.id);
              const item = world.id;
              return (
              <View
                key={item}
                style={[
                  styles.collectionItem,
                  restored
                    ? collectionWorldStyles[item].card
                    : styles.collectionLockedCard,
                ]}>
                <View
                  style={[
                    styles.collectionIcon,
                    restored
                      ? collectionWorldStyles[item].icon
                      : styles.collectionLockedIcon,
                  ]}>
                  <Text
                    style={[
                      styles.collectionEmoji,
                      restored
                        ? collectionWorldStyles[item].sigil
                        : styles.collectionLockedSigil,
                    ]}>
                    {restored ? '◈' : '◇'}
                  </Text>
                </View>
                <View style={styles.collectionDetails}>
                  <Text style={styles.collectionText}>{world.crystal}</Text>
                  <Text style={styles.collectionLore}>{world.name}</Text>
                  <Text
                    style={[
                      styles.completedLabel,
                      !restored && styles.lockedCollectionLabel,
                    ]}>
                    {restored ? 'RESTORED' : 'AWAITING RESTORATION'}
                  </Text>
                </View>
              </View>
            );
            })}
          </View>

          {completed.includes('Daily') && (
            <View
              style={[
                styles.collectionItem,
                {
                  borderLeftColor: colours.Daily,
                  backgroundColor: `${colours.Daily}25`,
                },
              ]}>
              <View
                style={[
                  styles.collectionIcon,
                  {backgroundColor: `${colours.Daily}40`},
                ]}>
                <Text style={styles.collectionEmoji}>🌟</Text>
              </View>
              <View style={styles.collectionDetails}>
                <Text style={styles.collectionText}>Daily Mystery</Text>
                <Text style={styles.completedLabel}>COMPLETED ✓</Text>
              </View>
            </View>
          )}
        </View>
      );
    }

    if (tab === 'Profile') {
      return (
        <View>
          <Text style={styles.pageTitle}>👤 Player Profile</Text>

          <View style={styles.profileCard}>
            <View style={styles.profilePhotoFrame}>
              {profilePictureUri ? (
                <Image
                  source={{uri: profilePictureUri}}
                  style={styles.profilePhoto}
                  resizeMode="cover"
                  accessibilityLabel="Profile photo"
                />
              ) : (
                <Text style={styles.profilePhotoPlaceholder}>👤</Text>
              )}
            </View>
            <Text style={styles.profilePhotoHint}>
              {profilePictureUri ? 'Your profile photo' : 'Add a profile photo'}
            </Text>
            <View style={styles.profilePhotoActions}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Choose profile photo from gallery"
                style={styles.profilePhotoButton}
                onPress={() => chooseProfilePicture('gallery')}>
                <Text style={styles.profilePhotoButtonText}>🖼  Gallery</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Take profile photo with camera"
                style={styles.profilePhotoButton}
                onPress={() => chooseProfilePicture('camera')}>
                <Text style={styles.profilePhotoButtonText}>📷  Camera</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.profileName}>{playerName}</Text>
            <Text style={styles.profileEmail}>{email}</Text>
            <View style={styles.profileDivider} />
            <Text style={styles.xpNumber}>{totalXP} XP</Text>
            <Text style={styles.description}>Total experience points</Text>
            <Text style={styles.profileLevel}>
              Level {currentLevel.level} · {currentLevel.title}
            </Text>
            <View style={styles.profileProgressTrack}>
              <View
                style={[
                  styles.profileProgressFill,
                  {width: `${levelProgress}%`},
                ]}
              />
            </View>
            <Text style={styles.profileLevelProgress}>
              {nextLevelXP === null
                ? 'Maximum level reached'
                : `${totalXP} / ${nextLevelXP} XP · ${nextLevelXP - totalXP} XP to next level`}
            </Text>
            <View style={styles.profileMetricRow}>
              <View style={styles.profileMetric}>
                <Text style={styles.profileMetricValue}>
                  {completed.filter(item => item !== 'Daily').length}/5
                </Text>
                <Text style={styles.profileMetricLabel}>Worlds restored</Text>
              </View>
              <View style={styles.profileMetric}>
                <Text style={styles.profileMetricValue}>{streak}</Text>
                <Text style={styles.profileMetricLabel}>Current streak</Text>
              </View>
              <View style={styles.profileMetric}>
                <Text style={styles.profileMetricValue}>{longestStreak}</Text>
                <Text style={styles.profileMetricLabel}>Best streak</Text>
              </View>
            </View>
            <View style={styles.profileAchievementSummary}>
              <Text style={styles.profileAchievementLabel}>Achievements</Text>
              <Text style={styles.profileAchievementCount}>
                {
                  ACHIEVEMENTS.filter(achievement =>
                    unlockedAchievements.includes(achievement.id),
                  ).length
                }
                /{ACHIEVEMENTS.length}
              </Text>
            </View>
          </View>

          {renderAchievements()}

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open Settings"
            onPress={() => setTab('Settings')}
            style={styles.settingsLink}>
            <Text style={styles.settingsLinkTitle}>Settings & account</Text>
            <Text style={styles.settingsLinkArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            disabled={isSigningOut}
            style={styles.signOutButton}
            onPress={confirmSignOut}>
            <Text style={styles.buttonText}>
              {isSigningOut ? 'Signing out...' : 'Sign Out'}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View>
        <View style={styles.header}>
          <View style={styles.brandContainer}>
            <BrandMark />
            <View style={styles.brandTextContainer}>
              <Text numberOfLines={1} style={styles.brand}>Mystora</Text>
              <Text numberOfLines={1} style={styles.tagline}>
                UNLOCK THE UNEXPECTED
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                isVibrationEnabled
                  ? 'Turn vibration off'
                  : 'Turn vibration on'
              }
              style={styles.muteButton}
              onPress={() =>
                setIsVibrationEnabled(enabled => !enabled)
              }>
              <Text style={styles.muteButtonText}>
                {isVibrationEnabled ? '✣' : '○'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.logoutSmall}
              disabled={isSigningOut}
              onPress={confirmSignOut}>
              <Text style={styles.logoutText}>
                {isSigningOut ? '...' : 'Logout'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.welcomeSection}>
          <View style={styles.welcomeIdentity}>
            <View style={styles.welcomeAvatarFrame}>
              {profilePictureUri ? (
                <Image
                  source={{uri: profilePictureUri}}
                  style={styles.welcomeAvatar}
                  resizeMode="cover"
                  accessibilityLabel="Your profile photo"
                />
              ) : (
                <Text style={styles.welcomeAvatarInitial}>
                  {playerName.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.welcomeCopy}>
              <Text style={styles.welcomeText}>WELCOME BACK</Text>
              <Text numberOfLines={1} style={styles.playerName}>
                {playerName}
              </Text>
            </View>
            <View style={styles.levelPill}>
              <Text style={styles.levelPillCaption}>LEVEL</Text>
              <Text style={styles.levelPillValue}>{currentLevel.level}</Text>
            </View>
          </View>
          <Text style={styles.welcomeStory}>
            Five worlds have lost their light. Your adventure begins now.
          </Text>
        </View>

        <View style={styles.xpCard}>
          <View style={styles.xpSummary}>
            <Text style={styles.xpLabel}>YOUR EXPERIENCE</Text>
            <Text style={styles.xpNumber}>
              {progressLoaded ? `${totalXP} XP` : 'Loading...'}
            </Text>
            <Text style={styles.xpCaption}>
              {progressLoaded
                ? `Level ${currentLevel.level} · ${currentLevel.title}`
                : 'Loading player level'}
            </Text>
            <View style={styles.levelProgressTrack}>
              <View
                style={[
                  styles.levelProgressFill,
                  {width: `${levelProgress}%`},
                ]}
              />
            </View>
            <Text style={styles.xpCaption}>
              {!progressLoaded
                ? 'Preparing your progress...'
                : nextLevelXP === null
                ? 'Maximum level reached'
                : `${totalXP} / ${nextLevelXP} XP · ${nextLevelXP - totalXP} XP to next level`}
            </Text>
          </View>
          <Text style={styles.xpEmoji}>⭐</Text>
        </View>

        {renderStreakCard()}

        <View style={styles.exploreCard}>
          <Text style={styles.sectionTitle}>Choose Your Mystery Box</Text>
          <Text style={styles.sectionSubtitle}>
            Five magical worlds are waiting beyond the portal.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Explore worlds"
            activeOpacity={0.85}
            onPress={() => setTab('Games')}
            style={styles.exploreButton}>
            <Text style={styles.exploreButtonText}>Explore all five worlds</Text>
            <Text style={styles.exploreButtonArrow}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.homeShortcuts}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open Collection from Home"
            onPress={() => setTab('Collection')}
            style={styles.homeShortcut}>
            <Text style={styles.shortcutSigil}>◇</Text>
            <Text style={styles.shortcutLabel}>Collection</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open local Leaderboard"
            onPress={() => setTab('Leaderboard')}
            style={styles.homeShortcut}>
            <Text style={styles.shortcutSigil}>♜</Text>
            <Text style={styles.shortcutLabel}>Hall of Legends</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => setTab('Settings')}
            style={styles.homeShortcut}>
            <Text style={styles.shortcutSigil}>⚙</Text>
            <Text style={styles.shortcutLabel}>Settings</Text>
          </TouchableOpacity>
        </View>

        <ArtworkBackground
          source={WORLD_ARTWORK.Daily}
          imageStyle={styles.dailyArtwork}
          style={styles.dailyCard}>
          <View style={styles.dailyArtworkTint} />
          <View style={styles.dailyTop}>
            <Text style={styles.dailyEmoji}>🌟</Text>
            <View style={styles.flexContent}>
              <Text style={styles.dailyTitle}>Daily Mystery</Text>
              <Text style={styles.dailySubtitle}>
                A new riddle is waiting for you!
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.dailyButton,
              (!progressLoaded ||
                !progressCanBeSaved ||
                dailyCompletedDate === getLocalDateKey()) &&
                styles.disabledDailyButton,
            ]}
            disabled={
              !progressLoaded ||
              !progressCanBeSaved ||
              dailyCompletedDate === getLocalDateKey()
            }
            onPress={() => startActivity('Daily')}>
            <Text style={styles.dailyButtonText}>
              {!progressLoaded
                ? 'Loading your progress...'
                : !progressCanBeSaved
                  ? 'Progress unavailable'
                : dailyCompletedDate === getLocalDateKey()
                  ? 'Completed Today ✓'
                  : 'Try Daily Mystery →'}
            </Text>
          </TouchableOpacity>
        </ArtworkBackground>
      </View>
    );
  };

  return (
    <View style={[styles.container, {paddingTop: insets.top}]}>
      <StatusBar barStyle="light-content" />
      <MysticBackdrop />
      <BackgroundMusicPlayer
        enabled={isMusicEnabled}
        onReady={() => setMusicPlaybackStatus('playing')}
        onError={error => {
          console.error('Background music playback failed:', error);
          setMusicPlaybackStatus('error');
          setMusicPlaybackError(
            'The soundtrack could not be played. Check your device audio and try again.',
          );
          setIsMusicEnabled(false);
        }}
      />

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <Animated.View style={screenTransitionStyle}>
          {activity ? (
            <ArtworkBackground
              source={WORLD_ARTWORK[activity]}
              imageStyle={styles.activityArtwork}
              style={[
                styles.activityPanel,
                {
                  backgroundColor: activityBackgrounds[activity],
                  borderColor: colours[activity],
                },
              ]}>
              <View style={styles.activityTint} />
              <View style={styles.activityTopline}>
                <Text style={styles.activityWorldLabel}>
                  {activity === 'Daily'
                    ? 'DAILY PORTAL'
                    : WORLDS.find(world => world.id === activity)?.name.toUpperCase()}
                </Text>
                <Text style={styles.activityCrystalLabel}>
                  {activity === 'Daily'
                    ? 'MYSTERY OF THE DAY'
                    : WORLDS.find(world => world.id === activity)?.crystal.toUpperCase()}
                </Text>
              </View>
              {renderActivity()}
            </ArtworkBackground>
          ) : (
            renderTab()
          )}
        </Animated.View>
      </ScrollView>

      {openingActivity && (
        <View style={styles.openingOverlay}>
          <Animated.View
            style={[
              styles.openingBox,
              {
                transform: [{scale: openingScale}],
              },
            ]}>
            <Animated.Text
              style={[
                styles.openingGlow,
                {
                  opacity: openingGlow,
                },
              ]}>
              ✦
            </Animated.Text>
            <Text style={styles.openingEmoji}>
              {openingActivity === 'Purple'
                ? '💜'
                : openingActivity === 'Red'
                  ? '❤️'
                  : openingActivity === 'Gold'
                    ? '💛'
                    : openingActivity === 'Blue'
                      ? '💙'
                      : openingActivity === 'Green'
                        ? '💚'
                        : '🌟'}
            </Text>
            <Text style={styles.openingTitle}>Opening Mystery Box...</Text>
          </Animated.View>
        </View>
      )}

      {!activity && (
        <View style={[styles.bottomNav, {paddingBottom: Math.max(insets.bottom, 10)}]}>
          {([
            ['Home', '⌂', 'Home'],
            ['Games', '◇', 'Worlds'],
            ['Rewards', '✧', 'Rewards'],
            ['Collection', '▧', 'Collection'],
            ['Leaderboard', '♜', 'Rank'],
            ['Profile', '◉', 'Profile'],
          ] as [Tab, string, string][]).map(([item, icon, label]) => (
            <TouchableOpacity
              key={item}
              accessibilityRole="button"
              accessibilityLabel={item === 'Games' ? 'Game Selection' : item}
              disabled={isSpinning}
              onPress={() => setTab(item)}
              style={styles.navItem}>
              <Text style={[styles.navIcon, tab === item && styles.activeNavText]}>
                {icon}
              </Text>
              <Text style={[styles.navText, tab === item && styles.activeNavText]}>
                {label}
              </Text>
              {tab === item && <View style={styles.navIndicator} />}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080A17',
  },
  openingOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
    backgroundColor: 'rgba(8, 10, 23, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openingBox: {
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: '#20183F',
    borderWidth: 3,
    borderColor: '#B8A0FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openingGlow: {
    position: 'absolute',
    top: 12,
    color: '#FBBF24',
    fontSize: 34,
  },
  openingEmoji: {
    fontSize: 66,
  },
  openingTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 12,
  },
  scrollArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 21,
    paddingTop: 20,
    paddingBottom: 34,
    flexGrow: 1,
  },
  activityPanel: {
    borderWidth: 1,
    borderRadius: 26,
    padding: 19,
    marginVertical: 10,
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 5,
    overflow: 'hidden',
  },
  activityArtwork: {
    opacity: 0.28,
    borderRadius: 26,
  },
  activityTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(9, 10, 22, 0.36)',
    borderRadius: 26,
  },
  activityTopline: {
    alignItems: 'center',
    borderBottomColor: 'rgba(226, 218, 255, 0.12)',
    borderBottomWidth: 1,
    marginBottom: 14,
    paddingBottom: 12,
  },
  activityWorldLabel: {
    color: '#F6D28B',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.7,
  },
  activityCrystalLabel: {
    color: '#C9C4DE',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 5,
  },
  brandContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  brandTextContainer: {
    flexShrink: 1,
    minWidth: 0,
    marginLeft: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 5,
    marginLeft: 6,
  },
  muteButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#191C32',
    borderWidth: 1,
    borderColor: '#333552',
    alignItems: 'center',
    justifyContent: 'center',
  },
  muteButtonText: {
    color: '#E8D8FF',
    fontSize: 21,
  },
  brand: {
    fontSize: 21,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  tagline: {
    color: '#C4A8FF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.6,
    marginTop: 3,
  },
  logoutSmall: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#191C32',
    borderWidth: 1,
    borderColor: '#333552',
  },
  logoutText: {
    color: '#E6E0F5',
    fontWeight: 'bold',
    fontSize: 12,
  },
  welcomeSection: {
    marginBottom: 22,
    borderRadius: 23,
    padding: 16,
    backgroundColor: 'rgba(23, 24, 46, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(156, 132, 223, 0.22)',
  },
  welcomeIdentity: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  welcomeAvatarFrame: {
    alignItems: 'center',
    backgroundColor: '#282344',
    borderColor: '#A991EC',
    borderRadius: 19,
    borderWidth: 1,
    height: 54,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 54,
  },
  welcomeAvatar: {
    height: '100%',
    width: '100%',
  },
  welcomeAvatarInitial: {
    color: '#F1DEFF',
    fontSize: 21,
    fontWeight: '900',
  },
  welcomeCopy: {
    flex: 1,
    marginLeft: 12,
    minWidth: 0,
  },
  levelPill: {
    alignItems: 'center',
    backgroundColor: 'rgba(246, 198, 106, 0.12)',
    borderColor: 'rgba(246, 198, 106, 0.35)',
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 52,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  levelPillCaption: {
    color: '#E5C47F',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  levelPillValue: {
    color: '#FFE7AC',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 1,
  },
  welcomeStory: {
    color: '#B4B3CA',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  exploreCard: {
    backgroundColor: 'rgba(27, 24, 46, 0.92)',
    borderColor: 'rgba(173, 146, 234, 0.28)',
    borderRadius: 21,
    borderWidth: 1,
    marginBottom: 10,
    padding: 17,
  },
  exploreButton: {
    alignItems: 'center',
    backgroundColor: '#5D4A86',
    borderColor: '#A38BD5',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    minHeight: 48,
    paddingHorizontal: 15,
  },
  exploreButtonText: {
    color: '#FBF7FF',
    fontSize: 13,
    fontWeight: '800',
  },
  exploreButtonArrow: {
    color: '#F3D28C',
    fontSize: 24,
    fontWeight: '700',
  },
  homeShortcuts: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 5,
  },
  homeShortcut: {
    alignItems: 'center',
    backgroundColor: 'rgba(23, 26, 43, 0.94)',
    borderColor: 'rgba(168, 162, 193, 0.17)',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 74,
    paddingHorizontal: 5,
    paddingVertical: 8,
  },
  shortcutSigil: {
    color: '#D5C2FF',
    fontSize: 20,
    fontWeight: '800',
  },
  shortcutLabel: {
    color: '#B9BCD0',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 3,
    textAlign: 'center',
  },
  welcomeText: {
    fontSize: 9,
    color: '#AAA8C5',
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  playerName: {
    fontSize: 21,
    color: '#FFFFFF',
    fontWeight: '900',
    marginTop: 3,
  },
  description: {
    fontSize: 14,
    color: '#B8BED0',
    textAlign: 'center',
    marginVertical: 8,
    lineHeight: 21,
  },
  xpCard: {
    backgroundColor: '#211D3D',
    borderWidth: 1,
    borderColor: '#5D4B8F',
    borderRadius: 23,
    padding: 19,
    marginBottom: 21,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.17,
    shadowRadius: 16,
    elevation: 4,
  },
  xpSummary: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  xpLabel: {
    color: '#D1C2FF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  xpNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FBBF24',
    marginTop: 6,
  },
  xpCaption: {
    fontSize: 11,
    color: '#C2C5D6',
    marginTop: 3,
  },
  xpEmoji: {
    fontSize: 48,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 7,
    letterSpacing: 0.15,
  },
  sectionSubtitle: {
    color: '#A6A9BD',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 15,
  },
  box: {
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 15,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 104,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 3,
  },
  boxIcon: {
    height: 55,
    width: 55,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  boxEmoji: {
    fontSize: 25,
  },
  boxSigil: {
    fontSize: 27,
    fontWeight: '900',
    textShadowColor: 'rgba(255,255,255,0.28)',
    textShadowRadius: 8,
  },
  boxDetails: {
    flex: 1,
    marginLeft: 13,
    marginRight: 7,
    minWidth: 0,
  },
  boxText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '900',
  },
  worldCrystalText: {
    color: '#E5D6FF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 3,
  },
  boxSubText: {
    fontSize: 10,
    color: '#C0C2D3',
    lineHeight: 15,
    marginTop: 4,
  },
  boxArrow: {
    fontSize: 26,
    color: '#C4B5FD',
    paddingHorizontal: 5,
  },
  worldStatus: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderColor: 'rgba(255,255,255,0.13)',
    borderRadius: 13,
    borderWidth: 1,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  worldStatusRestored: {
    backgroundColor: 'rgba(246, 198, 106, 0.15)',
    borderColor: 'rgba(246, 198, 106, 0.48)',
  },
  worldStatusText: {
    color: '#F7E5B8',
    fontSize: 20,
    fontWeight: '800',
  },
  dailyCard: {
    backgroundColor: '#302619',
    borderRadius: 23,
    padding: 18,
    marginTop: 24,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#A98445',
    shadowColor: '#D5A245',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3,
    overflow: 'hidden',
  },
  dailyArtwork: {
    borderRadius: 23,
    opacity: 0.3,
  },
  dailyArtworkTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(42, 30, 18, 0.58)',
  },
  dailyTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dailyEmoji: {
    color: '#FFD98E',
    fontSize: 34,
    marginRight: 12,
  },
  dailyTitle: {
    color: '#FFF4D9',
    fontSize: 18,
    fontWeight: 'bold',
  },
  dailySubtitle: {
    color: '#C8BFAE',
    fontSize: 12,
    marginTop: 4,
  },
  dailyButton: {
    backgroundColor: '#D7A74C',
    borderRadius: 15,
    padding: 14,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#F3D28B',
  },
  disabledDailyButton: {
    backgroundColor: '#585044',
    borderColor: '#726753',
  },
  dailyButtonText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 14,
  },
  difficultyRow: {
    flexDirection: 'row',
    marginBottom: 24,
    marginTop: 6,
  },
  difficultyButton: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 13,
    backgroundColor: '#181B30',
    borderWidth: 1,
    borderColor: '#363852',
  },
  selectedDifficulty: {
    backgroundColor: '#493776',
    borderColor: '#C4B0FF',
    shadowColor: '#9674F5',
    shadowOpacity: 0.28,
    shadowRadius: 9,
    elevation: 3,
  },
  difficultyText: {
    color: '#AAAEC3',
    textAlign: 'center',
    fontWeight: '700',
  },
  selectedDifficultyText: {
    color: '#FFFFFF',
  },
  levelProgressTrack: {
    height: 8,
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#131629',
    marginTop: 12,
    overflow: 'hidden',
  },
  levelProgressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#F4CB75',
  },
  progressTrack: {
    height: 8,
    width: '100%',
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginVertical: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#C5A9FF',
  },
  memoryProgressVisible: {
    width: '100%',
  },
  memoryProgressHidden: {
    width: '35%',
  },
  flexContent: {
    flex: 1,
  },
  streakCard: {
    backgroundColor: 'rgba(27, 24, 43, 0.92)',
    borderColor: 'rgba(233, 178, 98, 0.25)',
    borderWidth: 1,
    borderRadius: 21,
    padding: 16,
    marginBottom: 22,
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakEmoji: {
    color: '#F3B960',
    fontSize: 35,
    marginRight: 12,
  },
  streakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  streakDot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#22243A',
    borderWidth: 1,
    borderColor: '#3B3D55',
    justifyContent: 'center',
    alignItems: 'center',
  },
  streakDotActive: {
    backgroundColor: '#A76A2F',
    borderColor: '#F3CB82',
  },
  streakDotFinal: {
    borderWidth: 2,
    borderColor: '#F6D991',
  },
  streakDotText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  streakBonusText: {
    color: '#FDE68A',
    fontSize: 11,
    marginTop: 12,
    textAlign: 'center',
  },
  achievementsSection: {
    marginTop: 22,
  },
  spinCard: {
    backgroundColor: 'rgba(27, 25, 48, 0.94)',
    borderColor: 'rgba(170, 144, 235, 0.3)',
    borderWidth: 1,
    borderRadius: 23,
    padding: 20,
    alignItems: 'center',
    marginBottom: 18,
  },
  spinCaption: {
    color: '#AAB2C5',
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  wheelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
    overflow: 'visible',
  },
  wheelPointer: {
    position: 'absolute',
    top: 0,
    zIndex: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderTopWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FBBF24',
  },
  wheel: {
    borderWidth: 8,
    borderColor: '#E8C06F',
    backgroundColor: '#241B43',
    position: 'relative',
    shadowColor: '#B38CFF',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 5,
  },
  wheelRewardLabel: {
    position: 'absolute',
    width: 42,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  wheelText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  wheelHub: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 54,
    height: 54,
    marginLeft: -27,
    marginTop: -27,
    borderRadius: 27,
    backgroundColor: '#17172B',
    borderWidth: 2,
    borderColor: '#EAC974',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelHubText: {
    color: '#FBBF24',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  achievementCard: {
    backgroundColor: 'rgba(24, 27, 45, 0.94)',
    borderColor: 'rgba(168, 162, 193, 0.13)',
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  achievementIcon: {
    fontSize: 30,
    marginRight: 14,
  },
  achievementDetails: {
    flex: 1,
  },
  achievementStatus: {
    color: '#82879E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 7,
  },
  achievementUnlockedStatus: {
    color: '#F4D084',
  },
  unlockedAchievement: {
    borderWidth: 1,
    borderColor: 'rgba(245, 204, 118, 0.62)',
    backgroundColor: 'rgba(65, 50, 37, 0.58)',
  },
  historyCard: {
    backgroundColor: 'rgba(24, 27, 45, 0.94)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(168, 162, 193, 0.15)',
    padding: 16,
    marginBottom: 18,
  },
  historyText: {
    color: '#D1D5DB',
    fontSize: 12,
    marginTop: 8,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(14, 17, 33, 0.98)',
    borderTopWidth: 1,
    borderTopColor: '#292B44',
    paddingTop: 8,
    minHeight: 68,
    shadowColor: '#000000',
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 12,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  navIcon: {
    color: '#82879E',
    fontSize: 17,
    marginBottom: 1,
  },
  navText: {
    color: '#85899F',
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
  activeNavText: {
    color: '#D5C2FF',
  },
  navIndicator: {
    height: 3,
    width: 24,
    borderRadius: 5,
    backgroundColor: '#B99AFF',
    marginTop: 4,
    shadowColor: '#B99AFF',
    shadowOpacity: 0.75,
    shadowRadius: 6,
  },
  pageTitle: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: '900',
    textAlign: 'left',
    marginTop: 13,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  pageEyebrow: {
    color: '#D5BD85',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginTop: 9,
  },
  pageDescription: {
    color: '#AEB1C5',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 13,
  },
  difficultyCard: {
    backgroundColor: 'rgba(21, 24, 41, 0.92)',
    borderColor: 'rgba(177, 157, 231, 0.17)',
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingTop: 12,
  },
  difficultyCardTitle: {
    color: '#ABA8C3',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginLeft: 4,
  },
  worldCard: {
    borderRadius: 22,
    borderWidth: 1,
    marginTop: 12,
    minHeight: 178,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  worldCardBackground: {
    flex: 1,
    justifyContent: 'flex-end',
    minHeight: 178,
  },
  worldCardArtwork: {
    borderRadius: 21,
    opacity: 0.9,
  },
  worldCardShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 8, 20, 0.42)',
  },
  worldCardContent: {
    padding: 16,
  },
  worldCardCrystal: {
    color: '#FFE0A0',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  worldCardName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowRadius: 8,
  },
  worldCardStory: {
    color: '#F1ECFF',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  worldCardFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 11,
  },
  worldCardGame: {
    color: '#F0E7FF',
    fontSize: 11,
    fontWeight: '800',
  },
  worldCardAction: {
    alignItems: 'center',
    borderRadius: 12,
    justifyContent: 'center',
    minWidth: 66,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  worldCardActionText: {
    color: '#171329',
    fontSize: 11,
    fontWeight: '900',
  },
  settingsLink: {
    alignItems: 'center',
    backgroundColor: 'rgba(26, 28, 47, 0.96)',
    borderColor: 'rgba(168, 162, 193, 0.17)',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    minHeight: 50,
    paddingHorizontal: 15,
  },
  settingsLinkTitle: {
    color: '#E4DCF9',
    fontSize: 13,
    fontWeight: '800',
  },
  settingsLinkArrow: {
    color: '#C4A8FF',
    fontSize: 23,
  },
  infoCard: {
    backgroundColor: 'rgba(26, 29, 48, 0.94)',
    borderColor: 'rgba(168, 162, 193, 0.16)',
    borderWidth: 1,
    borderRadius: 19,
    padding: 18,
    marginVertical: 8,
    alignItems: 'center',
  },
  infoEmoji: {
    fontSize: 35,
    marginBottom: 8,
  },
  infoTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  infoDescription: {
    color: '#AAB2C5',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 7,
    lineHeight: 19,
  },
  emptyCard: {
    backgroundColor: 'rgba(27, 26, 47, 0.9)',
    borderColor: 'rgba(172, 146, 232, 0.22)',
    borderWidth: 1,
    borderRadius: 21,
    padding: 25,
    marginTop: 20,
    alignItems: 'center',
  },
  collectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 4,
    borderRadius: 19,
    padding: 15,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  collectionLockedCard: {
    backgroundColor: 'rgba(24, 27, 44, 0.84)',
    borderLeftColor: '#41445C',
  },
  collectionPurpleCard: {
    backgroundColor: activityBackgrounds.Purple,
    borderLeftColor: colours.Purple,
  },
  collectionRedCard: {
    backgroundColor: activityBackgrounds.Red,
    borderLeftColor: colours.Red,
  },
  collectionGoldCard: {
    backgroundColor: activityBackgrounds.Gold,
    borderLeftColor: colours.Gold,
  },
  collectionBlueCard: {
    backgroundColor: activityBackgrounds.Blue,
    borderLeftColor: colours.Blue,
  },
  collectionGreenCard: {
    backgroundColor: activityBackgrounds.Green,
    borderLeftColor: colours.Green,
  },
  collectionLockedIcon: {
    backgroundColor: 'rgba(96, 101, 125, 0.15)',
  },
  collectionPurpleIcon: {
    backgroundColor: `${colours.Purple}35`,
  },
  collectionRedIcon: {
    backgroundColor: `${colours.Red}35`,
  },
  collectionGoldIcon: {
    backgroundColor: `${colours.Gold}35`,
  },
  collectionBlueIcon: {
    backgroundColor: `${colours.Blue}35`,
  },
  collectionGreenIcon: {
    backgroundColor: `${colours.Green}35`,
  },
  collectionLockedSigil: {
    color: '#676C83',
  },
  collectionPurpleSigil: {
    color: colours.Purple,
  },
  collectionRedSigil: {
    color: colours.Red,
  },
  collectionGoldSigil: {
    color: colours.Gold,
  },
  collectionBlueSigil: {
    color: colours.Blue,
  },
  collectionGreenSigil: {
    color: colours.Green,
  },
  collectionGallery: {
    marginTop: 10,
  },
  collectionSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(26, 29, 48, 0.94)',
    borderColor: '#35364F',
    borderRadius: 17,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  collectionSummaryValue: {
    color: '#F3D28C',
    fontSize: 22,
    fontWeight: '900',
    marginRight: 10,
  },
  collectionSummaryText: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  collectionIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  collectionEmoji: {
    fontSize: 27,
    fontWeight: '900',
  },
  collectionDetails: {
    flex: 1,
    minWidth: 0,
  },
  collectionText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  collectionLore: {
    color: '#A9AEC2',
    fontSize: 11,
    marginTop: 3,
  },
  completedLabel: {
    color: '#F0D28F',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 8,
    letterSpacing: 1,
  },
  lockedCollectionLabel: {
    color: '#7D8298',
  },
  profilePhotoFrame: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: '#201B3A',
    borderColor: '#B39BFA',
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profilePhoto: {
    width: '100%',
    height: '100%',
  },
  profilePhotoPlaceholder: {
    fontSize: 60,
  },
  profilePhotoHint: {
    color: '#AAB2C5',
    fontSize: 12,
    marginTop: 8,
    marginBottom: 10,
  },
  profilePhotoActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  profilePhotoButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27324D',
    borderColor: '#3B4665',
    borderRadius: 11,
    borderWidth: 1,
    minHeight: 42,
    paddingHorizontal: 6,
  },
  profilePhotoButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  profileCard: {
    backgroundColor: 'rgba(25, 27, 47, 0.96)',
    borderColor: 'rgba(180, 157, 236, 0.26)',
    borderWidth: 1,
    borderRadius: 24,
    padding: 21,
    alignItems: 'center',
    marginTop: 10,
  },
  profileName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 8,
  },
  profileLevel: {
    color: '#C1A9FF',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 8,
  },
  profileLevelProgress: {
    color: '#AAB2C5',
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center',
  },
  profileProgressTrack: {
    width: '70%',
    height: 8,
    borderRadius: 8,
    backgroundColor: '#27324D',
    marginTop: 10,
    overflow: 'hidden',
  },
  profileProgressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#FBBF24',
  },
  profileMetricRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  profileMetric: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#22243A',
    borderColor: '#383951',
    borderWidth: 1,
    borderRadius: 15,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  profileMetricValue: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  profileMetricLabel: {
    color: '#A8ADC0',
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
  },
  profileAchievementSummary: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopColor: '#39435F',
    borderTopWidth: 1,
    marginTop: 16,
    paddingTop: 14,
  },
  profileAchievementLabel: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '600',
  },
  profileAchievementCount: {
    color: '#F2D18A',
    fontSize: 15,
    fontWeight: '900',
  },
  profileEmail: {
    color: '#AEB3C6',
    fontSize: 13,
    marginTop: 5,
  },
  profileDivider: {
    height: 1,
    backgroundColor: '#393950',
    width: '100%',
    marginVertical: 18,
  },
  signOutButton: {
    backgroundColor: '#702F47',
    borderColor: '#B25B70',
    borderWidth: 1,
    padding: 16,
    borderRadius: 16,
    marginTop: 21,
  },
  settingsSection: {
    marginTop: 24,
  },
  settingsCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(25, 27, 47, 0.96)',
    borderColor: 'rgba(168, 162, 193, 0.15)',
    borderRadius: 17,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: 8,
    minHeight: 70,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  settingsCopy: {
    flex: 1,
    minWidth: 0,
  },
  settingsTitle: {
    color: '#F5F2FF',
    fontSize: 13,
    fontWeight: '800',
  },
  settingsDescription: {
    color: '#9FA4B9',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  settingsToggle: {
    backgroundColor: '#33364B',
    borderColor: '#555972',
    borderRadius: 14,
    borderWidth: 1,
    height: 27,
    justifyContent: 'center',
    paddingHorizontal: 3,
    width: 48,
  },
  settingsToggleEnabled: {
    backgroundColor: '#604A91',
    borderColor: '#B5A0E9',
  },
  settingsToggleKnob: {
    backgroundColor: '#C4C6D3',
    borderRadius: 10,
    height: 19,
    width: 19,
  },
  settingsToggleKnobEnabled: {
    alignSelf: 'flex-end',
    backgroundColor: '#F8F1FF',
  },
  settingsValue: {
    color: '#D5C9F0',
    fontSize: 10,
    fontWeight: '800',
    marginLeft: 9,
    minWidth: 21,
  },
  settingsUnavailable: {
    color: '#9296AA',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 10,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 30,
  },
  bigEmoji: {
    fontSize: 58,
    textAlign: 'center',
    margin: 12,
  },
  activityEmoji: {
    fontSize: 48,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 5,
  },
  heading: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  question: {
    fontSize: 19,
    color: '#FFFFFF',
    fontWeight: '700',
    marginVertical: 20,
    textAlign: 'center',
    lineHeight: 29,
  },
  option: {
    backgroundColor: 'rgba(20, 23, 41, 0.88)',
    padding: 16,
    borderRadius: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(211, 199, 255, 0.2)',
    minHeight: 54,
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowRadius: 7,
    elevation: 2,
  },
  optionText: {
    fontSize: 16,
    color: '#F3F0FF',
    textAlign: 'center',
    fontWeight: '600',
  },
  selectedOption: {
    borderWidth: 2,
    borderColor: '#E8C77F',
    backgroundColor: 'rgba(89, 69, 118, 0.55)',
  },
  disabledOption: {
    opacity: 0.6,
  },
  dareEvidenceCard: {
    backgroundColor: 'rgba(24, 21, 43, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(178, 153, 241, 0.4)',
    borderRadius: 18,
    padding: 14,
    marginTop: 16,
  },
  dareEvidenceTitle: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  dareEvidenceDescription: {
    color: '#D1D5DB',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    textAlign: 'center',
  },
  dareEvidenceButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  dareEvidenceButton: {
    width: '48%',
    backgroundColor: '#382A64',
    borderWidth: 1,
    borderColor: '#745A9E',
    borderRadius: 11,
    paddingHorizontal: 8,
    paddingVertical: 12,
    marginVertical: 4,
  },
  dareEvidenceButtonText: {
    color: '#FDE68A',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  darePreviewCard: {
    backgroundColor: '#171A2E',
    borderRadius: 13,
    padding: 10,
    marginTop: 12,
  },
  darePhotoPreview: {
    width: '100%',
    height: 230,
    borderRadius: 10,
    backgroundColor: '#27324D',
  },
  dareVideoPreview: {
    width: '100%',
    height: 230,
    borderRadius: 10,
    backgroundColor: '#080A12',
  },
  dareEvidenceMeta: {
    color: '#D1D5DB',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
  },
  dareReplaceButton: {
    alignSelf: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  dareReplaceText: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  darePrivacyText: {
    color: '#9CA3AF',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 12,
    textAlign: 'center',
  },
  dareSetupWarning: {
    color: '#FDE68A',
    backgroundColor: '#3D3018',
    borderRadius: 10,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
    padding: 10,
    textAlign: 'center',
  },
  dareStatusCard: {
    backgroundColor: '#1B2440',
    borderColor: '#55418A',
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
    marginTop: 12,
  },
  dareBusyRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 6,
  },
  dareBusyText: {
    color: '#E5E7EB',
    flexShrink: 1,
    fontSize: 12,
    marginLeft: 9,
  },
  dareResultTitle: {
    color: '#FBBF24',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  dareConfidenceText: {
    color: '#AAB2C5',
    fontSize: 11,
    marginTop: 9,
    textAlign: 'center',
  },
  dareErrorText: {
    color: '#FCA5A5',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 11,
    textAlign: 'center',
  },
  darePendingText: {
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 11,
    textAlign: 'center',
  },
  darePendingCard: {
    backgroundColor: '#3D3018',
    borderColor: '#B7791F',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 10,
  },
  darePendingTitle: {
    color: '#FDE68A',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  dareReviewButton: {
    backgroundColor: '#B7791F',
    borderRadius: 13,
    padding: 15,
    marginVertical: 8,
  },
  input: {
    backgroundColor: 'rgba(18, 21, 38, 0.92)',
    borderColor: 'rgba(196, 181, 253, 0.34)',
    borderWidth: 1,
    borderRadius: 15,
    padding: 15,
    fontSize: 16,
    color: '#F6F2FF',
    marginVertical: 12,
    minHeight: 50,
    textAlignVertical: 'top',
  },
  mainButton: {
    backgroundColor: '#8C6AD2',
    borderColor: '#C2A8FF',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginVertical: 15,
    shadowColor: '#946EF0',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  secondaryActionButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderColor: 'rgba(218, 204, 255, 0.25)',
    borderRadius: 15,
    borderWidth: 1,
    justifyContent: 'center',
    marginVertical: 5,
    minHeight: 49,
    paddingHorizontal: 15,
  },
  secondaryActionText: {
    color: '#E8DFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabledMainButton: {
    backgroundColor: '#4A465B',
    borderColor: '#676174',
  },
  buttonText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: 'bold',
  },
  exitButton: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(19, 21, 38, 0.7)',
    borderColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 15,
  },
  exitText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  memory: {
    fontSize: 34,
    textAlign: 'center',
    margin: 25,
    padding: 20,
    borderRadius: 20,
    backgroundColor: 'rgba(17, 26, 51, 0.62)',
    overflow: 'hidden',
  },
  feedback: {
    color: '#F3D28C',
    fontSize: 15,
    textAlign: 'center',
    marginVertical: 12,
  },
  smallText: {
    color: '#AAB2C5',
    fontSize: 12,
    textAlign: 'center',
    marginVertical: 8,
    lineHeight: 19,
  },
  resultCard: {
    width: '100%',
    backgroundColor: 'rgba(29, 27, 52, 0.92)',
    borderColor: 'rgba(235, 202, 130, 0.37)',
    borderWidth: 1,
    borderRadius: 21,
    padding: 21,
    alignItems: 'center',
    marginVertical: 15,
  },
  resultLabel: {
    color: '#D4C4FF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  points: {
    fontSize: 32,
    color: '#FBBF24',
    fontWeight: 'bold',
    textAlign: 'center',
    margin: 12,
  },
  clueCard: {
    backgroundColor: 'rgba(56, 44, 27, 0.84)',
    borderRadius: 19,
    padding: 18,
    marginVertical: 15,
    borderWidth: 1,
    borderColor: 'rgba(232, 190, 113, 0.5)',
  },
  clueLabel: {
    color: '#F5D38C',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
});

const collectionWorldStyles = {
  Purple: {
    card: styles.collectionPurpleCard,
    icon: styles.collectionPurpleIcon,
    sigil: styles.collectionPurpleSigil,
  },
  Red: {
    card: styles.collectionRedCard,
    icon: styles.collectionRedIcon,
    sigil: styles.collectionRedSigil,
  },
  Gold: {
    card: styles.collectionGoldCard,
    icon: styles.collectionGoldIcon,
    sigil: styles.collectionGoldSigil,
  },
  Blue: {
    card: styles.collectionBlueCard,
    icon: styles.collectionBlueIcon,
    sigil: styles.collectionBlueSigil,
  },
  Green: {
    card: styles.collectionGreenCard,
    icon: styles.collectionGreenIcon,
    sigil: styles.collectionGreenSigil,
  },
};