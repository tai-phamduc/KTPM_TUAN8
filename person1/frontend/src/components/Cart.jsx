function Cart({ loading, checkoutLoading, items, onCheckout, checkoutMessage }) {
  const total = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);

  if (loading) {
    return <div className="loader">Loading cart...</div>;
  }

  return (
    <section className="cart-view">
      <h2>Your Cart</h2>
      {items.length === 0 ? (
        <p className="empty-state">Your cart is empty.</p>
      ) : (
        <>
          <table className="cart-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.productId}>
                  <td>{item.name}</td>
                  <td>${Number(item.price).toFixed(2)}</td>
                  <td>{item.quantity}</td>
                  <td>${(Number(item.price) * Number(item.quantity)).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="cart-total">Total: ${total.toFixed(2)}</p>
          <button type="button" className="checkout-btn" onClick={onCheckout} disabled={checkoutLoading}>
            {checkoutLoading ? 'Processing...' : 'Checkout'}
          </button>
        </>
      )}
      {checkoutMessage ? <p className="checkout-message">{checkoutMessage}</p> : null}
    </section>
  );
}

export default Cart;
