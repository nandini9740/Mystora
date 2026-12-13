import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  type User,
} from '@react-native-firebase/auth';
import { colors } from '../assets/palette';
import { BrandMark } from '../components/BrandMark';
import { MysticBackdrop } from '../components/MysticBackdrop';
import { AuthScreen } from '../screens/AuthScreen';
import HomeScreen from '../screens/HomeScreen';

export function AppNavigator() {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [firebaseError, setFirebaseError] = useState(false);
  const isRegistering = useRef(false);
  const splashPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isInitializing) {
      return;
    }

    const animation = Animated.sequence([
      Animated.timing(splashPulse, {
        toValue: 1,
        duration: 950,
        useNativeDriver: true,
      }),
      Animated.timing(splashPulse, {
        toValue: 0,
        duration: 950,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [isInitializing, splashPulse]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    try {
      const firebaseAuth = getAuth();
      if (!firebaseAuth) {
        throw new Error('Firebase Auth did not initialize.');
      }

      unsubscribe = onAuthStateChanged(firebaseAuth, authenticatedUser => {
        if (!isRegistering.current) {
          setUser(authenticatedUser);
        }
        setIsInitializing(false);
      });
    } catch (error) {
      console.error('Firebase Auth initialization failed.', error);
      setFirebaseError(true);
      setIsInitializing(false);
    }

    return () => unsubscribe?.();
  }, []);

  if (isInitializing) {
    return (
      <View style={styles.loading}>
        <MysticBackdrop />
        <Animated.View
          style={{
            opacity: splashPulse.interpolate({
              inputRange: [0, 1],
              outputRange: [0.76, 1],
            }),
            transform: [
              {
                scale: splashPulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.94, 1.04],
                }),
              },
            ],
          }}>
          <BrandMark />
        </Animated.View>
        <Text style={styles.splashName}>MYSTORA</Text>
        <Text style={styles.splashTagline}>UNLOCK THE UNEXPECTED</Text>
        <View style={styles.loadingTrack}>
          <Animated.View
            style={[
              styles.loadingFill,
              {
                transform: [
                  {
                    scaleX: splashPulse.interpolate({
                  inputRange: [0, 1],
                      outputRange: [0.28, 0.82],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
      </View>
    );
  }

  if (firebaseError) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorTitle}>Firebase setup required</Text>
        <Text style={styles.errorMessage}>
          Firebase is unavailable in this Android install. Rebuild and reinstall
          the app after adding its native Firebase modules and
          google-services.json.
        </Text>
      </View>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onRegistrationFinished={registeredUser => {
          isRegistering.current = false;
          setUser(registeredUser);
        }}
        onRegistrationStarted={() => {
          isRegistering.current = true;
        }}
      />
    );
  }

  return (
    <HomeScreen
      displayName={user.displayName}
      email={user.email ?? ''}
      uid={user.uid}
      onSignOut={() => signOut(getAuth())}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
  },
  splashName: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 4,
    marginTop: 22,
  },
  splashTagline: {
    color: colors.peach,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 8,
  },
  loadingTrack: {
    width: 118,
    height: 3,
    backgroundColor: 'rgba(177, 154, 239, 0.18)',
    borderRadius: 2,
    marginTop: 28,
    overflow: 'hidden',
  },
  loadingFill: {
    height: '100%',
    width: '100%',
    borderRadius: 2,
    backgroundColor: colors.peach,
  },
  error: {
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  errorTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
  },
  errorMessage: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 23,
  },
});
