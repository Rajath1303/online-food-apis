import { Router } from "express"
import { getZonesLookup, getZonesOverlapping } from "../controller/zonesController.js"
const router = Router()

router.post("/lookup", getZonesLookup)
router.get("/overlapping", getZonesOverlapping)

export default router 