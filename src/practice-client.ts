import type { DatabaseSync } from 'node:sqlite';
import { id, transaction } from './transactions.ts';
import { digest, passwordHash, token } from './auth.ts';
import { LibraryError } from './plan-library.ts';
import { decorateExercise } from './exercise-guidance.ts';
import { decorateRecipe, mealDayNutrition } from './nutrition.ts';
import { localDate } from './activity.ts';

export const practiceEmail = 'practice-client@form-fire.example';
const marker = 'practice-client.created';
const provisioned = 'practice-client-provisioned-v1';
function check(ok: any, message: string, status = 400): asserts ok { if (!ok) throw new LibraryError(message, status); }
export function isPracticeClient(db: DatabaseSync, userId: string) {
  return !!db.prepare('SELECT id FROM audit WHERE action=? AND entity_id=? LIMIT 1').get(marker, userId);
}
function practiceUser(db: DatabaseSync) {
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(practiceEmail) as any;
  if (!user) return null;
  check(user.role === 'client' && isPracticeClient(db, user.id), 'This address already belongs to another account. It has not been changed.', 409);
  return user;
}
export function practiceClientStatus(db: DatabaseSync) {
  const user = practiceUser(db);
  return user ? { ready: true, id: user.id, name: user.name, email: user.email, revision: digest(user.password) } : { ready: false };
}
function createPractice(db: DatabaseSync, actorId: string) {
  const userId = id(), requestId = id(), today = localDate('Europe/London');
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Europe/London' }).format(new Date());
  const profile = { fitness_goal: 'wellbeing', goals: 'Fictional practice account — explore a comfortable routine.', preferences: 'Simple meals and flexible training.', dietary: 'Fictional example. No real allergies or health details.', units: 'metric', timezone: 'Europe/London', avatar: 'chef', hide_weight: true, habit_keys: ['move', 'prep'] };
  db.prepare("INSERT INTO users(id,email,name,password,role,verified,profile,admin_notes) VALUES(?,?,?,?,'client',1,?,?)").run(userId, practiceEmail, 'Practice client · fictional', passwordHash(token()), JSON.stringify(profile), 'Dedicated fictional practice account for Alex. Keep real personal and financial information out of this account.');
  db.prepare("INSERT INTO requests(id,user_id,service_id,kind,details,status,package,active,idempotency_key) VALUES(?,?,'both','coaching',?,'approved',?,1,?)").run(requestId, userId, JSON.stringify({ goals: profile.goals, preferences: profile.preferences, experience: 'Fictional intake for testing the client journey.', equipment: 'A stable chair and a wall.', availability: 'Flexible example sessions.' }), JSON.stringify({ description: 'Fictional practice coaching · no payment or real service commitment' }), id());
  db.prepare("INSERT INTO request_events(id,request_id,actor_id,status) VALUES(?,?,?,'approved')").run(id(), requestId, actorId);
  db.prepare('INSERT INTO replies(id,request_id,author_id,body) VALUES(?,?,?,?)').run(id(), requestId, actorId, 'Practice example: your training and meal plans are ready to explore. This is fictional sample feedback, not a message to a real client.');
  // Copy existing reviewed catalogue data into immutable fictional snapshots.
  // No duplicate exercise or recipe is added to Alex's live library.
  const squatId = 'starter-squat', pushId = 'starter-push';
  const exercises = [squatId, pushId].map(exerciseId => db.prepare('SELECT * FROM exercises WHERE id=?').get(exerciseId) as any);
  const recipe = db.prepare("SELECT * FROM recipes WHERE id='preset-kitchen-3' AND client_id IS NULL").get() as any;
  check(exercises.every(Boolean) && recipe, 'The practice examples are unavailable. Ask your operator to restore the built-in catalogue before preparing a practice client.', 409);
  const recipeId = recipe.id;
  const exampleExercise = (exercise_id: string) => ({ exercise_id, sets: 2, reps: '6–8', rest_seconds: 60, notes: 'Fictional example only — not a personalised prescription.' });
  const common = { schedule: 'Fictional example for exploring the app. Choose another day in your plan to experiment.', guidance: 'Sample content for testing. Alex must tailor and review a real plan with each client.', shopping_list: '', recipe_ids: [], workouts: [], meals: [] };
  const plans = [
    { kind: 'training', title: 'Practice · a little movement', content: { ...common, workouts: [{ name: 'Example full-body session', day, exercises: [exampleExercise(squatId), exampleExercise(pushId)] }] } },
    { kind: 'meal', title: 'Practice · a simple breakfast', content: { ...common, shopping_list: recipe.ingredients, meals: [{ day, slot: 'Breakfast', recipe_id: recipeId, servings: '1 example serving', quantity: 1, notes: 'Fictional meal example. Check individual requirements before real use.' }] } },
  ];
  for (const plan of plans) {
    const templateId = id(), assignmentId = id();
    db.prepare('INSERT INTO templates(id,title,kind,content,is_demo) VALUES(?,?,?,?,1)').run(templateId, plan.title, plan.kind, JSON.stringify(plan.content));
    const content: any = plan.content;
    const meals = content.meals.map((meal: any) => ({ ...meal, recipe: decorateRecipe(recipe) }));
    const snapshot = { ...content, recipe_ids: undefined, meals,
      workouts: content.workouts.map((workout: any) => ({ ...workout, exercises: workout.exercises.map((exercise: any) => ({ ...exercise, exercise: decorateExercise(exercises.find(row => row.id === exercise.exercise_id)) })) })),
      recipes: meals.length ? [decorateRecipe(recipe)] : [], nutrition_days: mealDayNutrition(meals),
      customisation: 'Fictional practice plan. No real client or outcome is represented.', is_demo: true };

    db.prepare('INSERT INTO assignments(id,user_id,request_id,template_id,template_version,version,title,kind,snapshot) VALUES(?,?,?,?,1,1,?,?,?)').run(assignmentId, userId, requestId, templateId, plan.title, plan.kind, JSON.stringify(snapshot));
    db.prepare('UPDATE templates SET archived=1 WHERE id=?').run(templateId);
  }
  const monday = new Date(today + 'T12:00:00Z'); monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7 - 7);
  db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes,feedback) VALUES(?,?,?,?,3,?,?)').run(id(), userId, monday.toISOString().slice(0, 10), 'Fictional example: I found time for a short session and tried a simple breakfast.', 'Practice note: I would like help fitting a routine around a busy week.', 'Practice feedback: keeping the next step manageable is a useful place to start. Explore the plans and try saving your own check-in.');
  for (const [offset, value] of [[-14, 3], [-7, 4], [0, 3]]) {
    const date = new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
    db.prepare("INSERT INTO fitness_metrics(id,user_id,day,metric,value,notes,goal,idempotency_key) VALUES(?,?,?,'energy',?,?,'wellbeing',?)").run(id(), userId, date, value, 'Fictional sample for exploring charts; not a real result.', id());
  }
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(), actorId, marker, userId);
  // This non-personal installation marker survives guarded account deletion.
  db.prepare('INSERT OR IGNORE INTO content_packs(id) VALUES(?)').run(provisioned);
  return userId;
}
// Safe to call on startup. No account is created before an administrator exists,
// and a practice account deliberately removed later is never silently recreated.
export function ensurePracticeClient(db: DatabaseSync) {
  if (db.prepare('SELECT id FROM content_packs WHERE id=?').get(provisioned)) return;
  if (db.prepare('SELECT id FROM audit WHERE action=? LIMIT 1').get(marker)) return;
  if (db.prepare('SELECT id FROM users WHERE email=?').get(practiceEmail)) return;
  const admin = db.prepare("SELECT id FROM users WHERE role='admin' ORDER BY created_at,id LIMIT 1").get() as any;
  if (!admin) return;
  try { transaction(db, () => createPractice(db, admin.id)); } catch (error) {
    // Missing examples must not take the real workspace offline. The explicit
    // prepare action reports the actionable catalogue error to Alex.
    if (!(error instanceof LibraryError)) throw error;
  }
}
export function practiceClientCredentials(db: DatabaseSync, input: any, actorId: string) {
  check(input?.action === 'prepare' || input?.action === 'credentials', 'Choose a supported practice action.');
  return transaction(db, () => {
    let user = practiceUser(db);
    if (input.action === 'prepare') {
      check(!user, 'The practice client already exists. Load its current details to create a new sign-in password.', 409);
      createPractice(db, actorId); user = practiceUser(db);
    } else {
      check(user, 'Prepare the practice client first.', 404);
      check(input.revision === digest(user.password), 'The practice sign-in changed. Load its current details before creating another password.', 409);
    }
    const password = token().slice(0, 32);
    db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password), user.id);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
    db.prepare('DELETE FROM tokens WHERE user_id=?').run(user.id);
    db.prepare('DELETE FROM outbox WHERE user_id=?').run(user.id);
    db.prepare('DELETE FROM recovery_codes WHERE user_id=?').run(user.id);
    db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(), actorId, 'practice-client.credentials-issued', user.id);
    return { ...practiceClientStatus(db), password };
  });
}
