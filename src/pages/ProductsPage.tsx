import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import ProductCard from '../components/productCard/ProductCard';
import { useAppDispatch, useAppSelector } from '../hooks/useStore';
import { loadProducts, selectProductsState } from '../store/productsSlice';
import './ProductsPage.css';
import './Pages.css';

function ProductsLoading({ count }: { count: number }) {
  return (
    <>
      <Typography role="status" color="text.secondary" className="products-loading-message">
        Loading products...
      </Typography>
      <div className="products-grid">
        {Array.from({ length: count }, (_, index) => (
          <Card key={index} variant="outlined" className="products-skeleton-card">
            <Skeleton variant="rectangular" height={200} />
            <CardContent className="products-skeleton-details">
              <Skeleton width="70%" />
              <Skeleton width="90%" height={32} />
              <Skeleton width="40%" height={32} />
              <Skeleton variant="rounded" height={36} />
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

function ProductsError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="products-error">
      <Alert severity="error">{message}</Alert>
      <Button type="button" variant="outlined" onClick={onRetry}>Retry</Button>
    </div>
  );
}

export default function ProductsPage() {
  const dispatch = useAppDispatch();
  const productLimit = useAppSelector(state => state.settings);
  const { items, status, error, requestedLimit } = useAppSelector(selectProductsState);
  const [retryCount, setRetryCount] = useState(0);
  const isCurrentLimit = requestedLimit === productLimit;
  const isLoading = isCurrentLimit && status === 'loading';
  const hasError = isCurrentLimit && status === 'failed';
  const hasLoaded = isCurrentLimit && status === 'succeeded';

  useEffect(() => {
    const request = dispatch(loadProducts(productLimit));
    return () => request.abort();
  }, [dispatch, productLimit, retryCount]);

  return (
    <section>
      <Typography component="h1" variant="h5" id="products-title" className="section-heading">
        Our collection
      </Typography>

      {isLoading && <ProductsLoading count={productLimit} />}

      {hasError && (
        <ProductsError
          message={error ?? 'Cannot load products. Please try again.'}
          onRetry={() => setRetryCount(count => count + 1)}
        />
      )}

      {hasLoaded && (
        items.length === 0 ? (
          <Typography color="text.secondary">
            No products are available right now.
          </Typography>
        ) : (
          <div className="products-grid">
            {items.map(product => (
              <ProductCard key={product.id} variant="catalogue" product={product} />
            ))}
          </div>
        )
      )}
    </section>
  );
}
