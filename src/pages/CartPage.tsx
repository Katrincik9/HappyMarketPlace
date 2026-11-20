import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import ProductCard from '../components/productCard/ProductCard';
import { useAppSelector } from '../hooks/useStore';
import { usdFormatter } from '../services/currency';
import { selectCartItems, selectCartTotal, selectCartUnavailable } from '../store/cartSlice';
import './Pages.css';
import './CartPage.css';

function CartPage() {
  const cartItems = useAppSelector(selectCartItems);
  const cartTotal = useAppSelector(selectCartTotal);
  const isCartUnavailable = useAppSelector(selectCartUnavailable);

  return (
    <section>
      <Typography component="h1" variant="h5" className="section-heading">
        Shopping cart
      </Typography>
      {isCartUnavailable ? (
        <Alert severity="error">
          Your saved cart is invalid and unavailable. It has not been deleted or changed.
        </Alert>
      ) : cartItems.length === 0 ? (
        <Typography color="text.secondary">Your cart is empty. Add products to get started.</Typography>
      ) : (
        <>
          <div className="cart-items">
            {cartItems.map((item) => <ProductCard key={item.id} variant="cart" item={item} />)}
          </div>
          <section className="cart-summary">
            <Typography component="p" variant="h6">
              Total: {usdFormatter.format(cartTotal)}
            </Typography>
            <Button type="button" variant="contained" className="cart-buy-btn">Buy</Button>
          </section>
        </>
      )}
    </section>
  );
}

export default CartPage;
