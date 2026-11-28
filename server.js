
const { execFile } = require("child_process");
const { promisify } = require("util");
const execFileAsync = promisify(execFile);

const express = require("express");
const http = require("http");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

dotenv.config();

const app = express();
const server = http.createServer(app);

// Socket.IO Configuration
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Frontend Static Files
app.use(express.static(path.join(__dirname, "../frontend")));

// MongoDB Schema
const waterSchema = new mongoose.Schema({
    station: String,
    wqi: Number,
    ph: Number,
    dissolvedOxygen: Number,
    bod: Number,
    turbidity: Number,
    timestamp: Date,
    status: String
});

// MongoDB Collection
const WaterReading = mongoose.model(
    "WaterReading",
    waterSchema,
    "water_readings"
);

// Home Route
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

// Server Status API
app.get("/api/status", (req, res) => {
    res.json({
        success: true,
        project: "Ganga River Water Quality Monitoring System",
        status: "Running",
        backend: "Node.js + Express.js",
        realtime: "Socket.IO Connected",
        database: mongoose.connection.readyState === 1
            ? "MongoDB Connected"
            : "MongoDB Disconnected",
        timestamp: new Date()
    });
});

// Water Quality API
app.get("/api/water-quality", (req, res) => {
    res.json({
        success: true,
        message: "Water Quality Data API",
        locations: [
            "Haridwar",
            "Rishikesh",
            "Kanpur",
            "Prayagraj",
            "Varanasi",
            "Patna"
        ]
    });
});

// Latest Saved Readings API
app.get("/api/readings", async (req, res) => {
    try {
        const readings = await WaterReading.find()
            .sort({ timestamp: -1 })
            .limit(50);

        res.json({
            success: true,
            total: readings.length,
            data: readings
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// WQI History API for Java AI Model
app.get("/api/wqi-history", async (req, res) => {
    try {
        const readings = await WaterReading.find()
            .sort({ timestamp: 1 })
            .limit(100);

        const values = readings
            .map(item => item.wqi)
            .filter(value => Number.isFinite(value));

        res.type("text/plain").send(values.join("\n"));

    } catch (error) {
        res.status(500).send("ERROR: " + error.message);
    }
});

// Java AI Prediction API
app.get("/api/ai-predictions", async (req, res) => {
    try {
        const javaFolder = path.join(__dirname, "../ai-model");

        const { stdout } = await execFileAsync(
            "java",
            ["WaterQualityPrediction"],
            {
                cwd: javaFolder,
                timeout: 20000,
                windowsHide: true
            }
        );

        const matches = [
            ...stdout.matchAll(
                /Future Prediction (\d+):\s*([\d.-]+)/g
            )
        ];

        const predictions = matches.map(match =>
            Number(match[2])
        );

        if (predictions.length !== 3) {
            throw new Error("Java model did not return 3 predictions");
        }

        res.json({
            success: true,
            model: "Java Linear Regression",
            predictions: predictions
        });

    } catch (error) {
        console.log("AI Prediction Error:", error.message);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Monitoring Stations
const monitoringStations = [
    "Haridwar",
    "Rishikesh",
    "Kanpur",
    "Prayagraj",
    "Varanasi",
    "Patna"
];

// Generate Water Quality Data
function generateWaterQualityData() {
    const station = monitoringStations[
        Math.floor(Math.random() * monitoringStations.length)
    ];

    return {
        station: station,
        wqi: Math.floor(Math.random() * 30) + 50,
        ph: Number((Math.random() * 1.5 + 6.5).toFixed(2)),
        dissolvedOxygen: Number((Math.random() * 3 + 5).toFixed(2)),
        bod: Number((Math.random() * 3 + 1).toFixed(2)),
        turbidity: Number((Math.random() * 10 + 2).toFixed(2)),
        timestamp: new Date(),
        status: "Demo Monitoring Data"
    };
}

// Socket.IO Connection
io.on("connection", (socket) => {
    console.log("User Connected:", socket.id);

    socket.on("disconnect", () => {
        console.log("User Disconnected:", socket.id);
    });
});

// Server Port
const PORT = process.env.PORT || 3000;

// Start Server After MongoDB Connection
async function startServer() {
    try {
        await mongoose.connect(
            process.env.MONGO_URI ||
            "mongodb://127.0.0.1:27017/GANGA_WATER_QUALITY"
        );

        console.log("Local MongoDB CONNECTED");

        server.listen(PORT, () => {
            console.log("----------------------------------------");
            console.log("GANGA WATER QUALITY SYSTEM");
            console.log("----------------------------------------");
            console.log(`Server Running: http://localhost:${PORT}`);
            console.log("Express Backend: Active");
            console.log("Socket.IO: Active");
            console.log("MongoDB: Connected");
            console.log("----------------------------------------");
        });

        // Save and Broadcast Every 3 Seconds
        setInterval(async () => {
            try {
                const waterData = generateWaterQualityData();

                const savedReading = await WaterReading.create(waterData);

                io.emit("waterQualityUpdate", savedReading);

                console.log("MongoDB Reading Saved:", savedReading.station);

            } catch (error) {
                console.log("Data Saving Error:", error.message);
            }
        }, 3000);

    } catch (error) {
        console.error("MongoDB Connection Error:", error.message);
    }
}

startServer();
