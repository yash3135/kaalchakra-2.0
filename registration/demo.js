(() => {
  const key = 'kaalchakra-registration-demo-v1';
  const get = id => document.getElementById(id);
  const signup = get('signup');
  const settings = get('settings');
  const statuses = ['Pending review', 'Approved', 'Declined'];
  const views = ['register', 'status', 'organizer'];
  const read = () => JSON.parse(localStorage.getItem(key)) ?? { open: true, cap: 120, teams: [] };
  const count = state => state.teams.reduce((total, team) =>
    total + (team.status === 'Declined' ? 0 : team.roster.length), 0);

  function save(state, notice) {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch {
      get(notice).textContent = 'Could not save. Check whether this browser allows local storage.';
      return false;
    }
  }

  function render() {
    const state = read();
    const used = count(state);
    get('signup-fields').disabled = !state.open || used >= state.cap;
    get('availability').textContent = state.open
      ? `${Math.max(0, state.cap - used)} demo places available`
      : 'Demo registration is closed.';
    settings.elements.open.value = String(state.open);
    settings.elements.cap.value = state.cap;
    get('summary').textContent = `${state.teams.length} teams · ${used} of ${state.cap} places reserved`;
    get('export').disabled = !state.teams.length;
    const list = get('teams');
    list.replaceChildren();
    if (!state.teams.length) list.textContent = 'Demo registrations will appear here.';
    for (const team of state.teams) {
      const card = document.createElement('article');
      const title = document.createElement('h3');
      const summary = document.createElement('p');
      const roster = document.createElement('p');
      const label = document.createElement('label');
      const select = document.createElement('select');
      title.textContent = team.name;
      summary.textContent = `${team.track} · ${team.reference} · ${team.email}`;
      roster.textContent = `Roster · ${team.roster.join(', ')}`;
      label.textContent = 'Registration status';
      select.setAttribute('aria-label', `Registration status for ${team.name}`);
      for (const status of statuses) select.add(new Option(status));
      select.value = team.status;
      select.addEventListener('change', () => {
        const current = read();
        const entry = current.teams.find(item => item.reference === team.reference);
        if (!entry) return;
        if (entry.status === 'Declined' && select.value !== 'Declined' &&
            count(current) + entry.roster.length > current.cap) {
          select.value = entry.status;
          get('organizer-note').textContent = 'Raise the participant cap or free up places before restoring this team.';
          return;
        }
        entry.status = select.value;
        if (save(current, 'organizer-note')) {
          render();
          get('organizer-note').textContent = `${entry.name} · ${entry.status}`;
          list.children[current.teams.indexOf(entry)].querySelector('select').focus();
        } else {
          select.value = team.status;
        }
      });
      label.append(select);
      card.append(title, summary, roster, label);
      list.append(card);
    }
  }

  function updateRoster() {
    const size = Number(signup.elements.size.value);
    for (const position of [2, 3]) {
      const input = signup.elements[`member${position}`];
      input.disabled = size < position;
      input.required = !input.disabled;
      input.parentElement.hidden = input.disabled;
    }
    get('fee').hidden = signup.elements.track.value !== 'Students';
  }

  signup.addEventListener('change', updateRoster);
  signup.addEventListener('submit', event => {
    event.preventDefault();
    const state = read();
    const fields = new FormData(signup);
    const value = field => String(fields.get(field) ?? '').trim();
    const size = Number(value('size'));
    const track = value('track');
    const name = value('team');
    const email = value('email').toLowerCase();
    const roster = ['captain', 'member2', 'member3'].slice(0, size).map(value);
    const notice = get('signup-note');
    if (!state.open || count(state) + size > state.cap) {
      notice.textContent = 'There are too few places for this team or registration has closed.';
      return;
    }
    if (!name || roster.some(member => !member)) {
      notice.textContent = 'Enter a team name and a name for every roster member.';
      return;
    }
    if (state.teams.some(team => team.name.toLowerCase() === name.toLowerCase() || team.email === email)) {
      notice.textContent = 'This team name or captain email already has a demo registration.';
      return;
    }
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const reference = 'KC-' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
    state.teams.push({ name, email, roster, track, reference, status: statuses[0] });
    if (!save(state, 'signup-note')) return;
    signup.reset();
    updateRoster();
    render();
    const lookup = get('lookup');
    lookup.elements.reference.value = reference;
    lookup.elements.email.value = email;
    notice.textContent = `Demo team registered. Reference ${reference} · Pending review.`;
  });

  get('lookup').addEventListener('submit', event => {
    event.preventDefault();
    const fields = event.currentTarget.elements;
    const reference = fields.reference.value.trim().toUpperCase();
    const email = fields.email.value.trim().toLowerCase();
    const team = read().teams.find(entry => entry.reference === reference && entry.email === email);
    get('lookup-note').textContent = team ? `${team.name} · ${team.status}` : 'No registration matches that reference and email.';
  });

  settings.addEventListener('submit', event => {
    event.preventDefault();
    const state = read();
    const cap = Number(settings.elements.cap.value);
    if (cap < count(state)) {
      get('organizer-note').textContent = 'The cap must cover the places already reserved.';
      return;
    }
    state.open = settings.elements.open.value === 'true';
    state.cap = cap;
    if (save(state, 'organizer-note')) {
      render();
      get('organizer-note').textContent = 'Settings saved.';
    }
  });

  get('export').addEventListener('click', () => {
    const rows = [['Reference', 'Team', 'Track', 'Status', 'Captain email', 'Captain', 'Member 2', 'Member 3']];
    for (const team of read().teams) {
      rows.push([team.reference, team.name, team.track, team.status, team.email, ...team.roster]);
      while (rows.at(-1).length < rows[0].length) rows.at(-1).push('');
    }
    const csv = rows.map(row => row.map(value => {
      const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
      return '"' + safe.replaceAll('"', '""') + '"';
    }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kaalchakra-demo-teams.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function navigate() {
    const hash = location.hash.slice(1);
    const active = views.includes(hash) ? hash : views[0];
    for (const view of views) {
      get(view).hidden = active !== view;
      const link = document.querySelector(`nav a[href="#${view}"]`);
      if (active === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    get('lookup-note').textContent = '';
    render();
  }

  window.addEventListener('hashchange', navigate);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) render();
  });
  updateRoster();
  navigate();
})();
