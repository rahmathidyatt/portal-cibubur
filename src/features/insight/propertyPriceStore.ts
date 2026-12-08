import { getSupabaseConfig, supabaseFetch } from '../../services/supabaseClient';
import { BUNDLED_POINTS, BUNDLED_RELEASES, type HouseType, type IndexPoint, type Release } from './propertyPriceData';

/** Data BI terbaru: gabungan data bawaan + tabel Supabase (diisi pembaruan mingguan). Baris Supabase menang. */
export async function loadPropertyPrices(): Promise<{ points: IndexPoint[]; releases: Release[] }> {
  const config = getSupabaseConfig();
  if (!config) return { points: BUNDLED_POINTS, releases: BUNDLED_RELEASES };
  try {
    const [pRes, rRes] = await Promise.all([
      supabaseFetch(config, 'rest/v1/property_price_index?select=period,region,house_type,value&limit=5000'),
      supabaseFetch(config, 'rest/v1/property_price_releases?select=period,title,released_on,ihpr_yoy,sales_yoy,kpr_share,source_url')
    ]);
    const rows = (await pRes.json()) as { period: string; region: string; house_type: HouseType; value: number }[];
    const rels = (await rRes.json()) as {
      period: string;
      title: string;
      released_on: string;
      ihpr_yoy: number;
      sales_yoy: number | null;
      kpr_share: number | null;
      source_url: string;
    }[];
    const points = new Map(BUNDLED_POINTS.map((p) => [`${p.period}|${p.region}|${p.houseType}`, p]));
    for (const r of rows) points.set(`${r.period}|${r.region}|${r.house_type}`, { period: r.period, region: r.region, houseType: r.house_type, value: Number(r.value) });
    const releases = new Map(BUNDLED_RELEASES.map((r) => [r.period, r]));
    for (const r of rels)
      releases.set(r.period, {
        period: r.period,
        title: r.title,
        releasedOn: r.released_on,
        ihprYoy: Number(r.ihpr_yoy),
        salesYoy: r.sales_yoy === null ? null : Number(r.sales_yoy),
        kprShare: r.kpr_share === null ? null : Number(r.kpr_share),
        sourceUrl: r.source_url
      });
    return { points: [...points.values()], releases: [...releases.values()].sort((a, b) => b.period.localeCompare(a.period)) };
  } catch {
    return { points: BUNDLED_POINTS, releases: BUNDLED_RELEASES };
  }
}
