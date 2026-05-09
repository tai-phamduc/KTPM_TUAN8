const express = require('express');
const cors = require('cors');
const Redis = require('ioredis');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 8082);
const redisHost = process.env.REDIS_HOST || '127.0.0.1';
const redisPort = Number(process.env.REDIS_PORT || 6379);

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

const getCartKey = (userId) => `cart:${userId}`;

const readCartItems = async (userId) => {
  const cartData = await redis.hgetall(getCartKey(userId));
  return Object.values(cartData).map((value) => JSON.parse(value));
};

app.post('/cart/add', async (req, res) => {
  try {
    const { userId, productId, name, price, quantity } = req.body;

    if (!userId || !productId || !name || price == null || quantity == null) {
      return res.status(400).json({
        success: false,
        message: 'userId, productId, name, price, and quantity are required',
      });
    }

    const cartKey = getCartKey(userId);
    const existingRaw = await redis.hget(cartKey, productId);
    const existingItem = existingRaw ? JSON.parse(existingRaw) : null;

    const updatedItem = {
      productId,
      name,
      price: Number(price),
      quantity: Number(quantity) + (existingItem?.quantity || 0),
    };

    await redis.hset(cartKey, productId, JSON.stringify(updatedItem));
    const items = await readCartItems(userId);

    return res.json({
      success: true,
      cart: items,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to add item to cart',
      error: error.message,
    });
  }
});

app.get('/cart', async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required' });
    }

    const items = await readCartItems(userId);
    return res.json({ userId, items });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to get cart',
      error: error.message,
    });
  }
});

app.delete('/cart', async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required' });
    }

    await redis.del(getCartKey(userId));
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to clear cart',
      error: error.message,
    });
  }
});

app.listen(port, () => {
  console.log(`Cart PU running on port ${port}`);
});
