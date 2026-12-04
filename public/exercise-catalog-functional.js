/* Original movement drawings, with sources and projection notes in
   docs/exercise-motion-review-2026-12-04.md. No third-party artwork is embedded. */
function functionalExerciseMotions({pose,standing,side}) {
  const seated={hip:[177,224],lean:0,upperLegAngles:[90,90],lowerLegAngles:[0,0],elbowAngles:[0,0],forearmAngles:[6,6]};
  const balance=pose(side,{hip:[232,174],feet:[[229,273],[236,273]],hands:[[294,117],[294,124]],elbows:[1,1],knees:[-1,-1],upperLegAngles:[null,40],lowerLegAngles:[null,0]});
  const calf=pose(side,{hip:[227,190],lean:13,feet:[[169.19,273],[261,275]],hands:[[294,147],[294,154]],elbows:[1,1],knees:[-1,-1]});
  const kneel={hip:[204,223],lean:0,upperLegAngles:[0,90],lowerLegAngles:[-90,0],hands:[[235,213],[244,215]],elbows:[-1,-1],shoeAngles:[90,0]};
  const step=(x,feet)=>pose(standing,{hip:[x,176],feet,hands:[[x-35,177],[x+35,177]],knees:[1,-1]});
  return {
    'cable-triceps-pressdown': {
      title:'Cable triceps pressdown',group:'Triceps',equipment:'Cable machine',view:'side',prop:'high-cable',duration:5600,
      poseLabels:['Elbows bent','Press down'],phases:['Stand tall with your upper arms beside your ribs','Straighten your elbows without swinging your shoulders'],
      cue:'Upper arms stay still; elbows do the work',returnCue:'Bend your elbows slowly and keep the upper arms beside your ribs.',
      poses:[pose(side,{hip:[209,177],elbowAngles:[4,4],forearmAngles:[105,105]}),pose(side,{hip:[209,177],elbowAngles:[4,4],forearmAngles:[8,8]})]
    },
    'band-pull-apart': {
      title:'Resistance band pull-apart',group:'Back',equipment:'Light resistance band',view:'front',viewLabel:'Front view · depth shortened',prop:'pull-apart-band',duration:5600,
      poseLabels:['Reach forwards','Open arms'],phases:['Hold the band in front of your shoulders with long arms','Open your arms to the sides while keeping your shoulders relaxed'],
      cue:'Open at the shoulders; keep a soft elbow',returnCue:'Bring your hands forwards slowly while keeping control of the band.',
      // Arms rotate in the horizontal plane. Their apparent length changes
      // with depth; this is not an elbow curl or a lateral raise.
      poses:[pose(standing,{elbowAngles:[-90,90],forearmAngles:[-87,87],armProjection:[.18,.18]}),pose(standing,{elbowAngles:[-90,90],forearmAngles:[-87,87],armProjection:[1,1]})]
    },
    'supported-single-leg-balance': {
      title:'Supported one-leg balance',group:'Balance',equipment:'Wall',view:'side',prop:'wall',hold:true,duration:6400,
      poseLabels:['Position','Hold'],phases:['Touch a wall for support and lift one foot, keeping hips level','Stay tall, breathe normally and use the wall as needed'],
      cue:'One side shown; lower gently, then change legs',poses:[pose(balance),pose(balance)]
    },
    'sideways-step': {
      title:'Sideways step and return',group:'Balance',equipment:'Clear floor near stable support',view:'front',cycle:true,duration:14000,
      poseLabels:['Ready','Step out','Plant','Join','Together','Step back','Plant','Join','Reset'],
      phases:['Stand tall with your feet comfortably close','Lift one foot a little and step sideways','Place that foot down before transferring your weight','Lift the trailing foot and bring it alongside','Settle with both feet on the floor','Lift the leading foot to return the other way','Plant it before transferring your weight','Bring the trailing foot back alongside','Finish with both feet grounded'],
      cue:'Step, plant, then join; keep hips level',
      poses:[step(172,[[156,273],[188,273]]),step(177,[[156,273],[209,258]]),step(186,[[156,273],[226,273]]),step(202,[[178,258],[226,273]]),step(210,[[194,273],[226,273]]),step(204,[[173,258],[226,273]]),step(195,[[156,273],[226,273]]),step(179,[[156,273],[205,258]]),step(172,[[156,273],[188,273]])]
    },
    'seated-toe-raise': {
      title:'Seated toe raise',group:'Lower legs',equipment:'Stable chair',view:'side',prop:'movement-seat',duration:5000,heelPivot:[true,true],
      poseLabels:['Feet flat','Toes up'],phases:['Sit upright with your heels and toes on the floor','Lift your forefeet while keeping both heels grounded'],
      cue:'Heels stay down; lift through the ankles',returnCue:'Lower the fronts of both feet gently to the floor.',
      poses:[pose(seated,{upperLegAngles:undefined,lowerLegAngles:undefined,feet:[[226,273],[233,275]],knees:[-1,-1],shoeAngles:[0,0]}),pose(seated,{upperLegAngles:undefined,lowerLegAngles:undefined,feet:[[226,273],[233,275]],knees:[-1,-1],shoeAngles:[-25,-25]})]
    },
    'wall-calf-stretch': {
      title:'Wall calf stretch',group:'Mobility',equipment:'Wall',view:'side',prop:'wall',hold:true,duration:6400,
      poseLabels:['Position','Hold'],phases:['Hands on a wall, front knee bent and rear leg long','Keep the rear heel down and settle into a gentle stretch'],
      cue:'One side shown; no bouncing or forced stretch',poses:[pose(calf),pose(calf)]
    },
    'kneeling-hip-flexor-stretch': {
      title:'Kneeling hip-flexor stretch',group:'Mobility',equipment:'Padded mat',view:'side',mat:true,hold:true,duration:6400,
      poseLabels:['Position','Hold'],phases:['Pad your rear knee and place your front foot flat under its knee','Stay tall with your ribs settled; gently engage the rear glute'],
      cue:'A gentle stretch; then change sides',poses:[pose(kneel),pose(kneel)]
    },
    'seated-ankle-mobility': {
      title:'Seated ankle point and flex',group:'Mobility',equipment:'Stable chair',view:'side',prop:'movement-seat',duration:5600,
      poseLabels:['Point','Flex'],phases:['Sit tall, extend one leg and point the foot away','Keep the leg still and draw the toes back towards you'],
      cue:'Move at the ankle; then change legs',returnCue:'Point the foot gently away again without moving the whole leg.',
      poses:[pose(seated,{lowerLegAngles:[0,90],shoeAngles:[0,0]}),pose(seated,{lowerLegAngles:[0,90],shoeAngles:[0,-65]})]
    }
  };
}
function functionalExerciseEquipment(entry) {
  if(entry.prop!=='high-cable')return '';
  return '<path d="M323 278V63h-23M316 278h25" fill="none" stroke="#748264" stroke-width="8" stroke-linecap="round"/><rect x="309" y="192" width="28" height="65" rx="5" fill="#b7c2a5"/><path d="M313 204h20m-20 12h20m-20 12h20m-20 12h20" stroke="#748264" stroke-width="3"/><circle cx="300" cy="65" r="9" fill="#d4e575" stroke="#28372b" stroke-width="3"/>';
}
function functionalExerciseForeground(entry,g) {
  const [a,b]=g.arms.map(arm=>arm.end.map(v=>Math.round(v*100)/100));
  if(entry.prop==='pull-apart-band')return `<path d="M${a}L${b}" fill="none" stroke="#a84d31" stroke-width="5" stroke-linecap="round"/><path d="M${a[0]} ${a[1]}v13m${b[0]-a[0]} -13v13" stroke="#a84d31" stroke-width="3"/>`;
  if(entry.prop==='high-cable')return `<path d="M300 65L${(a[0]+b[0])/2} ${(a[1]+b[1])/2}" fill="none" stroke="#8b7555" stroke-width="2.5"/><path d="M${a}L${b}" stroke="#28372b" stroke-width="9" stroke-linecap="round"/>`;
  return '';
}
