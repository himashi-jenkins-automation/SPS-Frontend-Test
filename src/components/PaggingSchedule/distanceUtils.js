export const haversineDistanceMeters = (pointA, pointB) => {
  if (!pointA || !pointB) return null;

  const lat1 = Number(pointA.lat);
  const lon1 = Number(pointA.lng);
  const lat2 = Number(pointB.lat);
  const lon2 = Number(pointB.lng);

  if ([lat1, lon1, lat2, lon2].some((value) => Number.isNaN(value))) {
    return null;
  }

  const toRadians = (value) => (value * Math.PI) / 180;
  const earthRadiusMeters = 6371000;
  const deltaLat = toRadians(lat2 - lat1);
  const deltaLon = toRadians(lon2 - lon1);
  const originLat = toRadians(lat1);
  const targetLat = toRadians(lat2);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(originLat) * Math.cos(targetLat) *
    Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
  const angularDistance = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusMeters * angularDistance;
};

export const formatDistanceMeters = (distanceMeters) => {
  if (distanceMeters == null || Number.isNaN(Number(distanceMeters))) {
    return "n/a";
  }

  const meters = Number(distanceMeters);
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }

  return `${meters.toFixed(1)} m`;
};