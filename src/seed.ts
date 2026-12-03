import type {DatabaseSync} from 'node:sqlite';
import {installStarterContent} from './starter-content.ts';
import {installRecipeCatalogue} from './recipe-catalogue.ts';
import {installPresetRecipes} from './preset-recipes.ts';
import {installKitchenRecipes} from './kitchen-recipes.ts';
export function seedContent(db:DatabaseSync){
  installStarterContent(db);
  installRecipeCatalogue(db);
  installKitchenRecipes(db);
  installPresetRecipes(db);
  // Confirmed service categories; no fabricated prices or client/financial seed data.
  const services = [
    ['train','Online personal training','train','Build strength at your pace, with support that fits your life.','Online coaching · A programme built around you · Weekly check-ins'],
    ['eat','Chef-created meal plans','eat','Good food belongs in the plan. Let’s make room for meals you look forward to.','Food preferences first · Practical preparation · Shopping lists'],
    ['both','Training + good food','both','Bring training and food together with one supportive coach and chef.','Online coaching · Chef-created meal planning · Weekly check-ins'],
    ['chef','Private chef experiences','chef','Something worth gathering round. Tell me about your occasion.','A menu shaped around your event · Location and travel agreed by enquiry']
  ];
  for (const s of services) db.prepare('INSERT OR IGNORE INTO services(id,title,kind,description,inclusions) VALUES(?,?,?,?,?)').run(...s);
}
