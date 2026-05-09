const express = require('express');
const cors = require('cors');
const Redis = require('ioredis');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 8083);
const redisHost = process.env.REDIS_HOST || '127.0.0.1';
const redisPort = Number(process.env.REDIS_PORT || 6379);
const inventoryUrl = process.env.INVENTORY_URL || 'http://127.0.0.1:8084';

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
const getOrdersKey = (userId) => `orders:${userId}`;
const getOrderKey = (orderId) => `order:${orderId}`;

const getCartItems = async (userId) => {
  const cart = await redis.hgetall(getCartKey(userId));
  return Object.values(cart).map((value) => JSON.parse(value));
};

app.post('/checkout', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required' });
    }

    const items = await getCartItems(userId);
    if (items.length === 0) {
      return res.json({ success: false, message: 'Cart is empty' });
    }

    for (const item of items) {
      const response = await fetch(`${inventoryUrl}/stock/decrease`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: item.productId,
          quantity: item.quantity,
        }),
      });

      if (!response.ok) {
        return res.status(502).json({
          success: false,
          message: `Inventory request failed for ${item.name}`,
        });
      }

      const result = await response.json();
      if (!result.success) {
        return res.json({
          success: false,
          message: `Not enough stock for ${item.name}`,
        });
      }
    }

    const orderId = `ord_${Date.now()}`;
    const total = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    const order = {
      orderId,
      userId,
      items,
      total,
      createdAt: new Date().toISOString(),
    };

    await redis.set(getOrderKey(orderId), JSON.stringify(order));
    await redis.rpush(getOrdersKey(userId), orderId);
    await redis.del(getCartKey(userId));

    return res.json({
      success: true,
      orderId,
      items,
      total,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Checkout failed',
      error: error.message,
    });
  }
});

app.get('/orders', async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required' });
    }

    const orderIds = await redis.lrange(getOrdersKey(userId), 0, -1);
    const orders = await Promise.all(
      orderIds.map(async (orderId) => {
        const orderRaw = await redis.get(getOrderKey(orderId));
        return orderRaw ? JSON.parse(orderRaw) : null;
      }),
    );

    return res.json(orders.filter(Boolean));
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch orders',
      error: error.message,
    });
  }
});

app.listen(port, () => {
  console.log(`Order PU running on port ${port}`);
});
