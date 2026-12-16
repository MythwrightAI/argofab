// The build team as a picture, for a question about it to show (`team diagram --out team.svg`, then `ask --show
// team.svg`): each member a box in its column (the lead, the workers, the reviewers, those the person brings), its name,
// its program and how many, and the workstreams it takes; who approves under them. One that does several things is in each. Plain SVG, fetching nothing. Pure.

import type { Member, Team } from './team.ts';
import { doing } from './team.ts';

const COLUMNS: { does: Member['does']; title: string }[] = [
  { does: 'lead', title: 'Lead' },
  { does: 'work', title: 'Workers' },
  { does: 'review', title: 'Review' },
  { does: 'discuss', title: 'Brought' },
];

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The team as an SVG picture, about 720 px wide. */
export function teamSvg(team: Team): string {
  const width = 720;
  const columnWidth = width / COLUMNS.length;
  const boxHeight = 64;
  const gap = 10;
  const top = 44;
  const rows = Math.max(1, ...COLUMNS.map((column) => team.members.filter((one) => doing(one).includes(column.does) && !(one.interviewer && column.does === 'discuss')).length));
  const height = top + rows * (boxHeight + gap) + 40;
  const parts: string[] = [];
  COLUMNS.forEach((column, at) => {
    const x = at * columnWidth + 8;
    parts.push(`<text x="${x}" y="24" class="head">${column.title}</text>`);
    team.members
      .filter((one) => doing(one).includes(column.does) && !(one.interviewer && column.does === 'discuss'))
      .forEach((member, row) => {
        const y = top + row * (boxHeight + gap);
        const program = member.brought ? 'brought by you' : member.interviewer && !member.program ? 'the agent you plan with' : `${member.program || 'program'}${member.count > 1 ? ` ×${member.count}` : ''}`;
        parts.push(`<rect x="${x}" y="${y}" width="${columnWidth - 16}" height="${boxHeight}" rx="2" class="box"/>`);
        parts.push(`<text x="${x + 10}" y="${y + 22}" class="name">${escape(member.interviewer ? 'Your agent' : member.name)}</text>`);
        parts.push(`<text x="${x + 10}" y="${y + 40}" class="small">${escape(program)}</text>`);
        if (member.workstreams.length) parts.push(`<text x="${x + 10}" y="${y + 56}" class="small dim">${escape(member.workstreams.join(', ').slice(0, 28))}</text>`);
      });
  });
  parts.push(`<text x="8" y="${height - 14}" class="small dim">${{ milestone: 'They review each card; you approve each milestone', card: 'You approve each card', another: 'The reviewers read each card; you approve each milestone' }[team.approves]}</text>`);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    '<style>text{font:13px system-ui,sans-serif;fill:#e3e4e8}.head{font-size:12px;fill:#a3a7b0;text-transform:uppercase;letter-spacing:.06em}.name{font-size:15px;font-weight:600}.small{font-size:12px}.dim{fill:#8b9099}.box{fill:#25272b;stroke:#3a3d43}</style>',
    `<rect width="${width}" height="${height}" fill="#1b1c1f"/>`,
    ...parts,
    '</svg>',
  ].join('\n');
}
