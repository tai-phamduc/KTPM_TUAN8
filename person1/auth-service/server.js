const express = require('express');
const cors = require('cors');
const Redis = require('ioredis');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 8085);
const redisHost = process.env.REDIS_HOST || '127.0.0.1';
const redisPort = Number(process.env.REDIS_PORT || 6379);
const jwtSecret = process.env.JWT_SECRET || 'change-me';

const redis = new Redis({
  host: redisHost,
  port: redisPort,
});

redis.on('ready', () => {
  console.log(`Connected to Redis at ${redisHost}:${redisPort}`);
});

redis.on('error', (error) => {
  console.error('Redis connection error:', error.message);
});

app.use(cors());
app.use(express.json());

const getUserKey = (username) => `user:${username}`;
const getUserIdKey = (userId) => `userid:${userId}`;

app.post('/auth/register', async (req, res) => {
  try {
    const { username, password, fullName } = req.body;
    if (!username || !password || !fullName) {
      return res.status(400).json({
        success: false,
        message: 'username, password, and fullName are required',
      });
    }

    const existingUser = await redis.hgetall(getUserKey(username));
    if (Object.keys(existingUser).length > 0) {
      return res.json({ success: false, message: 'Username already exists' });
    }

    const userId = `user_${Date.now()}`;
    const hashedPassword = bcrypt.hashSync(password, 10);

    await redis.hset(
      getUserKey(username),
      'userId',
      userId,
      'username',
      username,
      'password',
      hashedPassword,
      'fullName',
      fullName,
    );
    await redis.set(getUserIdKey(userId), username);

    const token = jwt.sign({ userId, username }, jwtSecret, { expiresIn: '24h' });
    return res.json({ success: true, userId, fullName, token });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message,
    });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'username and password are required',
      });
    }

    const user = await redis.hgetall(getUserKey(username));
    if (Object.keys(user).length === 0) {
      return res.json({ success: false, message: 'Invalid username or password' });
    }

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) {
      return res.json({ success: false, message: 'Invalid username or password' });
    }

    const token = jwt.sign({ userId: user.userId, username }, jwtSecret, { expiresIn: '24h' });
    return res.json({
      success: true,
      userId: user.userId,
      fullName: user.fullName,
      token,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message,
    });
  }
});

app.get('/auth/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (error) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const user = await redis.hgetall(getUserKey(decoded.username));
    if (Object.keys(user).length === 0) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    return res.json({
      userId: user.userId,
      username: user.username,
      fullName: user.fullName,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch user info',
      error: error.message,
    });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Auth PU running on port ${port}`);
});
