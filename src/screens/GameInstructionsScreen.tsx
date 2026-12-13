import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import type {Activity} from './HomeScreen';
import {WORLD_ARTWORK} from '../assets/worldArtwork';
import {ArtworkBackground} from '../components/ArtworkBackground';
import {WORLDS} from '../config/worldAdventure';

type Props = {
  activity: Activity;
  completed: boolean;
  onBack: () => void;
  onStart: () => void;
};

const instructions: Record<Activity, {goal: string; steps: string[]; reward: string}> = {
  Purple: {
    goal: 'Prove your wisdom in the Mind Temple.',
    steps: ['Answer three multiple-choice questions.', 'Use up to three attempts per question.', 'Your first correct answer earns the most XP.'],
    reward: 'Up to 30 XP',
  },
  Red: {
    goal: 'Bring the Crazy Arena a little laughter.',
    steps: ['Read the randomly selected safe dare.', 'Choose complete, partial, or skip.', 'Attach evidence for configured AI review; no XP is granted while review is pending.'],
    reward: 'Up to 30 XP · skip earns 0 XP',
  },
  Gold: {
    goal: 'Follow a clue to uncover the Lost Kingdom treasure.',
    steps: ['Study the riddle carefully.', 'Enter your answer and submit it.', 'A correct solution restores the world on your first completion.'],
    reward: 'Up to 45 XP',
  },
  Blue: {
    goal: 'Remember the symbols before the chamber hides them.',
    steps: ['Watch the four-symbol sequence.', 'Wait for it to disappear.', 'Enter the symbols in order; each correct position scores.'],
    reward: 'Up to 40 XP',
  },
  Green: {
    goal: 'Untangle enchanted words in the library.',
    steps: ['Study each scrambled word.', 'Enter the correct spelling.', 'Solve all three words to finish the challenge.'],
    reward: 'Up to 30 XP',
  },
  Daily: {
    goal: 'Solve today’s mystery before the portal closes.',
    steps: ['Read the daily riddle.', 'Choose the answer that fits best.', 'Fewer attempts earn more XP.'],
    reward: 'Up to 20 XP · once per day',
  },
};

export function GameInstructionsScreen({
  activity,
  completed,
  onBack,
  onStart,
}: Props) {
  const world = WORLDS.find(item => item.id === activity);
  const details = instructions[activity];
  const accent = world?.accent ?? '#F59E0B';

  return (
    <View style={styles.screen}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Back to worlds"
        onPress={onBack}
        style={styles.backButton}>
        <Text style={styles.backText}>‹  Back</Text>
      </TouchableOpacity>

      <ArtworkBackground
        source={WORLD_ARTWORK[activity]}
        imageStyle={styles.artworkImage}
        style={[styles.hero, {borderColor: accent}]}>
        <View style={styles.heroShade} />
        <Text style={styles.heroEyebrow}>
          {world ? world.crystal.toUpperCase() : 'DAILY PORTAL'}
        </Text>
        <Text style={styles.heroTitle}>
          {world?.name ?? 'Daily Mystery'}
        </Text>
        <Text style={styles.heroStory}>{world?.story ?? details.goal}</Text>
      </ArtworkBackground>

      <View style={styles.content}>
        <Text style={styles.sectionLabel}>YOUR QUEST</Text>
        <Text style={styles.goal}>{details.goal}</Text>
        {details.steps.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <View style={[styles.stepNumber, {borderColor: accent}]}>
              <Text style={[styles.stepNumberText, {color: accent}]}>
                {index + 1}
              </Text>
            </View>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
        <View style={styles.rewardCard}>
          <Text style={styles.rewardLabel}>POSSIBLE REWARD</Text>
          <Text style={styles.rewardValue}>{details.reward}</Text>
        </View>
        {completed && activity !== 'Daily' && (
          <Text style={styles.replayNote}>
            Replay freely. First-completion XP and achievements cannot be earned twice.
          </Text>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Start challenge"
          activeOpacity={0.85}
          onPress={onStart}
          style={[styles.startButton, {backgroundColor: accent}]}>
          <Text style={styles.startText}>Enter the World</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 16,
  },
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(24, 27, 46, 0.9)',
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  backText: {
    color: '#E4DCF9',
    fontSize: 13,
    fontWeight: '700',
  },
  hero: {
    borderRadius: 23,
    borderWidth: 1,
    height: 224,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: 18,
  },
  artworkImage: {
    opacity: 0.88,
  },
  heroShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 6, 19, 0.38)',
  },
  heroEyebrow: {
    color: '#F6D28B',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '900',
    marginTop: 6,
  },
  heroStory: {
    color: '#F1ECFF',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
    maxWidth: 310,
  },
  content: {
    backgroundColor: 'rgba(21, 23, 41, 0.94)',
    borderColor: 'rgba(187, 163, 247, 0.2)',
    borderRadius: 22,
    borderWidth: 1,
    padding: 17,
  },
  sectionLabel: {
    color: '#C4A8FF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  goal: {
    color: '#F5F1FF',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 23,
    marginBottom: 8,
    marginTop: 7,
  },
  stepRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 11,
  },
  stepNumber: {
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    height: 27,
    justifyContent: 'center',
    width: 27,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '900',
  },
  stepText: {
    color: '#C3C4D4',
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    marginLeft: 10,
  },
  rewardCard: {
    backgroundColor: 'rgba(230, 188, 99, 0.1)',
    borderColor: 'rgba(230, 188, 99, 0.28)',
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 17,
    padding: 12,
  },
  rewardLabel: {
    color: '#D5BD88',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  rewardValue: {
    color: '#FFE5A7',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 4,
  },
  replayNote: {
    color: '#AEA7C4',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 10,
    textAlign: 'center',
  },
  startButton: {
    alignItems: 'center',
    borderRadius: 15,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 52,
  },
  startText: {
    color: '#160F25',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
