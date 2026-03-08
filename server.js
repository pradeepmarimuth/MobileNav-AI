const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('.'));

// In-memory storage for sensor data
let sensorDataBuffer = [];
const MAX_BUFFER_SIZE = 1000;

// API Routes

// Process sensor data
app.post('/api/sensors/process', (req, res) => {
    const { timestamp, accelerometer, gyroscope, gps } = req.body;
    
    // Store sensor data
    const dataPoint = {
        timestamp,
        accelerometer,
        gyroscope,
        gps,
        processed: Date.now()
    };
    
    sensorDataBuffer.push(dataPoint);
    if (sensorDataBuffer.length > MAX_BUFFER_SIZE) {
        sensorDataBuffer.shift();
    }
    
    // Process navigation logic
    const navigationResult = processNavigationLogic(dataPoint);
    
    res.json({
        status: 'success',
        navigation: navigationResult,
        confidence: calculateConfidence(dataPoint)
    });
});

// IMU sensor data endpoint
app.post('/api/sensors/imu', (req, res) => {
    const { accelerometer, gyroscope, magnetometer } = req.body;
    
    // Process IMU data for orientation and motion
    const orientation = calculateOrientation(accelerometer, gyroscope, magnetometer);
    const motion = detectMotionPattern(accelerometer, gyroscope);
    
    res.json({
        orientation,
        motion,
        timestamp: Date.now()
    });
});

// Camera frame processing
app.post('/api/sensors/camera', (req, res) => {
    const { imageData, timestamp } = req.body;
    
    // Simulate computer vision processing
    const detections = simulateObjectDetection();
    const roadAnalysis = analyzeRoadConditions();
    
    res.json({
        detections,
        roadAnalysis,
        processingTime: Date.now() - timestamp
    });
});

// Get navigation status
app.get('/api/navigation/status', (req, res) => {
    const latestData = sensorDataBuffer[sensorDataBuffer.length - 1];
    
    if (!latestData) {
        return res.json({
            status: 'no_data',
            message: 'No sensor data available'
        });
    }
    
    const navigationStatus = {
        position: latestData.gps,
        orientation: calculateOrientation(latestData.accelerometer, latestData.gyroscope),
        speed: estimateSpeed(latestData.accelerometer),
        confidence: calculateConfidence(latestData),
        recommendations: generateRecommendations(latestData)
    };
    
    res.json(navigationStatus);
});

// Dataset management
app.get('/api/datasets/list', (req, res) => {
    const datasets = [
        {
            id: 'kitti',
            name: 'KITTI Dataset',
            description: 'Stereo vision, optical flow, visual odometry, 3D object detection',
            size: '15GB',
            type: 'computer_vision'
        },
        {
            id: 'euroc',
            name: 'EuRoC MAV Dataset',
            description: 'Visual-inertial datasets for micro aerial vehicles',
            size: '8.5GB',
            type: 'imu_navigation'
        },
        {
            id: 'cityscapes',
            name: 'Cityscapes',
            description: 'Urban street scenes for semantic segmentation',
            size: '11GB',
            type: 'computer_vision'
        }
    ];
    
    res.json(datasets);
});

// Helper functions
function processNavigationLogic(dataPoint) {
    const { accelerometer, gyroscope, gps } = dataPoint;
    
    const motionState = detectMotionState(accelerometer);
    const heading = calculateHeading(gyroscope);
    const positionAccuracy = gps.accuracy || 0;
    
    return {
        motionState,
        heading,
        positionAccuracy,
        safetyScore: calculateSafetyScore(dataPoint)
    };
}

function calculateOrientation(accelerometer, gyroscope, magnetometer = null) {
    const pitch = Math.atan2(accelerometer.y, Math.sqrt(accelerometer.x * accelerometer.x + accelerometer.z * accelerometer.z));
    const roll = Math.atan2(-accelerometer.x, accelerometer.z);
    
    return {
        pitch: pitch * 180 / Math.PI,
        roll: roll * 180 / Math.PI,
        yaw: gyroscope.z * 180 / Math.PI
    };
}

function detectMotionPattern(accelerometer, gyroscope) {
    const totalAccel = Math.sqrt(
        accelerometer.x * accelerometer.x + 
        accelerometer.y * accelerometer.y + 
        accelerometer.z * accelerometer.z
    );
    
    const totalGyro = Math.sqrt(
        gyroscope.x * gyroscope.x + 
        gyroscope.y * gyroscope.y + 
        gyroscope.z * gyroscope.z
    );
    
    if (totalAccel < 9.5 && totalGyro < 0.1) return 'stationary';
    if (totalAccel > 12 || totalGyro > 1.0) return 'aggressive';
    return 'normal';
}

function simulateObjectDetection() {
    return [
        { type: 'vehicle', confidence: 0.85, bbox: [50, 50, 80, 60] },
        { type: 'pedestrian', confidence: 0.72, bbox: [200, 100, 40, 80] },
        { type: 'traffic_sign', confidence: 0.91, bbox: [10, 150, 100, 30] }
    ];
}

function analyzeRoadConditions() {
    return {
        roadType: 'urban',
        weather: 'clear',
        lighting: 'daylight',
        trafficDensity: 'moderate'
    };
}

function detectMotionState(accelerometer) {
    const magnitude = Math.sqrt(
        accelerometer.x * accelerometer.x + 
        accelerometer.y * accelerometer.y + 
        accelerometer.z * accelerometer.z
    );
    
    if (magnitude < 9.5) return 'stationary';
    if (magnitude > 12) return 'accelerating';
    return 'moving';
}

function calculateHeading(gyroscope) {
    return Math.atan2(gyroscope.y, gyroscope.x) * 180 / Math.PI;
}

function estimateSpeed(accelerometer) {
    const horizontalAccel = Math.sqrt(accelerometer.x * accelerometer.x + accelerometer.y * accelerometer.y);
    return Math.max(0, (horizontalAccel - 1.0) * 10);
}

function calculateConfidence(dataPoint) {
    let confidence = 0;
    
    if (dataPoint.gps.accuracy > 0 && dataPoint.gps.accuracy < 10) confidence += 40;
    else if (dataPoint.gps.accuracy < 50) confidence += 20;
    
    if (dataPoint.accelerometer.x !== 0 || dataPoint.accelerometer.y !== 0) confidence += 30;
    
    const age = Date.now() - dataPoint.timestamp;
    if (age < 1000) confidence += 30;
    else if (age < 5000) confidence += 15;
    
    return Math.min(100, confidence);
}

function calculateSafetyScore(dataPoint) {
    let score = 100;
    
    const motionPattern = detectMotionPattern(dataPoint.accelerometer, dataPoint.gyroscope);
    if (motionPattern === 'aggressive') score -= 30;
    
    if (dataPoint.gps.accuracy > 50) score -= 20;
    
    const age = Date.now() - dataPoint.timestamp;
    if (age > 5000) score -= 25;
    
    return Math.max(0, score);
}

function generateRecommendations(dataPoint) {
    const recommendations = [];
    
    const safetyScore = calculateSafetyScore(dataPoint);
    if (safetyScore < 70) {
        recommendations.push('Reduce speed and increase following distance');
    }
    
    if (dataPoint.gps.accuracy > 20) {
        recommendations.push('GPS signal weak - rely more on visual navigation');
    }
    
    const motionPattern = detectMotionPattern(dataPoint.accelerometer, dataPoint.gyroscope);
    if (motionPattern === 'aggressive') {
        recommendations.push('Detected aggressive motion - smooth out acceleration and braking');
    }
    
    return recommendations;
}

// Start server
app.listen(PORT, () => {
    console.log(`🚀 MobileNav AI server running on port ${PORT}`);
    console.log(`📱 Visit http://localhost:${PORT} to access the application`);
    console.log(`🔧 API endpoints available at http://localhost:${PORT}/api/`);
});

module.exports = app;