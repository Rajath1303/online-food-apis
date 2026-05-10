
import { Restaurant } from "../model/restaurant.js";

export async function getNearbyRestaurants(req, res) {
  const { lat, lng, radius_km } = req.query;

  const latF  = parseFloat(lat);
  const lngF  = parseFloat(lng);
  const radKm = parseFloat(radius_km);
  if (isNaN(latF) || latF < -90   || latF > 90)   return res.status(400).json({ error: "lat must be a number between -90 and 90" });
  if (isNaN(lngF) || lngF < -180  || lngF > 180)  return res.status(400).json({ error: "lng must be a number between -180 and 180" });
  if (isNaN(radKm) || radKm <= 0  || radKm > 50)  return res.status(400).json({ error: "radius_km must be a number between 0 and 50" });

  try {
    const results = await Restaurant.aggregate([
      {
        $geoNear: {
          near:          { type: "Point", coordinates: [lngF, latF] },
          distanceField: "distance_m",
          maxDistance:   radKm * 1000,
          spherical:     true,
          query:         {},
        },
      },
      {
        $project: {
          _id:         1,
          name:        1,
          cuisine:     1,
          address:     1,
          phone:       1,
          rating:      1,
          location:    1,
          distance_m:  1,
          distance_km: { $round: [{ $divide: ["$distance_m", 1000] }, 2] },
        },
      },
      { $sort: { distance_m: 1 } },
    ]);

    return res.status(200).json({
      total_count:       results.length,
      result: results,
    });
  } catch (err) {
    console.error("[getNearbyRestaurants]", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}