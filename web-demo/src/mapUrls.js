// Google Maps URLs. Device coordinates are used only after the user chooses
// "Use my location" and grants browser permission.
export const DEFAULT_PLACE = "Mathura, Uttar Pradesh, India";

export function googleMapsUrls(location) {
  const place = location ? `${location.lat},${location.lng}` : DEFAULT_PLACE;
  const query = `gynecologist near ${place}`;
  const embedParams = new URLSearchParams({ q: query, z: "13", output: "embed" });
  const searchParams = new URLSearchParams({ api: "1", query });
  return {
    embed: `https://maps.google.com/maps?${embedParams}`,
    search: `https://www.google.com/maps/search/?${searchParams}`,
  };
}
