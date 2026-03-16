// DataGolf API client - server-side only

const BASE_URL = 'https://feeds.datagolf.com';
const API_KEY = process.env.DATAGOLF_API_KEY || '';

interface DGRequestOptions {
  endpoint: string;
  params?: Record<string, string>;
}

async function dgFetch<T>({ endpoint, params = {} }: DGRequestOptions): Promise<T> {
  const url = new URL(`${BASE_URL}${endpoint}`);
  url.searchParams.set('key', API_KEY);
  url.searchParams.set('file_format', 'json');
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`DataGolf API error ${res.status}: ${text}`);
  }
  return res.json();
}

export async function getEventList(tour = 'pga') {
  return dgFetch<{ event_id: string; event_name: string; calendar_year: number; course: string; date: string }[]>({
    endpoint: '/historical-raw-data/event-list',
    params: { tour },
  });
}

export async function getRoundData(eventId: string, year: string, tour = 'pga') {
  return dgFetch<unknown[]>({
    endpoint: '/historical-raw-data/rounds',
    params: { tour, event_id: eventId, year },
  });
}

export async function getHistoricalDFSData(eventId: string, year: string, tour = 'pga') {
  return dgFetch<unknown[]>({
    endpoint: '/historical-dfs-data/points',
    params: { tour, event_id: eventId, year, site: 'draftkings', market: 'showdown' },
  });
}

export async function getPreTournamentArchive(eventId: string, year: string) {
  return dgFetch<unknown>({
    endpoint: '/preds/pre-tournament-archive',
    params: { event_id: eventId, year },
  });
}

export async function getSchedule(tour = 'pga', season = '2025') {
  return dgFetch<unknown>({
    endpoint: '/get-schedule',
    params: { tour, season },
  });
}

export async function getFantasyProjections(tour = 'pga', site = 'draftkings', slate = 'showdown') {
  return dgFetch<unknown>({
    endpoint: '/preds/fantasy-projection-defaults',
    params: { tour, site, slate },
  });
}

export async function getLiveTournamentStats(round = '3', stats = 'sg_putt,sg_arg,sg_app,sg_ott,sg_t2g,sg_bs,sg_total') {
  return dgFetch<unknown>({
    endpoint: '/preds/live-tournament-stats',
    params: { stats, round },
  });
}

export async function getPreTournamentPredictions(tour = 'pga') {
  return dgFetch<unknown>({
    endpoint: '/preds/pre-tournament',
    params: { tour },
  });
}

export async function getPlayerDecompositions(tour = 'pga') {
  return dgFetch<unknown>({
    endpoint: '/preds/player-decompositions',
    params: { tour },
  });
}

export async function getSkillRatings(display = 'value') {
  return dgFetch<unknown>({
    endpoint: '/preds/skill-ratings',
    params: { display },
  });
}

export async function getFieldUpdates(tour = 'pga') {
  return dgFetch<unknown>({
    endpoint: '/field-updates',
    params: { tour },
  });
}

export async function getHistoricalEventData(eventId: string, year: string, tour = 'pga') {
  return dgFetch<unknown>({
    endpoint: '/historical-event-data/events',
    params: { tour, event_id: eventId, year },
  });
}
