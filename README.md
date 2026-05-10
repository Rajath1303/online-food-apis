# Delivery APIs

## Setup and Installation

- Install the dependencies.
    ```bash
        npm install
    ```
- Create .env file and all the required environment variables for the application
    ```bash
        touch .env
    ```
    Add these variables
    ```
    MONGO_URI=
    PORT=
    ```
- Run the seed script using 
    ```bash 
    node seed.js <path_to_geojson> <MONGO_URI>
    ```
- Run the application
    ```bash
    npm run dev
    ```
