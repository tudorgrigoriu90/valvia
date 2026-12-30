// node examples/report.mjs > ../../../Valvia_Release_Rehearsal.html
import { rehearse } from './rehearsal.mjs';
import { readFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { fileURLToPath } from 'node:url';
const rows = rehearse();
const story = [
  [
    'A small spelling fix',
    'An engineer corrects the spelling of “Echocardiography” on the About page. The change qualifies for focused review. All baseline checks still apply.',
  ],
  [
    'The checks pass',
    'The required items have been reviewed. The release still waits for the owner to confirm the exact build.',
  ],
  [
    'The owner approves RC1',
    'This build would be eligible to proceed. Imagine that deployment has not started yet and a reviewer takes one more look at the Atlas.',
  ],
  [
    'A serious issue stops the release',
    'The reviewer spots an unrelated defect. The FAC shortcut can show the wrong frame. RC1 loses clearance immediately. Earlier test results stop counting and the release moves to full regression.',
  ],
  [
    'The fix reopens two items',
    'The engineer fixes the frame selector. Both the viewer and the Reference shortcut that depends on it need a fresh review. The About text is unchanged, so its approval carries over.',
  ],
  [
    'The issue is resolved',
    'The engineer documents the change. A different reviewer confirms both FAC frames in the popup and Atlas. The broader test plan stays in force.',
  ],
  [
    'RC2 awaits approval',
    'All 12 evidence requirements are now satisfied in the simulation. The owner’s earlier decision was for RC1 and cannot release RC2.',
  ],
  [
    'Only RC2 is cleared',
    'The owner confirms the corrected build. In the proposed workflow the publisher would recheck the package, approvals and rollback version before going live. This rehearsal ends here.',
  ],
];
const ids = ['about.spelling', 'atlas.frame-selector', 'reference.fac.link'];
const labels = ['About page spelling', 'Atlas frame selector', 'FAC reference shortcut'];
const states = rows.map((r, i) => {
  const mode = r.lane === 'full' ? 'Full regression' : 'Focused review';
  let flag = 'Owner decision';
  if (r.outstanding) flag = 'In review';
  if (r.blockers.includes('frames')) flag = 'Stopped';
  if (r.eligible) flag = 'Cleared';
  let flagClass = flag === 'Stopped' ? 'stop' : '';
  if (r.eligible) flagClass = 'go';
  return (
    '<section class="frame" aria-label="Step ' +
    (i + 1) +
    '">' +
    '<div class="topline"><span>STEP ' +
    (i + 1) +
    ' / 8 &nbsp; · &nbsp; ' +
    r.candidate.toUpperCase() +
    '</span><span class="flag ' +
    flagClass +
    '">' +
    flag +
    '</span></div>' +
    '<h2>' +
    story[i][0] +
    '</h2><p class="story">' +
    story[i][1] +
    '</p>' +
    '<div class="stats"><div><span>Review route</span><strong>' +
    mode +
    '</strong></div><div><span>Checks remaining</span><strong>' +
    r.outstanding +
    ' of ' +
    (r.lane === 'full' ? 12 : 5) +
    '</strong></div></div>' +
    '<h3>Item decisions</h3><ul>' +
    ids
      .map((k, j) => {
        const yes = r.approvals.includes(k);
        let status = i === 4 ? 'Reopened' : 'Pending';
        if (yes) status = i >= 4 && !j ? 'Retained' : 'Approved';
        return '<li><span>' + labels[j] + '</span><b class="' + (yes ? 'yes' : 'pending') + '">' + status + '</b></li>';
      })
      .join('') +
    '</ul></section>'
  );
});
const generated = readFileSync(new URL('./report-template.html', import.meta.url), 'utf8').replace(
  '<!--STEPS-->',
  states.join(''),
);
const reportPath = fileURLToPath(new URL('../Valvia_Release_Rehearsal.html', import.meta.url));
process.stdout.write(await format(generated, { ...(await resolveConfig(reportPath)), parser: 'html' }));
