import express from "express"
import {connect} from "mongoose"
import dotenv from "dotenv"
import restaurantRoutes from "./src/routes/restaurantRoutes.js"
import zoneRoutes from "./src/routes/zonesRoutes.js"

dotenv.config()

const app = express()
app.use(express.json())

app.use("/restaurants", restaurantRoutes)
app.use("/zones", zoneRoutes)

connect(process.env.MONGO_URI).then(
    app.listen(
        process.env.PORT,()=>console.log(`server running on port ${process.env.PORT}`)
    )
).catch(
    error=>{console.log(error)}
)