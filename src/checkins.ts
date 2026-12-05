import { LibraryError } from './plan-library.ts';
import { checkinGuide, checkinQuestions, guideGoalOptions } from './checkin-guide.ts';

// Choices are saved with their wording, so a later goal or question edit cannot
// rewrite what a client and Alex were discussing in an earlier week.
export type CheckinReflection = {
  version: 1;
  goal: { id: string; label: string };
  answers: { id: string; question: string; choice_id: string; label: string }[];
};
function check(ok: any, message: string, status = 400): asserts ok {
  if (!ok) throw new LibraryError(message, status);
}
function object(value: any, label: string) {
  check(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object.`);
  return value as Record<string, any>;
}
function words(value: any, label: string, max: number, required = false) {
  check(typeof value === 'string', `${label} must be text.`);
  const result = value.trim();
  check(result.length <= max && (!required || result.length > 0), `${label} ${required ? 'is required and ' : ''}must be at most ${max} characters.`);
  return result;
}
export function clientCheckinGuide(profile: any) {
  return checkinGuide(profile || {});
}
export function reflectionInput(input: unknown): CheckinReflection {
  const value = object(input, 'Your check-in choices');
  check(Object.keys(value).every(key => ['version', 'goal', 'answers'].includes(key)), 'Send only the check-in version, focus and choices.');
  check(value.version === 1, 'Reload the current check-in questions before sending.');
  const goal = guideGoalOptions.find(option => option.id === value.goal);
  check(goal, 'Choose a supported focus for this week.');
  const questions = checkinQuestions(goal.id), answers = object(value.answers, 'Your answers');
  check(Object.keys(answers).every(key => questions.some(question => question.id === key)), 'Choose answers from the current check-in questions.');
  const saved: CheckinReflection['answers'] = [];
  for (const question of questions) {
    const answer = answers[question.id];
    if (answer === undefined || answer === '') {
      check(!question.required, `Choose an answer for “${question.title}”.`);
      continue;
    }
    check(typeof answer === 'string' && answer.length <= 80, 'Choose a supported check-in answer.');
    const option = question.options.find(option => option.id === answer);
    check(option, `Choose an available answer for “${question.title}”.`);
    saved.push({ id: question.id, question: question.title, choice_id: option.id, label: option.label });
  }
  return { version: 1, goal: { id: goal.id, label: goal.label }, answers: saved };
}
export function checkinInput(body: any) {
  const reflection = body.reflection === undefined || body.reflection === null ? null : reflectionInput(body.reflection);
  const answer = reflection?.answers.find(answer => answer.id === 'energy');
  const energy = reflection ? Number(answer?.choice_id) : body.energy;
  check(Number.isSafeInteger(energy) && energy >= 1 && energy <= 5, 'Energy must be a whole number from 1 to 5.');
  // The visual answer is authoritative. An accidentally stale duplicate field
  // should be reviewed, not silently stored beside a different energy choice.
  if (reflection && body.energy !== undefined) check(body.energy === energy, 'Your energy answers differ. Choose your energy again before sending.');
  const written = words(body.progress ?? '', 'Progress', 4000, !reflection);
  const reflectionSummary = reflection ? `${reflection.goal.label}: ${reflection.answers.find(answer => answer.id === 'goal_reflection')!.label}` : '';
  return {
    progress: written || reflectionSummary,
    energy,
    notes: words(body.notes ?? '', 'Notes', 4000),
    measurements: words(body.measurements ?? '', 'Measurements', 1000),
    reflection: reflection ? JSON.stringify(reflection) : null,
  };
}
export function sameCheckin(old: any, value: ReturnType<typeof checkinInput>) {
  // Only visual submissions have safe exact retries. Existing text-form clients
  // retain their established one-check-in-per-week conflict response.
  return !!value.reflection && ['progress', 'energy', 'notes', 'measurements', 'reflection'].every(key => old[key] === value[key as keyof typeof value]);
}
export function decorateCheckin(row: any) {
  return { ...row, reflection: row.reflection ? JSON.parse(row.reflection) : null };
}
