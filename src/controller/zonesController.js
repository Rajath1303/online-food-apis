import { DeliveryZone } from "../model/deliveryZone.js";
import * as turf from "@turf/turf";

export const getZonesLookup = async (req, res) => {
  const { body } = req;
  const geometry = body?.type === "Feature" ? body.geometry : body;

  if (geometry?.type !== "Point")
    return res.status(400).json({ error: 'body must be a GeoJSON Point or Feature<Point>' });

  const [lng, lat] = geometry.coordinates ?? [];

  if (typeof lng !== "number" || typeof lat !== "number")
    return res.status(400).json({ error: "coordinates must be [longitude, latitude]" });

  if (lat < -90  || lat > 90)   return res.status(400).json({ error: "latitude must be between -90 and 90" });
  if (lng < -180 || lng > 180)  return res.status(400).json({ error: "longitude must be between -180 and 180" });

  try {
    const zones = await DeliveryZone.find({
      boundary: {
        $geoIntersects: {
          $geometry: { type: "Point", coordinates: [lng, lat] },
        },
      },
    })
      .populate("restaurant_id", "name cuisine address phone rating location")
      .select("zone_name tier min_order_amt delivery_fee boundary");

    return res.status(200).json({
      total_count:  zones.length,
      result:  zones.map(z => ({
        zone_id:       z._id,
        zone_name:     z.zone_name,
        tier:          z.tier,
        min_order_amt: z.min_order_amt,
        delivery_fee:  z.delivery_fee,
        restaurant:    z.restaurant_id,
      })),
    });
  } catch (err) {
    console.error("[lookupZones]", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

export const getZonesOverlapping = async (req, res) => {
    try {
        const zones = await DeliveryZone.find()
          .populate("restaurant_id", "name cuisine")
          .select("zone_name tier boundary restaurant_id")
          .lean();
    
        const overlaps = [];
    
        for (let i = 0; i < zones.length; i++) {
          for (let j = i + 1; j < zones.length; j++) {
            const a = zones[i];
            const b = zones[j];
    
            if (a.restaurant_id._id.equals(b.restaurant_id._id)) continue;
    
            const polyA = turf.polygon(a.boundary.coordinates);
            const polyB = turf.polygon(b.boundary.coordinates);
    
            const intersection = turf.intersect(
              turf.featureCollection([polyA, polyB])
            );
            if (!intersection) continue;
    
            const areaKm2 = parseFloat(
              (turf.area(intersection) / 1000000).toFixed(4)
            );
    
            overlaps.push({
              zone_a: {
                id:         a._id,
                zone_name:  a.zone_name,
                tier:       a.tier,
                restaurant: a.restaurant_id,
              },
              zone_b: {
                id:         b._id,
                zone_name:  b.zone_name,
                tier:       b.tier,
                restaurant: b.restaurant_id,
              },
              overlap_area_km2:    areaKm2,
              overlap_geometry:    intersection.geometry,
            });
          }
        }
    
        overlaps.sort((a, b) => b.overlap_area_km2 - a.overlap_area_km2);
    
        return res.status(200).json({
          total_zones:    zones.length,
          conflict_count: overlaps.length,
          conflicts:      overlaps,
        });
      } catch (err) {
        console.error("[getOverlappingZones]", err);
        return res.status(500).json({ error: "Internal server error" });
      }
}
