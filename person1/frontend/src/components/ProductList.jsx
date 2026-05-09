import ProductCard from './ProductCard';

function ProductList({ loading, products, stocks, addingProductId, onAddToCart }) {
  if (loading) {
    return <div className="loader">Loading products...</div>;
  }

  if (products.length === 0) {
    return <p className="empty-state">No products available.</p>;
  }

  return (
    <section className="product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          stock={stocks[product.id]}
          loading={addingProductId === product.id}
          onAddToCart={onAddToCart}
        />
      ))}
    </section>
  );
}

export default ProductList;
