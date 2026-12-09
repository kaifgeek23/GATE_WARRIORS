import { Brain, CalendarCheck, Layers, Puzzle, PenLine, Repeat, Sigma, Zap } from 'lucide-react';

export const ACTIVITIES = [
  { kind: 'flashcards', title: 'Flashcards', body: 'Flip, then mark known or difficult.', icon: Layers },
  { kind: 'rapid-fire', title: 'Rapid Fire', body: '60 seconds, as many as you can, streaks tracked.', icon: Zap },
  { kind: 'match', title: 'Match the Concepts', body: 'Pair terms with their definitions.', icon: Puzzle },
  { kind: 'fill-blank', title: 'Fill in the Blanks', body: 'Complete key definitions and formulas.', icon: PenLine },
  { kind: 'formula', title: 'Formula Challenge', body: 'Pick the correct formula.', icon: Sigma },
  { kind: 'daily-quiz', title: 'Daily Quiz', body: 'Five questions, new every day.', icon: CalendarCheck },
  { kind: 'memory', title: 'Memory Challenge', body: 'Spaced repetition: cards due for recall today.', icon: Brain },
  { kind: 'revision', title: 'Revision Challenge', body: 'Re-attempt questions you got wrong.', icon: Repeat },
];
