const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Import services
const databaseService = require('./data/databaseService');
const AuthService = require('./services/authService');
const { createAuthMiddleware } = require('./middleware/auth');

// Initialize services
const authService = new AuthService(databaseService);
const authMiddleware = createAuthMiddleware(authService);

// Import route factories
const createDashboardRoutes = require('./routes/dashboard');
const createAttendanceRoutes = require('./routes/attendance');
const createAuthRoutes = require('./routes/auth');

// Create routes with dependencies
const authRoutes = createAuthRoutes(authService);
const dashboardRoutes = createDashboardRoutes(authMiddleware);
const attendanceRoutes = createAttendanceRoutes(authMiddleware);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(morgan('combined'));
app.use(cors({
    origin: [
        'http://localhost:3000',
        'https://quiet-mousse-1a65e3.netlify.app',
        process.env.FRONTEND_URL
    ].filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/attendance', attendanceRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        message: 'Office Quest Backend is running!'
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to Office Quest API',
        version: '1.0.0',
        endpoints: [
            'GET /health - Health check',
            'POST /api/auth/register - User registration',
            'POST /api/auth/login - User login',
            'POST /api/auth/logout - User logout',
            'POST /api/auth/refresh - Refresh access token',
            'GET /api/dashboard/stats - Dashboard statistics',
            'GET /api/dashboard/challenges - User challenges',
            'GET /api/attendance/:year/:month - Monthly attendance data'
        ]
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        error: 'Something went wrong!',
        message: err.message
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Endpoint not found',
        message: `Cannot ${req.method} ${req.originalUrl}`
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Office Quest Backend running on port ${PORT}`);
    console.log(`📱 Health check: http://localhost:${PORT}/health`);
    console.log(`🎮 Dashboard API: http://localhost:${PORT}/api/dashboard/stats`);
    console.log(`📅 Attendance API: http://localhost:${PORT}/api/attendance/2024/10`);

});
