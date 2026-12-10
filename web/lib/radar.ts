// Radar frames for the weather map: live radar now, then forecast radar hour by hour.
//
// Live: NWS NEXRAD composite reflectivity. Forecast: NOAA's HRRR model "simulated
// radar", which runs every hour and looks 18 hours ahead. Both are public-domain
// government data, served as map tiles by the Iowa Environmental Mesonet (Iowa State).
const TILES = "https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0";

export type RadarFrame = {
  label: string; // "Now", "3pm"
  time: string; // ISO time the frame shows
  kind: "live" | "forecast";
  tiles: string; // tile URL template with {z}/{x}/{y}
  rain?: number; // forecast % chance of rain at the course that hour
};

function hourLabel(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric" }).format(d).replace(" AM", "am").replace(" PM", "pm");
}

export async function radarFrames(timeZone: string, now = new Date()): Promise<RadarFrame[]> {
  const fiveMin = Math.floor(now.getTime() / 300000); // live tiles change every 5 minutes
  const frames: RadarFrame[] = [
    { label: "Now", time: now.toISOString(), kind: "live", tiles: `${TILES}/nexrad-n0q-900913/{z}/{x}/{y}.png?v=${fiveMin}` },
  ];
  try {
    const res = await fetch("https://mesonet.agron.iastate.edu/data/gis/images/4326/hrrr/refd_0000.json", { next: { revalidate: 600 } });
    const init = new Date((await res.json()).model_init_utc);
    if (isNaN(init.getTime())) return frames;
    const firstHour = Math.ceil(now.getTime() / 3600000) * 3600000;
    for (let t = firstHour; t <= init.getTime() + 18 * 3600000; t += 3600000) {
      const minute = Math.round((t - init.getTime()) / 60000);
      const d = new Date(t);
      frames.push({
        label: hourLabel(d, timeZone),
        time: d.toISOString(),
        kind: "forecast",
        tiles: `${TILES}/hrrr::REFD-F${String(minute).padStart(4, "0")}-0/{z}/{x}/{y}.png?run=${init.getTime() / 3600000}`,
      });
    }
  } catch {
    // Forecast radar unavailable: show live radar only.
  }
  return frames;
}
