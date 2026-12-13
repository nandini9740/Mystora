/**
 * @format
 */

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  Animated,
  Image,
  PermissionsAndroid,
  Platform,
  Text,
  TouchableOpacity,
} from 'react-native';
import type { User, UserCredential } from '@react-native-firebase/auth';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  updateProfile,
} from '@react-native-firebase/auth';
import {
  doc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';
import App from '../App';
import HomeScreen from '../src/screens/HomeScreen';
import { AppNavigator } from '../src/navigations/AppNavigator';
import { AuthScreen } from '../src/screens/AuthScreen';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

jest.mock('../src/assets/audio/mystora-ambient.wav', () => 1);
jest.mock('react-native-video', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('react-native-safe-area-context', () => {
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@react-native-firebase/auth', () => ({
  getAuth: jest.fn(() => ({})),
  onAuthStateChanged: jest.fn((_auth, callback) => {
    callback(null);
    return jest.fn();
  }),
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('@react-native-firebase/firestore', () => ({
  doc: jest.fn(() => ({})),
  getFirestore: jest.fn(),
  serverTimestamp: jest.fn(() => ({})),
  setDoc: jest.fn(),
}));

const renderHomeScreen = async (
  email: string,
  onSignOut: () => Promise<void> = async () => undefined,
) => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <HomeScreen
        displayName="Player"
        email={email}
        onSignOut={onSignOut}
      />,
    );
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  return renderer!;
};

const tapButtonWithText = async (
  renderer: ReactTestRenderer.ReactTestRenderer,
  label: string,
) => {
  const button = renderer.root
    .findAllByType(TouchableOpacity)
    .find(candidate =>
      candidate
        .findAllByType(Text)
          .some(
            text =>
              normalizeText(text.props.children).toLowerCase() ===
              label.toLowerCase(),
          ),
    );
  if (!button?.props.onPress) {
    throw new Error(`Could not find an enabled button labeled "${label}".`);
  }
  await ReactTestRenderer.act(async () => {
    await button.props.onPress();
  });
};

const openGame = async (
  renderer: ReactTestRenderer.ReactTestRenderer,
  title: string,
  action: 'Play' | 'Replay' = 'Play',
) => {
  const gameSelection = renderer.root.findByProps({
    accessibilityLabel: 'Game Selection',
  });
  await ReactTestRenderer.act(async () => {
    gameSelection.props.onPress();
  });

  const button = renderer.root.findByProps({
    accessibilityLabel: `${action} ${title}`,
  });
  if (button.props.disabled) {
    throw new Error(`${title} is unexpectedly disabled.`);
  }
  await ReactTestRenderer.act(async () => {
    button.props.onPress();
  });
  await tapButtonWithText(renderer, 'Enter the World');
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 550));
  });
};

const setInputValue = async (
  renderer: ReactTestRenderer.ReactTestRenderer,
  placeholder: string,
  value: string,
) => {
  const input = renderer.root.findByProps({placeholder});
  await ReactTestRenderer.act(async () => {
    input.props.onChangeText(value);
  });
};

const normalizeText = (children: React.ReactNode): string => {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  return Array.isArray(children) ? children.map(normalizeText).join('') : '';
};

const expectRenderedText = (
  renderer: ReactTestRenderer.ReactTestRenderer,
  expected: string,
) => {
  expect(
    renderer.root
      .findAllByType(Text)
      .some(text => normalizeText(text.props.children) === expected),
  ).toBe(true);
};

test('renders correctly', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('renders the authenticated home screen', async () => {
  const user = {
    uid: 'user-123',
    displayName: 'Player',
    email: 'player@example.com',
  } as User;
  jest.mocked(onAuthStateChanged).mockImplementationOnce((_auth, callback) => {
    if (typeof callback === 'function') {
      callback(user);
    } else {
      callback.next?.(user);
    }
    return jest.fn();
  });

  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AppNavigator />);
    await new Promise<void>(resolve => setTimeout(resolve, 20));
  });

  expect(
    renderer!.root.findByProps({
      children: 'Choose Your Mystery Box',
    }),
  ).toBeTruthy();
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('registration writes profile data without the password', async () => {
  const user = {
    uid: 'user-123',
    displayName: null,
    email: 'person@example.com',
  } as User;
  const credential = { user } as UserCredential;
  jest.mocked(createUserWithEmailAndPassword).mockResolvedValue(credential);
  jest.mocked(setDoc).mockResolvedValue();
  jest.mocked(updateProfile).mockResolvedValue();

  const onRegistrationStarted = jest.fn();
  const onRegistrationFinished = jest.fn();
  let renderer: ReactTestRenderer.ReactTestRenderer;

  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <AuthScreen
        onRegistrationFinished={onRegistrationFinished}
        onRegistrationStarted={onRegistrationStarted}
      />,
    );
  });
  await ReactTestRenderer.act(() => {
    renderer!.root
      .findByProps({ accessibilityLabel: 'Switch to create account' })
      .props.onPress();
  });

  const fields: Record<string, string> = {
    Name: 'MYSTORA Player',
    Email: 'person@example.com',
    Password: 'secure-password',
    'Confirm password': 'secure-password',
  };
  for (const [label, value] of Object.entries(fields)) {
    await ReactTestRenderer.act(() => {
      renderer!.root
        .findByProps({ accessibilityLabel: label })
        .props.onChangeText(value);
    });
  }
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({ accessibilityLabel: 'Create account' })
      .props.onPress();
  });

  expect(onRegistrationStarted).toHaveBeenCalledTimes(1);
  expect(onRegistrationFinished).toHaveBeenCalledWith(user);
  expect(jest.mocked(createUserWithEmailAndPassword)).toHaveBeenCalledWith(
    expect.anything(),
    'person@example.com',
    'secure-password',
  );
  expect(jest.mocked(doc)).toHaveBeenCalledWith(
    jest.mocked(getFirestore)(),
    'users',
    user.uid,
  );
  expect(jest.mocked(setDoc)).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      displayName: 'MYSTORA Player',
      email: 'person@example.com',
      createdAt: jest.mocked(serverTimestamp)(),
    }),
  );
  expect(jest.mocked(setDoc).mock.calls[0][1]).not.toHaveProperty('password');
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('sign-in calls Firebase with the entered credentials', async () => {
  const user = {
    uid: 'user-456',
    displayName: 'Player',
    email: 'person@example.com',
  } as User;
  jest.mocked(signInWithEmailAndPassword).mockResolvedValue({user} as UserCredential);
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <AuthScreen
        onRegistrationFinished={jest.fn()}
        onRegistrationStarted={jest.fn()}
      />,
    );
  });
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({accessibilityLabel: 'Email'}).props.onChangeText(
      'person@example.com',
    );
    renderer!.root
      .findByProps({accessibilityLabel: 'Password'})
      .props.onChangeText('secure-password');
  });
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({accessibilityLabel: 'Sign in'})
      .props.onPress();
  });

  expect(jest.mocked(signInWithEmailAndPassword)).toHaveBeenCalledWith(
    expect.anything(),
    'person@example.com',
    'secure-password',
  );
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('profile photo can be selected from gallery and restored from storage', async () => {
  const email = 'player@example.com';
  const photoKey = `mystora_profile_picture_${email}`;
  const photoData = 'data:image/jpeg;base64,cGhvdG8=';
  jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  jest.mocked(AsyncStorage.setItem).mockClear();
  jest.mocked(launchImageLibrary).mockResolvedValueOnce({
    assets: [{type: 'image/jpeg', base64: 'cGhvdG8='}],
  });

  let renderer = await renderHomeScreen(email);
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({accessibilityLabel: 'Profile'})
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({
        accessibilityLabel: 'Choose profile photo from gallery',
      })
      .props.onPress();
  });

  expect(renderer!.root.findByType(Image).props.source).toEqual({
    uri: photoData,
  });
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(photoKey, photoData);
  await ReactTestRenderer.act(() => renderer!.unmount());

  jest.mocked(AsyncStorage.getItem).mockImplementation(async key =>
    key === photoKey ? photoData : null,
  );
  renderer = await renderHomeScreen(email);
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({accessibilityLabel: 'Profile'})
      .props.onPress();
  });

  expect(renderer!.root.findByType(Image).props.source).toEqual({
    uri: photoData,
  });
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('camera picker requests permission before opening', async () => {
  const platformReplacement = jest.replaceProperty(Platform, 'OS', 'android');
  const permissionSpy = jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  jest.mocked(launchCamera).mockResolvedValueOnce({
    assets: [{type: 'image/jpeg', base64: 'cGhvdG8='}],
  });

  let renderer = await renderHomeScreen('camera@example.com');
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({accessibilityLabel: 'Profile'})
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({
        accessibilityLabel: 'Take profile photo with camera',
      })
      .props.onPress();
  });

  expect(permissionSpy).toHaveBeenCalledWith(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    expect.objectContaining({
      title: 'Allow camera access',
    }),
  );
  expect(launchCamera).toHaveBeenCalledTimes(1);
  permissionSpy.mockRestore();
  platformReplacement.restore();
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('daily spin adds one reward and saves the claim immediately', async () => {
  const email = 'spin@example.com';
  const progressKey = `mystora_progress_${email}`;
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(
    today.getMonth() + 1,
  ).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  jest.mocked(AsyncStorage.setItem).mockClear();
  const timingSpy = jest
    .spyOn(Animated, 'timing')
    .mockImplementation(() => ({
      start: callback => {
        callback?.({finished: true});
      },
      stop: jest.fn(),
      reset: jest.fn(),
      _startNativeLoop: jest.fn(),
      _isUsingNativeDriver: () => true,
    }));

  let renderer = await renderHomeScreen(email);
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({accessibilityLabel: 'Rewards'})
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    const spinButton = renderer!.root.findByProps({
      accessibilityLabel: 'Spin for free today',
    });
    spinButton.props.onPress();
    spinButton.props.onPress();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

  const savedProgress = jest
    .mocked(AsyncStorage.setItem)
    .mock.calls.filter(([key]) => key === progressKey)
    .map(([, value]) => JSON.parse(value))
    .find(progress => progress.spinDate === todayKey);
  if (!savedProgress) {
    throw new Error('The daily spin reward was not persisted.');
  }
  expect(savedProgress.totalXP).toBe(savedProgress.spinReward);
  expect([10, 20, 30, 40, 50, 100]).toContain(savedProgress.spinReward);
  expect(
    renderer!.root.findByProps({
      accessibilityLabel: `Spin reward received: ${savedProgress.spinReward} XP`,
    }),
  ).toBeTruthy();

  timingSpy.mockRestore();
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('daily spin stays claimed after progress is restored', async () => {
  const email = 'player@example.com';
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(
    today.getMonth() + 1,
  ).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const persistedProgress = JSON.stringify({
    totalXP: 140,
    spinDate: todayKey,
    spinReward: 20,
    spinHistory: [{date: todayKey, reward: 20}],
  });
  jest.mocked(AsyncStorage.getItem).mockImplementation(async key =>
    key === `mystora_progress_${email}` ? persistedProgress : null,
  );

  let renderer = await renderHomeScreen(email);
  await ReactTestRenderer.act(async () => {
    await renderer!.root
      .findByProps({accessibilityLabel: 'Rewards'})
      .props.onPress();
  });

  expect(
    renderer!.root.findAllByProps({children: 'Spin for Free'}),
  ).toHaveLength(0);
  expect(
    renderer!.root.findByProps({
      accessibilityLabel: 'Spin reward received: 20 XP',
    }),
  ).toBeTruthy();
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(
    `mystora_progress_${email}`,
    expect.stringContaining(`"spinDate":"${todayKey}"`),
  );
  await ReactTestRenderer.act(() => renderer!.unmount());
});

test('completed mystery boxes can be reopened from saved progress', async () => {
  const email = 'replay@example.com';
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(
    today.getMonth() + 1,
  ).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const savedProgress = JSON.stringify({
    totalXP: 200,
    completed: ['Purple', 'Red', 'Gold', 'Blue', 'Green'],
    completedChallengeCount: 5,
    lastLoginDate: todayKey,
    streakStartDate: todayKey,
    streak: 1,
  });
  jest.mocked(AsyncStorage.getItem).mockImplementation(async key =>
    key === `mystora_progress_${email}` ? savedProgress : null,
  );

  for (const title of [
    'Brain Quiz',
    'Dare Roulette',
    'Treasure Hunt',
    'Memory Challenge',
    'Word Wizard',
  ]) {
    const renderer = await renderHomeScreen(email);
    try {
      await openGame(renderer, title, 'Replay');
      expect(renderer!.root.findByProps({children: title})).toBeTruthy();
    } finally {
      await ReactTestRenderer.act(() => renderer!.unmount());
    }
  }
});

test('Brain Quiz can be replayed without duplicate XP, including a double finish tap', async () => {
  const answers: Record<string, string> = {
    'Which planet is known as the Red Planet?': 'Mars',
    'How many sides does a hexagon have?': '6',
    'Which animal is called the King of the Jungle?': 'Lion',
    'What is the largest ocean on Earth?': 'Pacific',
    'Which gas do plants absorb?': 'Carbon dioxide',
    'How many days are there in a leap year?': '366',
    'What is the capital of Japan?': 'Tokyo',
    'Which is the fastest land animal?': 'Cheetah',
    'How many colours are in a rainbow?': '7',
    'Which part of a plant absorbs water?': 'Roots',
    'Which is the smallest prime number?': '2',
    'Which instrument has black and white keys?': 'Piano',
  };
  const renderer = await renderHomeScreen('quiz-replay@example.com');

  const completeQuiz = async (isReplay = false) => {
    for (let index = 0; index < 3; index += 1) {
      const question = renderer!.root
        .findAllByType(Text)
        .map(text => text.props.children)
        .find(
          (value): value is string =>
            typeof value === 'string' &&
            Object.prototype.hasOwnProperty.call(answers, value),
        );
      if (!question) {
        throw new Error('Brain Quiz did not render a supported question.');
      }

      await tapButtonWithText(renderer!, answers[question]);
      if (isReplay) {
        expectRenderedText(
          renderer!,
          'Correct! Replays do not award additional XP.',
        );
      }
      const nextLabel = index === 2 ? 'See My Score' : 'Next Question';
      const nextButton = renderer!.root
        .findAllByType(TouchableOpacity)
        .find(button =>
          button
            .findAllByType(Text)
            .some(text => text.props.children === nextLabel),
        );
      if (!nextButton?.props.onPress) {
        throw new Error(`Brain Quiz is missing "${nextLabel}".`);
      }
      if (index === 2) {
        const finish = nextButton.props.onPress;
        await ReactTestRenderer.act(async () => {
          finish();
          finish();
        });
      } else {
        await ReactTestRenderer.act(async () => {
          await nextButton.props.onPress();
        });
      }
    }
  };

  try {
    await openGame(renderer, 'Brain Quiz');
    await completeQuiz();
    expectRenderedText(renderer!, '+90 XP');
    expectRenderedText(renderer!, 'Total XP: 90');

    await tapButtonWithText(renderer!, 'Back to Home');
    await openGame(renderer, 'Brain Quiz', 'Replay');
    expectRenderedText(
      renderer!,
      'Replay for fun. XP for this box has already been claimed.',
    );
    await completeQuiz(true);
    expectRenderedText(renderer!, '+0 XP');
    expectRenderedText(renderer!, 'Total XP: 90');
  } finally {
    await ReactTestRenderer.act(() => renderer!.unmount());
  }
});

test('Treasure Hunt can be replayed without duplicate XP', async () => {
  const answers: Record<string, string> = {
    'I have hands but cannot clap. What am I?': 'clock',
    'I get wetter the more I dry. What am I?': 'towel',
    'I have teeth but cannot bite. What am I?': 'comb',
    'I have a neck but no head. What am I?': 'bottle',
    'I go up but never come down. What am I?': 'age',
    'I have one eye but cannot see. What am I?': 'needle',
    'I have pages but I am not a tree. What am I?': 'book',
    'The more you take, the more you leave behind. What are they?':
      'footsteps',
  };
  const renderer = await renderHomeScreen('treasure-replay@example.com');

  const solveClue = async () => {
    const question = renderer!.root
      .findAllByType(Text)
      .map(text => text.props.children)
      .find(
        (value): value is string =>
          typeof value === 'string' &&
          Object.prototype.hasOwnProperty.call(answers, value),
      );
    if (!question) {
      throw new Error('Treasure Hunt did not render a supported clue.');
    }
    await setInputValue(renderer!, 'Enter your answer...', answers[question]);
    await tapButtonWithText(renderer!, 'Find Treasure');
  };

  try {
    await openGame(renderer, 'Treasure Hunt');
    await solveClue();
    expectRenderedText(renderer!, '+45 XP');

    await tapButtonWithText(renderer!, 'Back to Home');
    await openGame(renderer, 'Treasure Hunt', 'Replay');
    await solveClue();
    expectRenderedText(renderer!, '+0 XP');
    expectRenderedText(renderer!, 'Total XP: 45');
  } finally {
    await ReactTestRenderer.act(() => renderer!.unmount());
  }
});

test(
  'Memory Challenge can be replayed without duplicate XP',
  async () => {
    const renderer = await renderHomeScreen('memory-replay@example.com');
    const readSequence = () => {
      const sequence = renderer!.root
        .findAllByType(Text)
        .map(text => text.props.children)
        .find(
          (value): value is string =>
            typeof value === 'string' && /^\S+\s+\S+\s+\S+\s+\S+$/.test(value),
        );
      if (!sequence) {
        throw new Error('Memory Challenge did not show four symbols.');
      }
      return sequence;
    };
    const completeMemoryRound = async () => {
      const sequence = readSequence();
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 5_050));
      });
      await setInputValue(
        renderer!,
        'Enter the 4 symbols...',
        sequence,
      );
      await tapButtonWithText(renderer!, 'Check Sequence');
    };

    try {
      await openGame(renderer, 'Memory Challenge');
      await completeMemoryRound();
      expectRenderedText(renderer!, '+40 XP');

      await tapButtonWithText(renderer!, 'Back to Home');
      await openGame(renderer, 'Memory Challenge', 'Replay');
      await completeMemoryRound();
      expectRenderedText(renderer!, '+0 XP');
      expectRenderedText(renderer!, 'Total XP: 40');
    } finally {
      await ReactTestRenderer.act(() => renderer!.unmount());
    }
  },
  30_000,
);

test('Word Wizard can be replayed without duplicate XP', async () => {
  const answersByLetters: Record<string, string> = {
    AELPP: 'APPLE',
    ADIIN: 'INDIA',
    AERTW: 'WATER',
    ELMNO: 'LEMON',
    AEHRT: 'EARTH',
    ACHIR: 'CHAIR',
    CHLOOS: 'SCHOOL',
    GHINT: 'NIGHT',
    EFLORW: 'FLOWER',
    CEILNP: 'PENCIL',
    AERST: 'STARE',
    ABINR: 'BRAIN',
  };
  const renderer = await renderHomeScreen('words-replay@example.com');
  const solveWordSet = async () => {
    for (let index = 0; index < 3; index += 1) {
      const scrambled = renderer!.root
        .findAllByType(Text)
        .map(text => text.props.children)
        .find(
          (value): value is string =>
            typeof value === 'string' &&
            /^[A-Z]+$/.test(value) &&
            Object.prototype.hasOwnProperty.call(
              answersByLetters,
              value.split('').sort().join(''),
            ),
        );
      if (!scrambled) {
        throw new Error('Word Wizard did not render a supported word.');
      }
      const answer = answersByLetters[scrambled.split('').sort().join('')];
      await setInputValue(
        renderer!,
        'Enter the correct word...',
        answer,
      );
      await tapButtonWithText(renderer!, 'Submit Word');
    }
  };
  const alertSpy = jest
    .spyOn(Alert, 'alert')
    .mockImplementation(() => undefined);

  try {
    await openGame(renderer, 'Word Wizard');
    await solveWordSet();
    expectRenderedText(renderer!, '+30 XP');

    await tapButtonWithText(renderer!, 'Back to Home');
    await openGame(renderer, 'Word Wizard', 'Replay');
    await solveWordSet();
    expectRenderedText(renderer!, '+0 XP');
    expectRenderedText(renderer!, 'Total XP: 30');
  } finally {
    alertSpy.mockRestore();
    await ReactTestRenderer.act(() => renderer!.unmount());
  }
});

test('Dare Roulette skip does not claim XP and the game remains replayable', async () => {
  const renderer = await renderHomeScreen('dare-replay@example.com');
  const alertSpy = jest
    .spyOn(Alert, 'alert')
    .mockImplementation(() => undefined);

  try {
    await openGame(renderer, 'Dare Roulette');
    await setInputValue(
      renderer!,
      'Type your funny response...',
      'A playful response.',
    );
    await tapButtonWithText(renderer!, 'Complete');
    await tapButtonWithText(renderer!, 'Submit for AI Verification');
    expect(alertSpy).toHaveBeenCalledWith(
      'Evidence required',
      expect.any(String),
    );

    await tapButtonWithText(renderer!, 'Skip');
    await tapButtonWithText(renderer!, 'Skip Dare');
    expectRenderedText(renderer!, '+0 XP');
    expectRenderedText(renderer!, 'Dare Skipped');
    expect(
      renderer!.root.findAllByProps({children: 'Verification successful'}),
    ).toHaveLength(0);

    await tapButtonWithText(renderer!, 'Back to Home');
    await openGame(renderer, 'Dare Roulette');
    expect(renderer!.root.findByProps({children: 'Dare Roulette'})).toBeTruthy();
  } finally {
    alertSpy.mockRestore();
    await ReactTestRenderer.act(() => renderer!.unmount());
  }
});

test('Daily Mystery completes once per day and saves its claim', async () => {
  const email = 'daily-riddle@example.com';
  const answers: Record<string, string> = {
    'I have keys but no locks. I have space but no room. What am I?':
      'keyboard',
    'What has many teeth but cannot eat?': 'comb',
    'What has a head and a tail but no body?': 'coin',
    'What can travel around the world while staying in one corner?': 'stamp',
    'What has legs but cannot walk?': 'table',
    'What has one eye but cannot see?': 'needle',
    'What gets bigger the more you take away?': 'hole',
    'What has a ring but no finger?': 'telephone',
  };
  jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  jest.mocked(AsyncStorage.setItem).mockClear();
  const renderer = await renderHomeScreen(email);

  try {
    await tapButtonWithText(renderer, 'Try Daily Mystery →');
    await tapButtonWithText(renderer, 'Enter the World');
    await ReactTestRenderer.act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 550));
    });
    const question = renderer.root
      .findAllByType(Text)
      .map(text => text.props.children)
      .find(
        (value): value is string =>
          typeof value === 'string' &&
          Object.prototype.hasOwnProperty.call(answers, value),
      );
    if (!question) {
      throw new Error('Daily Mystery did not render a supported riddle.');
    }

    await tapButtonWithText(renderer, answers[question]);
    await tapButtonWithText(renderer, 'Collect XP');
    expectRenderedText(renderer, '+20 XP');
    await tapButtonWithText(renderer, 'Back to Home');
    expectRenderedText(renderer, 'Completed Today ✓');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      `mystora_progress_${email}`,
      expect.stringContaining('"dailyCompletedDate"'),
    );
  } finally {
    await ReactTestRenderer.act(() => renderer.unmount());
  }
});

test('Rewards, Collection, Profile navigation and logout action work', async () => {
  const onSignOut = jest.fn(async () => undefined);
  const renderer = await renderHomeScreen('tabs@example.com', onSignOut);
  let logoutAction: (() => void) | undefined;
  const alertSpy = jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_title, _message, buttons) => {
      const onPress = buttons?.find(button => button.text === 'Logout')?.onPress;
      logoutAction = onPress ? () => onPress() : undefined;
    });

  try {
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({accessibilityLabel: 'Rewards'})
        .props.onPress();
    });
    expectRenderedText(renderer, '🎁 Rewards');

    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({accessibilityLabel: 'Collection'})
        .props.onPress();
    });
    expectRenderedText(renderer, '📦 Collection');

    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({accessibilityLabel: 'Leaderboard'})
        .props.onPress();
    });
    expectRenderedText(renderer, 'Online rankings aren’t connected');
    expectRenderedText(renderer, 'YOUR LOCAL RECORD · THIS DEVICE');

    await ReactTestRenderer.act(async () => {
      renderer.root.findByProps({accessibilityLabel: 'Profile'}).props.onPress();
    });
    expectRenderedText(renderer, '👤 Player Profile');
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({accessibilityLabel: 'Open Settings'})
        .props.onPress();
    });
    expectRenderedText(renderer, 'Notifications');
    expectRenderedText(renderer, 'Unavailable');
    const musicSwitch = renderer.root.findByProps({
      accessibilityLabel: 'Background music',
    });
    expect(musicSwitch.props.accessibilityState.checked).toBe(false);
    await ReactTestRenderer.act(async () => {
      musicSwitch.props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    });
    expect(
      renderer.root.findByProps({accessibilityLabel: 'Background music'})
        .props.accessibilityState.checked,
    ).toBe(true);
    const savedProgress = jest
      .mocked(AsyncStorage.setItem)
      .mock.calls.map(([, value]) => JSON.parse(value))
      .reverse()
      .find(progress => progress.musicEnabled === true);
    expect(savedProgress?.musicEnabled).toBe(true);
    const vibrationSwitch = renderer.root.findByProps({
      accessibilityLabel: 'Vibration feedback',
    });
    expect(vibrationSwitch.props.accessibilityState.checked).toBe(true);
    await ReactTestRenderer.act(async () => {
      vibrationSwitch.props.onPress();
    });
    expect(
      renderer.root.findByProps({
        accessibilityLabel: 'Vibration feedback',
      }).props.accessibilityState.checked,
    ).toBe(false);
    await ReactTestRenderer.act(async () => {
      renderer.root.findByProps({accessibilityLabel: 'Profile'}).props.onPress();
    });

    await tapButtonWithText(renderer, 'Sign Out');
    expect(alertSpy).toHaveBeenCalledWith(
      'Log out?',
      expect.any(String),
      expect.any(Array),
    );
    expect(logoutAction).toBeDefined();
    await ReactTestRenderer.act(async () => {
      logoutAction?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onSignOut).toHaveBeenCalledTimes(1);
  } finally {
    alertSpy.mockRestore();
    await ReactTestRenderer.act(() => renderer.unmount());
  }
});
