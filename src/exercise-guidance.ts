// Original coaching notes. Sources support the general technique principles;
// they do not certify these illustrations or an individual's exercise selection.
export const exerciseGuidanceReviewedOn='2026-12-03';
const generalSource={title:'Mayo Clinic: strength technique and breathing',url:'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046031'};
const homeSource={title:'NHS: home strength exercises',url:'https://www.nhs.uk/live-well/exercise/strength-exercises/'};
// Exercise-specific references support the selected movement variant only.
// Rehabilitation schedules, ankle weights and clinical progression are not imported.
const sittingSource={title:'NHS: sitting exercises',url:'https://www.nhs.uk/live-well/exercise/sitting-exercises/'};
const kneeSource={title:'AAOS: knee exercise movement references',url:'https://www.orthoinfo.org/bodypart/kneelower-leg/knee-conditioning-program/'};
const hipSource={title:'AAOS: hip exercise movement references',url:'https://www.orthoinfo.org/bodypart/hip-thigh/hip-conditioning-program/'};
const functionalSources:Record<string,{title:string;url:string}[]>={
 'cable-triceps-pressdown':[{title:'ACE: triceps pushdowns',url:'https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/'}],
 'band-pull-apart':[{title:'BHF: resistance band pull-apart',url:'https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/resistance-bands'}],
 'supported-single-leg-balance':[{title:'NHS: balance exercises',url:'https://www.nhs.uk/live-well/exercise/balance-exercises/'}],
 'sideways-step':[{title:'NHS: sideways walking',url:'https://www.nhs.uk/live-well/exercise/balance-exercises/'}],
 'seated-toe-raise':[{title:'Kingston and Richmond NHS: seated toe lifts',url:'https://www.kingstonandrichmond.nhs.uk/patients-and-families/patient-leaflets/home-exercise-programme-falls-prevention'}],
 'wall-calf-stretch':[{title:'NHS: calf stretch',url:'https://www.nhs.uk/live-well/exercise/flexibility-exercises/'}],
 'kneeling-hip-flexor-stretch':[{title:'ACE: kneeling hip-flexor stretch',url:'https://www.acefitness.org/resources/everyone/exercise-library/142/kneeling-hip-flexor-stretch/'}],
 'seated-ankle-mobility':[sittingSource]
};
const expansionSources:Record<string,{title:string;url:string}[]>={
 'knee-push-up':[{title:'ACE: bent-knee push-up',url:'https://www.acefitness.org/resources/everyone/exercise-library/13/bent-knee-push-up/'}],
 'seated-cable-row':[{title:'ACE: seated cable row',url:'https://www.acefitness.org/resources/everyone/exercise-library/48/seated-row/'}],
 'seated-biceps-curl':[homeSource],
 'seated-knee-extension':[kneeSource],
 'standing-hip-extension':[homeSource],
 'side-lying-leg-raise':[hipSource],
 'single-leg-bridge':[{title:'ACE: single-leg bridge progression',url:'https://www.acefitness.org/resources/everyone/exercise-library/145/glute-bridge-single-leg-progression/'}],
 'heel-slide':[{title:'NHS Fife: heel-slide movement reference',url:'https://www.nhsfife.org/services/all-services/patient-advice/stage-two-exercises-for-your-tummy-muscles/'}],
 'seated-march':[sittingSource],
 'supported-mini-squat':[homeSource],
 'reverse-clamshell':[hipSource],
 'straight-leg-raise':[kneeSource]
};
const rows=[
 ['cable-triceps-pressdown','Elbow extension','Use a high pulley; keep upper arms beside the ribs while extending your elbows.','Avoid swinging your shoulders or leaning your body over the handle.','Reduce the load.','reps'],
 ['band-pull-apart','Pull','Hold an intact band at shoulder height and open long arms out to the sides.','Avoid shrugging, bending the elbows into a row or snapping the band back.','Choose a lighter band or a smaller range.','reps'],
 ['supported-single-leg-balance','Balance','Keep fingertips on a wall and hips level while one foot is raised.','Avoid locking the standing knee or removing support before you feel steady.','Keep the lifted toes lightly on the floor.','seconds each side'],
 ['sideways-step','Balance','Step sideways, plant the leading foot, then bring the other foot alongside.','Avoid crossing your feet or rushing the weight transfer.','Take smaller steps beside a fixed support.','steps'],
 ['seated-toe-raise','Ankle movement','Sit upright and lift the fronts of your feet with both heels down.','Avoid lifting the whole leg or rocking backwards.','Use a smaller toe lift.','reps'],
 ['wall-calf-stretch','Calf flexibility','Support your hands on a wall; keep the rear leg long and heel grounded.','Avoid bouncing or forcing the stretch.','Shorten the stance.','seconds each side'],
 ['kneeling-hip-flexor-stretch','Hip flexibility','Pad the rear knee and keep the front foot flat; stay tall with your ribs settled.','Avoid arching your back or forcing your hips forwards.','Reduce the stretch; ask Alex for a standing alternative if kneeling is uncomfortable.','seconds each side'],
 ['seated-ankle-mobility','Ankle movement','Sit tall and extend one leg; point and flex the foot while keeping the leg still.','Avoid swinging the whole leg or forcing the ankle.','Use a smaller ankle movement.','each side'],
 ['wall-push','Push','Set hands around chest height on a solid wall; move feet back only as far as you can keep a steady body line.','Avoid dropping your hips or reaching your chin forwards.','Stand closer to the wall.','reps'],
 ['incline-push-up','Push','Use a fixed surface that cannot tip or slide; lower your chest between your hands with your trunk steady.','Avoid using an unstable chair or letting the lower back sag.','Use a higher secure surface or a wall.','reps'],
 ['push-up','Push','Start with hands just wider than shoulders; lower and raise your chest and hips together.','Avoid flaring elbows straight out or letting the hips sag.','Use a wall or secure raised surface.','reps'],
 ['floor-press','Push','Lie with knees bent; keep wrists over elbows and lower until the upper arms gently touch the floor.','Avoid bouncing elbows off the floor or letting wrists fold back.','Use lighter weights or a wall press-up.','reps'],
 ['bench-press','Push','Use a stable bench supporting head, shoulders and hips; plant your feet and lower the weights with control.','Avoid bouncing, an excessive back arch or weights you cannot position safely.','Use lighter weights or a floor press after checking setup.','reps'],
 ['row','Pull','Brace one hand on secure support; draw the weight towards your side and return slowly.','Avoid twisting your torso or shrugging the shoulder to lift the weight.','Use a lighter dumbbell and more stable support.','each side'],
 ['band-row','Pull','Inspect the band and a purpose-made secure anchor; stand balanced and draw elbows back beside the body.','Avoid leaning back to pull or using a loose door handle as an anchor.','Use a lighter band and less stretch.','reps'],
 ['reverse-fly','Pull','Hinge with a steady back and softly bent elbows; lift the arms out only as far as you can control.','Avoid swinging the weights or arching your back to raise them.','Practise without weights or with lighter resistance.','reps'],
 ['lat-pulldown','Pull','Set the thigh pad securely; pull the bar in front towards the upper chest and return with control.','Avoid pulling behind the neck or swinging the torso.','Reduce the load and ask for help with the machine setup.','reps'],
 ['shoulder-press','Overhead push','Start the weights near shoulder height with wrists steady; press through a comfortable range.','Avoid leaning backwards or pushing through shoulder pain.','Use lighter weights and a supported seated position if suitable.','reps'],
 ['lateral-raise','Shoulder raise','Keep elbows softly bent; raise arms out to a comfortable height no higher than the shoulders.','Avoid shrugging or using body swing to lift.','Use lighter weights or a smaller comfortable range.','reps'],
 ['front-raise','Shoulder raise','Raise one arm forwards with a soft elbow, stopping at or below shoulder height; lower slowly.','Avoid leaning back or swinging from the hips.','Use a lighter weight or practise without resistance.','each side'],
 ['biceps-curl','Elbow flexion','Keep upper arms near your sides and wrists steady as you curl and lower the weights.','Avoid rocking backwards or moving the elbows forwards to finish.','Reduce the load or use a supported seated position.','reps'],
 ['hammer-curl','Elbow flexion','Keep palms facing each other; bend the elbows without swinging the upper arms.','Avoid bending the wrists or using momentum.','Use lighter weights and a slower controlled return.','reps'],
 ['concentration-curl','Elbow flexion','Sit securely and rest the upper arm against the inner thigh; curl without moving that upper arm.','Avoid pressing the elbow joint into the knee or jerking the weight.','Use a lighter dumbbell.','each side'],
 ['triceps-extension','Elbow extension','Hold the weight securely overhead; bend and straighten elbows within a comfortable range.','Avoid arching the back or lowering a weight you cannot control near your head.','Use a lighter weight; ask Alex for another movement if overhead work is uncomfortable.','reps'],
 ['triceps-kickback','Elbow extension','Hinge with support if needed; keep upper arms still while straightening the elbows behind you.','Avoid swinging the whole arm or rounding the back.','Reduce the load and use hand support.','each side'],
 ['lying-triceps-extension','Elbow extension','Lie supported and keep upper arms steady; bend elbows to lower light weights beside your head.','Avoid dropping weights towards the face or flaring elbows uncontrollably.','Practise with very light weights and a smaller range.','reps'],
 ['dead-bug','Trunk control','Lie on your back with knees bent above hips; move an opposite arm and leg while keeping your trunk steady.','Avoid reaching so far that your back arches or ribs lift.','Move one limb at a time or shorten the reach.','each side'],
 ['bird-dog','Trunk control','Start on hands and knees; reach an opposite arm and leg only as far as your pelvis stays level.','Avoid lifting the leg high enough to arch or rotate the back.','Lift one limb at a time or slide a foot along the floor.','each side'],
 ['plank','Trunk hold','Set elbows beneath shoulders; keep a comfortable line from head to heels and breathe steadily.','Avoid sagging hips, an arched back or holding your breath.','Use a knees-down or secure elevated plank.','seconds'],
 ['side-plank','Trunk hold','Place elbow beneath shoulder; raise hips with your trunk steady and repeat on the other side.','Avoid rolling forwards or letting the supporting shoulder collapse.','Use bent knees and a shorter hold.','seconds each side'],
 ['mountain-climber','Trunk control','Set hands under shoulders; bring one knee forwards, return it, then switch sides slowly.','Avoid bouncing the hips or racing beyond your control.','Use a secure elevated surface and a smaller knee movement.','each side'],
 ['glute-bridge','Hip extension','Lie with knees bent and feet planted; lift hips until aligned with the trunk, then lower.','Avoid pushing into an excessive lower-back arch.','Use a smaller lift.','reps'],
 ['clamshell','Hip rotation','Lie on your side with knees bent and hips stacked; keep feet together as the top knee opens.','Avoid rolling the pelvis backwards to lift the knee higher.','Use a smaller movement without a band.','each side'],
 ['standing-hip-abduction','Hip abduction','Hold stable support; take one leg a little out to the side while keeping the trunk upright.','Avoid leaning sideways or turning the toes far out.','Use a smaller range with both hands supported.','each side'],
 ['donkey-kick','Hip extension','On hands and knees, lift one bent-knee thigh behind you while keeping the pelvis steady.','Avoid arching the lower back or rotating the hips.','Use a smaller lift or supported standing hip extension.','each side'],
 ['squat','Squat','Put a stable chair behind you; keep feet planted as you sit down with control and stand again.','Avoid dropping onto the chair or using a chair with wheels.','Use arm support or a higher stable seat.','reps'],
 ['bodyweight-squat','Squat','Choose a comfortable stance; bend hips and knees, keeping feet grounded and knees following the toes.','Avoid heels lifting or knees collapsing inwards.','Use a chair squat with support.','reps'],
 ['goblet-squat','Squat','Hold a dumbbell securely near the chest; lower between the hips through a controlled range.','Avoid holding the weight far from your body or forcing depth.','Use a lighter weight or a chair squat.','reps'],
 ['sumo-squat','Squat','Use a comfortably wide stance and hold the weight securely; let knees follow the direction of toes.','Avoid forcing an excessively wide stance or rounding the back.','Use a narrower comfortable stance without weight.','reps'],
 ['reverse-lunge','Lunge','Step back onto the ball of one foot; lower steadily and return through the front leg.','Avoid rushing the step or losing front-foot contact.','Use support, less depth or a supported split squat.','each side'],
 ['split-squat','Split squat','Keep a comfortable staggered stance; bend both knees without stepping, then rise.','Avoid wobbling across a tightrope stance or bouncing at the bottom.','Hold stable support and reduce the depth.','each side'],
 ['step-up','Step','Place the whole lead foot on a stable low step; stand up and step down slowly.','Avoid a high or unstable step and pushing excessively from the trailing foot.','Use a lower step and a handrail.','each side'],
 ['hinge','Hip hinge','Soften knees and move hips backwards while keeping the trunk steady; stand again.','Avoid rounding the back or turning the hinge into a deep squat.','Practise a small unloaded hinge with Alex.','reps'],
 ['romanian-deadlift','Hip hinge','Keep weights near the legs, soften knees and move hips back; stop before the back position changes.','Avoid reaching for the floor by rounding the back or locking the knees.','Learn the unloaded hinge first.','reps'],
 ['standing-leg-curl','Knee flexion','Hold stable support; bend one knee to bring the heel behind you without moving the thigh forwards.','Avoid swinging the leg or arching the lower back.','Use a smaller movement without resistance.','each side'],
 ['calf-raise','Ankle extension','Hold stable support; rise onto the balls of both feet and lower slowly.','Avoid bouncing or rolling ankles outwards.','Use a smaller lift or a seated calf raise.','reps'],
 ['seated-calf-raise','Ankle extension','Sit on a stable chair with feet planted; raise and lower heels while keeping the forefeet down.','Avoid bouncing or placing loose weights where they can roll off.','Practise without added weight.','reps'],
 ['single-leg-calf-raise','Ankle extension','Hold stable support and stand on one foot; raise the heel and lower with control.','Avoid losing balance or rolling the ankle outwards.','Use both feet for a supported calf raise.','each side'],
 ['knee-push-up','Push','Support knees on a mat and keep head, hips and knees in one line as the elbows bend and straighten.','Avoid folding at the hips, flaring elbows straight out or letting the lower back sag.','Use a wall or a higher secure surface.','reps'],
 ['seated-cable-row','Pull','Sit upright on the machine with feet supported; draw the handle towards the abdomen with elbows beside the trunk.','Avoid leaning backwards to pull, shrugging or letting the weight stack drop.','Reduce the load and ask Alex to check the seat and foot supports.','reps'],
 ['seated-biceps-curl','Elbow flexion','Sit on a stable chair with feet flat; keep upper arms at your sides as the forearms lift and lower.','Avoid rocking the torso, moving the elbows forwards or bending the wrists.','Use lighter weights or practise the movement without weights.','reps'],
 ['seated-knee-extension','Knee extension','Sit with thighs supported; straighten one knee while keeping its thigh still, then lower with control.','Avoid swinging the whole leg, lifting the thigh or forcing a painful range.','Use a smaller comfortable range without added resistance.','each side'],
 ['standing-hip-extension','Hip extension','Hold fixed support; move one straight leg a short distance backwards while keeping the pelvis and trunk still.','Avoid arching the lower back, leaning forwards or turning the pelvis.','Use a smaller lift with both hands supported.','each side'],
 ['side-lying-leg-raise','Hip abduction','Lie with head supported and hips stacked, lower leg bent and top leg straight; lift the top leg without rolling.','Avoid turning the toes towards the ceiling or rolling the pelvis backwards.','Use a smaller lift without resistance.','each side'],
 ['single-leg-bridge','Hip extension','Plant one foot and gently hold the other knee towards your chest with both hands; lift the pelvis without losing shoulder contact.','Avoid twisting the pelvis, pushing into a back arch or pulling hard on the held knee.','Use a two-leg bridge or a smaller lift.','each side'],
 ['heel-slide','Knee movement','Start on your back with both knees bent; slide one heel away and back while keeping it on the surface.','Avoid hovering the heel, arching the lower back or moving the planted foot.','Shorten the slide and use a smooth, comfortable surface.','each side'],
 ['seated-march','Hip flexion','Sit upright and hold the chair sides; lift one bent knee, lower its foot and then change sides.','Avoid leaning backwards, lifting both feet together or gripping your breath.','Use a smaller lift and a slow return.','each side'],
 ['supported-mini-squat','Squat','Hold a stable support with both hands; keep feet planted while bending knees a little and standing again.','Avoid letting heels lift, knees fall inwards or the chair slide.','Use a shallower bend and agree the support with Alex.','reps'],
 ['reverse-clamshell','Hip rotation','Lie on your side with knees bent and together; lift the top foot while keeping the pelvis still.','Avoid opening the top knee like a clamshell or rolling the pelvis backwards.','Use a smaller foot lift without resistance.','each side'],
 ['straight-leg-raise','Hip flexion','Support the trunk on elbows under shoulders; keep one foot planted and lift the other leg a little with its knee straight.','Avoid bending the working knee, arching your back or forcing a large lift.','Use a smaller lift, or ask Alex for another movement if the supported position is uncomfortable.','each side']
] as const;
export const exerciseGuidance=Object.fromEntries(rows.map(([key,pattern,setup,mistakes,easier,count])=>[key,{
 version:1,checked_on:Object.hasOwn(functionalSources,key)?'2026-12-04':Object.hasOwn(expansionSources,key)?exerciseGuidanceReviewedOn:'2026-11-19',pattern,setup,common_mistakes:mistakes,easier,
 counting:count==='steps'?'One sideways step followed by the trailing foot joining counts as one step. The animation shows one step each way; follow your plan.':count==='seconds'?'Use the hold duration in your plan; a hold is timed, not counted as repetitions.':count==='seconds each side'?'Use the hold duration for each side and complete both sides.':count==='each side'?'Where your plan says “each side”, complete that number on each side. Ask Alex to clarify any ambiguous total.':'One controlled outward movement and return counts as one repetition; follow the sets and reps in your plan.',
 breathing:count.startsWith('seconds')?'Keep breathing throughout the hold.':'Keep breathing; try breathing out during the harder part and in during the return. Avoid straining while holding your breath.',
 review_status:'Original movement reference, not a reviewed personal prescription or a certified demonstration. Alex should check setup, technique and suitability.',
 sources:functionalSources[key]?[generalSource,...functionalSources[key]]:expansionSources[key]?[generalSource,...expansionSources[key]]:['wall-push','squat','calf-raise','standing-hip-abduction'].includes(key)?[generalSource,homeSource]:[generalSource]
}]));
export function guidanceForExerciseId(id:string){const key=id==='starter-push'?'wall-push':id.replace(/^starter-/,'');return exerciseGuidance[key]||null;}
export function decorateExercise(e:any){return {...e,guidance:exerciseGuidance[e.animation]||null};}
