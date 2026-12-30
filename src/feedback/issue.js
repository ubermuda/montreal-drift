// Shared by the player preview and the Pages Function. Bump this when the
// public disclosure changes. Already queued issues retain their reviewed text.
export const CONSENT_VERSION = 1;

export function issueTitle(report) {
  // Turn untrusted title punctuation into spaces to suppress mentions, links,
  // references and markup, while keeping names in any writing system.
  const title = report.title.replace(/[^\p{L}\p{M}\p{N} ’'–-]+/gu,' ').replace(/\s+/g,' ').trim();
  return (report.type === 'bug' ? 'Bug' : 'Modelling request') + (title ? ' · ' + title : '');
}

export function issueSections({type,page,details,location,siteId,position}) {
  const sections = [];
  if (type === 'bug') sections.push(['Source',page === 'city' ? 'Driving' :
    page === 'gallery' ? 'Gallery (basic report)' : 'Compendium (basic report)']);
  sections.push(['Details',details.trim()]);
  if (location?.trim()) sections.push(['Location',location.trim()]);
  if (siteId?.trim()) sections.push(['Compendium ID',siteId.trim()]);
  if (position) sections.push(['Game coordinates',
    'x ' + position.x + ', z ' + position.z + ', heading ' + position.heading + ' rad']);
  return sections;
}

// Indent every line, including after lone CR. User text stays literal in a
// GitHub Markdown code block even if it includes backticks or HTML.
const literal = text => text.replace(/\r\n?/g,'\n').replace(/^/gm,'    ');

export async function imageDigest(buffer) {
  const digest = await crypto.subtle.digest('SHA-256',buffer);
  return Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('');
}

export function driveLink({position}) {
  if (!position) return null;
  const {x,z,heading} = position;
  return 'https://montreal-drift.pages.dev/?' + new URLSearchParams({x,z,heading});
}

export function archiveImage(hash) {
  return 'https://raw.githubusercontent.com/ubermuda/montreal-drift/feedback-images/'+hash+'.jpg';
}

export function instantImage(id,hash) {
  return 'https://montreal-drift.pages.dev/api/feedback/image/'+id+'/'+hash+'.jpg';
}

export async function issuePreview(report) {
  const parts = issueSections(report).map(([label,text]) => '### ' + label + '\n\n' + literal(text));
  if (report.position) parts.push('[Drive there]('+driveLink(report)+')');
  if (report.type === 'bug' && report.page === 'city') {
    const jpeg = Uint8Array.from(atob(report.screenshot.split(',')[1]),c => c.charCodeAt(0));
    const hash = await imageDigest(jpeg);
    const href = report.githubLogin ? instantImage(report.id,hash) : archiveImage(hash);
    parts.push('### Game screenshot\n\n![Game screenshot]('+href+')');
    parts.push('<details><summary>Driving trace</summary>\n\n'+literal(JSON.stringify(report.trace))+'\n\n</details>');
  }
  parts.push('<!-- mtl-feedback: '+report.id+' -->');
  return {title:issueTitle(report),body:parts.join('\n\n')};
}
