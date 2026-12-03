const REMINDER_CACHE = 'airnest-reminder-v1';
const REMINDER_PATH = '/__airnest-reminder';
const REMINDER_TAG = 'airnest-daily-reminder';
const PERIODIC_SYNC_TAG = 'airnest-daily-reminder';

async function saveReminder(schedule) {
  const cache = await caches.open(REMINDER_CACHE);
  if (!schedule) {
    await cache.delete(REMINDER_PATH);
    const notifications = await self.registration.getNotifications();
    notifications
      .filter((notification) => notification.tag.startsWith(REMINDER_TAG))
      .forEach((notification) => notification.close());
    return;
  }
  await cache.put(REMINDER_PATH, new Response(JSON.stringify(schedule)));
}

async function getReminder() {
  const cache = await caches.open(REMINDER_CACHE);
  const response = await cache.match(REMINDER_PATH);
  return response ? response.json() : null;
}

function nextOccurrence(time) {
  const [hour, minute] = time.split(':').map(Number);
  const next = new Date();
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
  return next.getTime();
}

function reminderTagFor(timestamp) {
  const date = new Date(timestamp);
  const dateKey = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  return `${REMINDER_TAG}-${dateKey}`;
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'AIRNEST_SCHEDULE_REMINDER') {
    event.waitUntil(saveReminder(event.data.schedule));
  } else if (event.data?.type === 'AIRNEST_CANCEL_REMINDER') {
    event.waitUntil(saveReminder(null));
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag !== PERIODIC_SYNC_TAG) return;
  event.waitUntil(
    (async () => {
      const schedule = await getReminder();
      const targetEpochMs = schedule?.targetEpochMs ?? schedule?.nextAt;
      if (!schedule || targetEpochMs > Date.now()) return;

      await self.registration.showNotification(schedule.title, {
        body: schedule.body,
        icon: '/icons/icon-192.svg',
        tag: schedule.tag || reminderTagFor(targetEpochMs),
        renotify: false,
        silent: false,
        vibrate: [160, 80, 160],
        data: { url: '/' },
      });

      schedule.targetEpochMs = nextOccurrence(schedule.time);
      schedule.nextAt = schedule.targetEpochMs;
      schedule.tag = reminderTagFor(schedule.targetEpochMs);
      await saveReminder(schedule);
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if ('focus' in client) {
          await client.focus();
          return;
        }
      }
      await self.clients.openWindow('/');
    })(),
  );
});
