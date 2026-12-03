/* Original FORM & FIRE movement guides. Source review: docs/exercise-motion-review-2026-12-03.md.
   These twelve variants have their own joint paths and support points. One-sided
   demonstrations are labelled explicitly; they do not imply an alternating rep. */
function expandedExerciseMotions({pose,side}) {
  const seated={hip:[177,224],lean:0,upperLegAngles:[90,90],lowerLegAngles:[0,0],elbowAngles:[0,0],forearmAngles:[6,6]};
  const lying={hip:[185,255],lean:-90,headAngle:-90,feet:[[245,271],[252,273]],knees:[-1,-1],elbowAngles:[60,60],forearmAngles:[90,90]};
  const sideLying={hip:[206,247],lean:-92,headAngle:-90,hands:[[108,239],[169,267]],elbowAngles:[-42,null],forearmAngles:[-170,null],elbows:[-1,-1],upperLegAngles:[60,80],lowerLegAngles:[90,80]};
  const kneePress=degrees=>({
    // Shoulder, hip and planted knee remain on the same line. Three keyframes
    // limit the sub-pixel interpolation drift of this small circular hip arc.
    hip:[263-52*Math.cos(degrees*Math.PI/180),274-52*Math.sin(degrees*Math.PI/180)],
    lean:degrees-90,hands:[[160,273],[167,275]],elbows:[-1,-1],
    upperLegAngles:[90-degrees,90-degrees],lowerLegAngles:[140,140],shoeAngles:[90,90]
  });
  const heldBridge=lean=>{
    const hip=[130+66*Math.sin(-lean*Math.PI/180),255+66*Math.cos(-lean*Math.PI/180)];
    const knee=[hip[0]+4+52*Math.sin(-145*Math.PI/180),hip[1]-1+52*Math.cos(-145*Math.PI/180)];
    return {hip,shoulderAnchor:[130,255],lean,headAngle:-90,feet:[[248,273],[0,0]],knees:[-1,-1],upperLegAngles:[null,-145],lowerLegAngles:[null,5],hands:[[knee[0]-2,knee[1]+5],[knee[0]+4,knee[1]+3]],elbows:[1,1]};
  };
  return {
    'knee-push-up': {
      title:'Kneeling press-up',group:'Chest',equipment:'Mat',view:'side',mat:true,prone:true,duration:5600,
      poseLabels:['Ready','Lower','Bottom'],
      phases:['Hands and knees supported, body long from shoulders to knees','Bend your elbows as your chest and hips lower together','Stop at a comfortable depth, then press away'],
      cue:'Shoulders, hips and knees stay in one line',
      returnCue:'Press through your hands; chest and hips rise together.',
      poses:[kneePress(32),kneePress(22),kneePress(12)]
    },
    'seated-cable-row': {
      title:'Seated cable row',group:'Back',equipment:'Cable row machine',view:'side',prop:'seated-cable-row',duration:5200,
      poseLabels:['Reach','Pull'],
      phases:['Sit tall, feet on the supports and arms reaching forwards','Draw the handle towards your stomach, elbows beside your ribs'],
      cue:'Keep your torso still as your elbows pull back',
      returnCue:'Let your arms extend with control; keep your seated position.',
      poses:[
        {hip:[181,224],lean:0,feet:[[260,271],[267,273]],knees:[-1,-1],hands:[[239,181],[246,183]],elbows:[1,1]},
        {hip:[181,224],lean:0,feet:[[260,271],[267,273]],knees:[-1,-1],hands:[[204,187],[211,189]],elbows:[1,1]}
      ]
    },
    'seated-biceps-curl': {
      title:'Seated dumbbell curl',group:'Biceps',equipment:'Dumbbells · sturdy chair',view:'side',prop:'movement-seat',weights:'both',duration:5000,
      poseLabels:['Lower','Curl'],
      phases:['Sit tall, feet flat and upper arms beside your body','Bend your elbows to curl the weights towards your shoulders'],
      cue:'Keep your upper arms still; no swinging',
      returnCue:'Lower the weights smoothly without moving your upper arms.',
      poses:[pose(seated),pose(seated,{forearmAngles:[155,155]})]
    },
    'seated-knee-extension': {
      title:'Seated knee extension',group:'Legs',equipment:'Sturdy chair',view:'side',prop:'movement-seat',duration:5200,
      poseLabels:['Seated','Extend'],
      phases:['Sit with both thighs supported and feet on the floor','Straighten one knee until the leg is nearly level'],
      cue:'Keep the thigh still; then change legs',
      returnCue:'Bend the working knee and return your foot gently to the floor.',
      poses:[pose(seated),pose(seated,{lowerLegAngles:[0,80]})]
    },
    'standing-hip-extension': {
      title:'Supported standing hip extension',group:'Glutes',equipment:'Chair or stable support',view:'side',prop:'movement-support',duration:5000,
      poseLabels:['Stand','Reach back'],
      phases:['Stand tall and hold the support with both hands','Move one straight leg a little behind you without leaning'],
      cue:'A small backward reach; then change legs',
      returnCue:'Bring the working foot back beside the other foot with control.',
      poses:[
        pose(side,{hip:[214,174],hands:[[266,143],[273,145]],elbows:[1,1],upperLegAngles:[0,0],lowerLegAngles:[0,0]}),
        pose(side,{hip:[214,174],hands:[[266,143],[273,145]],elbows:[1,1],upperLegAngles:[0,-18],lowerLegAngles:[0,-18]})
      ]
    },
    'side-lying-leg-raise': {
      title:'Side-lying leg raise',group:'Glutes',equipment:'Mat',view:'side',viewLabel:'Side view · upper leg',mat:true,duration:5200,
      poseLabels:['Stack','Lift'],
      phases:['Lie on your side, lower knee bent and top leg long','Lift the top leg a little towards the ceiling, keeping your hips stacked'],
      cue:'Keep your hips stacked; then change sides',
      returnCue:'Lower the straight top leg smoothly without rolling your body.',
      poses:[pose(sideLying),pose(sideLying,{upperLegAngles:[60,120],lowerLegAngles:[90,120]})]
    },
    'single-leg-bridge': {
      title:'Single-leg glute bridge',group:'Glutes',equipment:'Mat',view:'side',mat:true,duration:5600,
      poseLabels:['Set up','Lift'],
      phases:['Lie back, hold one knee towards your chest and plant the other foot','Press through the planted foot and lift your hips into line'],
      cue:'Hold the free knee; then change sides',
      returnCue:'Lower your hips with control while keeping the free knee held.',
      poses:[heldBridge(-90),heldBridge(-104.1)]
    },
    'heel-slide': {
      title:'Supine heel slide',group:'Core',equipment:'Mat',view:'side',mat:true,duration:5600,
      poseLabels:['Bent knees','Slide out'],
      phases:['Lie back with both knees bent and feet resting on the mat','Slide one heel away until that leg is nearly straight'],
      cue:'Keep your pelvis quiet; then change legs',
      returnCue:'Slide the same heel back along the mat to bend the knee.',
      poses:[pose(lying),pose(lying,{feet:[[245,271],[289,273]]})]
    },
    'seated-march': {
      title:'Seated march',group:'Legs',equipment:'Sturdy chair',view:'side',prop:'movement-seat',duration:5000,
      poseLabels:['Seated','Lift knee'],
      phases:['Sit tall with both feet down and hands resting at the chair sides','Lift one bent knee a comfortable distance without leaning back'],
      cue:'Sit tall; lift one knee, then change legs',
      returnCue:'Lower the working foot gently before repeating or changing legs.',
      poses:[pose(seated),pose(seated,{upperLegAngles:[90,115],lowerLegAngles:[0,25]})]
    },
    'supported-mini-squat': {
      title:'Supported mini squat',group:'Legs',equipment:'Chair or stable support',view:'side',prop:'movement-support',duration:5200,
      poseLabels:['Stand','Small squat'],
      phases:['Hold a stable support and stand with feet comfortably apart','Bend your knees and hips a little, keeping both feet planted'],
      cue:'A small bend; keep your whole feet down',
      returnCue:'Press evenly through your feet to stand tall again.',
      poses:[
        pose(side,{hip:[214,174],feet:[[211,273],[218,275]],hands:[[266,143],[273,145]],elbows:[1,1],knees:[-1,-1]}),
        pose(side,{hip:[203,192],lean:9,feet:[[211,273],[218,275]],hands:[[266,143],[273,145]],elbows:[1,1],knees:[-1,-1]})
      ]
    },
    'reverse-clamshell': {
      title:'Reverse clamshell',group:'Glutes',equipment:'Mat',view:'side',viewLabel:'Side view · hip rotation',mat:true,duration:5200,
      poseLabels:['Knees together','Lift top foot'],
      phases:['Lie on your side with knees bent and resting together','Keep the knees together as the top foot rotates upwards'],
      cue:'Knees stay together; then change sides',
      returnCue:'Rotate the top foot back down gently; keep your pelvis still.',
      // Internal hip rotation is foreshortened in this side projection. The
      // knee remains fixed; it is not a knee-extension / shin-swing exercise.
      poses:[pose(sideLying,{upperLegAngles:[65,65],lowerLegAngles:[110,110],topFootOpen:0}),pose(sideLying,{upperLegAngles:[65,65],lowerLegAngles:[110,110],topFootOpen:.5})]
    },
    'straight-leg-raise': {
      title:'Supported straight-leg raise',group:'Legs',equipment:'Mat',view:'side',mat:true,duration:5200,
      poseLabels:['Set up','Lift leg'],
      phases:['Lean on your elbows, bend one knee and keep the other leg long','Lift the straight leg a little while your torso stays supported'],
      cue:'Keep the working knee long; then change legs',
      returnCue:'Lower the straight leg gently back towards the mat.',
      poses:[
        {hip:[205,255],lean:-76,feet:[[263,273],[0,0]],knees:[-1,-1],elbowAngles:[0,0],forearmAngles:[90,90],upperLegAngles:[null,79.3],lowerLegAngles:[null,79.3]},
        {hip:[205,255],lean:-76,feet:[[263,273],[0,0]],knees:[-1,-1],elbowAngles:[0,0],forearmAngles:[90,90],upperLegAngles:[null,97],lowerLegAngles:[null,97]}
      ]
    }
  };
}

/* Trusted artwork. The cable follows the solved hands rather than an unrelated
   timeline, so the handle stays connected at every playback speed and still pose. */
function expandedExerciseEquipment(entry) {
  if(entry.prop==='movement-seat'||entry.prop==='seated-cable-row') {
    const seat='<path d="M150 237h55" fill="none" stroke="#28372b" stroke-width="13" stroke-linecap="round"/><path d="M158 245l-6 33m45-33 6 33" fill="none" stroke="#748264" stroke-width="7" stroke-linecap="round"/><path d="M151 231h52" stroke="#d4e575" stroke-width="4" stroke-linecap="round"/>';
    if(entry.prop==='movement-seat')return seat+'<path d="M146 230v-75" stroke="#748264" stroke-width="7" stroke-linecap="round"/><path d="M146 160v39" stroke="#28372b" stroke-width="12" stroke-linecap="round"/>';
    return seat+'<path d="M328 278V166h19v112M252 281l17-31m-8 25h67" fill="none" stroke="#748264" stroke-width="7" stroke-linecap="round"/><circle cx="330" cy="185" r="9" fill="#d4e575" stroke="#28372b" stroke-width="3"/>';
  }
  if(entry.prop==='movement-support')return '<g fill="none" stroke="#748264" stroke-width="6" stroke-linecap="round"><path d="M266 143h37v89h-37M266 143v89M272 232v43m27-43v43"/></g><path d="M267 229h36" stroke="#d4e575" stroke-width="8"/>';
  return '';
}

function expandedExerciseForeground(entry,g) {
  if(entry.prop!=='seated-cable-row')return '';
  const [a,b]=g.arms.map(arm=>arm.end.map(value=>Math.round(value*100)/100));
  const x=Math.round((a[0]+b[0])*50)/100,y=Math.round((a[1]+b[1])*50)/100;
  return `<path d="M330 185L${x} ${y}" fill="none" stroke="#8b7555" stroke-width="2.5"/><path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" fill="none" stroke="#28372b" stroke-width="9" stroke-linecap="round"/><path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" fill="none" stroke="#d4e575" stroke-width="4" stroke-linecap="round"/>`;
}
