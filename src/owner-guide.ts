// Owner-only help content. The HTTP handler is responsible for authorising access.
// Keep links logical: the browser maps /admin paths to the shared owner workspace.
export type OwnerGuideArticle = {
  id:string; category:string; title:string; summary:string;
  steps:string[]; notes:string[]; links:{label:string;path:string}[]; related:string[];
};
export type OwnerGuide = {
  version:'1'; title:string; intro:string;
  categories:{id:string;label:string}[];
  quickStart:{title:string;description:string;article:string}[];
  articles:OwnerGuideArticle[];
};
const destination=(label:string,path:string)=>({label,path});
const article=(id:string,category:string,title:string,summary:string,steps:string[],notes:string[],links:OwnerGuideArticle['links'],related:string[]):OwnerGuideArticle=>({id,category,title,summary,steps,notes,links,related});

export function ownerGuide(cloud:boolean):OwnerGuide {
  return {
    version:'1',
    title:'Your workspace, step by step',
    intro:cloud
      ? 'Clear steps for clients, plans, creations and workspace care. Search for a task or start with the basics. Reading this guide changes no records.'
      : 'Learn your local workspace with fictional client details. Its accounts and records are separate from the cloud website. Search for a task or start here.',
    categories:[
      {id:'start',label:'Getting started'}, {id:'coaching',label:'Clients & requests'},
      {id:'plans',label:'Plans & recipes'}, {id:'client',label:'The client experience'},
      {id:'dining',label:'Dining & money'}, {id:'website',label:'Your website'},
      {id:'account',label:'Account & access'}, {id:'care',label:'Privacy & recovery copies'},
      {id:'help',label:'Connection & troubleshooting'},
    ],
    quickStart:[
      {title:'Find your way around',description:'Understand the shared sign-in, owner tools and the few words used throughout the app.',article:'welcome'},
      {title:'Keep a way back in',description:'Save recovery codes and protect your authenticator before relying on this account.',article:'account-security'},
      {title:'Set up your business details',description:cloud?'Review and publish your policies, then choose whether to open registration in Website mode.':'Practise the policy workflow with fictional details before preparing your real service.',article:'business-policies'},
      {title:'Prepare what you offer',description:'Review services and confirmed prices, then add the contact options you want to share.',article:'services'},
      {title:'Welcome a coaching client',description:'Follow an enquiry through review, agreement and service activation.',article:'coaching-enquiries'},
      {title:'Keep a recovery copy',description:'Download an encrypted backup and its separate key, then arrange an isolated restore check.',article:'workspace-backups'},
    ],
    articles:[
      article('daily-workspace','start','Work through your daily queue','A single list brings saved work together without sending messages or publishing automatically.',[
        'Open Your space. The next useful steps combine unanswered check-ins, due client follow-ups, requests, missing plans, guest dining enquiries, outstanding invoices, unpublished content and deletion requests.',
        'Up next opens the highest-priority saved task. The queue shows six tasks first; Show remaining tasks reveals the rest. Find a task and Show search the whole queue, including tasks outside that preview. Refresh tasks fetches the latest saved state; this page does not poll in the background.',
        'Use Clients to filter Everyone, Waiting for feedback, Missing a plan or Active coaching. Searching and filtering keep your unsaved notes and profile edits in place. Your task, client, enquiry and invoice filters, and the expanded task list, stay in this signed-in tab as you move between pages; signing out clears them.',
        'Private notes, check-in feedback and request replies keep a draft in this browser tab. Signing out clears these drafts. Save or send to keep your changes on the server.',
        'If a save reports that a record changed, choose Reload saved version and compare draft. Read the latest text and your local draft, then explicitly choose which words to keep.',
      ],[
        'The queue suggests an order, not a response deadline. Waiting for a client response remains separate. No email, payment, booking confirmation or publication is automated.',
        'A private admin note stays owner-only. Feedback is visible to that client. Browser drafts are not backups and should not be left on shared devices.',
      ],[destination('Open your queue','/admin'),destination('Find a client','/admin/clients')],['weekly-checkins','manual-payments','portfolio']),

      article('welcome','start','Find your way around','Start here if this is your first visit. You do not need to learn every tool at once.',[
        'Open Your space and sign in with your owner email and password. Enter the current six-digit authenticator code when prompted. The app opens the tools allowed for that account.',
        'Use Overview for the next pieces of work, then choose a section such as Requests, Clients or Plan studio. On a phone, the bottom bar keeps Overview, Requests, Clients and Plans in reach. More opens the full Sections menu. Where available, On this page jumps straight to an editor, client search or payment form without losing entered work. Help with this page and Sign out are in the compact row above it; View website returns to the public pages.',
        'Use Find a task for a shortcut when you know what you want to do. Search for a word such as invoice, recipe or backup. Clearing the search brings back the normal sections.',
        'A request is an enquiry and its shared record. An active service is an approved coaching agreement you have switched on. A template is reusable plan content; a published client version is the particular copy you have sent to a client.',
        'Check the saved result after each task. A draft, an approved request, an accepted proposal and a confirmed booking are different states; the relevant guide explains the next step.',
      ],[
        'Clients and owners use the same Your space entrance and workspace address. Their tools differ because the server checks the signed-in account role. Public registration creates client accounts only.',
        cloud?'Use the account for this website. A move to a different website address can require a fresh sign-in; browser drafts do not automatically move with it.':'Use the exact local address and port for this installation. A demo or another port may have a different database and different accounts.',
      ],[destination('Open Overview','/admin'),destination('Launch checklist','/admin/setup')],['launch-checklist','website-modes','account-security','troubleshooting']),

      article('launch-checklist','start','Prepare the workspace for clients','Use the checklist as a starting point, then verify the actual public pages and working journeys.',[
        'Open Launch checklist and follow each relevant action. Choose Website mode, then review Website editor, services, contact options, recovery codes and Business & policies.',
        'Publish a genuine creation when you have work and a photo you want to share. An empty collection is acceptable while you prepare it; there is no need to invent examples or results.',
        'Open the website in a signed-out window. In Portfolio, check your subjects and project stories. In Business, read the service descriptions. Check your chosen contact routes and public policies in either mode.',
        'Create an encrypted recovery copy and ask your operator to verify an isolated restore. Record when it was checked and which archive was used.',
        'After changing an important setting, reopen that screen and check the saved value. Review the checklist again when your services, contact arrangements or policies change.',
      ],[
        'The checklist reports saved setup signals. A tick does not certify the quality of your copy, legal compliance, a working external account or a successful restore. The recovery-copy item stays a review task.',
        'Email delivery and online checkout are not connected. Google sign-in appears only when configured. Home-screen installation is separate from a Google Play release.',
      ],[destination('Open Launch checklist','/admin/setup'),destination('Visit the website','/')],['business-policies','services','portfolio','connections']),

      article('business-policies','start','Publish business details and open registration','The public notices come from the version you explicitly approve and publish.',[
        'Open Workspace care, then Business & policies. Enter Business or controller name, Operating country, Public support email and Privacy contact email. Use addresses you monitor and are willing to make public.',
        'Complete Privacy notice, Retention and deletion policy, and Service terms for the service you actually provide. Cover the information you collect, access, client choices, backup copies, external messages and booking arrangements.',
        'Choose Save private draft to keep your work without changing the public notices. Choose Preview notices and read the whole document before publishing.',
        'Choose Review & publish. Confirm that you have reviewed and approved the details, enter your current password and authenticator code, then choose Publish approved notices.',
        cloud?'Open Privacy and Service terms to check the public result. New cloud client registration now opens if enabled in Website mode; existing accounts could already sign in while setup was unfinished.':'Open Privacy and Service terms to check the public result. Local test registration is not blocked by unpublished policies, so an account created locally does not prove the cloud registration gate is ready.',
      ],[
        'Saving another private draft does not replace the published version. If another tab changed the settings, preserve your words and reload the latest version before deciding what to save.',
        'Publishing an email address does not connect outgoing email. The app does not generate legal commitments, infer your operating country or certify compliance; the owner must review the wording for the business.',
      ],[destination('Business & policies','/admin/operations'),destination('Read Privacy','/privacy'),destination('Read Service terms','/terms')],['launch-checklist','deletion-requests','privacy']),

      article('services','start','Set up services and confirmed prices','Services are the choices clients can enquire about. Publish only what you are ready to offer.',[
        'Open Services. Choose Create a service or Edit service on an existing entry.',
        'Check the title, service type and description. Explain who it is for and what the next conversation will cover using details you can stand behind.',
        'Enter a confirmed price and currency only when appropriate. Leave the price blank when pricing needs a conversation; a blank price is enquiry-only pricing.',
        'Set the publication or archive choices deliberately, save, then check Work with Alex or the private dining enquiry as appropriate.',
        'When a service is no longer available, unpublish or archive it. Review any existing client agreements separately; hiding a service does not end active coaching or cancel a booking.',
      ],[
        'Saved service changes affect the public offer when the service is published. There is no card checkout or automatic subscription created by entering a price.',
        'Archiving preserves request history. Existing request records and agreed packages need their own review; do not assume a new service description rewrites past agreements.',
      ],[destination('Manage Services','/admin/services'),destination('Work with Alex','/work'),destination('Contact options','/admin/contact')],['coaching-enquiries','activate-coaching','contact-options']),

      article('coaching-enquiries','coaching','Review a new coaching enquiry','A submitted enquiry starts a conversation. Approval, activation and payment remain separate decisions.',[
        'Open Requests. Use the search and status or service filters to find the client. Open their request and read the answers, service choice and any saved updates.',
        'Choose Start / resume review to move a Submitted request to Under review.',
        'If you need more information, add a shared request update and choose Await client response. When the client saves an update, the request returns to Under review.',
        'Once the arrangement is clear, choose Approve request or Decline request from Under review. Record the agreed next step in the shared request record.',
        'For approved coaching, continue to Activate service when you are ready. Until activation, approval alone does not unlock publishing an assignment to that request.',
      ],[
        'The normal review path is Submitted → Under review → Awaiting client response → Under review → Approved or Declined. Closed requests do not accept new updates.',
        'A client submits deliberately from the questionnaire review screen. An unchanged retry reuses its saved submission reference. If changed answers conflict with an already-sent enquiry, open the saved request rather than creating a duplicate to hide the conflict.',
      ],[destination('Open Requests','/admin/requests'),destination('Review requests needing attention','/admin/requests?status=attention')],['request-updates','activate-coaching','client-profiles']),

      article('request-updates','coaching','Keep agreed changes in the request record','Use the shared record for decisions that both you and the client should be able to find later.',[
        'Open the relevant request, then find Request record and Saved updates. The latest three updates appear first; Earlier updates keeps the rest available. Clients see the conversation before their original questionnaire, which remains under Your original answers.',
        'Open Add a request update. Write the agreed change, outstanding question or next action in Update for the shared record.',
        'Choose Save update. Reopen the request if needed and check that your dated entry appears once under Saved updates.',
        'If the discussion happened on WhatsApp or Instagram, bring back only the relevant agreed details yourself. Use Clients for private admin notes that the client should not see.',
      ],[
        'Saved updates are visible to this client and the owner. They are not a private owner notebook and do not send a WhatsApp message or an email notification.',
        'External conversations are not copied into the app. The WhatsApp handoff opens an editable greeting; opening it does not send a message automatically.',
        'If a save reports an uncertain connection, check Saved updates before adding the same text again. Keep your draft until the saved result is clear.',
      ],[destination('Open Requests','/admin/requests'),destination('Private client notes','/admin/clients')],['coaching-enquiries','contact-options','troubleshooting']),

      article('activate-coaching','coaching','Activate, pause or end coaching','Activation is the step that makes an approved coaching agreement available for client plan publication.',[
        'Open an approved coaching request. Under Review this request, enter Agreed package / onboarding status with the arrangement you have actually agreed.',
        'Choose Activate service in Service state, then Update service. Check that Active service appears on the request.',
        'Use Assign a plan or open Plan studio → Publish to clients. Choose the correct active request before publishing.',
        'To pause or end coaching, return to the same request, choose End / pause service and save. Record the agreed reason and next step in the shared request record where appropriate.',
      ],[
        'An active request is needed for new plan assignments and weekly client check-ins. Activation does not create an invoice, collect money or send an email.',
        'Pausing preserves earlier plans and records but makes their activity tracking read-only. Previous plans remain in history. End an active service before trying to close its request.',
      ],[destination('Open Requests','/admin/requests'),destination('Publish to clients','/admin/plans?view=publish')],['publish-plans','weekly-checkins','manual-payments']),

      article('client-profiles','coaching','Manage client details and private notes','Keep the profile useful, and separate client-facing information from your private working notes.',[
        'Open Clients and search for the person. Check the email as well as the name before editing.',
        'Open Manage goals & profile to review the client’s name, goals, food preferences, dietary information and optional tracking settings. Agree meaningful changes with the client, then save.',
        'Use Private admin notes for your own working notes and save that form separately. These notes are not shown in the client’s profile or data export.',
        'Open Next follow-up to save one clear action and a calendar date for this client. It is private to administrators; the client receives no message or notification.',
        'Due follow-ups appear on the overview when you open or refresh it. Future steps stay under Upcoming client follow-ups. Open the client to change the date, mark the step done or cancel it. Previous follow-ups keeps the finished and cancelled history.',
        'Use the client’s progress, nutrition or Their week shortcuts to review the records they have chosen to save. Confirm the selected client and date range on the destination screen.',
        'For an account deletion request, continue in Workspace care rather than trying to remove data piecemeal.',
      ],[
        'A profile edit can conflict with a newer client or owner edit. Copy any unsaved wording, reload the current profile, and compare before saving again.',
        'Private notes and follow-ups still belong to your business records and are included in an owner backup. Keep them relevant; do not copy them into a shared request update or a published plan by mistake.',
      ],[destination('Open Clients','/admin/clients'),destination('Client weeks','/admin/rhythm')],['fitness-progress','privacy','deletion-requests']),

      article('weekly-checkins','coaching','Read a weekly check-in and send feedback','Check-ins keep a client’s own account of their week beside your response.',[
        'Clients with active coaching open Check-ins and move through Feel, Notice, Next step and Support. They choose their weekly focus and tap answers about energy, their goal, a manageable next step and the help they want. Recovery, small wins, barriers, confidence and written notes are optional.',
        'An unfinished check-in resumes at the first unanswered main step. When its main choices are complete it opens Support for review; the client still explicitly chooses Send. Drafts stay in the current tab, separated by account and week.',
        'The selected focus starts from their profile goal but can be changed for that week. Changing it does not rewrite their profile or published plan. The saved entry keeps its question wording and goal even if either changes later.',
        'To reply starts with the oldest unanswered week. All check-ins starts with the newest. Open a name and week to read the reflection and write a reply. Use Filter by client to see one person’s weeks. Longer lists have page controls.',
        'Read their selected answers and optional words, then write Private feedback to this client. Their support choice can help you decide what to discuss; it does not automatically change their plan. Private means shared only with that client and the owner; the client will see your response.',
        'Choose Send feedback and check the saved response. The client can reopen the same weekly entry to read it. Jump to a week accepts any day in that week. After replying to a selected check-in, use Set a follow-up to record your next private action if one is needed.',
      ],[
        'A client can send one check-in per Monday-based week. A draft is not submitted. An unchanged visual submission can be retried after a lost response without creating another record; different answers for an already saved week are rejected for review.',
        'When WhatsApp is configured and visible to clients, the check-in shows a chat link. It opens a generic editable greeting, never their answers or health details, and sends nothing automatically. External chats are not synced to the app.',
        'Small-win stamps recognise confirmed records, including reflection and making room for recovery. They are not fitness scores or streaks. Clients can hide them in Account → App preferences. These coaching prompts do not assess health or prescribe a plan.',
        'The server rejects stale edits if this check-in or its feedback changed in another tab. Choose Reload saved version and compare draft, then review the current saved text before replacing it. Sending feedback records it in the app; there is no connected email notification.',
      ],[destination('Open Check-ins','/admin/checkins'),destination('Open Clients','/admin/clients')],['activate-coaching','request-updates','client-weeks']),

      article('plan-studio','plans','Understand the plan library','Build reusable material first, then deliberately publish a copy to each client.',[
        'Open Plan studio. Plans, Preset weeks, Exercise library, Recipes and Publish to clients separate reusable content from assignments.',
        'Search by plan name and use Plan status and Plan type to narrow the list. Filters stay in this owner tab. Use Duplicate for a variation, or copy a preset and follow Open your draft to its editor.',
        'Review any Starter example label and all content before using it. Only clear the label once the material has actually been reviewed or replaced.',
        'Save the item, then open it again to check the result. To send a plan, continue to Publish to clients; saving a template alone does not assign it.',
        'Archive material you no longer want to select. Before publishing a template, replace any archived exercises or recipes it still uses.',
      ],[
        'A client version is a snapshot: a saved copy of the plan and its included content at publication time. Later library edits do not silently rewrite past assignments.',
        'Recipe visibility has its own audience setting. Saving a recipe can make it visible in that audience’s catalogue immediately; it is not the same private-draft process used for website creations.',
      ],[destination('Open Plan studio','/admin/plans'),destination('Publish to clients','/admin/plans?view=publish')],['training-plans','recipe-library','meal-plans','publish-plans']),

      article('exercise-library','plans','Create and review an exercise','Pair clear written instructions with a suitable illustration or a permitted external video.',[
        'Open Plan studio → Exercise library. Search by name or equipment and use the Body part filter. Open Movement & coaching cues to preview one exercise at a time, or choose Edit exercise, Duplicate or + New exercise.',
        'Enter Exercise name, Category / focus, Equipment and Coaching cues & instructions. Keep the instructions consistent with the movement you intend to teach.',
        'Choose an animation or No animation. Use Play/Pause or Next pose in the preview. Open More controls for slower playback, individual poses and the position slider. Dragging the slider pauses the motion.',
        'If helpful, add a complete HTTPS video URL and a written summary. Use a video you own or have permission to share, then save the exercise.',
        'Choose Larger view, then More controls for pose thumbnails and optional overlays. Movement path follows a highlighted joint; Joint guide shows the limb positions. Pause, choose a pose or scrub slowly to inspect it. Close or Escape returns you to the plan.',
        'Open Technique, breathing & easier options for setup, common mistakes, counting and a simpler variation. These are original movement references, not a personal assessment; check that they fit your chosen illustration and instructions.',
        'Add the saved exercise to a workout session in a training template. Check its instructions again before publishing a client version.',
      ],[
        'Animations are stylised illustrations, not footage of Alex or a professional technique assessment. Reduced-motion settings keep them still while allowing manual review.',
        'Videos open on their external host in a new tab. Video uploads and embedded video playback are not connected; a remote host can change or remove its content.',
      ],[destination('Exercise library','/admin/plans?view=exercises'),destination('Training plans','/admin/plans')],['training-plans','publish-plans']),

      article('training-plans','plans','Build a structured training plan','Put the sessions and exercise details in the template before publishing a client version.',[
        'Open Plan studio → Plans. Create a training plan or duplicate a suitable existing one. Set a clear title and overall guidance.',
        'Add a workout session. Give it a day or week label and a session name, then add exercises from the library. Use Edit a workout to concentrate on one session, or All sessions to compare them; saving always includes every session.',
        'For each exercise, enter sets, repetitions or duration, rest in seconds and any individual notes. Use the arrows to put sessions and exercises in the intended order.',
        'Preview the selected movements and read the whole plan as the client will. Save the template.',
        'For different sets or exercises for a particular client, duplicate and edit the template first. Then choose that template in Publish to clients and add any extra written adjustments.',
      ],[
        'Client adjustments are extra text; they do not automatically change the structured exercise prescription.',
        'Exact weekday labels such as Monday recur weekly in Daily schedule. Daily and Every day recur each day. Labels such as Day 1 stay flexible; the app does not infer a programme start date or advance weeks for you.',
      ],[destination('Open Plans','/admin/plans'),destination('Exercise library','/admin/plans?view=exercises')],['exercise-library','publish-plans','daily-schedule','training-programmes']),

      article('recipe-library','plans','Write a recipe and choose who can see it','Recipes can support a catalogue, a meal plan or a private client variation.',[
        'Open Plan studio → Recipes. Search first, then create or duplicate a recipe. Choose All clients or the intended individual client carefully.',
        'Enter a useful title, ingredients, recipe yield, portion guidance, preparation and substitutions. Add the tags and preparation time that fit the actual recipe.',
        'Under Ingredient-based nutrition, choose + Add ingredient. Match the raw, cooked or drained food you actually use, enter its edible Grams, and check Number of servings in the whole recipe and the resulting portion estimates.',
        'Preparation / assembly time is not total elapsed time. State extra cooking, overnight chilling, equipment and doneness checks in the method.',
        'Open Before you cook and Ingredient weights & preparation checks. Review the named allergens, full product labels, unknown ingredients and storage notes. A covered ingredient is not an allergy clearance or a recipe taste test.',
        'Review every ingredient and the preparation together, then choose Save recipe. Reopen it and check both the audience and the saved values.',
        'Add the recipe to a meal template when you want to assign it. A client-specific copy should go only to that client’s plan.',
      ],[
        'Saving a recipe makes it available to its selected catalogue audience. There is no separate Publish recipe button or private website-style draft state. An unsaved editor is not a stored recipe.',
        'Nutrition values are estimates. Free-text ingredients cannot be assumed to be included in measured calculations. Missing values remain unknown, and the app does not convert raw weights into cooked weights for you. Dietary tags and suggested swaps do not guarantee allergen safety or absence of cross-contact.',
        'Later recipe changes do not rewrite previously published plan snapshots or previously saved diary entries.',
      ],[destination('Open Recipes','/admin/plans?view=recipes'),destination('Review Nutrition','/admin/nutrition')],['meal-plans','recipe-swaps','food-diary','privacy']),

      article('meal-plans','plans','Build a meal plan and shopping list','Give the client clear meals, serving notes and a shopping list you have checked.',[
        'Open Plan studio → Preset weeks to preview a mixed, vegetarian or plant-based seven-day menu. Copy a week to Plans as a review draft, or create your own meal plan.',
        'Use Edit meals for to work on one day, or All days to compare the week. Saving always includes hidden days. Add scheduled meals with a day label, recipe and serving notes. Enter numeric Recipe servings for daily estimates; a recipe serving is the batch divided by its yield. Leave it blank when only words describe the portion.',
        'Write the template shopping list one item per line. Check its quantities against the intended servings yourself; this written list is not automatically rebuilt from the schedule.',
        'Check the recipes, preparation and substitutions, save the template, then open Publish to clients.',
        'After publication, the client can use View a day, Previous day and Next day to read a manageable part of the plan, or All days for the whole week. The selected view survives a refresh and does not log completion. They can use Shop & prepare to tick or download its list. They can reset ticks for another shop. A new published version has its own checklist.',
      ],[
        'Preset menus are general adult ideas, not calorie targets, allergy-safe diets or complete micronutrient assessments. Read Food principles & trusted sources and tailor the draft before publishing.',
        'Scheduled recipes are included in the published plan snapshot. Editing a recipe later does not update that snapshot; publish a new client version when changes are agreed.',
        'The client’s personal Meal planner and Group quantities tools are separate from your written template shopping list. Their calculations do not alter this plan automatically.',
      ],[destination('Open Plans','/admin/plans'),destination('Recipe library','/admin/plans?view=recipes'),destination('Publish to clients','/admin/plans?view=publish')],['recipe-library','publish-plans','meal-planner','recipe-swaps']),

      article('publish-plans','plans','Publish a new client version','This is the deliberate handover from your reusable library to one client’s plan history.',[
        'Check that the coaching request is approved and Active service is shown. Open Plan studio → Publish to clients, or choose Assign a plan from the request.',
        'Choose the correct active request and saved template. Check the client’s name, service and plan type before continuing.',
        'Add client adjustments where needed. These are written additions; change the template itself if the structured exercises or meal schedule need to differ.',
        'Choose Preview client plan. Check the client’s email, goals and dietary needs, open Read the complete client plan, and review any warnings. Confirm that you have checked the details, then choose Publish to the named client. Open the saved plan to check the result.',
        'For an agreed update, edit or duplicate your library content and publish another version. The newer training or meal version for that request becomes current; older versions remain available in history.',
      ],[
        'If the plan or client details changed after preview, review a fresh preview. After an uncertain connection, retry the unchanged review or check Published client versions; the same submission will not create a duplicate.',
        'Publication does not send an email, activate a service or take payment. Confirm the handover through your agreed contact method.',
        'Archived library items cannot be used in a new publication. Client-specific recipes must match the recipient. Old assignment snapshots remain readable after later library changes.',
        'A new version has separate activity records. Review version history before treating multiple records as separate sessions.',
      ],[destination('Publish to clients','/admin/plans?view=publish'),destination('Review Requests','/admin/requests')],['activate-coaching','plan-studio','daily-schedule']),

      article('recipe-swaps','plans','Review recipe swaps and group quantities','Use the kitchen tools to explore a change, then check it before saving a separate version.',[
        'Open Vegan swaps or Vegetarian swaps from a recipe, or use Recipe swaps. Choose Recipe style and the available Meat / fish replacement, then choose Preview swaps and compare with the original.',
        'Read the changed ingredients, quantities, preparation notes and nutrition estimate together. A label alone is not enough to establish whether the meal fits a person’s needs.',
        'If you want a reusable owner recipe, open the separate recipe draft offered by the preview, review its audience and fields, then Save recipe. Opening that draft alone saves nothing.',
        'For several diners, open Group quantities, choose the original, vegetarian and vegan servings, then Work out my quantities. The combined total can be up to 100 servings. Review the scaled amounts before using Download ingredient list.',
        'If a recipe is unavailable or unsupported for a particular calculation, follow the screen’s explanation and choose another suitable recipe or adjust your own reviewed recipe.',
      ],[
        'Swaps and scaling are bounded calculations and suggestions, not guarantees of nutritional suitability, allergen safety or food-handling safety. The original recipe and an already-published client plan are not rewritten by a preview.',
        'Automatic adaptations are available for supported unchanged catalogue recipes. Edited or custom recipes may require a manually reviewed version. Group quantities does not create a chef booking.',
        'A saved personal variation belongs to its user. Changing a recipe for future use does not alter historical diary or assignment snapshots.',
      ],[destination('Recipe swaps','/admin/adapt'),destination('Group quantities','/admin/catering'),destination('Recipe library','/admin/plans?view=recipes')],['recipe-library','meal-planner','food-diary']),

      article('daily-schedule','client','Understand Today and Daily schedule','See how a client uses published plans and how to read their activity record.',[
        'The client opens Today for their immediate next actions or Daily schedule for the plan items on a chosen date. Current items come from the newest published training and meal versions for active requests.',
        'A Today workout shortcut opens the exact current session with its exercises expanded. See the whole day returns to the schedule. Old shortcuts fall back to the current plan without logging anything.',
        'They check the displayed date and time zone, then mark an item done or save an optional note. Saving a note also records the item; Undo removes that activity entry.',
        'Future dates are for preview. Clients can record eligible dates from publication onwards, through their current local day, within the 90-day window.',
        'Open owner Plan activity and choose a date range of up to 90 days to review the recorded counts and notes. Check the dates, time zones and plan versions before drawing conclusions.',
      ],[
        'These are self-reported records. Watching an illustration, opening a video or wearing a device does not mark a workout complete. Owners cannot add or edit the client’s activity logs.',
        'There is one entry per item, calendar day and published version. Pausing the service or publishing a replacement makes earlier items read-only for tracking; their saved history remains.',
        'Owner accounts have their own workspace. To review the client layout directly, use an authorised separate client account and browser session; changing the address does not change your role.',
      ],[destination('Review Plan activity','/admin/progress'),destination('Review client plans','/admin/plans?view=publish')],['publish-plans','fitness-progress','training-programmes']),

      article('food-diary','client','Review food logging and nutrition','The diary records what a client chooses to log, with the quantities and estimates saved at that time.',[
        'A client opens Food diary, checks the date and meal, then chooses the relevant food, recipe or available logging option.',
        'Have it again shows up to three recent choices near the diary controls. The saved quantity and meal are visible; Change portion or meal lets the client adjust them before deliberately choosing Log again for the displayed date. This reuses the historical food snapshot, not a guessed new recipe.',
        'They enter the actual quantity using the unit shown. Recipe servings and food grams are different: check the unit before saving.',
        'They review the estimate and save the entry. Editing or removing an entry is an explicit action; browsing a recipe does not log a meal.',
        'Open owner Nutrition, choose Client and Diary date, then View diary. Use Optional daily targets and Guidance for this client only where agreed, then Save targets. A blank target means no target.',
        'If an ingredient or quantity was wrong, ask the client to correct their own record where appropriate. Use a corrected recipe for future logging rather than assuming an old entry will change.',
      ],[
        'Diary entries keep their own snapshots, so later catalogue edits do not recalculate history. Nutrition values and targets are estimates and context, not a diagnosis or a promised outcome.',
        'The owner Nutrition screen reviews the diary; it does not edit the client’s logged meals. There is no barcode scanner, automatic calorie prescription or wearable food import.',
        'A planned meal is not automatically eaten. Logging, removing a plan and deleting a diary entry are separate operations.',
      ],[destination('Review Nutrition','/admin/nutrition'),destination('Recipe library','/admin/plans?view=recipes')],['recipe-library','meal-planner','fitness-progress']),

      article('meal-planner','client','Explain personal meal planning and shopping','Personal meal ideas help a client organise their own week alongside your published plans.',[
        'The client opens Meal planner, chooses a day and meal, then adds a recipe with the intended servings. They can move, change or remove the saved meal idea.',
        'The planner shows one selected day. The seven day links show how many meals are planned, and Today can open the exact meal. Weekly ingredients still include all remaining meals across that week.',
        'They review the planner shopping list and the quantities available from measured ingredients. Check recipe text for items that cannot be calculated from structured data.',
        'In Kitchen mode, Start, Pause and Resume control the kitchen timer. Its countdown stays in the current tab as you change steps. The rest timer in Daily schedule runs independently. Reloading or signing out clears both timers. Group quantities can help review a larger batch; the client still checks the practical result.',
        'When the meal is actually eaten, the client explicitly logs it. Saving it to the planner alone does not add a food diary entry.',
        'In Meal planner, Go to this week’s shopping list takes a phone user straight to the ingredients. Each tick saves separately. Hide picked-up items shows what is left. If a quantity or tick has changed elsewhere, Refresh shopping list brings in the saved list.',
        'Kitchen mode returns to the meal you opened. In Client weeks, Review diary for this day keeps the selected client and date. Read this week’s check-in opens their reflection when one is available.',
      ],[
        'A personal planner entry is separate from an owner-assigned meal plan. Planner shopping ticks and published-plan shopping ticks belong to different lists.',
        'Scaling quantities does not verify ingredient labels, allergens, cooking time or safe food handling. Check the recipe and the real ingredients before relying on a batch.',
      ],[destination('Review Client weeks','/admin/rhythm'),destination('Group quantities','/admin/catering')],['meal-plans','food-diary','recipe-swaps','client-weeks']),

      article('fitness-progress','client','Review progress without losing context','Progress charts help discuss recorded changes; they should be read beside the client’s own account.',[
        'Open Clients and use the person’s progress shortcut, or open Fitness progress and select the client.',
        'Choose the relevant measurement or activity and date range. Check the displayed unit before interpreting a number.',
        'Discuss the client’s optional goals, units and time zone in Manage goals & profile. These settings shape how their records are displayed; changing them is a separate save.',
        'Clients use Progress → Add an entry, choose a date and metric, then Save entry. Energy uses five illustrated choices; measurements with one unit show it in the label. Metrics with alternative units keep a selector. Recorded entries, dated edits and removal remain available below the chart.',
        'Compare the trend with check-ins, activity notes and the circumstances the client chooses to share. Use Plan activity for assignment completion and Programme records for separate training-programme sessions.',
      ],[
        'There is no connected wearable, Health Connect or automatic measurement import. Records are entered by the client, and missing entries do not establish what happened that day.',
        'A chart is not a diagnosis or a guarantee of results. Units and metric types must match before values are compared. Profile body-target fields stay in kilograms and centimetres even when a client chooses imperial display units; read each field label.',
      ],[destination('Fitness progress','/admin/fitness'),destination('Plan activity','/admin/progress'),destination('Open Clients','/admin/clients')],['client-profiles','weekly-checkins','training-programmes']),

      article('training-programmes','client','Explain the training-programme companion','Programme sessions are a separate client tool, with records you can review in the owner workspace.',[
        'The client opens Training programmes and reads the selected programme, session and guidance before starting.',
        'Session movements and recording controls come before the optional programme background. Unsaved outcome, effort and notes are kept in the current tab for the same account, programme, session, date and saved version. If the server record changed, compare or discard the draft before saving.',
        'For a timed session, they use the foreground timer and its visible controls. They can pause and review the current step.',
        'Afterwards, they deliberately save the session outcome, such as completed, partial or skipped, with any supported notes. Merely starting the timer does not create a completed record.',
        'Open owner Programme records to review the client’s saved sessions. Keep them distinct from Plan activity, which tracks published assignments.',
        'Where a programme offers a reusable plan copy, review it in Plan studio before making any client assignment. A copy is not an automatic coaching prescription.',
      ],[
        'The timer pauses when the page is hidden. It is not background run coaching, GPS tracking or a wearable connection; do not promise continuous screen-off guidance.',
        'Programme guidance and movement illustrations still need your review for the person and circumstances. They do not assess technique or replace the agreed coaching conversation.',
      ],[destination('Programme records','/admin/training'),destination('Review Plan studio','/admin/plans')],['daily-schedule','fitness-progress','connections']),

      article('client-weeks','client','Understand habits, movement and weekly context','Small optional records can help a client describe their week in their own terms.',[
        'Clients open My rhythm and choose useful habits under “Choose what belongs here”, then choose Save my choices. On Today or My rhythm, they can deliberately mark a habit and undo it if they tapped by mistake.',
        'In Move your way, a client can use a recent activity to fill in its name, type and minutes. They choose a date, make any adjustments and select Save activity. Notes stay with the entry where they were written.',
        'In the eight-week activity history, open a recorded week to see its journal entries. In Client weeks, the same link keeps the selected client. Recording an activity does not mark a published workout done.',
        'They may add optional energy, sleep or other supported progress context, and organise personal meal ideas in Meal planner.',
        'Open Client weeks, select the person and week, and read the available records with their check-in. Use the client’s Their week shortcut for a quicker route.',
      ],[
        'These tools do not turn missing records into a failure or automatically infer habits, sleep or movement from a device.',
        'A favourite recipe, a planned meal, a habit tick and a food diary entry are separate records. Explain which action the client is saving when they are unsure.',
      ],[destination('Open Client weeks','/admin/rhythm'),destination('Read Check-ins','/admin/checkins')],['meal-planner','fitness-progress','weekly-checkins']),

      article('chef-enquiries','dining','Review a private dining enquiry','An enquiry gathers the practical details; it does not reserve a date or confirm a booking.',[
        'Under Requests, Guest dining enquiries lists messages sent without an account. Reply by email. These messages have no proposal, payment or booking record.',
        'For an account-based enquiry, open Requests and filter for private dining. Read the occasion, date, named time zone, location, guest count, total indicative budget, currency, dietary details and notes.',
        'Choose Start / resume review. Clarify missing details through your agreed contact method, then save the relevant agreement in Request record.',
        'Check availability and the real scope of the event yourself. The app does not check a calendar, reserve travel or guarantee that a date is free.',
        'Approve the request when appropriate and prepare a proposal with the menu, date, location, travel arrangements and agreed total price.',
      ],[
        'The client’s budget is indicative and covers the whole gathering. It is not a payment, invoice or automatically accepted price.',
        'Dietary details are information to review with the client. Recipe tags and app calculations cannot establish allergen safety for a catered event.',
      ],[destination('Review Requests','/admin/requests'),destination('Private dining enquiry','/chef')],['chef-proposals','request-updates','manual-payments']),

      article('chef-proposals','dining','Send a proposal and confirm a booking','Keep the proposal, client acceptance, payment requirement and final confirmation as clear separate steps.',[
        'In the chef request, complete Proposed menu, date, location and travel, Agreed total price and Currency. Decide whether Full payment required before confirmation fits the actual agreement, then choose Send proposal.',
        'Ask the client to read Alex’s proposal and choose Accept proposal in their account. Only that client can accept. A proposal or acceptance alone is not a confirmed booking.',
        'If full payment is required, create one invoice matching the accepted proposal’s exact amount and currency. Record the real received payments against it in Money.',
        'Return to the approved request and choose Confirm booking after acceptance. Where full payment is required, confirmation checks that the matching invoice is fully covered after refunds.',
        'To change an accepted proposal, cancel and agree a new enquiry/proposal. Use Cancel proposal / booking when appropriate and handle any refund separately.',
      ],[
        'There is no automatic deposit schedule. Partial payments can be recorded, but a deposit alone does not satisfy Full payment required before confirmation. Do not describe that checkbox as deposit-only.',
        'Accepted proposals cannot be silently edited. Cancellation does not move money or record a refund. Confirmed bookings do not reserve an external calendar.',
      ],[destination('Open Requests','/admin/requests'),destination('Open Money','/admin/money')],['chef-enquiries','manual-payments','money-reports']),

      article('manual-payments','dining','Create invoices and record money received','Money is a record of transactions you have checked elsewhere. It does not process or verify a payment.',[
        'Open an outstanding-balance task or choose Record an entry on a saved invoice. The payment form selects that exact invoice and shows the client, currency and remaining balance.',
        'Use outstanding balance fills the amount only when you choose it. Changing invoice or entry type clears the amount so you can check it again. Add the actual bank or payment reference before saving.',
        'Search saved invoices by client, description or currency. Totals keep currencies separate; the date-range report is under Report for a date range.',
        'Open Money → Create invoice. Choose the approved request, enter the agreed description, total amount and currency, then Create invoice.',
        'Enter normal currency amounts such as 25.00, not 2500. Check the client, amount and currency in the saved invoice table.',
        'After verifying receipt with your bank or payment provider, open Record a payment or refund. Choose the correct invoice and Manual payment, enter the amount and a useful bank or payment reference, then Record manual entry.',
        'For an actual refund, choose Manual refund on the correct invoice and record the amount and reference. Confirm the result in the invoice’s paid, refunded and outstanding figures.',
        'If the response is uncertain, check the invoice and entries before submitting again. Reusing an unchanged submission protects against double-counting; changing the transaction needs deliberate review.',
      ],[
        'Online checkout, payment links, card collection and automatic bank verification are not connected. Never enter card details into a reference field.',
        'The app blocks payments above the invoice’s remaining balance and refunds above payments received. A refund does not reopen the original invoice balance; create a new invoice if further payment is agreed.',
      ],[destination('Open Money','/admin/money'),destination('Review Requests','/admin/requests')],['chef-proposals','money-reports','deletion-requests']),

      article('money-reports','dining','Read earnings and outstanding balances','Keep receipts, refunds and unpaid invoices separate when reviewing the business.',[
        'Open Money and choose Period start and Period end, then Show earnings.',
        'Read each currency separately. Compare paid receipts and refunds for the chosen period before using the net figure.',
        'Review outstanding invoices separately. The outstanding section shows current all-time balances rather than only the invoices in the chosen transaction period.',
        'Compare the app records with your actual bank or provider records and investigate any difference. Use Activity to review recorded administrative action metadata when useful.',
      ],[
        'Period reporting uses UTC transaction dates. Currencies are never combined into a single converted total. Proposed work is excluded.',
        'Net receipts are not profit: this view does not calculate business costs, taxes or independently verified revenue. A manual entry is only as accurate as the source you checked.',
      ],[destination('Open Money','/admin/money'),destination('Review Activity','/admin/audit')],['manual-payments','chef-proposals']),

      article('site-pause','website','Pause the public website','Take a maintenance or career break while existing clients keep their space.',[
        'Open Website mode and find Website availability. Choose maintenance or a career break, then write the holding-page message you want visitors to see.',
        'Preview the holding page. An optional return date is a message to visitors; it does not automatically reopen the website.',
        'Save the availability setting and check the website in a signed-out window. Visitors see the illustrated holding page and existing-client sign-in.',
        'Existing accounts can sign in normally to use their plans and records. Owner access uses the same sign-in and retains its password and authenticator checks.',
        'To reopen, return to Website availability, choose Open and save. Your Portfolio or Business options and published content are retained.',
      ],[
        'Pausing closes public browsing, new account creation and guest enquiries. It does not cancel active coaching, bookings or invoices, or send messages to clients.',
        'Privacy and account recovery remain available. A paused website cannot erase content someone already downloaded or saw in a search engine.',
      ],[destination('Website availability','/admin/site-mode')],['website-modes','account-security']),
      article('practice-client','client','Try the app as a client','Use an explicitly fictional client to learn the complete client journey.',[
        'Open Clients, expand Practice client and choose Open as practice client. You enter the real client journey without copying a password.',
        'Your current browser switches to the fictional client, including other tabs using the same sign-in. Save any unfinished work before switching.',
        'Try Today, the sample training and meal plans, food logging, progress and a weekly check-in. Everything saved belongs to this practice account.',
        'Choose Back to admin in the practice banner to return to Clients and inspect saved experiments, send feedback or publish a plan.',
        'To keep both views open at once, Get sign-in details creates a private practice password. Use it in a private browsing window or a separate browser.',
        'If you need another password, generate new sign-in details. This signs out previous practice-client sessions while retaining its saved experiments.',
      ],[
        'The sample records are fictional and clearly labelled. They are not Alex’s results, real client outcomes or personalised advice. Use fictional details only.',
        'While practising, you have client permissions and cannot open owner tools or another client’s records. Back to admin works only for a switch started from your own valid owner session; a normal practice password cannot grant owner access.',
        'Signing out ends the switch. If your session expires or is revoked, sign in as the owner again. Switching does not extend your original sign-in time.',
        'Sign-in details are shown only after the owner action and are not saved in browser storage. Keep them private.',
      ],[destination('Practice client','/admin/clients')],['daily-schedule','weekly-checkins','plan-studio']),
      article('website-modes','website','Switch between Portfolio and Business','Choose what a visitor can see without changing client records.',[
        'Open Website mode in Your website. Choose Portfolio to introduce your studies, food and training, or Business to show coaching services.',
        'Choose whether to show your creations, accept private dining enquiries and allow new accounts. Each mode remembers its own switches.',
        'Select Apply to website. Open the homepage in a signed-out window to check the result.',
        'When guest dining is open, find Guest dining enquiries under Requests. Reply opens your email app. Mark contacted after replying and Close enquiry when finished. Reopen for review brings it back to the action list. These labels do not confirm a booking or send messages. Remove contact details contains the permanent delete action.',
      ],[
        'Existing accounts keep their sign-in, recovery and records when you close registration.',
        'Guest dining needs a published private dining service. On the cloud website, publish your policies before collecting guest enquiries or opening registration.',
      ],[destination('Website mode','/admin/site-mode')],['site-pause','website-copy','business-policies','portfolio','chef-enquiries']),
      article('portfolio','website','Publish a creation with a photo and story','Make the collection a home for Alex’s actual work, with a private draft before it goes public.',[
        'Open Creations → Add a creation. Choose a JPG, PNG or WebP photo you have permission to share and wait for Photo stored.',
        'Describe the photo for someone who cannot see it. Add a title, collection, short summary and any story or photo credit you want to share.',
        'Choose whether to feature it and set Display order; lower numbers appear first. Read the live preview and choose Save draft to keep it private.',
        'When ready, confirm permission to publish the photo, story and anyone featured, then choose Publish creation. Open View public version or View collection to check the result. If the gallery is hidden, Gallery settings takes you to Website mode; prepared creations stay in the studio.',
        'The public sitemap follows the active mode and gallery setting. Disabled public pages return an unavailable response until you enable them again. Private account screens are not included in the sitemap.',
        'In Website mode, enable the gallery for visitors to see published work. Use Unpublish to remove the public entry, or Archive when you no longer want it in normal use. Saved versions can be loaded into the editor for review; loading one does not publish it.',
      ],[
        'Save draft leaves an existing public version unchanged. The permission confirmation is required each time you publish. Keep client details and private information out of public photos and stories.',
        'Unpublishing stops new public access unless the photo is also used by another published creation. It cannot erase a copy someone already downloaded.',
        'Save drafts deliberately before leaving. A browser crash, Back navigation or unsaved preview is not a recovery copy.',
      ],[destination('Open Creations','/admin/creations'),destination('Add a creation','/admin/creations?edit=new'),destination('Visit the collection','/creations')],['photo-storage','website-copy','privacy']),

      article('photo-storage','website','Manage photos and storage limits','Understand your photo allowance and clear unused material without removing something still in use.',[
        'In Creations, check Photo storage and the photo count. Draft photos also use storage.',
        'Use an ordinary JPG, PNG or WebP export up to 20 MB. The browser resizes and converts it for upload; wait for confirmation before saving the creation.',
        'Open Manage photo storage to review stored photos. Remove only an unused photo that you no longer need.',
        'If a photo is still referenced by a draft, publication or saved version, it is protected. Review those uses first. An archived creation offers Remove permanently, which also removes its retained versions; its photo still needs a separate removal if no longer used.',
      ],[
        'The workspace allows 1 GB (1,000,000,000 bytes) of photos, up to 5,000 stored photos and 5,000 creations. Uploads use high-quality JPEGs up to 1 MB and 2560 pixels on the longest edge. Small suitable JPEGs avoid re-encoding. Your original stays unchanged; resized or re-encoded copies are not lossless. The saved size and dimensions appear after upload.',
        'Photo metadata is removed, but a picture can still visibly contain private details. Videos, SVG files and client progress-photo uploads are not supported here.',
        cloud?'The existing free Cloudflare setup is retained. Reaching an app or provider limit stops the affected operation; it does not buy more storage or upgrade a plan.':'Photos are stored in this local workspace database. Local storage is separate from the cloud workspace and from any demo database.',
      ],[destination('Manage Creations and photos','/admin/creations')],['portfolio','workspace-backups','troubleshooting']),

      article('website-copy','website','Make the website your own','Use Website editor for words, colours, illustrations and homepage order. Preview privately, then publish.',[
        'Open Your website and choose Website editor. Jump to a section or use Find a setting, for example headline, artwork, footer or button. Show everything clears both filters. Hidden fields keep your changes.',
        'Open Colours, artwork and frames. Choose a colour palette, homepage illustration, Meet Alex illustration and frame. Restore the original look changes these choices in the draft without changing your words or section order.',
        'Open Homepage sections and order. Tick the sections you want on each mode’s homepage and use the up/down arrows to arrange them. The hero stays at the top. Unticking a section does not hide its separate page; use Website mode to hide the gallery or dining page, or close account creation.',
        'Business homepage and Business biography hold the coaching welcome and story. Portfolio homepage holds its headline, introduction and the food, training and business studies cards. Navigation and buttons and Homepage details and footer let you change those labels too.',
        'Open Portfolio biography to edit the separate Meet Alex story. Business homepage and coaching holds the personal note, three coaching steps and the introduction to Work with Alex.',
        'In Private dining, edit the invitations and enquiry introductions. Contact and gallery holds the contact introductions and homepage gallery heading. Your collection and Frequently asked questions hold the collection page text and up to twelve questions.',
        'Choose Preview homepage to see unsaved words, colours, artwork and section order. Switch the preview between Portfolio and Business or Phone and Wider screen. It uses your published services and creations and the saved options for that mode. The links inside it are disabled and previewing never changes the live mode.',
        'Choose Review all wording to read the full text draft. Save draft keeps your changes private across sign-ins. Publish website publishes the whole draft, including both modes and appearance settings. Publishing does not switch modes.',
        'Open the relevant visitor page in a signed-out window. Saved versions shows the last ten saves. Load into editor, review, then save or publish. For versions older than a field, that field keeps its current saved draft.',
      ],[
        'Published copy also supplies the initial public page, its search description and sharing details. Preview and saved drafts stay private. Search engines can take time to revisit a changed page.',
        'Website mode controls which pages visitors see. Homepage order only controls sections on the homepage. Gallery/dining sections also need to be enabled in Website mode and have published content; enabling a homepage section cannot override those controls. A portfolio bio and a business bio can be different.',
        'Manage package text and prices in Services, individual stories in Creations, contact channels in Contact options and approved privacy wording in Workspace care.',
        'Add only confirmed personal details. At a stale-tab warning, copy unsaved wording before reloading. Compare it with the current draft before publishing.',
      ],[destination('Edit Website editor','/admin/website'),destination('Website mode','/admin/site-mode'),destination('Visit website','/')],['website-modes','portfolio','services','business-policies']),

      article('contact-options','website','Enable WhatsApp and choose its audience','Contact options open external services. They do not connect a messaging inbox to the app.',[
        'Open Contact options. Enter your WhatsApp international number with country code, or a clean wa.me link. Use a number you control.',
        'Choose Hidden, Signed-in accounts or Everyone (public) in Who can see WhatsApp?. Signed-in accounts includes every account, not only paying clients.',
        'If useful, add an Instagram username or profile link and choose its visibility. Add a reply-hours note you can realistically meet.',
        'Choose Save contact options, then inspect Saved previews for Visitor view and Signed-in account view. Test the visible link yourself to confirm the destination.',
        'For an open request, the client may choose Continue on WhatsApp. After the conversation, save agreed changes in Request record so they remain beside the enquiry.',
      ],[
        'Opening WhatsApp sends nothing automatically. The request link uses a fixed editable greeting without private enquiry answers. Instagram opens the profile; messaging depends on that account’s settings.',
        'External messages are not synchronised, backed up, exported or deleted by the app’s account tools. A visible number or profile can be seen by the chosen audience. Hidden stops showing it; clear the address too if you want to remove it.',
      ],[destination('Manage Contact options','/admin/contact'),destination('Public Contact page','/contact')],['request-updates','privacy','business-policies']),

      article('account-security','account','Protect your owner account','Set up a way back in before you need it, and keep your password and authenticator private.',[
        'Open Account security. Under Your recovery codes, enter your current password and authenticator code, then choose Generate eight recovery codes.',
        'Save the new codes privately before closing the window. Download codes requests a file; check that it actually saved and store it somewhere secure.',
        'To change your password, enter the current credentials and a new password of at least twelve characters twice. Choose Change password, then sign in again with the new password and authenticator.',
        'To keep this session and remove other signed-in sessions, use Other devices → Sign out other devices with your current credentials.',
      ],[
        'New recovery codes invalidate all previous codes. Each works once and is shown only once. Changing a password signs out every device, including the one you are using.',
        'Owner security changes and saved-code owner recovery require the authenticator as well. Recovery codes reset the password; they do not replace a lost authenticator. Keep the authenticator’s own recovery method safe.',
        'There is no public owner signup, Google owner sign-in or self-service role promotion. Do not share an owner login for clients to try the app.',
      ],[destination('Open Account security','/admin/security')],['account-recovery','workspace-backups','privacy']),

      article('account-recovery','account','Recover access with a saved code','Use a previously saved recovery code when the password no longer works.',[
        'Open the password recovery option from Sign in. Enter the account email, one unused Saved recovery code and a new password twice.',
        'For an owner account, enter the current Authenticator code too. Choose Reset password.',
        'Sign in with the new password. Old sessions are revoked and the recovery code you used cannot be used again.',
        'After access is restored, open Account security and review the remaining codes. Generate a replacement set if appropriate and save it privately.',
        cloud?'If no saved code is available, or the authenticator is lost, contact your trusted operator for separately verified recovery. There is no email reset link or owner screen that bypasses these checks.':'Local testing also has a private local outbox reset route. An operator can retrieve its one-use token; that password reset does not request an authenticator code or remove the stored authenticator secret. It is unavailable on the cloud website.',
      ],[
        'Email delivery is not connected. Adding a public support email does not enable password-reset emails. Never send your password, authenticator secret or recovery codes in a request update.',
        'Repeated failed attempts are temporarily limited. Wait for the stated interval and check the email, workspace and current authenticator code instead of repeatedly guessing.',
      ],[destination('Recovery screen','/recover'),destination('Sign in','/login'),destination('Account security','/admin/security')],['account-security','connections','troubleshooting']),

      article('workspace-backups','care','Download an encrypted recovery copy','A backup needs both its archive and its separate key. A download alone does not prove you can restore it.',[
        'Open Workspace care → Backups and choose Create encrypted backup. Enter your current password and authenticator code, then Prepare encrypted backup.',
        'Keep the window open while the archive is prepared. Choose Download encrypted archive and Download private recovery key. Then download every numbered photo part, if shown.',
        'Check that the archive, all numbered photo parts and the key really saved on your device. Keep the recovery key separately, for example in a password manager. Anyone with the archive files and recovery key can read the backup.',
        'Tick the confirmation that all files are saved, then choose All saved — finish. This clears the temporary server download, not the files on your device.',
        'Arrange an isolated restore check with your operator and record the result. Repeat backups and retention reviews according to your business’s actual routine.',
      ],[
        'This is a manual download, not scheduled off-site backup. It includes private client records, password hashes, owner authenticator secrets, content, settings and photos. Treat the archive and key as sensitive.',
        'The server does not store the recovery key. If you close the window without saving it, discard the unfinished temporary backup and create a fresh one while access still works. Download access expires after 24 hours; expired parts are cleared on a later backup action.',
        'One temporary archive is allowed at a time. Photos in that snapshot cannot be removed until it is finished, discarded or expired. Large workspaces can hit bounded backup or storage limits; ask the operator to review the error. No paid storage or automatic plan upgrade is added.',
      ],[destination('Open Backups','/admin/operations?section=backup')],['restore-backup','deletion-requests','account-security']),

      article('restore-backup','care','Verify a backup without replacing the live app','Recovery verification is an operator task in a new isolated database, outside the owner web screen.',[
        'Give your trusted operator the archive, all matching .ffphotos parts and access to the separately protected key through an appropriate private route. Keep the originals unchanged.',
        'Ask them to follow the repository’s Workspace backups guide using the matching trusted app release and the restore-workspace-backup tool. It requires a new destination that does not already exist.',
        'The tool authenticates the archive, restores an isolated database and checks its integrity and references. Ask the operator to verify the expected accounts, settings, requests and photos too.',
        'Record the archive identifier, drill date and outcome in your maintenance records. Keep the restored plaintext database private and remove the test copy when no longer needed under your retention policy.',
        'Before any real recovery, reconcile deletions and activity since the archive date, restore infrastructure and secrets separately, and agree how access will be brought back safely.',
      ],[
        'There is no web upload that overwrites the live workspace. A successful isolated restore does not switch the website to that database or restore domain and hosting configuration.',
        'Portable .ffworkspace archives exclude sign-in sessions, reset tokens, the local outbox, pending Google sign-ins and account recovery codes. Generate fresh recovery codes after a real restore. Provider credentials are separate from the archive.',
        cloud?'The cloud workspace archive is different from the local Termux .ffbackup format. Use the instructions for the file you actually created.':'The portable .ffworkspace download and the local operator’s .ffbackup archive are different formats with different keys and procedures. Do not interchange them.',
      ],[destination('Open Backups','/admin/operations?section=backup'),destination('Review Workspace care','/admin/operations')],['workspace-backups','deletion-requests','account-security']),

      article('deletion-requests','care','Review and process a client deletion request','A request is not a completed deletion. Review the live preview and any retention blocker first.',[
        'The client chooses Request deletion from Account. Open Workspace care → Deletion requests and choose Review request for the correct person.',
        'Check the name, email, record counts and any blockers. Approved published policies are required. Accounts with invoices or payment records are blocked until a reviewed financial-retention process is available.',
        'If the preview permits deletion, review the handling of downloaded backups and external records. Tick the acknowledgement, type the exact account confirmation shown, and enter your current password and authenticator code.',
        'Choose Delete the requested account only when the review is complete. Check the completion receipt. If records changed since preview, review the new preview before deciding again.',
        'Follow your retention policy for downloaded archives and external conversations, and reconcile this deletion before a later restore. A successful deletion also clears temporary server backup downloads, so a download in progress may need restarting.',
      ],[
        'Deletion removes the client’s access and active personal records and cannot be undone in the app. Receipts retain completion and counts without the client’s name, email or record contents.',
        'The app does not silently delete financial records or mark a blocked request complete. Do not remove invoices simply to get around that block. Operator review is also needed for records above the safe processing limits.',
        'This action cannot erase previously downloaded files or WhatsApp and Instagram conversations. An old backup can reintroduce deleted information if restored without reconciliation.',
      ],[destination('Open Deletion requests','/admin/operations?section=deletion'),destination('Business & policies','/admin/operations')],['privacy','workspace-backups','restore-backup','manual-payments']),

      article('privacy','care','Know what is private, shared or public','Choose the correct place for information before saving or publishing it.',[
        'Use the client profile and agreed records for information needed to provide the service. Optional measurements and notes can stay blank when they are not useful.',
        'Treat request updates, published plans and check-in feedback as shared with that client. Use Private admin notes for owner-only working notes.',
        'Check recipe audiences before saving and photo permissions before publishing. Public creations, website copy, published services, contact details and policies are visible to the audiences you choose.',
        'Clients can use Download my data in Account to get their own export and Request deletion to begin the review process. Explain that a request is pending until reviewed and processed.',
        'Protect your device, sign out when finished on a shared device, and keep backups and recovery material private. Use Activity for action metadata; it is not a copy of private conversations.',
      ],[
        'External conversations remain on their external service. App export and deletion do not process them. A client export excludes private admin notes; an owner backup has a broader scope.',
        'Browser drafts help continuity but are not backups. Do not assume that changing device or website address moves them, or that every unsaved editor survives a reload.',
        cloud?'The cloud workspace uses its hosting provider’s storage protections and authenticated app access. This is not a promise of end-to-end encryption or perfect security.':'The live local SQLite database is not encrypted by the app. Keep the device and data directory private; encrypted backups do not encrypt the live database.',
      ],[destination('Read published Privacy','/privacy'),destination('Business & policies','/admin/operations'),destination('Review Activity','/admin/audit')],['client-profiles','contact-options','deletion-requests','account-security']),

      article('connections','help','Understand what is connected','Use App & connection to check the current workspace, and distinguish a website feature from an external integration.',[
        'Open App & connection and check the workspace identity, app version and connection status. Use Check connection when a page is not loading.',
        cloud?'The cloud website saves accounts and records in its persistent cloud workspace. Use the current canonical website address and sign in there; a local demo or Termux account is a separate workspace.':'Keep the local Termux service running and open its exact configured address, normally 127.0.0.1 on port 8085. The local edition is not a client-facing public server; do not expose it through a tunnel.',
        'On iPhone or iPad, open the website in Safari, use Share → Add to Home Screen, leave Open as Web App on if shown, then tap Add. App & connection includes Apple’s instructions. You may need to sign in on first opening.',
        'A home-screen installation still needs the service and a connection to load or save account records.',
        'Google sign-in appears only when the operator has configured it. It is for client accounts; an existing password account is not automatically linked just because the Google email matches.',
        'Use Contact options for WhatsApp and Instagram links, and Money for manual payment records. Check the separate guide for each before describing it to a client.',
      ],[
        'Email delivery, online checkout, wearable imports, GPS tracking and offline record saving are not connected. The app does not queue or automatically retry a save while offline.',
        'The offline page provides generic help only. Installing a home-screen shortcut does not create a published Google Play app or certify a store release.',
        cloud?'The owner workspace cannot edit Cloudflare secrets, grant roles or buy capacity. Infrastructure and initial owner provisioning are operator tasks; retain the existing free-plan configuration.':'The local operator manages installation, updates, private configuration and the test outbox. Outbox verification or reset codes are local test records, not messages sent to someone’s email inbox.',
      ],[destination('App & connection','/app'),destination('Launch checklist','/admin/setup')],['account-recovery','contact-options','manual-payments','troubleshooting']),

      article('troubleshooting','help','Recover from a failed save or an unexpected screen','Keep your words, establish what actually saved, then take the smallest useful next step.',[
        'Read the message beside the form. A highlighted required field needs an answer; an unavailable service or inactive request needs its own setting reviewed. Opening a collapsed section may reveal the field.',
        'For a connection error, keep the form open and use App & connection or Check connection. A page retry reloads information; it does not automatically resend your form.',
        'If a save may have reached the server, inspect the saved record before creating another. An enquiry conflict includes Open the saved request. A payment should be checked on its invoice. An unfinished backup should be reviewed before preparing another.',
        'For a changed-session message, sign in to the intended account and reopen the task. For a newer-version conflict, preserve your text, load the latest record and compare deliberately.',
        cloud?'If the website remains unavailable, contact your operator with the screen name, approximate time and non-sensitive error text. Never include passwords, recovery keys or client records in a screenshot.':'If the local app cannot connect, ask the operator to check form-fire status, restart the service if needed, and verify the exact configured address. A different port may be a different workspace.',
      ],[
        'If owner tools are missing, confirm the account: ordinary sign-up and Google client sign-in do not grant owner access. A different URL cannot grant that role.',
        'If you want to open registration, check the active mode’s Allow visitors to create accounts switch. On the cloud site, also check that Business & policies has a published version. If repeated sign-in attempts are limited, wait for the displayed interval.',
        'If a control is busy, wait for its result before trying again. If storage is unavailable, save important drafts deliberately and avoid reloading an unfinished enquiry. No automatic save can replace checking the saved result.',
      ],[destination('App & connection','/app'),destination('Overview','/admin'),destination('Business & policies','/admin/operations')],['connections','request-updates','workspace-backups','business-policies']),
    ],
  };
}
