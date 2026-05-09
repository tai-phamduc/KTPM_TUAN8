import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import './App.css';
import API from './api/config';
import Navbar from './components/Navbar';
import ProductList from './components/ProductList';
import Cart from './components/Cart';
import Login from './components/Login';
import Register from './components/Register';
import { useAuth } from './context/AuthContext';

const FLASH_SALE_DURATION = 2 * 60 * 60;

function App() {
  const { user, initializing, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState('products');
  const [authMode, setAuthMode] = useState('login');
  const [products, setProducts] = useState([]);
  const [stocks, setStocks] = useState({});
  const [cartItems, setCartItems] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(false);
  const [addingProductId, setAddingProductId] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [countdownSeconds, setCountdownSeconds] = useState(FLASH_SALE_DURATION);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownSeconds((prev) => (prev > 0 ? prev - 1 : FLASH_SALE_DURATION));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    const fetchProducts = async () => {
      setProductsLoading(true);
      try {
        const response = await axios.get(`${API.PRODUCT}/products`);
        const productList = response.data || [];
        setProducts(productList);

        const stockPairs = await Promise.all(
          productList.map(async (product) => {
            try {
              const stockResponse = await axios.get(`${API.INVENTORY}/stock/${product.id}`);
              return [product.id, stockResponse.data?.stock ?? 0];
            } catch (error) {
              return [product.id, 0];
            }
          }),
        );

        setStocks(Object.fromEntries(stockPairs));
      } catch (error) {
        setMessage('Cannot load products. Check Product/Inventory services and IP config.');
      } finally {
        setProductsLoading(false);
      }
    };

    fetchProducts();
  }, [user]);

  const fetchCart = async () => {
    if (!user) {
      setCartItems([]);
      return;
    }

    setCartLoading(true);
    try {
      const response = await axios.get(`${API.CART}/cart`, { params: { userId: user.userId } });
      setCartItems(response.data?.items || []);
    } catch (error) {
      setMessage('Cannot load cart right now.');
    } finally {
      setCartLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, [user]);

  const addToCart = async (product) => {
    if (!user) {
      return;
    }

    setAddingProductId(product.id);
    setMessage('');
    try {
      const response = await axios.post(`${API.CART}/cart/add`, {
        userId: user.userId,
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: 1,
      });

      setCartItems(response.data?.cart || []);
      setMessage(`${product.name} added to cart.`);
    } catch (error) {
      setMessage('Failed to add item to cart.');
    } finally {
      setAddingProductId(null);
    }
  };

  const checkout = async () => {
    if (!user) {
      return;
    }

    setCheckoutLoading(true);
    setMessage('');
    try {
      const response = await axios.post(`${API.ORDER}/checkout`, { userId: user.userId });
      if (response.data?.success) {
        setCartItems([]);
        setMessage(`Order ${response.data.orderId} created successfully.`);
      } else {
        setMessage(response.data?.message || 'Checkout failed.');
      }
    } catch (error) {
      setMessage('Checkout request failed.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.quantity), 0),
    [cartItems],
  );

  const countdown = useMemo(() => {
    const hours = String(Math.floor(countdownSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((countdownSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(countdownSeconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  }, [countdownSeconds]);

  if (initializing) {
    return <div className="loader full-height">Checking session...</div>;
  }

  if (!user) {
    return authMode === 'login' ? (
      <Login onSwitchToRegister={() => setAuthMode('register')} onToast={setMessage} />
    ) : (
      <Register onSwitchToLogin={() => setAuthMode('login')} onToast={setMessage} />
    );
  }

  return (
    <main className="app-shell">
      <Navbar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        cartCount={cartCount}
        countdown={countdown}
        fullName={user.fullName}
        onLogout={logout}
      />
      {message ? <div className="toast">{message}</div> : null}
      {currentPage === 'products' ? (
        <ProductList
          loading={productsLoading}
          products={products}
          stocks={stocks}
          addingProductId={addingProductId}
          onAddToCart={addToCart}
        />
      ) : (
        <Cart
          loading={cartLoading}
          checkoutLoading={checkoutLoading}
          items={cartItems}
          onCheckout={checkout}
          checkoutMessage={message}
        />
      )}
    </main>
  );
}

export default App;
