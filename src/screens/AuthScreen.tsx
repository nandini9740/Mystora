import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from '@react-native-firebase/auth';
import {
  doc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../assets/palette';
import { BrandMark } from '../components/BrandMark';
import { MysticBackdrop } from '../components/MysticBackdrop';

type AuthMode = 'login' | 'register';

type AuthScreenProps = {
  onRegistrationFinished: (user: User | null) => void;
  onRegistrationStarted: () => void;
};

function getAuthErrorMessage(error: unknown) {
  let code = '';
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    code = error.code;
  }

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Try signing in.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'The email or password is incorrect.';
    case 'auth/weak-password':
      return 'Choose a password with at least 6 characters.';
    case 'auth/network-request-failed':
      return 'Check your internet connection and try again.';
    default:
      return 'We could not complete that request. Please try again.';
  }
}

export function AuthScreen({
  onRegistrationFinished,
  onRegistrationStarted,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegistering = mode === 'register';

  const submit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = name.trim();

    setErrorMessage('');

    if (!normalizedEmail || !password) {
      setErrorMessage('Enter your email and password.');
      return;
    }

    if (isRegistering && !normalizedName) {
      setErrorMessage('Enter your name to create an account.');
      return;
    }

    if (isRegistering && password.length < 6) {
      setErrorMessage('Choose a password with at least 6 characters.');
      return;
    }

    if (isRegistering && password !== confirmPassword) {
      setErrorMessage('The passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    let accountCreated = false;
    if (isRegistering) {
      onRegistrationStarted();
    }

    try {
      if (isRegistering) {
        const credential = await createUserWithEmailAndPassword(
          getAuth(),
          normalizedEmail,
          password,
        );
        accountCreated = true;

        await setDoc(doc(getFirestore(), 'users', credential.user.uid), {
          displayName: normalizedName,
          email: normalizedEmail,
          createdAt: serverTimestamp(),
        });
        await updateProfile(credential.user, { displayName: normalizedName });
        onRegistrationFinished(credential.user);
      } else {
        await signInWithEmailAndPassword(getAuth(), normalizedEmail, password);
      }
    } catch (error) {
      if (isRegistering) {
        const firebaseAuth = getAuth();
        if (firebaseAuth.currentUser) {
          try {
            await signOut(firebaseAuth);
          } catch {
            onRegistrationFinished(firebaseAuth.currentUser);
            Alert.alert(
              'Account setup incomplete',
              'Your account was created, but setup could not finish. You are still signed in.',
            );
            return;
          }
        }

        onRegistrationFinished(null);
      }
      setErrorMessage(
        accountCreated
          ? 'Your account was created, but setup could not finish. You can still sign in.'
          : getAuthErrorMessage(error),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const changeMode = (nextMode: AuthMode) => {
    setErrorMessage('');
    setMode(nextMode);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <MysticBackdrop />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <BrandMark />
            <View>
              <Text style={styles.brandName}>Mystora</Text>
              <Text style={styles.brandCaption}>UNLOCK THE UNEXPECTED</Text>
            </View>
          </View>

          <View style={styles.intro}>
            <Text style={styles.eyebrow}>
              {isRegistering ? 'GET STARTED' : 'WELCOME BACK'}
            </Text>
            <Text accessibilityRole="header" style={styles.heading}>
              {isRegistering
                ? 'Create your\nmystery account.'
                : 'A fresh start,\njust for you.'}
            </Text>
            <Text style={styles.description}>
              {isRegistering
                ? 'Create an account to save XP, achievements and your daily streak.'
                : 'Sign in to return to your Mystora adventures.'}
            </Text>
          </View>

          <View style={styles.form}>
            {isRegistering && (
              <View style={styles.field}>
                <Text style={styles.label}>NAME</Text>
                <TextInput
                  accessibilityLabel="Name"
                  autoCapitalize="words"
                  autoComplete="name"
                  editable={!isSubmitting}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={colors.muted}
                  returnKeyType="next"
                  style={styles.input}
                  value={name}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                accessibilityLabel="Email"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                editable={!isSubmitting}
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                returnKeyType="next"
                style={styles.input}
                textContentType="emailAddress"
                value={email}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>PASSWORD</Text>
              <View style={styles.passwordField}>
                <TextInput
                  accessibilityLabel="Password"
                  autoCapitalize="none"
                  autoComplete={isRegistering ? 'new-password' : 'password'}
                  editable={!isSubmitting}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
                  placeholderTextColor={colors.muted}
                  returnKeyType={isRegistering ? 'next' : 'done'}
                  secureTextEntry={!passwordVisible}
                  style={styles.passwordInput}
                  textContentType={isRegistering ? 'newPassword' : 'password'}
                  value={password}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    passwordVisible ? 'Hide password' : 'Show password'
                  }
                  hitSlop={8}
                  onPress={() => setPasswordVisible(value => !value)}
                  style={styles.passwordToggle}>
                  <Text style={styles.passwordToggleText}>
                    {passwordVisible ? 'HIDE' : 'SHOW'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {isRegistering && (
              <View style={styles.field}>
                <Text style={styles.label}>CONFIRM PASSWORD</Text>
                <View style={styles.passwordField}>
                  <TextInput
                    accessibilityLabel="Confirm password"
                    autoCapitalize="none"
                    editable={!isSubmitting}
                    onChangeText={setConfirmPassword}
                    placeholder="Enter your password again"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    secureTextEntry={!confirmationVisible}
                    style={styles.passwordInput}
                    textContentType="newPassword"
                    value={confirmPassword}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      confirmationVisible
                        ? 'Hide confirmed password'
                        : 'Show confirmed password'
                    }
                    hitSlop={8}
                    onPress={() => setConfirmationVisible(value => !value)}
                    style={styles.passwordToggle}>
                    <Text style={styles.passwordToggleText}>
                      {confirmationVisible ? 'HIDE' : 'SHOW'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {errorMessage ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {errorMessage}
              </Text>
            ) : null}

            <Pressable
              accessibilityLabel={isRegistering ? 'Create account' : 'Sign in'}
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={submit}
              style={({ pressed }) => [
                styles.submitButton,
                (pressed || isSubmitting) && styles.submitButtonMuted,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Text style={styles.submitButtonText}>
                  {isRegistering ? 'Create account' : 'Sign in'}
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.switchMode}>
          <Text style={styles.switchPrompt}>
            {isRegistering ? 'Already have an account? ' : 'New to Mystora? '}
            </Text>
            <Pressable
              accessibilityLabel={
                isRegistering ? 'Switch to sign in' : 'Switch to create account'
              }
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => changeMode(isRegistering ? 'login' : 'register')}
            >
              <Text style={styles.switchAction}>
                {isRegistering ? 'Sign in' : 'Create account'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 22,
    paddingBottom: 36,
  },
  brand: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  brandName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2,
  },
  brandCaption: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.1,
    marginTop: 4,
  },
  intro: {
    marginTop: 46,
    marginBottom: 30,
  },
  eyebrow: {
    color: colors.peach,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  heading: {
    color: colors.ink,
    fontSize: 37,
    fontWeight: '800',
    letterSpacing: -1.3,
    lineHeight: 43,
  },
  description: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
    maxWidth: 320,
  },
  form: {
    gap: 17,
  },
  field: {
    gap: 8,
  },
  label: {
    color: colors.ink,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  input: {
    backgroundColor: 'rgba(20, 24, 43, 0.9)',
    borderColor: 'rgba(161, 143, 217, 0.22)',
    borderRadius: 16,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 15,
    minHeight: 56,
    paddingHorizontal: 17,
  },
  passwordField: {
    alignItems: 'center',
    backgroundColor: 'rgba(20, 24, 43, 0.9)',
    borderColor: 'rgba(161, 143, 217, 0.22)',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 56,
  },
  passwordInput: {
    color: colors.ink,
    flex: 1,
    fontSize: 15,
    minHeight: 54,
    paddingLeft: 17,
    paddingRight: 4,
  },
  passwordToggle: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 58,
    paddingHorizontal: 10,
  },
  passwordToggleText: {
    color: colors.forestLight,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  error: {
    color: '#FFB4A8',
    fontSize: 13,
    lineHeight: 19,
    backgroundColor: 'rgba(107, 40, 46, 0.28)',
    borderColor: 'rgba(236, 112, 121, 0.3)',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 12,
  },
  submitButton: {
    alignItems: 'center',
    backgroundColor: '#B89AFA',
    borderColor: '#D5C2FF',
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 58,
    marginTop: 5,
    shadowColor: '#8663E8',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 5,
  },
  submitButtonMuted: {
    opacity: 0.75,
  },
  submitButtonText: {
    color: '#171329',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  switchMode: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 26,
  },
  switchPrompt: {
    color: colors.muted,
    fontSize: 13,
  },
  switchAction: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: '700',
  },
});
