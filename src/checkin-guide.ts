// These are coaching conversation prompts, not a clinical questionnaire or a
// readiness score. Keep answers neutral: an honest difficult week is useful.
export type CheckinChoice = { id: string; label: string; icon: string };
export type CheckinQuestion = {
  id: string;
  title: string;
  step: 'feel' | 'notice' | 'next' | 'support';
  required: boolean;
  help?: string;
  options: CheckinChoice[];
};

export const guideGoalOptions = [
  { id: 'wellbeing', label: 'Feel good & move more' },
  { id: 'lose_weight', label: 'Lose weight steadily' },
  { id: 'cut', label: 'Cut / reduce body fat' },
  { id: 'maintain', label: 'Maintain & feel strong' },
  { id: 'bulk', label: 'Bulk / gain size' },
  { id: 'build_muscle', label: 'Build muscle' },
  { id: 'strength', label: 'Get stronger' },
  { id: 'endurance', label: 'Build stamina' },
] as const;

type Goal = typeof guideGoalOptions[number]['id'];
const choice = (id: string, label: string, icon: string): CheckinChoice => ({ id, label, icon });

const goalReflection: Record<Goal, CheckinChoice[]> = {
  wellbeing: [choice('everyday', 'Everyday movement felt good', 'move'), choice('enjoyable', 'Found something I enjoy', 'spark')],
  lose_weight: [choice('manageable', 'My routine felt manageable', 'leaf'), choice('regular_meals', 'More regular, satisfying meals', 'food')],
  cut: [choice('training', 'Kept training manageable', 'strength'), choice('food_routine', 'My food routine fitted my week', 'food')],
  maintain: [choice('steady', 'My routine felt steady', 'leaf'), choice('flexible', 'Made room for real life', 'spark')],
  bulk: [choice('regular_meals', 'Regular meals fitted my day', 'food'), choice('training', 'Training felt manageable', 'strength')],
  build_muscle: [choice('technique', 'More confident with technique', 'strength'), choice('routine', 'Building a training routine', 'plan')],
  strength: [choice('technique', 'Movements felt more confident', 'strength'), choice('effort', 'My planned effort felt manageable', 'move')],
  endurance: [choice('pace', 'Found a manageable pace', 'move'), choice('comfortable', 'Movement felt more comfortable', 'leaf')],
};

const goalNextStep: Record<Goal, CheckinChoice[]> = {
  wellbeing: [choice('enjoyable_movement', 'Choose movement I enjoy', 'move'), choice('short_activity', 'Make space for a short activity', 'time')],
  lose_weight: [choice('regular_meals', 'Keep meals regular and satisfying', 'food'), choice('manageable_movement', 'Plan manageable movement', 'move')],
  cut: [choice('manageable_training', 'Keep training manageable', 'strength'), choice('regular_meals', 'Plan regular meals', 'food')],
  maintain: [choice('steady_routine', 'Keep a routine that fits', 'leaf'), choice('enjoyable_movement', 'Plan enjoyable movement', 'move')],
  bulk: [choice('regular_meals', 'Plan regular meals', 'food'), choice('agreed_training', 'Make time for my agreed training', 'strength')],
  build_muscle: [choice('agreed_exercises', 'Practise my agreed exercises', 'strength'), choice('regular_meals', 'Make regular meals easier', 'food')],
  strength: [choice('practise_movement', 'Practise a movement', 'strength'), choice('agreed_session', 'Follow my agreed session', 'plan')],
  endurance: [choice('comfortable_pace', 'Plan a comfortable-paced session', 'move'), choice('agreed_activity', 'Make time for my agreed activity', 'plan')],
};

export const checkinSources = [
  {
    id: 'nice-ng183', title: 'NICE: Behaviour change — digital and mobile health interventions',
    url: 'https://www.nice.org.uk/guidance/ng183/chapter/Recommendations', checked_on: '2026-12-05',
    used_for: 'Goals and planning, feedback and monitoring, social support, personally relevant goals, and avoiding harmful goals. These principles do not validate this questionnaire.',
  },
  {
    id: 'nice-ph49', title: 'NICE: Behaviour change — individual approaches',
    url: 'https://www.nice.org.uk/guidance/ph49/chapter/Recommendations', checked_on: '2026-12-05',
    used_for: 'Reviewing progress, identifying barriers, choosing a manageable next action and discussing useful support.',
  },
  {
    id: 'nhs-active', title: 'NHS: Be active for your mental health',
    url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/be-active-for-your-mental-health/', checked_on: '2026-12-05',
    used_for: 'Enjoyable activity, small achievable goals, rest and returning after a break. Celebration recognises participation rather than demanding a perfect week.',
  },
  {
    id: 'who-activity', title: 'WHO: Physical activity and sedentary behaviour — at a glance',
    url: 'https://www.who.int/europe/publications/i/item/9789240014886', checked_on: '2026-12-05',
    used_for: 'Recognising different forms of activity and small amounts of movement. No automatic exercise prescription or numeric target is generated here.',
  },
] as const;

export function checkinQuestions(goal: string): CheckinQuestion[] {
  if (!Object.hasOwn(goalReflection, goal)) throw new Error('Choose a supported check-in goal.');
  const selected = goal as Goal;
  return [
    { id: 'energy', title: 'How was your energy this week?', step: 'feel', required: true,
      help: 'Your own impression. There is no right answer.',
      options: [choice('1', 'Low', 'rest'), choice('2', 'A little low', 'leaf'), choice('3', 'Steady', 'energy'), choice('4', 'Good', 'spark'), choice('5', 'High', 'energy')] },
    { id: 'recovery', title: 'Did you find enough room to rest?', step: 'feel', required: false,
      options: [choice('rested', 'Rested enough', 'rest'), choice('mixed', 'A mixed week', 'leaf'), choice('more_rest', 'I need more rest', 'pause'), choice('prefer_not', 'Prefer not to say', 'question')] },
    { id: 'goal_reflection', title: 'What stood out for your goal?', step: 'notice', required: true,
      help: 'Choose what feels closest. This is a reflection, not a measurement of results.',
      options: [...goalReflection[selected].map(item => ({ ...item })), choice('mixed', 'It was a mixed week', 'leaf'), choice('pause', 'I needed a pause', 'pause'), choice('adjust', 'Please help me adjust', 'support')] },
    { id: 'win', title: 'A small win worth noticing?', step: 'notice', required: false,
      help: 'Rest and asking for help count too.',
      options: [choice('made_time', 'Made a little time', 'time'), choice('tried_something', 'Tried something', 'spark'), choice('technique', 'Practised technique', 'strength'), choice('enjoyed_food', 'Enjoyed my food', 'food'), choice('rest', 'Took needed rest', 'rest'), choice('asked_help', 'Asked for help', 'support'), choice('none', 'Nothing to add today', 'leaf')] },
    { id: 'barrier', title: 'What mainly got in the way?', step: 'notice', required: false,
      help: 'A useful clue for Alex, not something to score.',
      options: [choice('time', 'Time or a busy week', 'time'), choice('energy', 'Low energy', 'energy'), choice('plan_fit', 'The plan did not fit', 'plan'), choice('unsure', 'Unsure what to do', 'question'), choice('discomfort', 'Pain or discomfort', 'pause'), choice('other', 'Something else', 'support'), choice('none', 'Nothing to add', 'leaf')] },
    { id: 'next_step', title: 'One small focus for the week ahead?', step: 'next', required: true,
      help: 'Pick something manageable. Alex can help you adapt it.',
      options: [...goalNextStep[selected].map(item => ({ ...item })), choice('recovery', 'Make room for rest', 'rest'), choice('adjust_plan', 'Ask Alex to adjust my plan', 'support'), choice('own_notes', 'Choose a focus in my notes', 'plan')] },
    { id: 'confidence', title: 'How does that next step feel?', step: 'next', required: false,
      options: [choice('ready', 'Feels doable', 'confidence'), choice('maybe', 'Maybe, with some flexibility', 'leaf'), choice('need_support', 'I would like some help', 'support'), choice('prefer_not', 'Prefer not to say', 'question')] },
    { id: 'support', title: 'What would help from Alex?', step: 'support', required: true,
      help: 'Your choices do not change your plan automatically. Alex reviews your saved check-in.',
      options: [choice('keep', 'No extra help this week', 'leaf'), choice('simplify', 'Help me simplify', 'plan'), choice('explain', 'Explain something', 'question'), choice('review_goal', 'Review my goal', 'confidence'), choice('talk', 'I would like to talk', 'support')] },
  ];
}

export function checkinGuide(profile: any = {}) {
  const defaultGoal = guideGoalOptions.some(goal => goal.id === profile?.fitness_goal) ? profile.fitness_goal : 'wellbeing';
  return {
    version: 1,
    default_goal: defaultGoal,
    goals: guideGoalOptions.map(goal => ({ ...goal })),
    steps: [{ id: 'feel', title: 'Feel' }, { id: 'notice', title: 'Notice' }, { id: 'next', title: 'Next step' }, { id: 'support', title: 'Support' }],
    questions: checkinQuestions(defaultGoal),
    goal_questions: Object.fromEntries(guideGoalOptions.map(goal => [goal.id, checkinQuestions(goal.id)])),
    sources: checkinSources.map(source => ({ ...source })),
    note: 'These are conversation prompts, not a health assessment or a score. Honest answers, rest and asking for help are all welcome.',
  };
}
