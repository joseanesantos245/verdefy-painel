export async function siteFunnel(db, period, filters, campaigns) {
  if (filters.products === '') return { views: 0, checkouts: 0 };
  if (filters.products !== 'all') {
    return { views: null, checkouts: null, message: 'O rastreador registra por site e campanha. O recorte por produto está disponível a partir do Pix.' };
  }
  const allCampaigns = filters.account === 'all' && filters.business === 'all' && filters.campaign === 'all';
  try {
    const row = await db.prepare(`
      SELECT COUNT(*) FILTER (WHERE COALESCE(json_extract(e.tracking, '$._event_type'), 'PageView') = 'PageView') AS views,
             COUNT(*) FILTER (WHERE json_extract(e.tracking, '$._event_type') = 'InitiateCheckout') AS checkouts
        FROM tracking_events e
       WHERE e.at >= ? AND e.at < ?
         AND (? = 1 OR e.pixel_id IN (
           SELECT pixel_id FROM tracking_pixel_sources WHERE source IN (SELECT value FROM json_each(?))
         ))
         AND (? = 1 OR json_extract(e.tracking, '$.utm_id') IN (SELECT value FROM json_each(?)))
    `).bind(period.start, period.end, Number(filters.project === 'all'), JSON.stringify(filters.project.split(',')),
      Number(allCampaigns), JSON.stringify(campaigns.map(campaign => campaign.id))).first();
    return { views: row.views, checkouts: row.checkouts };
  } catch {
    return { views: null, checkouts: null, message: 'Os eventos do site estão temporariamente indisponíveis.' };
  }
}
