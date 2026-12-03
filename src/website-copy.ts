// The editor, its character limits and the defaults for older sites share one catalogue.
function item(key:string, label:string, max:number, initial:string) {
 return {key,label,max,initial};
}
export const copySections=[
 {title:'Navigation and buttons',fields:[
  item('nav_work','Coaching menu label',30,'Work with Alex'),
  item('nav_about','About menu label',30,'Meet Alex'),
  item('nav_gallery','Gallery menu label',30,'Made by Alex'),
  item('nav_dining','Dining menu label',30,'Private dining'),
  item('nav_faq','Questions menu label',30,'FAQs'),
  item('nav_contact','Contact menu label',30,'Contact'),
  item('business_button','Business homepage main button',40,'Work with Alex'),
  item('folio_button','Portfolio homepage gallery button',40,'Made by Alex'),
  item('meet_button','Meet Alex button',40,'Meet Alex')
 ]},
 {title:'Homepage details and footer',fields:[
  item('business_eyebrow','Business welcome label',70,'A little form. A little fire.'),
  item('folio_eyebrow','Portfolio welcome label',70,'Alex’s portfolio'),
  item('services_heading','Featured coaching heading',120,'Your life.\nYour kind of plan.'),
  item('about_home_heading','Homepage biography heading',120,'Hi, I’m Alex.\nLet’s make this yours.'),
  item('business_footer','Business footer introduction',180,'Online coaching. Chef-created meal plans.'),
  item('folio_footer','Portfolio footer introduction',180,'Alex’s portfolio · Business, food and training'),
  item('footer_tagline','Footer closing line',160,'A little form. A little fire. A little more you.')
 ]},
 {title:'Portfolio homepage',fields:[
  item('folio_headline','Headline',120,'In the kitchen.\nBeyond the plate.'),
  item('folio_welcome','Welcome message',600,'I’m Alex, a chef, a personal trainer and a business student. Welcome to my little corner for the things I make and the things I’m learning.'),
  item('subjects_heading','Featured subjects heading',100,'What’s cooking?'),
  item('subjects_eyebrow','Featured subjects small label',70,'Food. Form. Fresh ideas.'),
  item('subjects_intro','Featured subjects introduction',350,'In the kitchen, in training, and in the ideas taking shape along the way.'),
  item('food_heading','Food heading',80,'In the kitchen'),
  item('food_intro','Food introduction',350,'Plates, menus and the work behind a meal.'),
  item('training_heading','Training heading',80,'Personal training'),
  item('training_intro','Training introduction',350,'Movement, strength and my own transformation journey.'),
  item('studies_heading','Business studies heading',80,'Studying business'),
  item('studies_intro','Business studies introduction',350,'A space for the ideas and projects I explore as a business student.')
 ]},
 {title:'Portfolio biography',fields:[
  item('folio_about_title','Meet Alex heading',150,'Chef, trainer\nand business student.'),
  item('folio_about_body','Your portfolio story',3000,'Food and movement both have a place in my own transformation story. I’m studying business alongside my work as a chef and personal trainer.\n\nHere you can follow what I’m making in the kitchen and what I’m exploring in training and business.')
 ]},
 {title:'Business homepage and coaching',fields:[
  item('business_quote','Personal note from Alex',350,'You don’t have to have it all figured out. We’ll start where you are.'),
  item('steps_heading','Coaching steps heading',120,'A conversation.\nThen a way forward.'),
  item('enquire_step_title','First step heading',80,'Tell me about you'),
  item('enquire_step_body','First step description',350,'Your goals, your routine, your favourite food. We’ll find a useful place to begin.'),
  item('plan_step_title','Second step heading',80,'Make a plan together'),
  item('plan_step_body','Second step description',350,'Alex reviews your request, asks questions and agrees the right support with you.'),
  item('rhythm_step_title','Third step heading',80,'Find your rhythm'),
  item('rhythm_step_body','Third step description',350,'Your plans and check-ins live in one calm space. One next step at a time.'),
  item('work_heading','Work with Alex heading',120,'A plan that feels\nlike you.'),
  item('work_intro','Work with Alex introduction',600,'Training, food, or a little of both. Tell me what you’re working towards and we’ll take it from there.')
 ]},
 {title:'Private dining',fields:[
  item('dining_invite_heading','Portfolio invitation heading',120,'Around the\ntable.'),
  item('dining_invite_body','Portfolio invitation message',400,'Have a gathering in mind? Tell me a little about it.'),
  item('business_dining_heading','Business homepage invitation heading',120,'A night for\ngood food.'),
  item('business_dining_body','Business homepage invitation message',400,'Private chef experiences, shaped around your occasion.'),
  item('guest_heading','Guest enquiry heading',120,'What’s the\noccasion?'),
  item('guest_intro','Guest enquiry introduction',400,'Tell me who’s coming to dinner and what you have in mind.'),
  item('client_dining_intro','Account enquiry introduction',400,'Start with the occasion, then share the practical details. Alex will help bring the idea together.')
 ]},
 {title:'Contact and gallery',fields:[
  item('folio_contact_heading','Portfolio contact heading',120,'Get in touch.'),
  item('folio_contact_intro','Portfolio contact introduction',400,'I’d love to hear what caught your eye.'),
  item('business_contact_heading','Business contact heading',120,'Let’s\ntalk.'),
  item('business_contact_intro','Business contact introduction',400,'Get in touch with Alex about training, food or your next gathering.'),
  item('gallery_feature_heading','Homepage gallery heading',120,'A little craft.\nA lot of heart.')
 ]}
];
export const copyFields=copySections.flatMap(section=>section.fields);
export const sectionDefaults=Object.fromEntries(copyFields.map(({key,initial})=>[key,initial]));
