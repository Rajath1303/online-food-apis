import mongoose from "mongoose"

const { Schema, model } = mongoose

const restaurantSchema = new Schema(
    {
        name:    { type: String, required: true, trim: true },
        cuisine: { type: String, required: true, trim: true },
        address: { type: String },
        phone:   { type: String },
        rating:  { type: Number, min: 1.0, max: 5.0 },
        location: {
        type: {
            type:        String,
            enum:        ["Point"],
            required:    true,
            default:     "Point",
        },
        coordinates: {
            type:     [Number], 
            required: true,
        },
        },
    },
    { timestamps: true }
);

restaurantSchema.index({ location: "2dsphere" });
export const Restaurant   = model("Restaurant",   restaurantSchema);