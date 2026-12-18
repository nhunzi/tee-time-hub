// Pick which Google photos to show. Google's own order often leads with a
// visitor's snapshot (sky, a rainbow, the parking lot). Photos the course
// posted itself are credited to the course's own name and are usually its best
// golf shots, so those go first; everything else keeps Google's order.
const simple = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function byCourse(photo: google.maps.places.Photo, placeName: string): boolean {
  const author = simple(photo.authorAttributions[0]?.displayName ?? "");
  const place = simple(placeName);
  if (author.length < 5 || place.length < 5) return false;
  return author === place || author.includes(place) || place.includes(author);
}

export function bestPhotos(place: google.maps.places.Place): google.maps.places.Photo[] {
  const photos = place.photos ?? [];
  const name = place.displayName ?? "";
  return [...photos.filter((p) => byCourse(p, name)), ...photos.filter((p) => !byCourse(p, name))];
}
