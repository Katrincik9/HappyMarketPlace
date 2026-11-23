import { useState } from 'react';
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import DeleteIcon from '@mui/icons-material/Delete';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import IconButton from '@mui/material/IconButton';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Rating from '@mui/material/Rating';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../hooks/useStore';
import { addItem, decreaseQuantity, increaseQuantity, removeItem, selectCartUnavailable } from '../../store/cartSlice';
import './ProductCard.css';
import { calculateTotal, usdFormatter } from '../../services/currency';
import type { CartItem, Product } from '../../types/productTypes';

export type ProductCardProps =
  | { variant: 'catalogue'; product: Product }
  | { variant: 'cart'; item: CartItem };

function ProductCard(props: ProductCardProps) {
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const dispatch = useAppDispatch();
  const session = useAppSelector(state => state.auth.session);
  const isRestoringSession = useAppSelector(state => state.auth.restoration.status !== 'idle');
  const isCartUnavailable = useAppSelector(selectCartUnavailable);
  const isCart = props.variant === 'cart';
  const displayedProduct = isCart ? props.item : props.product;
  const isImageUnavailable = failedImageUrl === displayedProduct.image;

  return (
    <Card component="article" variant="outlined" className={`product-card product-card--${props.variant}`}>
      {isImageUnavailable ? (
        <Typography
          component="div"
          variant="body2"
          color="text.secondary"
          className="product-image product-image--unavailable"
          role="img"
        >
          Image unavailable
        </Typography>
      ) : (
        <CardMedia
          component="img"
          image={displayedProduct.image}
          className="product-image"
          onError={() => setFailedImageUrl(displayedProduct.image)}
        />
      )}
      <CardContent className="product-details">
        <Typography variant="body2" className="product-category">
          {displayedProduct.category}
        </Typography>
        <Typography component="h2" variant="h6" className="product-title">
          {displayedProduct.title}
        </Typography>
        {props.variant === 'catalogue' && (
          <>
            <div className="product-rating">
              <Rating value={Math.round(props.product.rating.rate)} readOnly precision={1} />
              <Typography variant="body2">{props.product.rating.rate}</Typography>
              <Typography variant="body2">({props.product.rating.count})</Typography>
            </div>
            <Typography component="p" variant="body2" color="text.secondary" className="product-description">
              {props.product.description}
            </Typography>
          </>
        )}
        <Typography
          component="p"
          variant={isCart ? 'body2' : 'h6'}
          color={isCart ? 'text.secondary' : 'text.primary'}
          className={isCart ? 'product-unit-price' : 'product-price'}
        >
          {isCart && 'Unit price: '}{usdFormatter.format(displayedProduct.price)}
        </Typography>
        {props.variant === 'cart' && session && (
          <div className="product-cart-controls">
            <div className="product-quantity" role="group">
              <IconButton
                onClick={() => dispatch(decreaseQuantity({ userId: session.user.id, productId: displayedProduct.id }))}
              >
                <RemoveIcon />
              </IconButton>
              <Typography component="span">{props.item.quantity}</Typography>
              <IconButton
                onClick={() => dispatch(increaseQuantity({ userId: session.user.id, productId: displayedProduct.id }))}
              >
                <AddIcon />
              </IconButton>
            </div>
            <Typography className="product-subtotal">
              Subtotal: {usdFormatter.format(calculateTotal([props.item]))}
            </Typography>
            <IconButton
              color="error"
              onClick={() => dispatch(removeItem({ userId: session.user.id, productId: displayedProduct.id }))}
            >
              <DeleteIcon />
            </IconButton>
          </div>
        )}
      </CardContent>
      {props.variant === 'catalogue' && (
        <Button
          className="product-cart-button"
          variant="contained"
          disabled={isRestoringSession || isCartUnavailable}
          startIcon={<AddShoppingCartIcon />}
          onClick={() => {
            if (!session) setLoginDialogOpen(true);
            else dispatch(addItem({ userId: session.user.id, product: props.product }));
          }}
        >
          Add to cart
        </Button>
      )}

      <Dialog
        open={loginDialogOpen}
        onClose={() => setLoginDialogOpen(false)}
      >
        <DialogTitle>Login required</DialogTitle>
        <DialogContent>
          <DialogContentText>Log in to add products to your cart.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLoginDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            component={Link}
            to="/account"
            onClick={() => setLoginDialogOpen(false)}
          >
            Log in
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}

export default ProductCard;
