// One Google lookup per course per page view, for its results-card photo. Kept in memory only
// (Google doesn't allow storing Places content). Asks for photos alone, the cheapest field set
// that has them (Place Details Pro; adding rating would bump it to Enterprise).
import { loadGoogleMaps } from "@/lib/gmaps";

const cache = new Map<string, Promise<google.maps.places.Place>>();

export function getPlace(apiKey: string, placeId: string) {
  let p = cache.get(placeId);
  if (!p) {
    p = (async () => {
      const maps = await loadGoogleMaps(apiKey);
      const { Place } = (await maps.importLibrary("places")) as google.maps.PlacesLibrary;
      const place = new Place({ id: placeId });
      await place.fetchFields({ fields: ["photos"] });
      return place;
    })();
    p.catch(() => cache.delete(placeId));
    cache.set(placeId, p);
  }
  return p;
}
