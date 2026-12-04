/* Original FORM & FIRE motion artwork. No media requests, canvas or animation dependencies.
   Joint targets are interpolated; two-bone IK preserves the lengths of arms and legs.
   These stylised examples complement the coach's written instructions and video. */

function exerciseIllustration(key, progress=0) {
  return exerciseMotionEngine.illustration(key,progress);
}

function exerciseArt(exercise,{compact=false,focused=false}={}) {
  const key=typeof exercise==='string'?exercise:exercise?.animation||exercise?.animation_key||exercise?.key;
  const item=Object.hasOwn(exerciseMotionCatalog,key)?exerciseMotionCatalog[key]:null;
  if(!item)return typeof exercise==='object'?'<p class="exercise-motion-unavailable">No matching illustration has been selected. Use the written cues'+(exercise.video_url?' and attached demonstration video':'')+'.</p>':'';
  const esc=exerciseMotionEngine.escape;
  const title=typeof exercise==='object'&&exercise.title?exercise.title:item.title;
  const poses=exerciseMotionEngine.poseSteps(item);
  const initialCue=poses[0].cue;
  return `<figure class="exercise-motion${compact?' exercise-motion--compact':''}${focused?' exercise-motion--focused':''}" data-exercise-motion="${esc(key)}" data-motion-state="paused" data-motion-title="${esc(title)}">
    <figcaption class="exercise-motion-heading"><span>${esc(item.group)} <span aria-hidden="true">/</span> <strong>Movement guide</strong></span><span class="exercise-motion-format">${esc(item.viewLabel||(item.view==='front'?'Front view':'Side view'))}</span></figcaption>
    <div class="exercise-motion-stage" data-motion-stage>${exerciseIllustration(key)}</div>
    <div class="exercise-motion-tools" role="group" aria-label="Illustration options"><button type="button" data-motion-action="path" aria-pressed="true">${item.hold?'Hold guide':'Movement path'}</button><button type="button" data-motion-action="joints" aria-pressed="false">Joint guide</button>${focused?'':`<button type="button" data-motion-action="expand" aria-label="Open larger guide for ${esc(title)}">Larger view</button>`}</div>
    <p class="exercise-motion-legend" data-motion-legend>${esc(exerciseMotionEngine.pathLabel(key))}</p>
    <div class="exercise-motion-caption"><span class="exercise-motion-step"><span data-motion-step>01 / ${String(poses.length).padStart(2,'0')}</span><span class="exercise-motion-direction" data-motion-direction>${item.hold?'Setup':'Still pose'}</span></span><p data-motion-cue>${esc(initialCue)}</p></div>
    <div class="exercise-motion-poses" role="group" aria-label="Choose a still pose for ${esc(title)}">${poses.map((pose,index)=>`<button type="button" class="exercise-motion-pose" data-motion-action="pose" data-motion-pose="${index}" aria-pressed="${index===0}" aria-label="Show ${esc(pose.label.toLowerCase())} pose for ${esc(title)}">${focused?exerciseMotionEngine.thumbnail(key,pose.progress):''}<span aria-hidden="true">${String(index+1).padStart(2,'0')}</span>${esc(pose.label)}</button>`).join('')}</div>
    <div class="exercise-motion-track" aria-hidden="true"><span data-motion-progress></span></div>
    <label class="exercise-motion-scrub"><span>${item.hold?'Explore the hold':'Explore the movement'} <output data-motion-position aria-live="off">0%</output></span><input type="range" min="0" max="100" step="1" value="0" data-motion-scrub aria-label="${item.hold?'Hold':'Movement'} position for ${esc(title)}" aria-valuetext="${esc(poses[0].label)} position"><span class="exercise-motion-range-labels"><span>${esc(poses[0].label)}</span><span>${esc(poses.at(-1).label)}</span></span></label>
    <div class="exercise-motion-controls"><button type="button" class="small" data-motion-action="play" aria-pressed="false" aria-label="Play ${esc(title)} illustration"><span data-motion-play-label>Play movement</span></button><button type="button" class="small secondary" data-motion-action="next" aria-label="Show next pose for ${esc(title)}">Next pose</button><label class="exercise-motion-speed"><span>Playback speed</span><select data-motion-speed aria-label="Playback speed for ${esc(title)}"><option value="1">1× speed</option><option value="0.5">½× speed</option><option value="0.25">¼× speed</option></select></label></div>
    <p class="exercise-motion-note">Illustrated example. Follow your written plan and any attached demonstration video. The playback speed is for learning, not a prescribed tempo.</p><p class="exercise-motion-status exercise-motion-sr-only" data-motion-status role="status" aria-live="polite"></p>
  </figure>`;
}

const exerciseMotionEngine=(() => {
  const ink='#28372b',sage='#748264',lime='#d4e575',bone='#f6f3e8';
  const styles=[
    {skin:'#bd815f',shade:'#a96545',shirt:'#d4e575',pants:'#344c40',hair:'#302e25',style:0},
    {skin:'#774b35',shade:'#5c392b',shirt:'#eee9d6',pants:'#596c4c',hair:'#282722',style:1},
    {skin:'#dbaa84',shade:'#b87d5d',shirt:'#8b9c70',pants:'#323c36',hair:'#65462f',style:2},
    {skin:'#9b684a',shade:'#754b33',shirt:'#d4e575',pants:'#566b53',hair:'#252a24',style:3},
    {skin:'#e6b795',shade:'#c58e6b',shirt:'#566d58',pants:'#a8b28a',hair:'#966849',style:1},
    {skin:'#67402f',shade:'#493127',shirt:'#bdcba0',pants:'#344a3c',hair:'#25261f',style:2}
  ];
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const n=v=>Math.round(v*100)/100;
  const xy=p=>`${n(p[0])} ${n(p[1])}`;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
  const vec=(angle,length)=>[Math.sin(angle*Math.PI/180)*length,Math.cos(angle*Math.PI/180)*length];
  const mix=(a,b,t)=>a+(b-a)*t;
  const angularChannels=new Set(['lean','headAngle','elbowAngles','forearmAngles','upperLegAngles','lowerLegAngles','shoeAngles']);
  const clampProgress=value=>Number.isFinite(Number(value))?Math.max(0,Math.min(1,Number(value))):0;
  function interpolate(a,b,t,angular=false) {
    if(Array.isArray(a)&&Array.isArray(b))return a.map((v,i)=>interpolate(v,b[i],t,angular));
    if(typeof a==='number'&&typeof b==='number'){
      if(t===0)return a;if(t===1)return b;
      // Equivalent angles straddling +/-180 degrees must not spin a joint
      // through the opposite side of the body between two sensible poses.
      let delta=angular?((b-a+540)%360+360)%360-180:b-a;
      if(angular&&delta===-180&&b-a>0)delta=180;
      return a+delta*t;
    }
    return a??b;
  }
  function currentPose(entry,t) {
    if(entry.poses.length===1)return entry.poses[0];
    const position=t*(entry.poses.length-1),index=Math.min(Math.floor(position),entry.poses.length-2);
    const a=entry.poses[index],b=entry.poses[index+1],segment=position-index;
    return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(key=>[key,['elbows','knees'].includes(key)?(segment===1?b[key]??a[key]:a[key]??b[key]):interpolate(a[key]??(typeof b[key]==='number'?0:b[key]),b[key]??(typeof a[key]==='number'?0:a[key]),segment,angularChannels.has(key))]));
  }
  /* Solve a two-segment chain from a fixed root towards a target. */
  function joint(root,target,length1,length2,bend=1) {
    const delta=[target[0]-root[0],target[1]-root[1]],distance=Math.hypot(...delta);
    const d=Math.min(length1+length2,Math.max(Math.abs(length1-length2),distance,.001));
    const axis=distance>.000001?delta.map(v=>v/distance):[0,1],reach=axis.map((v,i)=>root[i]+v*d);
    const along=(length1*length1-length2*length2+d*d)/(2*d);
    const height=Math.sqrt(Math.max(0,length1*length1-along*along))*bend;
    return {mid:[root[0]+axis[0]*along-axis[1]*height,root[1]+axis[1]*along+axis[0]*height],end:reach};
  }
  function limb(a,b,c,color,width,opacity=1) {
    return `<path d="M${xy(a)}L${xy(b)}L${xy(c)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
  }
  function line(a,b,color,width) {return `<path d="M${xy(a)}L${xy(b)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;}
  function weight(point,grip='standard') {
    return `<g transform="translate(${xy(point)}) rotate(${grip==='hammer'?90:0})"><path d="M-14 0H14" stroke="${ink}" stroke-width="5" stroke-linecap="round"/><rect x="-19" y="-10" width="10" height="20" rx="3" fill="${sage}" stroke="${ink}" stroke-width="1.5"/><rect x="9" y="-10" width="10" height="20" rx="3" fill="${sage}" stroke="${ink}" stroke-width="1.5"/><path d="M-15-6v12M13-6v12" stroke="${lime}" stroke-width="2"/></g>`;
  }
  function shoe(point,side,front,heels=0,angle=0) {
    const flip=front&&side===0?-1:1;
    return `<g transform="translate(${xy(point)}) scale(${flip} 1) rotate(${n(heels*43+angle)})"><path d="M-8-5h12l5 5 14 3q5 1 5 7H-8z" fill="${bone}" stroke="${ink}" stroke-width="1.5"/><path d="M-7 8h34" stroke="${sage}" stroke-width="3"/><path d="M6-1l-3 4m9-2-3 4" stroke="${ink}" stroke-width="1.5"/></g>`;
  }
  function geometry(entry,t) {
    const p=currentPose(entry,t),front=entry.view==='front',angle=p.lean||0;
    const hip=p.shoulderAnchor?add(p.shoulderAnchor,vec(-angle,p.torso||66)):p.bodyAnchor?add(p.bodyAnchor,vec(180-angle,p.bodyLength??entry.bodyLength??101.5)):p.hip;
    const shoulder=p.shoulderAnchor||add(hip,vec(180-angle,p.torso||66));
    const normal=[Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180)];
    const hips=[-1,1].map((sign,i)=>add(hip,front?normal.map(x=>x*12*sign):[i*7-3,i?-1:-3]));
    const shoulders=[-1,1].map((sign,i)=>add(shoulder,front?normal.map(x=>x*19*sign):[i*7-3,i?-1:-3]));
    const targets={hands:[],feet:[]};
    const arms=shoulders.map((root,i)=>{
      if(p.elbowAngles&&p.elbowAngles[i]!==null){const mid=add(root,vec(p.elbowAngles[i],36));return {mid,end:add(mid,vec(p.forearmAngles[i],35))};}
      targets.hands[i]=p.hands[i];
      return joint(root,p.hands[i],36,35,p.elbows?.[i]??(front?(i?-1:1):-1));
    });
    if(p.armProjection)arms.forEach((arm,i)=>{
      const scale=Math.max(0,Math.min(1,p.armProjection[i]));
      arm.mid=[mix(shoulders[i][0],arm.mid[0],scale),arm.mid[1]];
      arm.end=[mix(shoulders[i][0],arm.end[0],scale),arm.end[1]];
    });
    const [thighLength,shinLength]=entry.legLengths||[52,50];
    const legs=hips.map((root,i)=>{
      if(p.upperLegAngles&&p.upperLegAngles[i]!==null){const mid=add(root,vec(p.upperLegAngles[i],thighLength));return {mid,end:add(mid,vec(p.lowerLegAngles[i],shinLength))};}
      let target=p.feet[i];
      if(entry.footArc?.[i])target=[target[0],target[1]-entry.footArc[i]*Math.sin(Math.PI*t)];
      if(entry.toePivot?.[i]) {
        const flip=front&&i===0?-1:1,angle=(p.heelSides?.[i]??p.heels??0)*43*Math.PI/180;
        const baseline=entry.poses[0].feet[i];
        // Keep the forefoot fixed while the ankle follows the shoe's rotation.
        target=[baseline[0]+flip*(27-(27*Math.cos(angle)-8*Math.sin(angle))),baseline[1]+8-(27*Math.sin(angle)+8*Math.cos(angle))];
      }
      if(entry.heelPivot?.[i]) {
        const angle=(p.shoeAngles?.[i]||0)*Math.PI/180,baseline=entry.poses[0].feet[i];
        target=[baseline[0]-7+7*Math.cos(angle)+8*Math.sin(angle),baseline[1]+8+7*Math.sin(angle)-8*Math.cos(angle)];
      }
      targets.feet[i]=target;
      return joint(root,target,thighLength,shinLength,p.knees?.[i]??(front?(i?-1:1):-1));
    });
    // A clamshell rotates the upper leg away from the viewer; project the knee's
    // circular arc into the drawing while the two feet remain together.
    if(p.topKneeOpen&&legs[1]){
      const closed=legs[1].mid,open=joint(hips[1],p.feet[1],thighLength,shinLength,-1).mid;
      legs[1].mid=[mix(closed[0],open[0],p.topKneeOpen),mix(closed[1],open[1],p.topKneeOpen)];
    }
    // In a reverse clamshell the hip rotates while the knee stays bent. A
    // projected ellipse foreshortens the shin instead of depicting knee
    // extension; the underlying limb length is unchanged in three dimensions.
    if(p.topFootOpen&&legs[1]){
      const knee=legs[1].mid,q=legs[1].end.map((value,i)=>value-knee[i]);
      const angle=Math.max(0,Math.min(1,p.topFootOpen))*Math.PI/2;
      const scale=Math.max(0,Math.min(1,entry.footRotationScale??.55));
      const direction=entry.footRotationDirection??-1;
      legs[1].end=[knee[0]+q[0]*Math.cos(angle)-q[1]*Math.sin(angle)*scale*direction,knee[1]+q[1]*Math.cos(angle)+q[0]*Math.sin(angle)*scale*direction];
    }
    return {p,hip,shoulder,hips,shoulders,arms,legs,front,normal,targets};
  }
  function equipment(entry,g) {
    let html='';
    if(entry.prop==='wall')html+=`<path d="M299 67v210" stroke="#72815f" stroke-width="10" stroke-linecap="round"/><path d="M309 74h13m-13 23h13m-13 23h13m-13 23h13m-13 23h13m-13 23h13m-13 23h13m-13 23h13m-13 23h13" stroke="#bdc7a8" stroke-width="2"/>`;
    if(entry.prop==='chair')html+=`<g fill="none" stroke="${sage}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M136 175v62h66M144 237l-7 40M193 237l6 40"/></g><path d="M146 232h56" stroke="${lime}" stroke-width="9" stroke-linecap="round"/>`;
    if(entry.prop==='balance-chair')html+=`<g fill="none" stroke="${sage}" stroke-width="6" stroke-linecap="round"><path d="M93 143h38v89H92M98 232v43M127 232v43M93 143v89"/></g><path d="M94 229h37" stroke="${lime}" stroke-width="8"/>`;
    if(entry.prop==='bench')html+=`<path d="M270 215h72" stroke="${ink}" stroke-width="16" stroke-linecap="round"/><path d="M277 223l-8 53m65-53 8 53" stroke="${sage}" stroke-width="7" stroke-linecap="round"/>`;
    if(entry.prop==='band'){
      html+=`<path d="M328 94v76" stroke="${sage}" stroke-width="9" stroke-linecap="round"/><circle cx="324" cy="136" r="6" fill="${ink}"/>`;
      g.arms.forEach(a=>{html+=line(a.end,[325,136],'#a46c42',3);});
    }
    return html+(typeof extraExerciseEquipment==='function'?extraExerciseEquipment(entry,g):'')+(typeof expandedExerciseEquipment==='function'?expandedExerciseEquipment(entry,g):'')+(typeof functionalExerciseEquipment==='function'?functionalExerciseEquipment(entry,g):'');
  }
  function figure(entry,t) {
    const c=styles[entry.variant],g=geometry(entry,t),{p,hip,shoulder,hips,shoulders,arms,legs,front,normal}=g;
    let html=equipment(entry,g);
    // Draw the far limbs first, then the torso and the near arm.
    for(const i of [0,1]){
      html+=limb(hips[i],legs[i].mid,legs[i].end,i===0?c.shade:c.skin,17);
      html+=line(hips[i],legs[i].mid,c.pants,i===0?23:25);
      const cuff=legs[i].end.map((v,j)=>mix(legs[i].mid[j],v,.68));
      html+=line(legs[i].mid,cuff,c.pants,i===0?19:21);
      html+=shoe(legs[i].end,i,front,(p.heelSides?.[i]??p.heels??0),p.shoeAngles?.[i]??0);
    }
    const arm=i=>limb(shoulders[i],arms[i].mid,arms[i].end,i===0?c.shade:c.skin,16)+line(shoulders[i],arms[i].mid.map((v,j)=>mix(shoulders[i][j],v,.40)),c.shirt,21)+`<circle cx="${n(arms[i].end[0])}" cy="${n(arms[i].end[1])}" r="8" fill="${i===0?c.shade:c.skin}"/>`;
    html+=arm(0);
    const width=front?24:19,waist=front?18:16;
    const topL=add(shoulder,normal.map(x=>-x*width)),topR=add(shoulder,normal.map(x=>x*width));
    const lowL=add(hip,normal.map(x=>-x*waist)),lowR=add(hip,normal.map(x=>x*waist));
    html+=`<path d="M${xy(topL)}Q${xy(add(shoulder,[0,-7]))} ${xy(topR)}L${xy(lowR)}Q${xy(add(hip,[0,7]))} ${xy(lowL)}Z" fill="${c.shirt}"/><path d="M${xy(lowL)}Q${xy(add(hip,[0,7]))} ${xy(lowR)}" fill="none" stroke="${c.pants}" stroke-width="5"/><path d="M${xy(add(topL,[7,10]))}L${xy(add(lowL,[7,-8]))}" stroke="${bone}" stroke-opacity=".25" stroke-width="2" stroke-linecap="round"/>`;
    const headAngle=p.headAngle??p.lean??0;
    const neck=add(shoulder,vec(180-headAngle,15));
    html+=line(shoulder,neck,c.skin,15);
    const head=add(shoulder,vec(180-headAngle,31));
    html+=`<g transform="translate(${xy(head)}) rotate(${n(headAngle)})${entry.prone?' scale(-1 1)':''}">${c.style===1?`<circle cx="-11" cy="-12" r="10" fill="${c.hair}"/>`:''}${c.style===3?`<path d="M-11-7q-18 9-10 28" fill="none" stroke="${c.hair}" stroke-width="13" stroke-linecap="round"/>`:''}<ellipse rx="15" ry="18" fill="${c.skin}"/><path d="M-15-2q-5-20 14-19 18 0 17 15-9-2-13-8-7 9-18 12Z" fill="${c.hair}"/>${(front||entry.faceFront)?`<circle cx="-5" cy="1" r="1.25" fill="${ink}"/><circle cx="6" cy="1" r="1.25" fill="${ink}"/><path d="M-3 8q4 3 8-1" fill="none" stroke="${ink}" stroke-width="1.3" stroke-linecap="round"/>`:`<path d="M13-2l7 6-7 3" fill="${c.skin}"/><circle cx="9" cy="0" r="1.3" fill="${ink}"/><path d="M9 10h5" stroke="${ink}" stroke-width="1.2" stroke-linecap="round"/>`}<circle cx="${(front||entry.faceFront)?-14:-10}" cy="4" r="3.2" fill="${c.shade}"/></g>`;
    html+=arm(1);
    if(entry.weights==='both')arms.forEach(a=>{html+=weight(a.end,entry.grip);});
    if(entry.weights==='near')html+=weight(arms[1].end,entry.grip);
    if(entry.weights==='centre')html+=weight([(arms[0].end[0]+arms[1].end[0])/2,(arms[0].end[1]+arms[1].end[1])/2],'hammer');
    if(typeof extraExerciseForeground==='function')html+=extraExerciseForeground(entry,g);
    if(typeof expandedExerciseForeground==='function')html+=expandedExerciseForeground(entry,g);
    if(typeof functionalExerciseForeground==='function')html+=functionalExerciseForeground(entry,g);
    if(entry.hold)html+=`<g data-motion-breath=""><circle cx="324" cy="121" r="${n(19+t*6)}" fill="none" stroke="${sage}" stroke-width="1.5" opacity=".7"/><circle cx="324" cy="121" r="4" fill="${sage}"/></g>`;
    return html;
  }
  // Plot the solved joint path. Cache this static layer so playback only
  // redraws the figure; every guide follows the same geometry as the athlete.
  const pathCache=new Map();
  const pathParts={
    'wall-push':'shoulder','push-up':'shoulder','incline-push-up':'shoulder','knee-push-up':'shoulder',
    squat:'hip',hinge:'hip','bodyweight-squat':'hip','goblet-squat':'hip','sumo-squat':'hip','supported-mini-squat':'hip','split-squat':'hip','reverse-lunge':'foot','step-up':'foot',
    'glute-bridge':'hip','single-leg-bridge':'hip','calf-raise':'hip','single-leg-calf-raise':'hip',
    'dead-bug':'foot','bird-dog':'foot','mountain-climber':'knee','clamshell':'knee','reverse-clamshell':'foot',
    'standing-hip-abduction':'foot','standing-hip-extension':'foot','standing-leg-curl':'foot','donkey-kick':'knee','side-lying-leg-raise':'foot','straight-leg-raise':'foot',
    'seated-march':'knee','seated-knee-extension':'foot','heel-slide':'foot','seated-calf-raise':'foot','sideways-step':'foot','seated-toe-raise':'toe','seated-ankle-mobility':'toe'
  };
  function trackedPoint(entry,g) {
    const part=pathParts[entry.key]||'hand';
    if(part==='hip'||part==='shoulder')return g[part];
    if(part==='hand')return g.arms[1].end;
    if(part==='knee')return g.legs[1].mid;
    if(part==='toe'){
      const angle=(g.p.shoeAngles?.[1]||0)*Math.PI/180;
      return add(g.legs[1].end,[27*Math.cos(angle)-8*Math.sin(angle),27*Math.sin(angle)+8*Math.cos(angle)]);
    }
    return g.legs[entry.key==='reverse-lunge'?0:1].end;
  }
  function pathLabel(key) {
    return exerciseMotionCatalog[key]?.hold?'Steady position · keep breathing':`Terracotta line: ${pathParts[key]||'hand'} path · follow the highlighted point`;
  }
  function skeleton(entry,t) {
    const g=geometry(entry,t);let html=line(g.shoulder,g.hip,'#fffdf5',2.5);
    for(let i=0;i<2;i++){
      html+=limb(g.shoulders[i],g.arms[i].mid,g.arms[i].end,'#fffdf5',2.5)+limb(g.hips[i],g.legs[i].mid,g.legs[i].end,'#fffdf5',2.5);
      for(const point of [g.shoulders[i],g.arms[i].mid,g.arms[i].end,g.hips[i],g.legs[i].mid,g.legs[i].end])html+=`<circle cx="${n(point[0])}" cy="${n(point[1])}" r="3.5" fill="#fffdf5" stroke="#34472f" stroke-width="1.2"/>`;
    }
    return html;
  }
  function motionPath(entry) {
    if(pathCache.has(entry))return pathCache.get(entry);
    let html='';
    if(!entry.hold){
      const points=Array.from({length:49},(_,i)=>trackedPoint(entry,geometry(entry,i/48)));
      html=`<path d="M${points.map(xy).join('L')}" fill="none" stroke="#a84d31" stroke-width="2.5" stroke-dasharray="3 5" stroke-linecap="round" opacity=".8"/>`;
      for(const point of [points[0],points.at(-1)])html+=`<circle cx="${n(point[0])}" cy="${n(point[1])}" r="5" fill="#fffaf0" stroke="#a84d31" stroke-width="2"/>`;
    }
    pathCache.set(entry,html);return html;
  }
  function tracker(entry,t) {
    if(entry.hold)return '';
    const p=trackedPoint(entry,geometry(entry,t));
    return `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="5" fill="#a84d31" stroke="#fffaf0" stroke-width="2"/>`;
  }
  function thumbnail(key,t) {
    return `<svg class="exercise-motion-thumbnail" viewBox="0 0 400 300" aria-hidden="true" focusable="false">${figure(exerciseMotionCatalog[key],t)}</svg>`;
  }
  function illustration(key,progress=0) {
    const entry=Object.hasOwn(exerciseMotionCatalog,key)?exerciseMotionCatalog[key]:null;if(!entry)return '';
    const t=clampProgress(progress);
    const number=String(Object.keys(exerciseMotionCatalog).indexOf(key)+1).padStart(2,'0');
    return `<svg class="exercise-motion-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320" role="img" aria-label="${escape(entry.title)}: illustrated movement guide" focusable="false"><rect width="400" height="320" rx="16" fill="#e8eddd"/><path d="M0 214Q150 151 400 232V320H0Z" fill="#dce4ca"/><circle cx="313" cy="75" r="40" fill="${lime}" opacity=".55"/><path d="M29 243Q183 126 371 205M31 259Q188 146 372 222" fill="none" stroke="#f7f7e9" stroke-width="1.2" opacity=".7"/><text x="22" y="29" fill="#536548" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="1.8">FORM &amp; FIRE / ${number}</text><text x="378" y="29" text-anchor="end" fill="#536548" font-family="Arial,sans-serif" font-size="9">${escape(entry.viewLabel||(entry.view==='front'?'Front view':'Side view'))}</text><path d="M46 285H354" stroke="#83966d" stroke-width="2" stroke-linecap="round"/>${entry.mat?`<path d="M63 273H334L359 290H38Z" fill="#7d916d"/><path d="M63 276H333" stroke="#a7b891" stroke-width="2"/>`:''}<ellipse cx="211" cy="286" rx="99" ry="6" fill="#536548" opacity=".12"/><g data-motion-path="" aria-hidden="true">${motionPath(entry)}</g><g data-motion-figure="">${figure(entry,t)}</g><g data-motion-tracker="" aria-hidden="true">${tracker(entry,t)}</g><g data-motion-joints="" visibility="hidden" aria-hidden="true"></g><text x="200" y="309" text-anchor="middle" fill="#425637" font-family="Arial,sans-serif" font-size="10.5">${escape(entry.cue)}</text></svg>`;
  }
  function poseSteps(entry) {
    const count=entry.poses.length,phases=entry.phases||[];
    return entry.poses.map((_,index)=>{
      const label=entry.poseLabels?.[index]||(index===0?(entry.hold?'Setup':'Start'):index===count-1?(entry.hold?'Hold':'Finish'):count===3?'Midpoint':`Pose ${index+1}`);
      // Older entries have only start/end copy. Never substitute the end cue
      // for an unlabelled intermediate position in a longer sequence.
      const cue=phases.length===count?phases[index]:index===0?phases[0]:index===count-1?phases.at(-1):'Move smoothly between the shown positions.';
      return {label,cue:cue||entry.cue||'Move with control.',progress:count>1?index/(count-1):0};
    });
  }
  function timeAtProgress(entry,progress) {
    if(!entry.cycle)return Math.acos(1-2*progress)*entry.duration/(2*Math.PI);
    const segments=Math.max(1,entry.poses.length-1),position=progress*segments;
    const segment=Math.min(Math.floor(position),segments-1),fraction=position-segment;
    return (segment+Math.acos(1-2*fraction)/Math.PI)/segments*entry.duration;
  }
  function progressAtTime(entry,elapsed) {
    if(!entry.cycle)return (1-Math.cos((elapsed/entry.duration)*Math.PI*2))/2;
    // A closed alternating sequence already includes both sides and resets.
    // Play it forwards once; ping-pong would repeat a side at each boundary.
    const segments=Math.max(1,entry.poses.length-1),position=((elapsed%entry.duration)/entry.duration)*segments;
    const segment=Math.floor(position),fraction=position-segment;
    return (segment+(1-Math.cos(fraction*Math.PI))/2)/segments;
  }
  const states=new WeakMap(),playing=new Map();
  let frameId=0,observer=null,reduced=null;
  function state(element) {
    if(!states.has(element))states.set(element,{progress:0,elapsed:0,speed:1,last:0,playing:false,phase:0});
    return states.get(element);
  }
  function reducedMotion() {return Boolean(reduced?.matches);}
  function tell(element,message) {const output=element.querySelector('[data-motion-status]');if(output)output.textContent=message;}
  function draw(element,s) {
    const entry=exerciseMotionCatalog[element.dataset.exerciseMotion];if(!entry)return;
    const art=element.querySelector('[data-motion-figure]');if(art)art.innerHTML=figure(entry,s.progress);
    const joints=element.querySelector('[data-motion-joints]');if(joints&&s.joints)joints.innerHTML=skeleton(entry,s.progress);
    const point=element.querySelector('[data-motion-tracker]');if(point)point.innerHTML=tracker(entry,s.progress);
    const poses=poseSteps(entry),phase=Math.round(s.progress*(poses.length-1));
    const returning=s.playing&&!entry.hold&&!entry.cycle&&(s.elapsed%entry.duration)>entry.duration/2;
    const instruction=returning?(entry.returnPhases?.[phase]||entry.returnCue||'Return to the starting position with control.'):poses[phase].cue;
    const cue=element.querySelector('[data-motion-cue]'),step=element.querySelector('[data-motion-step]');
    if(cue&&cue.textContent!==instruction)cue.textContent=instruction;
    if(step)step.textContent=`${String(phase+1).padStart(2,'0')} / ${String(poses.length).padStart(2,'0')}`;
    const direction=element.querySelector('[data-motion-direction]');
    if(direction)direction.textContent=entry.hold?(s.playing?'Hold · breathe':poses[phase].label):s.playing?(entry.cycle?'In sequence':returning?'Returning':'Moving out'):'Still pose';
    if(typeof element.querySelectorAll==='function')for(const button of element.querySelectorAll('[data-motion-action="pose"]')){
      const selected=Number(button.dataset.motionPose)===phase;
      button.setAttribute('aria-pressed',String(selected));
    }
    const bar=element.querySelector('[data-motion-progress]');if(bar)bar.style.width=`${n(s.progress*100)}%`;
    const scrub=element.querySelector('[data-motion-scrub]');
    if(scrub){scrub.value=String(Math.round(s.progress*100));scrub.setAttribute('aria-valuetext',Math.round(s.progress*100)+'% through the movement');}
    const position=element.querySelector('[data-motion-position]');if(position)position.textContent=Math.round(s.progress*100)+'%';
    s.phase=phase;
  }
  function visible(element) {
    if(!element.isConnected||document.hidden)return false;
    if(element.closest('details:not([open])'))return false;
    if(typeof element.getClientRects==='function'&&!element.getClientRects().length)return false;
    if(typeof element.getBoundingClientRect==='function'&&typeof window!=='undefined'){
      const r=element.getBoundingClientRect();if(r.bottom<0||r.top>window.innerHeight||r.right<0||r.left>window.innerWidth)return false;
    }
    return true;
  }
  function buttonState(element,isPlaying) {
    element.dataset.motionState=isPlaying?'playing':'paused';
    const button=element.querySelector('[data-motion-action="play"]');
    if(button){button.setAttribute('aria-pressed',String(isPlaying));button.setAttribute('aria-label',(isPlaying?'Pause':'Play')+' '+(element.dataset.motionTitle||exerciseMotionCatalog[element.dataset.exerciseMotion]?.title||'movement')+' illustration');}
    const label=element.querySelector('[data-motion-play-label]');if(label)label.textContent=isPlaying?'Pause movement':'Play movement';
  }
  function pause(element,message='') {
    const s=state(element);s.playing=false;s.last=0;playing.delete(element);observer?.unobserve(element);buttonState(element,false);
    if(message)tell(element,message);
    const entry=exerciseMotionCatalog[element.dataset.exerciseMotion],poses=entry?poseSteps(entry):[];
    const direction=element.querySelector('[data-motion-direction]');if(direction)direction.textContent=entry?.hold?(poses[s.phase]?.label||'Hold'):'Still pose';
    const cue=element.querySelector('[data-motion-cue]');if(cue&&poses[s.phase])cue.textContent=poses[s.phase].cue;
    if(!playing.size&&frameId&&typeof cancelAnimationFrame==='function'){cancelAnimationFrame(frameId);frameId=0;}
  }
  function tick(now) {
    frameId=0;
    for(const [element,s] of playing){
      if(!visible(element)||reducedMotion()){pause(element);continue;}
      const entry=exerciseMotionCatalog[element.dataset.exerciseMotion];
      if(!entry){pause(element);continue;}
      if(s.last&&now-s.last<32)continue; // Cap drawing at about 30 fps on phones.
      if(s.last)s.elapsed+=Math.min(now-s.last,80)*s.speed;
      s.last=now;
      // Cosine easing gives a deliberate turn at each pose without a jump cut.
      s.progress=progressAtTime(entry,s.elapsed);
      draw(element,s);
    }
    if(playing.size&&typeof requestAnimationFrame==='function')frameId=requestAnimationFrame(tick);
  }
  function reducedNote(element,isReduced) {
    const note=element.querySelector('.exercise-motion-note');
    if(note)note.textContent=isReduced?'Reduced motion is on. Choose a pose, use Next pose or move the slider to explore the still illustrations.':'Illustrated example. Follow your written plan and any attached demonstration video. The playback speed is for learning, not a prescribed tempo.';
  }
  function play(element) {
    const s=state(element);
    if(s.playing){pause(element,'Movement paused.');return;}
    if(reducedMotion()){reducedNote(element,true);tell(element,'Reduced motion is on. Use Next pose to view the still illustrations.');return;}
    reducedNote(element,false);
    if(!visible(element)||typeof requestAnimationFrame!=='function')return;
    for(const other of playing.keys())if(other!==element)pause(other,'Another movement is now playing.');
    s.playing=true;s.last=0;playing.set(element,s);buttonState(element,true);observer?.observe(element);
    tell(element,'Movement playing.');
    if(!frameId)frameId=requestAnimationFrame(tick);
  }
  function next(element) {
    const s=state(element),entry=exerciseMotionCatalog[element.dataset.exerciseMotion];if(!entry)return;
    const count=entry.poses.length,current=Math.round(s.progress*(count-1));
    showPose(element,(current+1)%count);
  }
  function showPose(element,index) {
    const entry=exerciseMotionCatalog[element.dataset.exerciseMotion];if(!entry)return;
    const poses=poseSteps(entry);
    if(!Number.isInteger(index)||index<0||index>=poses.length)return;
    pause(element);
    const s=state(element),pose=poses[index];s.progress=pose.progress;
    s.elapsed=timeAtProgress(entry,s.progress);draw(element,s);
    tell(element,`Pose ${index+1} of ${poses.length}. ${pose.label}. ${pose.cue}`);
  }
  function seek(element,value) {
    const entry=exerciseMotionCatalog[element.dataset.exerciseMotion];if(!entry)return;
    const parsed=Number(value);if(!Number.isFinite(parsed))return;
    pause(element);
    const s=state(element);s.progress=Math.max(0,Math.min(1,parsed/100));
    s.elapsed=timeAtProgress(entry,s.progress);
    draw(element,s);tell(element,Math.round(s.progress*100)+'% through the movement. '+poseSteps(entry)[s.phase].cue);
  }
  function toggleGuide(element,kind,button) {
    const s=state(element),entry=exerciseMotionCatalog[element.dataset.exerciseMotion];
    if(kind==='joints'){
      s.joints=!s.joints;
      const layer=element.querySelector('[data-motion-joints]');
      if(layer){layer.innerHTML=s.joints?skeleton(entry,s.progress):'';layer.setAttribute('visibility',s.joints?'visible':'hidden');}
      button.setAttribute('aria-pressed',String(s.joints));
      tell(element,s.joints?'Joint guide shown.':'Joint guide hidden.');
    }else{
      s.path=s.path===false;element.dataset.motionPathHidden=String(!s.path);
      for(const layer of element.querySelectorAll('[data-motion-path],[data-motion-tracker]'))layer.setAttribute('visibility',s.path?'visible':'hidden');
      const legend=element.querySelector('[data-motion-legend]');if(legend)legend.hidden=!s.path;
      button.setAttribute('aria-pressed',String(s.path));
      tell(element,s.path?'Movement guide shown.':'Movement guide hidden.');
    }
  }
  function expand(element,trigger) {
    if(typeof document.createElement!=='function')return;
    const dialog=document.createElement('dialog');
    if(typeof dialog.showModal!=='function')return;
    for(const other of playing.keys())pause(other);
    const key=element.dataset.exerciseMotion,title=element.dataset.motionTitle||exerciseMotionCatalog[key].title;
    dialog.className='exercise-motion-dialog';dialog.setAttribute('aria-label',title+' movement guide');
    dialog.innerHTML=`<div class="exercise-motion-dialog-header"><div><span class="eyebrow">Take a closer look</span><h2>${escape(title)}</h2></div><button type="button" data-motion-close autofocus aria-label="Close movement guide">Close</button></div>${exerciseArt({animation:key,title},{focused:true})}`;
    const previousOverflow=document.body.style.overflow;
    const close=()=>dialog.close();
    dialog.querySelector('[data-motion-close]').addEventListener('click',close);
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}});
    const navigationClose=()=>{if(dialog.open)close();};
    window.addEventListener('hashchange',navigationClose);
    dialog.addEventListener('close',()=>{
      for(const other of playing.keys())if(dialog.contains(other))pause(other);
      window.removeEventListener('hashchange',navigationClose);
      dialog.remove();document.body.style.overflow=previousOverflow;
      if(trigger.isConnected)trigger.focus();
    },{once:true});
    document.body.append(dialog);dialog.showModal();document.body.style.overflow='hidden';
    const guide=dialog.querySelector('[data-exercise-motion]');seek(guide,state(element).progress*100);reducedNote(guide,reducedMotion());
  }
  function init() {
    if(typeof document==='undefined'||typeof document.addEventListener!=='function')return;
    if(typeof window!=='undefined'&&typeof window.matchMedia==='function')reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    if(typeof IntersectionObserver!=='undefined')observer=new IntersectionObserver(entries=>{for(const entry of entries)if(!entry.isIntersecting)pause(entry.target);},{threshold:0});
    document.addEventListener('click',event=>{
      const button=event.target?.closest?.('[data-motion-action]');if(!button)return;
      const element=button.closest('[data-exercise-motion]');if(!element)return;
      if(button.dataset.motionAction==='play')play(element);
      if(button.dataset.motionAction==='next')next(element);
      if(button.dataset.motionAction==='pose')showPose(element,Number(button.dataset.motionPose));
      if(['path','joints'].includes(button.dataset.motionAction))toggleGuide(element,button.dataset.motionAction,button);
      if(button.dataset.motionAction==='expand')expand(element,button);
    });
    document.addEventListener('change',event=>{
      const input=event.target?.closest?.('[data-motion-speed]');if(!input)return;
      const element=input.closest('[data-exercise-motion]');if(!element)return;
      state(element).speed=['0.25','0.5','1'].includes(input.value)?Number(input.value):1;
    });
    document.addEventListener('input',event=>{
      const input=event.target?.closest?.('[data-motion-scrub]');if(!input)return;
      const element=input.closest('[data-exercise-motion]');if(element)seek(element,input.value);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const element of playing.keys())pause(element);});
    document.addEventListener('toggle',event=>{if(event.target?.tagName==='DETAILS'&&!event.target.open)for(const element of playing.keys())if(event.target.contains(element))pause(element);},true);
    const reducedChange=()=>{if(reducedMotion())for(const element of playing.keys()){reducedNote(element,true);pause(element,'Reduced motion is on. Use Next pose for still illustrations.');}
      if(typeof document.querySelectorAll==='function')for(const element of document.querySelectorAll('[data-exercise-motion]'))reducedNote(element,reducedMotion());
    };
    if(typeof reduced?.addEventListener==='function')reduced.addEventListener('change',reducedChange);
    else if(typeof reduced?.addListener==='function')reduced.addListener(reducedChange);
  }
  init();
  // Shared with catalogue checks: expose solved joints and intended contact
  // targets so unreachable supports cannot hide behind plausible SVG output.
  function sample(key,progress=0) {
    const entry=Object.hasOwn(exerciseMotionCatalog,key)?exerciseMotionCatalog[key]:null;
    return entry?geometry(entry,clampProgress(progress)):null;
  }
  return {escape,illustration,sample,poseSteps,pathLabel,thumbnail};
})();
