import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';

type Props = {
  playerName: string;
  totalXP: number;
  level: number;
  onExplore: () => void;
};

export function LeaderboardScreen({
  playerName,
  totalXP,
  level,
  onExplore,
}: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.eyebrow}>MYSTORA HALL OF LEGENDS</Text>
      <Text style={styles.title}>Leaderboard</Text>
      <View style={styles.notice}>
        <View style={styles.noticeMark}>
          <Text style={styles.noticeGlyph}>◎</Text>
        </View>
        <Text style={styles.noticeTitle}>Online rankings aren’t connected</Text>
        <Text style={styles.noticeBody}>
          No player rankings are shown here. This keeps the hall honest until a
          verified online leaderboard is available.
        </Text>
      </View>
      <View style={styles.localCard}>
        <Text style={styles.localLabel}>YOUR LOCAL RECORD · THIS DEVICE</Text>
        <Text style={styles.playerName}>{playerName}</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{totalXP}</Text>
            <Text style={styles.statCaption}>XP earned</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>Level {level}</Text>
            <Text style={styles.statCaption}>Player level</Text>
          </View>
        </View>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={onExplore}
        style={styles.button}>
        <Text style={styles.buttonText}>Explore the worlds</Text>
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
  notice: {
    alignItems: 'center',
    backgroundColor: 'rgba(25, 27, 46, 0.92)',
    borderColor: 'rgba(182, 160, 235, 0.22)',
    borderRadius: 21,
    borderWidth: 1,
    marginTop: 20,
    padding: 21,
  },
  noticeMark: {
    alignItems: 'center',
    backgroundColor: '#292344',
    borderColor: '#8E78C2',
    borderRadius: 19,
    borderWidth: 1,
    height: 54,
    justifyContent: 'center',
    width: 54,
  },
  noticeGlyph: {
    color: '#E7D6FF',
    fontSize: 29,
    fontWeight: '800',
  },
  noticeTitle: {
    color: '#F6F1FF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 14,
    textAlign: 'center',
  },
  noticeBody: {
    color: '#AEB1C5',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
    textAlign: 'center',
  },
  localCard: {
    backgroundColor: 'rgba(45, 37, 64, 0.8)',
    borderColor: 'rgba(229, 193, 122, 0.33)',
    borderRadius: 19,
    borderWidth: 1,
    marginTop: 13,
    padding: 17,
  },
  localLabel: {
    color: '#D6BD85',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 8,
  },
  statsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 15,
  },
  stat: {
    flex: 1,
  },
  statValue: {
    color: '#F5D391',
    fontSize: 17,
    fontWeight: '900',
  },
  statCaption: {
    color: '#AAAFC2',
    fontSize: 10,
    marginTop: 3,
  },
  statDivider: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    height: 34,
    marginHorizontal: 14,
    width: 1,
  },
  button: {
    alignItems: 'center',
    backgroundColor: '#5E4B88',
    borderColor: '#9B83CE',
    borderRadius: 15,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 51,
  },
  buttonText: {
    color: '#F8F3FF',
    fontSize: 13,
    fontWeight: '800',
  },
});
