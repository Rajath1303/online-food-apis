import { Router } from "express"
import { getNearbyRestaurants } from "../controller/restaurantController.js"
const router = Router()

router.get("/nearby", getNearbyRestaurants)

export default router