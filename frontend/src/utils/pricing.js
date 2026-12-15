export function isApprovedWholesale(user) {
  return Boolean(
    user &&
    user.customer_type === 'wholesale' &&
    user.wholesale_approved
  );
}

export function getEffectivePrice(product, user) {
  if (isApprovedWholesale(user) && product.wholesale_price != null) {
    return Number(product.wholesale_price);
  }
  return Number(product.retail_price);
}

export function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString()}`;
}
