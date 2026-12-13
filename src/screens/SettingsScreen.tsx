import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';

type Props = {
  email: string;
  isSigningOut: boolean;
  musicEnabled: boolean;
  musicError: string | null;
  musicStatus: 'off' | 'loading' | 'playing' | 'error';
  vibrationEnabled: boolean;
  onMusicChange: (enabled: boolean) => void;
  onVibrationChange: () => void;
  onSignOut: () => void;
};

function SettingItem({
  title,
  description,
  status,
}: {
  title: string;
  description: string;
  status: string;
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingCopy}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingDescription}>{description}</Text>
      </View>
      <Text style={styles.unavailable}>{status}</Text>
    </View>
  );
}

export function SettingsScreen({
  email,
  isSigningOut,
  musicEnabled,
  musicError,
  musicStatus,
  vibrationEnabled,
  onMusicChange,
  onVibrationChange,
  onSignOut,
}: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.eyebrow}>YOUR ADVENTURE</Text>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.intro}>
        Tune your journey. Controls are only shown when the feature is supported.
      </Text>

      <View style={styles.group}>
        <Text style={styles.groupTitle}>EXPERIENCE</Text>
        <TouchableOpacity
          accessibilityRole="switch"
          accessibilityLabel="Background music"
          accessibilityState={{checked: musicEnabled}}
          activeOpacity={0.85}
          onPress={() => onMusicChange(!musicEnabled)}
          style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={styles.settingTitle}>Background music</Text>
            <Text style={styles.settingDescription}>
              Original ambient soundtrack · loops softly
            </Text>
            {musicError ? (
              <Text style={styles.errorText}>{musicError}</Text>
            ) : null}
          </View>
          <View
            style={[
              styles.toggle,
              musicEnabled && styles.toggleEnabled,
            ]}>
            <View
              style={[
                styles.toggleKnob,
                musicEnabled && styles.toggleKnobEnabled,
              ]}
            />
          </View>
          <Text style={styles.toggleStatus}>
            {musicStatus === 'loading'
              ? 'Loading'
              : musicStatus === 'playing'
                ? 'Playing'
                : musicStatus === 'error'
                  ? 'Error'
                  : 'Off'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="switch"
          accessibilityLabel="Vibration feedback"
          accessibilityState={{checked: vibrationEnabled}}
          activeOpacity={0.85}
          onPress={onVibrationChange}
          style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={styles.settingTitle}>Vibration feedback</Text>
            <Text style={styles.settingDescription}>
              Haptic feedback during gameplay
            </Text>
          </View>
          <View
            style={[
              styles.toggle,
              vibrationEnabled && styles.toggleEnabled,
            ]}>
            <View
              style={[
                styles.toggleKnob,
                vibrationEnabled && styles.toggleKnobEnabled,
              ]}
            />
          </View>
          <Text style={styles.toggleStatus}>
            {vibrationEnabled ? 'On' : 'Off'}
          </Text>
        </TouchableOpacity>
        <SettingItem
          title="Sound effects"
          description="Audio is not implemented in this version."
          status="Unavailable"
        />
        <SettingItem
          title="Notifications"
          description="Daily notifications are not configured."
          status="Unavailable"
        />
      </View>

      <View style={styles.group}>
        <Text style={styles.groupTitle}>ACCOUNT</Text>
        <View style={styles.accountRow}>
          <Text style={styles.accountLabel}>Signed in as</Text>
          <Text numberOfLines={2} style={styles.accountEmail}>
            {email}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        disabled={isSigningOut}
        onPress={onSignOut}
        style={[styles.signOutButton, isSigningOut && styles.disabledButton]}>
        <Text style={styles.signOutText}>
          {isSigningOut ? 'Signing out…' : 'Log out'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: 14,
  },
  eyebrow: {
    color: '#C4A8FF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    marginTop: 6,
  },
  intro: {
    color: '#ADB1C4',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  group: {
    backgroundColor: 'rgba(24, 27, 45, 0.94)',
    borderColor: 'rgba(177, 157, 231, 0.18)',
    borderRadius: 19,
    borderWidth: 1,
    marginTop: 18,
    overflow: 'hidden',
    paddingHorizontal: 15,
  },
  groupTitle: {
    color: '#C3ACF1',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.3,
    paddingTop: 16,
  },
  settingRow: {
    alignItems: 'center',
    borderBottomColor: 'rgba(255,255,255,0.08)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    minHeight: 67,
    paddingVertical: 11,
  },
  settingCopy: {
    flex: 1,
    minWidth: 0,
  },
  settingTitle: {
    color: '#F3F0FF',
    fontSize: 13,
    fontWeight: '800',
  },
  settingDescription: {
    color: '#A3A8BC',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  unavailable: {
    color: '#85899E',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 8,
  },
  errorText: {
    color: '#F3A5A5',
    fontSize: 10,
    lineHeight: 14,
    marginTop: 4,
  },
  toggle: {
    backgroundColor: '#34374D',
    borderColor: '#555972',
    borderRadius: 13,
    borderWidth: 1,
    height: 26,
    justifyContent: 'center',
    paddingHorizontal: 3,
    width: 46,
  },
  toggleEnabled: {
    backgroundColor: '#604A91',
    borderColor: '#B5A0E9',
  },
  toggleKnob: {
    backgroundColor: '#C4C6D3',
    borderRadius: 10,
    height: 18,
    width: 18,
  },
  toggleKnobEnabled: {
    alignSelf: 'flex-end',
    backgroundColor: '#F8F1FF',
  },
  toggleStatus: {
    color: '#D5C9F0',
    fontSize: 10,
    fontWeight: '800',
    marginLeft: 8,
    minWidth: 20,
  },
  accountRow: {
    paddingBottom: 16,
    paddingTop: 11,
  },
  accountLabel: {
    color: '#9FA4B9',
    fontSize: 10,
  },
  accountEmail: {
    color: '#F3F0FF',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  signOutButton: {
    alignItems: 'center',
    backgroundColor: '#702F47',
    borderColor: '#B25B70',
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 22,
    minHeight: 52,
  },
  disabledButton: {
    opacity: 0.65,
  },
  signOutText: {
    color: '#FFF2F4',
    fontSize: 14,
    fontWeight: '900',
  },
});
