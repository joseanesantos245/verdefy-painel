export function dashboardScope(params, now = Date.now()) {
  const query = new URLSearchParams(params);
  query.delete('fresh');
  query.sort();
  const day = query.get('preset') === 'custom' ? '' : new Date(now - 3 * 3600000).toISOString().slice(0, 10);
  return day + ':' + query.toString();
}

export function temporaryRefreshFailure(status) {
  return status === undefined || status === 429 || status >= 500;
}

export function previousSummary(previous, message, period = previous?.period, latestFunnel) {
  if (previous?.phase !== 'summary' || !previous.meta.available ||
      previous.period.since !== period?.since || previous.period.until !== period?.until) return null;

  return {
    ...previous,
    ...(latestFunnel ? {funnel:{...latestFunnel,clicks:previous.funnel?.clicks??previous.stats.clicks}} : {}),
    meta: { ...previous.meta, refreshPending: true, refreshMessage: message },
  };
}
