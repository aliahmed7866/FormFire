# Exercise movement reference review — 3 December 2026

This review supports an expansion from 40 to 52 illustrated exercises. The sources below inform movement mechanics and the chosen variants. They do not certify these illustrations, endorse FORM & FIRE, or establish that a preset is suitable for every person. No clinical rehabilitation schedules or suggested ankle weights have been imported from the AAOS references.

## Sources consulted

- **NHS strength:** [Strength exercises](https://www.nhs.uk/live-well/exercise/strength-exercises/) — chair stability, mini-squat, standing hip extension, and seated biceps-curl option. Page reviewed 28 February 2024.
- **NHS sitting:** [Sitting exercises](https://www.nhs.uk/live-well/exercise/sitting-exercises/) — seated hip marching, upright posture, controlled return. Page reviewed 18 January 2024.
- **ACE push-up:** [Bent-knee push-up](https://www.acefitness.org/resources/everyone/exercise-library/13/bent-knee-push-up/) — aligned trunk and thighs, anchored knees, elbow-driven lowering and pressing.
- **ACE row:** [Seated row](https://www.acefitness.org/resources/everyone/exercise-library/48/seated-row/) — seated cable-machine variant, elbows close to the trunk, handle toward abdomen.
- **ACE bridge:** [Glute bridge single-leg progression](https://www.acefitness.org/resources/everyone/exercise-library/145/glute-bridge-single-leg-progression/) — free knee held toward chest, supporting foot planted, controlled hip extension.
- **AAOS knee:** [Knee conditioning program](https://www.orthoinfo.org/bodypart/kneelower-leg/knee-conditioning-program/) — sections 7 and 8 provide movement references for seated knee extension and straight-leg raise. The full page is a rehabilitation program requiring individual supervision; only movement descriptions are used here.
- **AAOS hip:** [Hip conditioning program](https://www.orthoinfo.org/bodypart/hip-thigh/hip-conditioning-program/) — sections 5, 8 and 9 provide movement references for side-lying hip abduction, clamshell and reverse clamshell. The full page is a rehabilitation program requiring individual supervision; only movement descriptions are used here.
- **NHS Fife:** [Stage two: exercises for your tummy muscles](https://www.nhsfife.org/services/all-services/patient-advice/stage-two-exercises-for-your-tummy-muscles/) — heel sliding and controlled return. This is a pelvic-health resource; its progression instructions and prescribed frequency are not generalized to the application.
- **Mayo row:** [Bent-over row with dumbbell](https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/bent-over-row/vid-20084680) — existing-row cross-check: hip hinge, controlled elbow travel, steady shoulder and neutral spine. Updated 21 November 2025.
- **ACE bird dog:** [Bird dog](https://www.acefitness.org/resources/everyone/exercise-library/14/bird-dog/) — opposite arm and leg extend while hips and shoulders remain level; support hand and knee start beneath shoulder and hip.
- **ACE dead bug:** [Supine dead bug](https://www.acefitness.org/resources/everyone/exercise-library/147/supine-dead-bug/) — stable pelvis and ribcage, knees above hips, opposite-limb movement. The application need not reproduce the page's separate breathing-training sequence.
- **ACE step-up:** [Step-up](https://www.acefitness.org/resources/everyone/exercise-library/28/step-up/) — firm leading-foot contact, trailing foot joins the platform then returns to the floor. The source depicts dumbbells; its stepping mechanics also inform the unloaded illustration.
- **Mayo reverse fly:** [Reverse fly with dumbbell](https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/reverse-fly/vid-20084679) — demonstrates a seated forward lean and controlled outward arm raise. This supports the movement-plane and torso-position review, but does not itself document the standing variant.
- **ACE reverse lunge:** [Reverse lunge](https://www.acefitness.org/resources/everyone/exercise-library/319/reverse-lunge/) — documents a backward step, foot contact, then lowering, followed by return to standing. The source uses a barbell; only the stepping sequence informs the application's unloaded variant.

## Twelve added variants and animation constraints

These constraints describe the illustration, not a mandatory range for every user. The return should follow a controlled path. Single-sided demonstrations must either alternate accurately or explicitly identify the side being shown.

| Stable key | Depicted movement and fixed contacts | Reference |
| --- | --- | --- |
| `knee-push-up` | Hands and knees remain planted. Shoulder, hip and knee form one line. Bend elbows to lower the chest, then press back up; the hip must not fold separately. | ACE push-up |
| `seated-cable-row` | Stay seated upright with bent knees and feet supported. A horizontal cable comes from the front pulley. Draw elbows beside the ribs until the handle approaches the stomach; extend the arms to return. | ACE row |
| `seated-biceps-curl` | Sit on a stable chair with feet planted. Keep upper arms beside the torso while the forearms curl the weights toward the shoulders and lower. No body swing. | NHS strength |
| `seated-knee-extension` | Keep pelvis, thigh and knee position stable on the seat. Straighten the lower leg around the knee, pause, then lower the foot; avoid swinging the whole thigh. | AAOS knee, section 7 |
| `standing-hip-extension` | Hold a stable chair. Move one straight leg a modest distance backward while the pelvis and upright torso remain steady. Return without arching the back. | NHS strength |
| `side-lying-leg-raise` | Keep pelvis stacked and the lower leg bent for support. Raise the straight upper leg toward the ceiling without rolling the trunk or rotating the leg; the reference illustrates about 45 degrees. | AAOS hip, section 5 |
| `single-leg-bridge` | Lie on the back with one foot planted. Hold the other thigh with both hands so its knee stays toward the chest. Raise the pelvis with the supporting leg, retain shoulder contact, and lower without excessive back arching. | ACE bridge |
| `heel-slide` | Start supine with bent knees. Slide one heel along the mat to lengthen that leg, then slide it back. Keep the other foot, shoulders and pelvis stable. This variant does not hover the heel. | NHS Fife |
| `seated-march` | Sit tall, holding the chair sides. Lift a bent knee without leaning back; lower the foot with control. Show the opposite side separately or alternate through a planted-foot midpoint. | NHS sitting |
| `supported-mini-squat` | Hold the chair back with both hands. Keep both feet planted, bend knees through a modest comfortable range, and stand. Knees follow the feet. | NHS strength |
| `reverse-clamshell` | Lie on the side with hips slightly flexed and knees bent about 45 degrees. Keep the knees together while rotating the upper foot upward. Keep pelvis steady; return the foot. Unlike a clamshell, the knee does not open. | AAOS hip, section 9 |
| `straight-leg-raise` | Support the upper body on elbows beneath shoulders. Keep the other knee bent and its foot planted. Lift the working leg with its knee straight, then lower; the reference illustrates a modest 6–10-inch lift. | AAOS knee, section 8 |

## Existing animation audit findings

The following are code-level findings from the pre-change catalogue and engine, not claims that every rendered frame has been clinically assessed.

1. **Reverse lunge:** the original two-pose definition interpolated the rear foot directly between standing and lowered positions. It lacked a clear lifted step, planted forefoot and lowering sequence. Add staged foot clearance and preserve the front-foot contact throughout the lower/rise phases.
2. **Reverse fly:** the original front view used an upright torso with a shortened torso length to suggest a hinge. That can resemble a lateral raise. Make the hinged setup visibly identifiable or use an unambiguous projection with matching view text.
3. **Dead bug, bird dog and mountain climber:** several loops showed one diagonal or one moving leg while cues implied switching sides. Either show both sides with correct support changes or label the demonstration as one side.
4. **Phase feedback:** the engine used a fixed 50% threshold for two cue labels even when a movement had three poses. Labels and step controls should reflect the actual movement sequence.
5. **Clamshell projection:** the original engine moved the top knee between two inverse-kinematic solutions while keeping the feet fixed. Intermediate projected segment lengths therefore vary. Review this as a deliberate three-dimensional projection, keep the feet visually stacked, and avoid presenting it as exact anatomical measurement.
6. **Floor and equipment contacts:** inverse kinematics silently clamps unreachable hand/foot targets. Verify planted hands, knees, feet, supporting elbows and held equipment at endpoints and midpoints; a mathematically valid path alone does not prove that the intended contacts are preserved.

## Verification boundary

Source matching, geometric checks and browser inspection serve different purposes. Source matching checks the selected variant and cues. Geometric checks can catch non-finite coordinates, disconnected equipment and implausible contact drift. Visual checks must still confirm that the illustration reads as the intended exercise, fits its frame and remains understandable on mobile. These checks do not replace a qualified coach's assessment of an individual's technique.
