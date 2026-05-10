import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { Restaurant } from "./src/model/restaurant.js";
import { DeliveryZone } from "./src/model/deliveryZone.js";
const [,, geojsonArg, uriArg] = process.argv;

if (!geojsonArg) {
  console.error("Usage: node seed.js <file.geojson> [mongodb-uri]");
  process.exit(1);
}

const GEOJSON_PATH = path.resolve(geojsonArg);
const MONGO_URI    = uriArg ?? "mongodb://localhost:27017/geofood";

const VALID_COLLECTIONS = ["restaurants", "delivery_zones"];
const VALID_TIERS       = ["express", "standard", "extended"];

function validatePoint(geometry, name) {
  if (geometry?.type !== "Point")
    throw new Error(`Restaurant "${name}" geometry must be Point, got "${geometry?.type}"`);
  if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2)
    throw new Error(`Restaurant "${name}" has invalid coordinates`);
}

function validatePolygon(geometry, name) {
  if (geometry?.type !== "Polygon")
    throw new Error(`Zone "${name}" geometry must be Polygon, got "${geometry?.type}"`);
  const ring = geometry.coordinates?.[0];
  if (!ring || ring.length < 4)
    throw new Error(`Zone "${name}" polygon ring must have at least 4 positions`);
  const first = ring[0];
  const last  = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1])
    throw new Error(`Zone "${name}" polygon ring is not closed (first !== last coordinate)`);
}

function parseGeoJSON(filePath) {
  if (!fs.existsSync(filePath))
    throw new Error(`File not found: ${filePath}`);

  const raw = fs.readFileSync(filePath, "utf-8");
  let geojson;
  try {
    geojson = JSON.parse(raw);
  } catch {
    throw new Error("Invalid JSON in GeoJSON file");
  }

  if (geojson.type !== "FeatureCollection" || !Array.isArray(geojson.features))
    throw new Error('GeoJSON must be a FeatureCollection with a "features" array');

  const restaurantFeatures   = [];
  const deliveryZoneFeatures = [];
  const errors = [];

  geojson.features.forEach((f, i) => {
    const label = `Feature[${i}]`;
    const props = f.properties ?? {};
    const col   = props.collection;

    if (!VALID_COLLECTIONS.includes(col)) {
      errors.push(`${label}: properties.collection must be one of [${VALID_COLLECTIONS.join(", ")}], got "${col}"`);
      return;
    }

    try {
      if (col === "restaurants") {
        if (!props.name)    throw new Error("missing properties.name");
        if (!props.cuisine) throw new Error("missing properties.cuisine");
        validatePoint(f.geometry, props.name);
        restaurantFeatures.push(f);
      } else {
        if (!props.zone_name)       throw new Error("missing properties.zone_name");
        if (!props.restaurant_name) throw new Error("missing properties.restaurant_name");
        if (props.tier && !VALID_TIERS.includes(props.tier))
          throw new Error(`invalid tier "${props.tier}", must be one of [${VALID_TIERS.join(", ")}]`);
        validatePolygon(f.geometry, props.zone_name);
        deliveryZoneFeatures.push(f);
      }
    } catch (err) {
      errors.push(`${label} (${col}): ${err.message}`);
    }
  });

  if (errors.length) {
    console.error("\nValidation errors:\n" + errors.map(e => `  • ${e}`).join("\n"));
    process.exit(1);
  }

  return { restaurantFeatures, deliveryZoneFeatures };
}

async function seed() {
  console.log(`Reading ${GEOJSON_PATH}`);
  const { restaurantFeatures, deliveryZoneFeatures } = parseGeoJSON(GEOJSON_PATH);
  console.log(`Found ${restaurantFeatures.length} restaurants, ${deliveryZoneFeatures.length} delivery zones`);

  await mongoose.connect(MONGO_URI);
  console.log(`Connected to ${MONGO_URI}\n`);

  await Restaurant.deleteMany({});
  await DeliveryZone.deleteMany({});
  console.log("Cleared existing data");

  const restaurantDocs = restaurantFeatures.map(f => ({
    name:     f.properties.name,
    cuisine:  f.properties.cuisine,
    address:  f.properties.address,
    phone:    f.properties.phone,
    rating:   f.properties.rating,
    location: { type: "Point", coordinates: f.geometry.coordinates },
  }));

  const inserted = await Restaurant.insertMany(restaurantDocs);
  console.log(`Inserted ${inserted.length} restaurants`);

  const nameToId = Object.fromEntries(inserted.map(r => [r.name, r._id]));

  const unmatchedZones = [];
  const zoneDocs = deliveryZoneFeatures.flatMap(f => {
    const p  = f.properties;
    const id = nameToId[p.restaurant_name];
    if (!id) {
      unmatchedZones.push(`"${p.zone_name}" references unknown restaurant "${p.restaurant_name}"`);
      return [];
    }
    return [{
      zone_name:     p.zone_name,
      restaurant_id: id,
      tier:          p.tier,
      min_order_amt: p.min_order_amt,
      delivery_fee:  p.delivery_fee,
      boundary: { type: "Polygon", coordinates: f.geometry.coordinates },
    }];
  });

  if (unmatchedZones.length) {
    console.warn("\nSkipped zones (restaurant not found):");
    unmatchedZones.forEach(m => console.warn(`   • ${m}`));
  }

  await DeliveryZone.insertMany(zoneDocs);
  console.log(`Inserted ${zoneDocs.length} delivery zones`);

  console.log("\n── Summary ─────────────────────────────────");
  console.log(`   Restaurants:    ${inserted.length}`);
  console.log(`   Delivery zones: ${zoneDocs.length}`);
  console.log(`   Skipped zones:  ${unmatchedZones.length}`);
  console.log(`   Database:       ${MONGO_URI}`);
  console.log("────────────────────────────────────────────\n");

  await mongoose.disconnect();
  console.log("Done.");
}

seed().catch(err => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});