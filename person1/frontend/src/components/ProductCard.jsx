function ProductCard({ product, stock, onAddToCart, loading }) {
  return (
    <article className="product-card">
      <img
        src={product.image || 'https://via.placeholder.com/300x200?text=No+Image'}
        alt={product.name}
        className="product-image"
      />
      <h3>{product.name}</h3>
      <p className="price">${Number(product.price).toFixed(2)}</p>
      <p className="stock">Stock: {stock == null ? 'Loading...' : stock}</p>
      <button type="button" onClick={() => onAddToCart(product)} disabled={loading || stock === 0}>
        {loading ? 'Adding...' : stock === 0 ? 'Out of stock' : 'Add to Cart'}
      </button>
    </article>
  );
}

export default ProductCard;
