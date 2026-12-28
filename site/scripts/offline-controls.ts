import { shouldPromptUpdate } from './sw-update';

function awaitActivation(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve, reject) => {
    const changed = () => {
      if (worker.state !== 'activated' && worker.state !== 'redundant') return;
      worker.removeEventListener('statechange', changed);
      if (worker.state === 'activated') resolve();
      else reject(new Error('Offline installation failed'));
    };
    worker.addEventListener('statechange', changed);
    changed();
  });
}

function updatePrompt(registration: ServiceWorkerRegistration) {
  const prompt = document.querySelector<HTMLElement>('[data-update-prompt]');
  const button = prompt?.querySelector('button');
  if (!prompt || !button) return;
  const check = () => {
    if (!shouldPromptUpdate({ waiting: !!registration.waiting, hasController: !!navigator.serviceWorker.controller }))
      return;
    prompt.hidden = false;
    button.onclick = () => {
      if (!registration.waiting) return;
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          window.location.reload();
        },
        { once: true },
      );
      registration.waiting.postMessage('skip-waiting');
    };
  };
  check();
  registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', check));
  if (navigator.onLine) void registration.update().catch(() => undefined);
}

export async function offlineControls(): Promise<void> {
  const base = document.documentElement.dataset.base ?? '/';
  const scope = new URL(base, location.origin).href;
  const legacy = scope + 'sw.js';
  const script = legacy + '?offline=1';
  const prefix = 'valvia-offline:' + base + ':';
  const choice = 'valvia.offline.keep:' + base;
  const service = navigator.serviceWorker;
  const button = document.querySelector<HTMLButtonElement>('[data-offline-enable]');
  const remove = document.querySelector<HTMLButtonElement>('[data-offline-disable]');
  const status = document.querySelector<HTMLElement>('[data-offline-status]');
  async function current() {
    const r = await service.getRegistration(scope);
    if (r?.scope !== scope) return undefined;
    if ([r.active, r.installing, r.waiting].some((w) => w && w.scriptURL !== legacy && w.scriptURL !== script))
      throw new Error('Different application at this scope');
    return r;
  }

  // A tab may have opened offline. Resolve the registration again on reconnection
  // so a copy removed in this or another tab stays removed.
  window.addEventListener('online', () => {
    void current()
      .then((r) => r?.update())
      .catch(() => undefined);
  });
  const registration = await current();
  if (registration?.active) {
    updatePrompt(registration);
    if (registration.active.scriptURL === legacy) showLegacyChoice();
  }
  function showLegacyChoice() {
    const footer = document.querySelector('.site-footer .container');
    if (!footer) return;
    try {
      if (localStorage.getItem(choice) === 'yes') return;
    } catch {
      /* The notice still works for this page. */
    }
    const note = document.createElement('p');
    note.dataset.offlineLegacy = '';
    const manage = document.createElement('a');
    manage.href = scope + 'privacy/#offline';
    manage.textContent = 'Manage offline access';
    const keep = document.createElement('button');
    keep.type = 'button';
    keep.textContent = 'Keep offline copy';
    keep.onclick = () => {
      try {
        localStorage.setItem(choice, 'yes');
      } catch {
        /* Current document only. */
      }
      note.remove();
    };
    note.append(
      'A previous version of Valvia saved an offline copy. It still receives updates when you connect. ',
      keep,
      ' ',
      manage,
    );
    footer.prepend(note);
  }

  if (!button || !remove || !status) return;
  let pending = false;
  function show(installed: boolean, message: string) {
    if (!button || !remove || !status) return;
    pending = false;
    button.disabled = installed || !navigator.onLine;
    remove.disabled = !installed;
    status.textContent = message;
  }
  const busy = (message: string) => {
    pending = true;
    button.disabled = remove.disabled = true;
    status.textContent = message;
  };
  const display = async (r?: ServiceWorkerRegistration) => {
    if (r?.installing) {
      busy('Downloading the offline copy…');
      await awaitActivation(r.installing);
    }
    if (r?.active) show(true, 'Your offline copy is installed. Updates download when you’re online.');
    else if ((await caches.keys()).some((key) => key.startsWith(prefix))) {
      show(true, 'There are offline files on this device. Remove them before downloading a new copy.');
    } else show(false, navigator.onLine ? 'No offline copy is installed.' : 'Connect to download an offline copy.');
  };
  const failed = () => {
    show(false, 'The offline copy could not be installed. Check your connection and available space.');
    remove.disabled = false;
  };
  button.onclick = () => {
    busy('Downloading the offline copy…');
    void (async () => {
      const active = await current();
      const r = active ?? (await service.register(script, { scope, updateViaCache: 'none' }));
      const worker = r.installing ?? r.waiting ?? r.active;
      if (!worker) throw new Error('No worker');
      await awaitActivation(worker);
      await display(await current());
    })().catch(failed);
  };
  remove.onclick = () => {
    busy('Removing offline files…');
    void (async () => {
      const r = await current();
      if (r && !(await r.unregister()) && (await current())) throw new Error('Could not unregister offline worker');
      for (const key of await caches.keys()) {
        // Old releases used a shared version prefix. Match a valid version AND
        // this site's root entry before touching legacy Cache Storage.
        if (
          key.startsWith(prefix) ||
          (/^valvia-[0-9a-f]{12}$/.test(key) && (await caches.match(scope, { cacheName: key })))
        ) {
          await caches.delete(key);
        }
      }
      try {
        localStorage.removeItem(choice);
      } catch {
        /* Storage blocked */
      }
      document.querySelector('[data-offline-legacy]')?.remove();
      show(false, 'Offline copy removed. Online access is unchanged.');
    })().catch(() => {
      show(true, 'Offline files could not be removed. Retry or clear site data in your browser.');
    });
  };
  const refresh = () => {
    if (!pending) void current().then(display).catch(failed);
  };
  window.addEventListener('online', refresh);
  window.addEventListener('offline', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  await display(registration).catch(failed);
}
