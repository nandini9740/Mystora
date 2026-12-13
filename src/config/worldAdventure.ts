import type {Activity} from '../screens/HomeScreen';

export type WorldDefinition = {
  id: Exclude<Activity, 'Daily'>;
  name: string;
  crystal: string;
  description: string;
  story: string;
  modes: readonly string[];
  levelCount: number;
  accent: string;
};

export const WORLDS: readonly WorldDefinition[] = [
  {
    id: 'Purple',
    name: 'Mind Temple',
    crystal: 'Crystal of Wisdom',
    description: 'A silent temple where knowledge restores lost light.',
    story: 'Ancient riddles guard the temple. Solve them to awaken the Crystal of Wisdom.',
    modes: ['Quick Quiz', 'Logic Master', 'Picture Puzzle', 'Time Challenge', 'Knowledge Battle'],
    levelCount: 20,
    accent: '#8B5CF6',
  },
  {
    id: 'Red',
    name: 'Crazy Arena',
    crystal: 'Crystal of Laughter',
    description: 'A joyful arena filled with safe creative challenges.',
    story: 'Turn fear into courage and silliness into strength to restore the Crystal of Laughter.',
    modes: ['Random Dare', 'Acting', 'Speaking', 'Creativity', 'Observation', 'Friend Challenge'],
    levelCount: 20,
    accent: '#EF4444',
  },
  {
    id: 'Gold',
    name: 'Lost Kingdom',
    crystal: 'Golden Crystal',
    description: 'Ancient paths lead through a kingdom lost in time.',
    story: 'Follow clues, open secret doors and recover the kingdom’s Golden Crystal.',
    modes: ['Mystery Clues', 'Hidden Objects', 'Secret Code', 'Treasure Missions', 'Escape Puzzle'],
    levelCount: 20,
    accent: '#EABF24',
  },
  {
    id: 'Blue',
    name: 'Crystal Chamber',
    crystal: 'Memory Crystal',
    description: 'A chamber of shifting symbols and perfect patterns.',
    story: 'Remember the chamber’s patterns before they fade and restore the Memory Crystal.',
    modes: ['Card Match', 'Symbol Memory', 'Number Sequence', 'Colour Memory', 'Speed Memory'],
    levelCount: 20,
    accent: '#3B82F6',
  },
  {
    id: 'Green',
    name: 'Enchanted Library',
    crystal: 'Crystal of Knowledge',
    description: 'A living library whose words hold ancient magic.',
    story: 'Master words and spelling to awaken the final Crystal of Knowledge.',
    modes: ['Word Scramble', 'Missing Letters', 'Word Search', 'Guess Word', 'Spell Challenge'],
    levelCount: 20,
    accent: '#22C55E',
  },
] as const;
