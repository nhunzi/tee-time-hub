// One Google lookup per course per page: the photo and the rating on a
// results card share it. Kept in memory only for this page view (Google
// doesn't allow storing Places content).
import { loadGoogleMaps } from "@/lib/gmaps";

const cache = new Map<string, Promise<google.maps.places.Place>>();

export function getPlace(apiKey: string, placeId: string, withPhotos: boolean) {
  const k = `${placeId}|${withPhotos}`;
  let p = cache.get(k);
  if (!p) {
    p = (async () => {
      const maps = await loadGoogleMaps(apiKey);
      const { Place } = (await maps.importLibrary("places")) as google.maps.PlacesLibrary;
      const place = new Place({ id: placeId });
      await place.fetchFields({ fields: withPhotos ? ["photos", "rating", "userRatingCount"] : ["rating", "userRatingCount"] });
      return place;
    })();
    p.catch(() => cache.delete(k));
    cache.set(k, p);
  }
  return p;
}
