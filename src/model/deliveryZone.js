import mongoose from "mongoose"

const { Schema, model } = mongoose

const deliveryZoneSchema = new Schema(
    {
      zone_name:     { type: String, required: true, trim: true },
      restaurant_id: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
      tier:          { type: String, enum: ["express", "standard", "extended"] },
      min_order_amt: { type: Number },
      delivery_fee:  { type: Number },
      boundary: {
        type: {
          type:        String,
          enum:        ["Polygon"],
          required:    true,
          default:     "Polygon",
        },
        coordinates: {
          type:     [[[Number]]],
          required: true,
        },
      },
    },
    { timestamps: true }
);

deliveryZoneSchema.index({ boundary: "2dsphere" });
deliveryZoneSchema.index({ restaurant_id: 1 });

export const DeliveryZone = model("DeliveryZone", deliveryZoneSchema);