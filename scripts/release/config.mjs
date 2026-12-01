import {isIP} from 'node:net';
export function validateAndroidConfig(config){
 const issues=[];let url;
 try{url=new URL(config.publicOrigin);}catch{}
 const host=url?.hostname;
 if(!url||url.protocol!=='https:'||url.origin!==config.publicOrigin||url.port||url.username||url.password||!host?.includes('.')||isIP(host)||host.startsWith('[')||/(^|\.)(localhost|local|internal|test|invalid|example)$/.test(host)||/(^|\.)example\.(com|net|org)$/.test(host))issues.push('Set publicOrigin to your owned public HTTPS origin, without a path, port or trailing slash. Local/test/example addresses cannot ship.');
 if(typeof config.packageId!=='string'||!/^([a-z][a-z0-9_]*\.){2,}[a-z][a-z0-9_]*$/.test(config.packageId)||/^(com\.example|org\.example|test\.)/.test(config.packageId))issues.push('Choose and confirm your permanent Android packageId (reverse-domain form).');
 if(!Number.isSafeInteger(config.versionCode)||config.versionCode<1||config.versionCode>2100000000)issues.push('versionCode must be a positive integer, increasing for each Play upload.');
 if(config.targetSdk!==36)issues.push('This prepared Android project targets API 36. Recheck current Play requirements before changing it.');
 if(!Array.isArray(config.signingCertificateSha256)||config.signingCertificateSha256.length===0||config.signingCertificateSha256.some(x=>typeof x!=='string'||!/^([A-Fa-f0-9]{2}:){31}[A-Fa-f0-9]{2}$/.test(x)))issues.push('Add the SHA-256 app-signing certificate fingerprint from Play Console (not a private key).');
 return issues;
}
export const reviewLabels={
 businessAndPrivacy:'Business identity, support contact and approved public privacy policy',
 accountDeletionAndRetention:'Working in-app/browser deletion and disclosed backup retention',
 recoveryAndAdminSecurity:'Connected recovery, verified ownership changes and production admin security',
 healthContent:'Alex’s review of exercise technique, nutrition and health wording',
 billingModel:'Confirmed billing model for digital coaching versus physical/private-chef services',
 storeListingAndDataSafety:'Truthful listing, screenshots, Data safety and Health apps declarations',
 realDeviceAndAccessibility:'Real Android device, TalkBack, keyboard, text scaling and interrupted-network testing',
 playConsoleTesting:'Play account verification, reviewer access and applicable testing requirements'
};
