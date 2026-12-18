// The stand-in factory's background work (test/standin-factory.mjs, argofab-69), answering /api/work as the real program
// was seen to: how each project's work stands, with what is at work in sentences; turned down for a time, stopped (now,
// or safely: what is at work is let finish) and started again, each said as its event. `working` and `hold` are a check's:
// what a project has at work, and a stop by somebody else; from another process, `POST /standin/work`.

export function workRoutes({ state, emit, Refused }) {
  // Every press as it was sent, for a check to read.
  state.worked ??= [];
  const standing = {};
  const of = (project) => (standing[project] ??= { cut: [], stopped: null, quiet: null });
  const shown = (project) => {
    const { cut, stopped, quiet } = of(project);
    const stands = of(project).starting ? 'starting' : !stopped ? (quiet ? 'quiet' : 'on') : cut.length ? 'stopping' : 'stopped';
    return { project, state: stands, at_work: { cut, finishes: [] }, quiet, stopped: stopped && { ...stopped, stands: cut.length ? 'holding' : 'held' } };
  };
  const there = (project) => {
    if (!state.projects[project]) throw new Refused(404, `there is no project \`${project}\``, 'not_found');
    return project;
  };
  const hold = (project, how) => {
    if (how !== 'safe') of(project).cut = [];
    of(project).starting = false;
    of(project).stopped ??= { how, by: 'user:standin', since: Date.now() };
    emit('project.holding', { project, how });
    if (!of(project).cut.length) emit('project.held', { project, ended: [] });
  };
  const press = (project, body) => {
    const one = of(project);
    if (body.to === 'stopped') hold(project, body.how ?? 'terminate');
    else if (body.to === 'quiet') (one.quiet = { since: Date.now(), until: Date.now() + 600_000 }), emit('project.quiet', { project });
    else if (one.stopped) {
      // Started a moment later, as quiet as it was; asked for again meanwhile, nothing comes of it.
      one.stopped = null;
      one.starting = true;
      setTimeout(() => ((one.starting = false), emit('project.going_on', { project })), 100);
    } else if (!one.starting) {
      if (one.quiet) (one.quiet = null), emit('project.quiet_over', { project, pressed: true });
    }
    return shown(project);
  };
  const working = (project, cut) => {
    const ended = of(project).cut.length > cut.length;
    of(project).cut = cut;
    emit(ended ? 'agent.turn.finished' : 'agent.turn.started', { project });
    if (of(project).stopped && !cut.length) emit('project.held', { project, ended: [] });
  };
  return {
    route: (method, path, query, body) => {
      if (path === '/standin/work' && method === 'POST') return body.hold ? hold(there(body.project), 'terminate') : working(there(body.project), body.cut), {};
      if (path !== '/api/work') return undefined;
      if (method === 'GET') return query.get('project') ? shown(there(query.get('project'))) : { projects: Object.keys(state.projects).map(shown) };
      if (method !== 'POST') return undefined;
      if (!['stopped', 'quiet', 'on'].includes(body.to)) throw new Refused(400, 'say `to`: `stopped` to stop the work, `quiet` to turn it down while an application is in use, or `on` to have it go on as it was', 'invalid');
      state.worked.push(body);
      return body.all ? { not: [], projects: Object.keys(state.projects).map((one) => press(one, body)) } : press(there(body.project), body);
    },
    working,
    hold: (project) => hold(project, 'terminate'),
  };
}

/** The scope a press takes, each held by its name alone. */
export const workTakes = (body) => ({ stopped: ['projects:stop'], on: ['projects:start'], quiet: ['projects:quiet'] })[body.to] ?? [];
